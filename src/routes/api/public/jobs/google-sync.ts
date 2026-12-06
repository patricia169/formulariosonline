import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { syncLink } from "@/lib/google/sync.server";

export const Route = createFileRoute("/api/public/jobs/google-sync")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: conns } = await supabaseAdmin
          .from("google_connections")
          .select("user_id")
          .eq("status", "active");
        const users = new Set((conns ?? []).map((c) => c.user_id));
        const { data: links } = await supabaseAdmin
          .from("google_form_links")
          .select("id,user_id")
          .eq("auto_sync", true)
          .order("last_synced_at", { ascending: true, nullsFirst: true })
          .limit(25);
        let ok = 0;
        for (const l of links ?? []) {
          if (!users.has(l.user_id)) continue;
          try {
            await syncLink(l.user_id, l.id, "auto");
            ok++;
          } catch {
            /* logged in google_sync_runs */
          }
        }
        return Response.json({ synced: ok });
      },
    },
  },
});
