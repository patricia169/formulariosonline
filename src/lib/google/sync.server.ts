import { accessTokenFor, getForm, GoogleAuthExpired, listResponses } from "./api.server";
import { mapForm, mapResponse } from "./mapping";

export const AUTO_SYNC_MINUTES = 15;

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

export async function importForm(userId: string, formId: string) {
  const token = await accessTokenFor(userId);
  const form = await getForm(token, formId);
  const m = mapForm(form);
  const db = await admin();
  const { data, error } = await db
    .from("google_form_links")
    .upsert(
      {
        user_id: userId,
        google_form_id: formId,
        title: m.title,
        description: m.description,
        structure: m.structure,
        revision_id: form.revisionId ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,google_form_id" },
    )
    .select("id")
    .single();
  if (error) throw error;
  await syncLink(userId, data.id, "import");
  return data.id;
}

/** Imports responses newer than the last seen one; dedupe by (form, response, user) unique key. */
export async function syncLink(
  userId: string,
  linkId: string,
  trigger: "manual" | "auto" | "import",
) {
  const db = await admin();
  const started = new Date().toISOString();
  const { data: link } = await db
    .from("google_form_links")
    .select("id,google_form_id,last_response_time")
    .eq("id", linkId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!link) throw new Error("Vínculo não encontrado");
  try {
    const token = await accessTokenFor(userId);
    const responses = await listResponses(token, link.google_form_id, link.last_response_time);
    let newest = link.last_response_time;
    let inserted = 0;
    for (let i = 0; i < responses.length; i += 200) {
      const rows = responses
        .slice(i, i + 200)
        .filter((r) => r.responseId)
        .map((r) => {
          if (r.lastSubmittedTime && (!newest || r.lastSubmittedTime > newest))
            newest = r.lastSubmittedTime;
          return {
            user_id: userId,
            link_id: link.id,
            google_form_id: link.google_form_id,
            google_response_id: r.responseId!,
            respondent_email: r.respondentEmail ?? null,
            created_time: r.createTime ?? null,
            last_submitted_time: r.lastSubmittedTime ?? null,
            answers: mapResponse(r).answers,
          };
        });
      const { data, error } = await db
        .from("google_form_responses")
        .upsert(rows, {
          onConflict: "google_form_id,google_response_id,user_id",
          ignoreDuplicates: true,
        })
        .select("id");
      if (error) throw error;
      inserted += data?.length ?? 0;
    }
    const { count } = await db
      .from("google_form_responses")
      .select("id", { count: "exact", head: true })
      .eq("link_id", link.id);
    await db
      .from("google_form_links")
      .update({
        last_synced_at: new Date().toISOString(),
        last_response_time: newest,
        last_error: null,
        response_count: count ?? 0,
      })
      .eq("id", link.id);
    await db
      .from("google_sync_runs")
      .insert({
        user_id: userId,
        link_id: link.id,
        trigger,
        status: "success",
        imported_count: inserted,
        started_at: started,
        finished_at: new Date().toISOString(),
      });
    return { inserted };
  } catch (e) {
    const msg =
      e instanceof GoogleAuthExpired
        ? "Permissão do Google expirada. Conecte a conta de novo."
        : "Falha ao falar com o Google. Tentaremos de novo.";
    console.error("syncLink failed", e);
    await db.from("google_form_links").update({ last_error: msg }).eq("id", link.id);
    await db
      .from("google_sync_runs")
      .insert({
        user_id: userId,
        link_id: link.id,
        trigger,
        status: "error",
        message: msg,
        started_at: started,
        finished_at: new Date().toISOString(),
      });
    throw new Error(msg);
  }
}
