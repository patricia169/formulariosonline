import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  accessTokenFor,
  getForm,
  GOOGLE_SCOPES,
  GoogleAuthExpired,
  listForms,
  oauthConfig,
} from "./google/api.server";
import { signState } from "./google/crypto.server";
import { diffStructure, mapForm, type ImportedStructure } from "./google/mapping";
import { AUTO_SYNC_MINUTES, importForm, syncLink } from "./google/sync.server";

const id = z.object({ linkId: z.string().uuid() });

export const getIntegrationState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: conn } = await supabaseAdmin
      .from("google_connections")
      .select("google_email,status,updated_at")
      .eq("user_id", context.userId)
      .maybeSingle();
    const { data: links } = await context.supabase
      .from("google_form_links")
      .select(
        "id,google_form_id,title,auto_sync,last_synced_at,last_error,response_count,pending_structure",
      )
      .order("created_at", { ascending: false });
    const { data: runs } = await context.supabase
      .from("google_sync_runs")
      .select("id,link_id,trigger,status,imported_count,message,started_at")
      .order("started_at", { ascending: false })
      .limit(20);
    return {
      configured: !!oauthConfig(),
      intervalMinutes: AUTO_SYNC_MINUTES,
      connection: conn ? { email: conn.google_email, status: conn.status } : null,
      links: (links ?? []).map((l) => ({
        ...l,
        hasPendingUpdate: l.pending_structure != null,
        pending_structure: undefined,
      })),
      runs: runs ?? [],
    };
  });

export const startGoogleConnect = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const cfg = oauthConfig();
    if (!cfg) return { url: null, error: "A integração com o Google ainda não foi configurada." };
    const request = getRequest();
    const url = new URL(request.url);
    const sandboxHost =
      url.hostname === "localhost" ? request.headers.get("x-forwarded-host") : null;
    const redirectUri = new URL(
      "/api/public/google/callback",
      sandboxHost ? `https://${sandboxHost}` : url.origin,
    ).toString();
    const state = signState({ uid: context.userId, redirectUri, exp: Date.now() + 10 * 60_000 });
    const q = new URLSearchParams({
      client_id: cfg.clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: GOOGLE_SCOPES.join(" "),
      access_type: "offline",
      prompt: "consent",
      include_granted_scopes: "true",
      state,
    });
    return { url: `https://accounts.google.com/o/oauth2/v2/auth?${q}`, error: null };
  });

export const disconnectGoogle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { decryptToken } = await import("./google/crypto.server");
    const { data } = await supabaseAdmin
      .from("google_connections")
      .select("refresh_token_ciphertext")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (data) {
      try {
        await fetch(
          `https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(decryptToken(data.refresh_token_ciphertext))}`,
          { method: "POST" },
        );
      } catch (e) {
        console.error("revoke failed", e);
      }
      await supabaseAdmin.from("google_connections").delete().eq("user_id", context.userId);
    }
    return { ok: true };
  });

export const listGoogleForms = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    try {
      return { forms: await listForms(await accessTokenFor(context.userId)), error: null };
    } catch (e) {
      console.error("listGoogleForms", e);
      return {
        forms: [],
        error:
          e instanceof GoogleAuthExpired
            ? "Permissão do Google expirada. Conecte de novo."
            : "Não foi possível listar seus formulários agora.",
      };
    }
  });

export const importGoogleForm = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        formId: z
          .string()
          .min(1)
          .max(200)
          .regex(/^[\w-]+$/),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    try {
      return { linkId: await importForm(context.userId, data.formId), error: null };
    } catch (e) {
      console.error("importGoogleForm", e);
      return { linkId: null, error: e instanceof Error ? e.message : "Falha ao importar" };
    }
  });

export const syncNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => id.parse(d))
  .handler(async ({ data, context }) => {
    try {
      return { ...(await syncLink(context.userId, data.linkId, "manual")), error: null };
    } catch (e) {
      return { inserted: 0, error: e instanceof Error ? e.message : "Falha" };
    }
  });

export const setAutoSync = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ linkId: z.string().uuid(), enabled: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("google_form_links")
      .update({ auto_sync: data.enabled })
      .eq("id", data.linkId);
    if (error) throw new Error("Não foi possível salvar");
    return { ok: true };
  });

export const removeLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => id.parse(d))
  .handler(async ({ data, context }) => {
    await context.supabase.from("google_form_links").delete().eq("id", data.linkId);
    return { ok: true };
  });

/** Fetches the current Google structure, stores it as pending and returns the diff for review. */
export const previewStructureUpdate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => id.parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: link } = await context.supabase
      .from("google_form_links")
      .select("id,google_form_id,structure")
      .eq("id", data.linkId)
      .maybeSingle();
    if (!link) return { diff: null, error: "Vínculo não encontrado" };
    try {
      const form = await getForm(await accessTokenFor(context.userId), link.google_form_id);
      const next = mapForm(form);
      await supabaseAdmin
        .from("google_form_links")
        .update({ pending_structure: { ...next, revisionId: form.revisionId ?? null } })
        .eq("id", link.id);
      return {
        diff: diffStructure(link.structure as ImportedStructure, next.structure),
        error: null,
      };
    } catch (e) {
      console.error("previewStructureUpdate", e);
      return { diff: null, error: "Não foi possível ler o formulário no Google." };
    }
  });

export const applyStructureUpdate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => id.parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: link } = await context.supabase
      .from("google_form_links")
      .select("id,pending_structure")
      .eq("id", data.linkId)
      .maybeSingle();
    const p = link?.pending_structure as {
      title: string;
      description: string;
      structure: ImportedStructure;
      revisionId: string | null;
    } | null;
    if (!link || !p) return { ok: false };
    await supabaseAdmin
      .from("google_form_links")
      .update({
        title: p.title,
        description: p.description,
        structure: p.structure,
        revision_id: p.revisionId,
        pending_structure: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", link.id);
    return { ok: true };
  });
