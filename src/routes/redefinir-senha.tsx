import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/redefinir-senha")({
  head: () => ({
    meta: [
      { title: "Redefinir senha — Formulista" },
      { name: "description", content: "Defina uma nova senha para sua conta do Formulista." },
      { property: "og:title", content: "Redefinir senha — Formulista" },
      {
        property: "og:description",
        content: "Defina uma nova senha para sua conta do Formulista.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Reset,
});

function Reset() {
  const navigate = useNavigate();
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.length < 8) return setMsg("A senha precisa de pelo menos 8 caracteres.");
    const { error } = await supabase.auth.updateUser({ password: pw });
    if (error) setMsg("Link expirado ou inválido. Peça um novo.");
    else navigate({ to: "/integracoes/google-forms" });
  };
  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-md px-4 py-16 sm:py-24">
        <h1 className="font-display text-4xl">Nova senha</h1>
        <form
          onSubmit={submit}
          className="mt-8 space-y-4 rounded-2xl border-2 border-foreground bg-card p-5 shadow-[6px_6px_0_var(--color-hard-shadow)]"
        >
          <label className="block text-sm font-semibold">
            Nova senha
            <input
              type="password"
              autoComplete="new-password"
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              className="mt-1 w-full rounded-lg bg-muted p-3 font-normal outline-hidden focus:ring-2 focus:ring-primary"
            />
          </label>
          <button className="w-full rounded-lg bg-primary px-5 py-2.5 font-semibold text-primary-foreground">
            Salvar senha
          </button>
          {msg && <p className="text-sm text-destructive">{msg}</p>}
        </form>
      </div>
    </main>
  );
}
