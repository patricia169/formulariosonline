import { createFileRoute } from "@tanstack/react-router";
import { exchangeCode, saveConnection } from "@/lib/google/api.server";
import { verifyState } from "@/lib/google/crypto.server";

function page(ok: boolean, msg: string) {
  const safe = msg.replace(/[<>&"]/g, "");
  const payload = JSON.stringify({
    type: ok ? "formulistaGoogleConnected" : "formulistaGoogleFailed",
  });
  return new Response(
    `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Formulista</title></head><body style="font-family:system-ui;padding:2rem"><p>${safe}</p><p><a href="/integracoes/google-forms">Voltar ao Formulista</a></p><script>if(window.opener){window.opener.postMessage(${payload},location.origin);window.close();}</script></body></html>`,
    {
      status: ok ? 200 : 400,
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
    },
  );
}

export const Route = createFileRoute("/api/public/google/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const state = verifyState(url.searchParams.get("state") ?? "");
        if (!state)
          return page(false, "Link de conexão inválido ou expirado. Tente conectar de novo.");
        if (url.searchParams.get("error")) return page(false, "Conexão cancelada.");
        const code = url.searchParams.get("code");
        if (!code) return page(false, "Resposta do Google incompleta.");
        try {
          const tok = await exchangeCode(code, state.redirectUri);
          if (!tok.refresh_token)
            return page(
              false,
              "O Google não enviou permissão contínua. Remova o acesso do Formulista na sua conta Google e conecte de novo.",
            );
          let email: string | null = null;
          const idPart = tok.id_token?.split(".")[1];
          if (idPart)
            email =
              (JSON.parse(Buffer.from(idPart, "base64url").toString()) as { email?: string })
                .email ?? null;
          await saveConnection(state.uid, tok.refresh_token, tok.scope ?? "", email);
          return page(true, "Conta Google conectada. Pode fechar esta janela.");
        } catch (e) {
          console.error("google callback failed", e);
          return page(false, "Não foi possível concluir a conexão com o Google.");
        }
      },
    },
  },
});
