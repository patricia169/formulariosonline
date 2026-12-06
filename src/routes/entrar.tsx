import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/entrar")({
  validateSearch: (s: Record<string, unknown>) => ({
    next: typeof s["next"] === "string" ? s["next"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Entrar — Formulista" },
      { name: "description", content: "Entre ou crie sua conta no Formulista." },
      { property: "og:title", content: "Entrar — Formulista" },
      { property: "og:description", content: "Entre ou crie sua conta no Formulista." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

const creds = z.object({
  email: z.string().trim().email("E-mail inválido").max(255),
  password: z.string().min(8, "A senha precisa de pelo menos 8 caracteres").max(72),
});
const safeNext = (n?: string) =>
  n && n.startsWith("/") && !n.startsWith("//") ? n : "/integracoes/google-forms";

function AuthPage() {
  const { next } = Route.useSearch();
  const [mode, setMode] = useState<"in" | "up" | "forgot">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (mode === "forgot") {
      const r = z.string().trim().email().safeParse(email);
      if (!r.success) return setMsg({ ok: false, text: "E-mail inválido" });
      setBusy(true);
      const { error } = await supabase.auth.resetPasswordForEmail(r.data, {
        redirectTo: `${window.location.origin}/redefinir-senha`,
      });
      setBusy(false);
      return setMsg(
        error
          ? { ok: false, text: "Não foi possível enviar o e-mail." }
          : { ok: true, text: "Enviamos um link para redefinir sua senha." },
      );
    }
    const p = creds.safeParse({ email, password });
    if (!p.success)
      return setMsg({ ok: false, text: p.error.issues[0]?.message ?? "Dados inválidos" });
    setBusy(true);
    if (mode === "up") {
      const { error } = await supabase.auth.signUp({
        ...p.data,
        options: { emailRedirectTo: `${window.location.origin}${safeNext(next)}` },
      });
      setBusy(false);
      setMsg(
        error
          ? { ok: false, text: error.message }
          : { ok: true, text: "Conta criada. Confirme pelo link que enviamos ao seu e-mail." },
      );
    } else {
      const { error } = await supabase.auth.signInWithPassword(p.data);
      setBusy(false);
      if (error) setMsg({ ok: false, text: "E-mail ou senha incorretos." });
      else window.location.assign(safeNext(next));
    }
  };

  const title = mode === "up" ? "Criar conta" : mode === "forgot" ? "Esqueci a senha" : "Entrar";
  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-md px-4 py-16 sm:py-24">
        <Link to="/" className="font-mono text-xs uppercase tracking-[0.2em] text-primary">
          Formulista
        </Link>
        <h1 className="mt-3 font-display text-4xl">{title}</h1>
        <form
          onSubmit={submit}
          className="mt-8 space-y-4 rounded-2xl border-2 border-foreground bg-card p-5 shadow-[6px_6px_0_var(--color-hard-shadow)]"
        >
          <label className="block text-sm font-semibold">
            E-mail
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-lg bg-muted p-3 font-normal outline-hidden focus:ring-2 focus:ring-primary"
            />
          </label>
          {mode !== "forgot" && (
            <label className="block text-sm font-semibold">
              Senha
              <input
                type="password"
                autoComplete={mode === "up" ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-lg bg-muted p-3 font-normal outline-hidden focus:ring-2 focus:ring-primary"
              />
            </label>
          )}
          <button
            disabled={busy}
            className="w-full rounded-lg bg-primary px-5 py-2.5 font-semibold text-primary-foreground disabled:opacity-50"
          >
            {busy
              ? "Aguarde…"
              : mode === "up"
                ? "Criar conta"
                : mode === "forgot"
                  ? "Enviar link"
                  : "Entrar"}
          </button>
          <div aria-live="polite">
            {msg && (
              <p className={`text-sm ${msg.ok ? "text-primary" : "text-destructive"}`}>
                {msg.text}
              </p>
            )}
          </div>
        </form>
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted-foreground">
          {mode !== "in" && (
            <button className="hover:text-primary" onClick={() => setMode("in")}>
              Já tenho conta
            </button>
          )}
          {mode !== "up" && (
            <button className="hover:text-primary" onClick={() => setMode("up")}>
              Criar conta
            </button>
          )}
          {mode !== "forgot" && (
            <button className="hover:text-primary" onClick={() => setMode("forgot")}>
              Esqueci a senha
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
