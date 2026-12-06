<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- AI form generation runs in src/lib/forms.functions.ts via @lovable.dev/ai-gateway (structured JSON); why: keeps the gateway key server-side.
- Google export is a generated Apps Script the visitor runs in their own account (src/lib/apps-script.ts); why: user chose no Google OAuth.
- Every generated form passes through normalizeForm (src/lib/form-schema.ts) before display and export; why: Apps Script throws on empty choice lists and blank titles.
- generateForm has a best-effort in-memory per-IP rate limit; why: no Cloud storage yet, so it only slows bursts per Worker instance.
- Theme: .dark class set before paint by THEME_INIT_SCRIPT (src/components/theme-toggle.tsx); why: avoids a light flash and respects saved/system choice.
