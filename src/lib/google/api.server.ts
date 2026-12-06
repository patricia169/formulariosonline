import { backoffMs, shouldRetry, type GForm, type GResponse } from "./mapping";
import { decryptToken, encryptToken } from "./crypto.server";

export const GOOGLE_SCOPES = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/forms.body.readonly",
  "https://www.googleapis.com/auth/forms.responses.readonly",
  "https://www.googleapis.com/auth/drive.metadata.readonly",
];

export class GoogleAuthExpired extends Error {}

export function oauthConfig() {
  const clientId = process.env["GOOGLE_OAUTH_CLIENT_ID"];
  const clientSecret = process.env["GOOGLE_OAUTH_CLIENT_SECRET"];
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

async function fetchRetry(url: string, init: RequestInit, attempts = 4): Promise<Response> {
  for (let i = 0; ; i++) {
    const res = await fetch(url, init);
    if (!shouldRetry(res.status) || i >= attempts - 1) return res;
    await new Promise((r) => setTimeout(r, backoffMs(i)));
  }
}

export async function exchangeCode(code: string, redirectUri: string) {
  const cfg = oauthConfig();
  if (!cfg) throw new Error("Google OAuth não configurado");
  const res = await fetchRetry("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  if (!res.ok) throw new Error(`token exchange failed ${res.status}`);
  return (await res.json()) as {
    access_token: string;
    refresh_token?: string;
    scope?: string;
    id_token?: string;
  };
}

export async function saveConnection(
  userId: string,
  refreshToken: string,
  scopes: string,
  email: string | null,
) {
  const db = await admin();
  const { error } = await db.from("google_connections").upsert({
    user_id: userId,
    refresh_token_ciphertext: encryptToken(refreshToken),
    scopes,
    google_email: email,
    status: "active",
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}

/** Returns a fresh access token for the user, marking the connection expired when Google rejects it. */
export async function accessTokenFor(userId: string): Promise<string> {
  const cfg = oauthConfig();
  if (!cfg) throw new Error("Google OAuth não configurado");
  const db = await admin();
  const { data } = await db
    .from("google_connections")
    .select("refresh_token_ciphertext,status")
    .eq("user_id", userId)
    .maybeSingle();
  if (!data || data.status !== "active") throw new GoogleAuthExpired("Conta Google não conectada");
  const res = await fetchRetry("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      refresh_token: decryptToken(data.refresh_token_ciphertext),
      grant_type: "refresh_token",
    }),
  });
  if (res.status === 400 || res.status === 401) {
    await db
      .from("google_connections")
      .update({ status: "expired", updated_at: new Date().toISOString() })
      .eq("user_id", userId);
    throw new GoogleAuthExpired("Permissão do Google expirou ou foi revogada");
  }
  if (!res.ok) throw new Error(`refresh failed ${res.status}`);
  return ((await res.json()) as { access_token: string }).access_token;
}

async function gget<T>(token: string, url: string): Promise<T> {
  const res = await fetchRetry(url, { headers: { authorization: `Bearer ${token}` } });
  if (res.status === 401 || res.status === 403)
    throw new GoogleAuthExpired(`Google recusou o acesso (${res.status})`);
  if (!res.ok) throw new Error(`Google API ${res.status}`);
  return (await res.json()) as T;
}

export async function listForms(token: string) {
  const out: { id: string; name: string; modifiedTime: string }[] = [];
  let pageToken: string | undefined;
  do {
    const q = new URLSearchParams({
      q: "mimeType='application/vnd.google-apps.form' and trashed=false",
      fields: "nextPageToken,files(id,name,modifiedTime)",
      pageSize: "100",
      orderBy: "modifiedTime desc",
      ...(pageToken ? { pageToken } : {}),
    });
    const r = await gget<{ nextPageToken?: string; files?: typeof out }>(
      token,
      `https://www.googleapis.com/drive/v3/files?${q}`,
    );
    out.push(...(r.files ?? []));
    pageToken = r.nextPageToken;
  } while (pageToken && out.length < 500);
  return out;
}

export function getForm(token: string, formId: string) {
  return gget<GForm>(token, `https://forms.googleapis.com/v1/forms/${encodeURIComponent(formId)}`);
}

/** Lists responses, optionally only those submitted after `since` (incremental). */
export async function listResponses(token: string, formId: string, since: string | null) {
  const out: GResponse[] = [];
  let pageToken: string | undefined;
  do {
    const q = new URLSearchParams({
      pageSize: "500",
      ...(since ? { filter: `timestamp > ${since}` } : {}),
      ...(pageToken ? { pageToken } : {}),
    });
    const r = await gget<{ responses?: GResponse[]; nextPageToken?: string }>(
      token,
      `https://forms.googleapis.com/v1/forms/${encodeURIComponent(formId)}/responses?${q}`,
    );
    out.push(...(r.responses ?? []));
    pageToken = r.nextPageToken;
  } while (pageToken);
  return out;
}
