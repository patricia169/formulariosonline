import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import {
  applyStructureUpdate,
  disconnectGoogle,
  getIntegrationState,
  importGoogleForm,
  listGoogleForms,
  previewStructureUpdate,
  removeLink,
  setAutoSync,
  startGoogleConnect,
  syncNow,
} from "@/lib/google.functions";
import type { StructureDiff } from "@/lib/google/mapping";

export const Route = createFileRoute("/integracoes/google-forms")({
  head: () => ({
    meta: [
      { title: "Integrações: Google Forms — Formulista" },
      {
        name: "description",
        content: "Conecte sua conta Google, importe formulários e sincronize respostas.",
      },
      { property: "og:title", content: "Integrações: Google Forms — Formulista" },
      {
        property: "og:description",
        content: "Conecte sua conta Google, importe formulários e sincronize respostas.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

const btn = "rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50";
const fmt = (d: string | null) => (d ? new Date(d).toLocaleString("pt-BR") : "nunca");

function Page() {
  const { user, loading } = useAuth();
  if (loading)
    return (
      <Shell>
        <div className="h-24 animate-pulse rounded-xl bg-muted" />
      </Shell>
    );
  if (!user)
    return (
      <Shell>
        <p className="text-muted-foreground">Entre na sua conta para conectar o Google Forms.</p>
        <Link
          to="/entrar"
          search={{ next: "/integracoes/google-forms" }}
          className={`${btn} mt-4 inline-block bg-primary text-primary-foreground`}
        >
          Entrar
        </Link>
      </Shell>
    );
  return (
    <Shell>
      <Integration />
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-5 sm:py-16">
        <Link to="/" className="pr-28 font-mono text-xs uppercase tracking-[0.2em] text-primary">
          Formulista
        </Link>
        <p className="mt-6 text-sm text-muted-foreground">Integrações</p>
        <h1 className="font-display text-3xl sm:text-5xl">Google Forms</h1>
        <div className="mt-8">{children}</div>
      </div>
    </main>
  );
}

function Integration() {
  const qc = useQueryClient();
  const getState = useServerFn(getIntegrationState);
  const state = useQuery({ queryKey: ["gstate"], queryFn: () => getState() });
  const refresh = () => qc.invalidateQueries({ queryKey: ["gstate"] });
  const start = useServerFn(startGoogleConnect);
  const disc = useServerFn(disconnectGoogle);
  const list = useServerFn(listGoogleForms);
  const imp = useServerFn(importGoogleForm);
  const sync = useServerFn(syncNow);
  const auto = useServerFn(setAutoSync);
  const rm = useServerFn(removeLink);
  const prev = useServerFn(previewStructureUpdate);
  const apply = useServerFn(applyStructureUpdate);
  const [err, setErr] = useState<string | null>(null);
  const [diff, setDiff] = useState<{ linkId: string; d: StructureDiff } | null>(null);
  const forms = useMutation({ mutationFn: () => list() });

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (
        e.origin === window.location.origin &&
        typeof e.data?.type === "string" &&
        e.data.type.startsWith("formulistaGoogle")
      )
        refresh();
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  });

  const connect = async () => {
    const popup = window.open("", "google-oauth", "width=520,height=680");
    const r = await start();
    if (!r.url) {
      popup?.close();
      return setErr(r.error);
    }
    if (popup) popup.location.href = r.url;
    else window.location.href = r.url;
  };
  const run = async (fn: () => Promise<{ error?: string | null } | unknown>) => {
    setErr(null);
    const r = (await fn()) as { error?: string | null };
    if (r?.error) setErr(r.error);
    refresh();
  };

  const s = state.data;
  if (!s) return <div className="h-24 animate-pulse rounded-xl bg-muted" />;
  const expired = s.connection && s.connection.status !== "active";

  return (
    <div className="space-y-6">
      {!s.configured && (
        <p className="rounded-xl border-2 border-foreground bg-secondary p-4 text-sm">
          A conexão com o Google ainda não foi configurada pelo dono do site. Os botões ficarão
          disponíveis assim que isso for feito.
        </p>
      )}
      <section className="rounded-2xl border-2 border-foreground bg-card p-5 shadow-[6px_6px_0_var(--color-hard-shadow)]">
        <h2 className="font-display text-2xl">Conta Google</h2>
        {s.connection ? (
          <p className="mt-2 text-sm">
            {expired ? (
              <span className="text-destructive">
                Permissão expirada ou revogada. Conecte de novo.
              </span>
            ) : (
              <>
                Conectado como <b>{s.connection.email ?? "conta Google"}</b>
              </>
            )}
          </p>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            Você vai autorizar só leitura dos seus formulários e respostas.
          </p>
        )}
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          {(!s.connection || expired) && (
            <button
              disabled={!s.configured}
              onClick={connect}
              className={`${btn} bg-primary text-primary-foreground`}
            >
              Conectar Google
            </button>
          )}
          {s.connection && !expired && (
            <button
              onClick={() => forms.mutate()}
              className={`${btn} bg-primary text-primary-foreground`}
            >
              {forms.isPending ? "Carregando…" : "Escolher formulários"}
            </button>
          )}
          {s.connection && (
            <button onClick={() => run(() => disc())} className={`${btn} border border-foreground`}>
              Desconectar
            </button>
          )}
          <button
            onClick={() => supabase.auth.signOut()}
            className={`${btn} text-muted-foreground hover:text-primary`}
          >
            Sair da conta
          </button>
        </div>
        {forms.data?.error && <p className="mt-3 text-sm text-destructive">{forms.data.error}</p>}
        {forms.data?.forms && forms.data.forms.length > 0 && (
          <ul className="mt-4 max-h-72 space-y-2 overflow-auto">
            {forms.data.forms.map((f) => (
              <li
                key={f.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg bg-muted p-3"
              >
                <span className="min-w-0 truncate text-sm">{f.name}</span>
                <button
                  onClick={() => run(() => imp({ data: { formId: f.id } }))}
                  className={`${btn} shrink-0 bg-primary text-primary-foreground`}
                >
                  Importar
                </button>
              </li>
            ))}
          </ul>
        )}
        {forms.data && forms.data.forms.length === 0 && !forms.data.error && (
          <p className="mt-3 text-sm text-muted-foreground">
            Nenhum formulário encontrado nesta conta.
          </p>
        )}
      </section>

      <div aria-live="polite">{err && <p className="text-sm text-destructive">{err}</p>}</div>

      <section>
        <h2 className="font-display text-2xl">Formulários vinculados</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Respostas novas são buscadas automaticamente a cada {s.intervalMinutes} minutos (não é em
          tempo real). Use "Sincronizar agora" para buscar na hora.
        </p>
        {s.links.length === 0 && (
          <p className="mt-3 text-sm text-muted-foreground">Nenhum formulário importado ainda.</p>
        )}
        <ul className="mt-4 space-y-3">
          {s.links.map((l) => (
            <li key={l.id} className="rounded-xl border border-border bg-card p-4">
              <p className="font-medium">{l.title}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {l.response_count} respostas · última sincronização: {fmt(l.last_synced_at)}
              </p>
              {l.last_error && <p className="mt-1 text-xs text-destructive">{l.last_error}</p>}
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                <button
                  onClick={() => run(() => sync({ data: { linkId: l.id } }))}
                  className={`${btn} bg-primary text-primary-foreground`}
                >
                  Sincronizar agora
                </button>
                <label className="flex items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    checked={l.auto_sync}
                    onChange={(e) =>
                      run(() => auto({ data: { linkId: l.id, enabled: e.target.checked } }))
                    }
                  />
                  Sincronização automática {l.auto_sync ? "ligada" : "desligada"}
                </label>
                <button
                  onClick={async () => {
                    const r = await prev({ data: { linkId: l.id } });
                    if (r.diff) setDiff({ linkId: l.id, d: r.diff });
                    else setErr(r.error);
                  }}
                  className="text-xs hover:text-primary"
                >
                  Verificar mudanças no original
                </button>
                <button
                  onClick={() => run(() => rm({ data: { linkId: l.id } }))}
                  className="text-xs text-destructive hover:underline"
                >
                  Remover vínculo
                </button>
              </div>
              {diff?.linkId === l.id && (
                <div className="mt-3 rounded-lg bg-muted p-3 text-sm">
                  {diff.d.added.length + diff.d.removed.length + diff.d.changed.length === 0 ? (
                    <p>A estrutura está igual à do Google.</p>
                  ) : (
                    <>
                      <p>
                        {diff.d.added.length} novas · {diff.d.removed.length} removidas ·{" "}
                        {diff.d.changed.length} alteradas
                      </p>
                      {diff.d.affectsData && (
                        <p className="mt-1 text-destructive">
                          Atenção: perguntas removidas ou com opções/tipo alterados podem deixar
                          respostas antigas sem pergunta correspondente. As respostas não são
                          apagadas.
                        </p>
                      )}
                      <button
                        onClick={() =>
                          run(async () => {
                            await apply({ data: { linkId: l.id } });
                            setDiff(null);
                          })
                        }
                        className={`${btn} mt-2 bg-primary text-primary-foreground`}
                      >
                        Aplicar mudanças
                      </button>
                    </>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="font-display text-2xl">Histórico</h2>
        <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
          {s.runs.length === 0 && <li>Nenhuma execução ainda.</li>}
          {s.runs.map((r) => (
            <li key={r.id}>
              {fmt(r.started_at)} ·{" "}
              {r.trigger === "auto"
                ? "automática"
                : r.trigger === "import"
                  ? "importação"
                  : "manual"}{" "}
              ·{" "}
              {r.status === "success" ? (
                `${r.imported_count} novas`
              ) : (
                <span className="text-destructive">{r.message}</span>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
