import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { generateForm } from "../lib/forms.functions";
import {
  LIMITS,
  TYPE_LABELS,
  formSchema,
  normalizeForm,
  type GeneratedForm,
  type Question,
} from "../lib/form-schema";
import { toAppsScript, toPlainText } from "../lib/apps-script";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Formulista — formulários do Google criados por IA" },
      {
        name: "description",
        content: "Descreva o que precisa e a IA monta seu formulário pronto para o Google Forms.",
      },
      { property: "og:title", content: "Formulista — formulários do Google criados por IA" },
      {
        property: "og:description",
        content: "Descreva o que precisa e a IA monta seu formulário pronto para o Google Forms.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const EXAMPLES = [
  "Inscrição para um workshop de fotografia, com nome, e-mail, nível de experiência e dias disponíveis",
  "Pesquisa de satisfação para clientes de uma cafeteria",
  "Formulário de RSVP para um casamento com opção de cardápio",
];

function Index() {
  const [prompt, setPrompt] = useState("");
  const [form, setForm] = useState<GeneratedForm | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [manual, setManual] = useState<string | null>(null);
  const resultRef = useRef<HTMLElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const gen = useServerFn(generateForm);
  const m = useMutation({
    mutationFn: gen,
    onSuccess: (r) => {
      setForm(r.form);
      setManual(null);
      if (r.form) setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    },
    onError: () => setForm(null),
  });

  const len = prompt.trim().length;
  const tooShort = len < LIMITS.prompt.min;
  const submit = () => {
    if (!tooShort && !m.isPending) m.mutate({ data: { prompt } });
  };

  const downloadBackup = () => {
    if (!form) return;
    const blob = new Blob([JSON.stringify(form, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${(form.title || "formulario")
      .trim()
      .replace(/[^a-z0-9-_]+/gi, "-")
      .slice(0, 60)}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const restoreBackup = async (file?: File) => {
    setImportError(null);
    if (!file) return;
    if (file.size > 1_000_000) {
      setImportError("O arquivo é muito grande. Selecione um JSON de até 1 MB.");
      return;
    }
    try {
      const parsed: unknown = JSON.parse(await file.text());
      const result = formSchema.safeParse(parsed);
      if (!result.success) {
        setImportError("Esse arquivo não parece ser um backup válido do Formulista.");
        return;
      }
      setForm(normalizeForm(result.data));
      setPrompt("");
      setManual(null);
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    } catch {
      setImportError("Não foi possível ler o arquivo. Verifique se ele é um JSON válido.");
    } finally {
      if (importRef.current) importRef.current.value = "";
    }
  };

  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setManual(null);
      setCopied(key);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setManual(text);
    }
  };

  const updateQ = (i: number, patch: Partial<Question>) =>
    setForm(
      (f) =>
        f && { ...f, questions: f.questions.map((q, j) => (j === i ? { ...q, ...patch } : q)) },
    );
  const removeQ = (i: number) =>
    setForm((f) => f && { ...f, questions: f.questions.filter((_, j) => j !== i) });
  const addQ = () =>
    setForm((f) =>
      f && f.questions.length < LIMITS.questions
        ? {
            ...f,
            questions: [
              ...f.questions,
              { title: "Nova pergunta", type: "short", required: false, options: [] },
            ],
          }
        : f,
    );
  const moveQ = (i: number, d: -1 | 1) =>
    setForm((f) => {
      if (!f) return f;
      const qs = [...f.questions];
      const a = qs[i];
      const b = qs[i + d];
      if (!a || !b) return f;
      qs[i] = b;
      qs[i + d] = a;
      return { ...f, questions: qs };
    });

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-16">
        <p className="pr-28 font-mono text-xs uppercase tracking-[0.2em] text-primary">
          Formulista
        </p>
        <h1 className="mt-3 max-w-3xl font-display text-4xl leading-[1.08] tracking-tight sm:text-6xl">
          Diga o que quer perguntar. <em className="text-primary">A IA monta o formulário.</em>
        </h1>
        <p className="mt-4 max-w-xl text-muted-foreground">
          Descreva seu formulário em poucas palavras, ajuste as perguntas e leve-o para o Google
          Forms.
        </p>

        <form
          className="mt-9 rounded-3xl border border-border bg-card/90 p-4 shadow-2xl shadow-black/10 backdrop-blur sm:mt-12 sm:p-7"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <label htmlFor="prompt" className="text-sm font-semibold">
            Descreva seu formulário
          </label>
          <textarea
            id="prompt"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={4}
            maxLength={LIMITS.prompt.max}
            aria-describedby="prompt-help"
            placeholder="Ex.: pesquisa de satisfação para alunos de um curso online"
            className="mt-3 w-full resize-y rounded-2xl border border-border bg-muted/70 p-4 leading-6 outline-hidden placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-primary/30"
          />
          <p
            id="prompt-help"
            className="mt-1 flex justify-between gap-2 text-xs text-muted-foreground"
          >
            <span>
              {len > 0 && tooShort
                ? `Escreva pelo menos ${LIMITS.prompt.min} caracteres.`
                : "Quanto mais detalhes, melhor."}
            </span>
            <span>
              {prompt.length}/{LIMITS.prompt.max}
            </span>
          </p>
          <p className="mt-3 text-xs font-semibold text-muted-foreground">
            Ou comece por um exemplo:
          </p>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => setPrompt(ex)}
                className="rounded-full border border-border px-3 py-1 text-left text-xs text-muted-foreground hover:border-primary hover:text-primary"
              >
                {ex.length > 48 ? `${ex.slice(0, 48)}…` : ex}
              </button>
            ))}
          </div>
          <button
            type="submit"
            disabled={m.isPending || tooShort}
            className="mt-5 min-h-12 w-full rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground shadow-lg shadow-primary/15 transition-transform hover:-translate-y-0.5 disabled:opacity-50 sm:w-auto"
          >
            {m.isPending ? "Criando…" : form ? "Gerar novamente" : "Gerar formulário"}
          </button>
          <div aria-live="polite">
            {m.data?.error && <p className="mt-3 text-sm text-destructive">{m.data.error}</p>}
            {m.isError && (
              <p className="mt-3 text-sm text-destructive">Algo deu errado. Tente novamente.</p>
            )}
          </div>
        </form>

        {m.isPending && (
          <div className="mt-12 space-y-3" aria-label="Criando formulário">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-20 animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        )}

        {form && !m.isPending && (
          <section ref={resultRef} className="mt-12 scroll-mt-6">
            <div className="overflow-hidden rounded-2xl border border-border bg-card">
              <div className="h-2 bg-primary" />
              <div className="p-5 sm:p-6">
                <input
                  aria-label="Título do formulário"
                  value={form.title}
                  maxLength={LIMITS.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full bg-transparent font-display text-2xl outline-hidden focus:ring-2 focus:ring-primary sm:text-3xl"
                />
                <textarea
                  aria-label="Descrição do formulário"
                  value={form.description}
                  maxLength={LIMITS.description}
                  rows={2}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="mt-2 w-full resize-none bg-transparent text-muted-foreground outline-hidden focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>
            <ol className="mt-4 space-y-3">
              {form.questions.map((q, i) => (
                <li
                  key={`${i}-${q.title}`}
                  className="rounded-2xl border border-border bg-card p-4 shadow-sm transition-colors hover:border-primary/40 sm:p-5"
                >
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
                    <input
                      aria-label={"Pergunta " + (i + 1)}
                      value={q.title}
                      maxLength={LIMITS.title}
                      onChange={(e) => updateQ(i, { title: e.target.value })}
                      className="min-w-0 w-full rounded-lg bg-transparent px-2 py-1 font-medium outline-hidden focus:bg-muted/60 focus:ring-2 focus:ring-primary"
                    />
                    <select
                      aria-label={"Tipo da pergunta " + (i + 1)}
                      value={q.type}
                      onChange={(e) => {
                        const type = e.target.value as Question["type"];
                        updateQ(i, {
                          type,
                          options: ["multiple", "checkbox", "dropdown"].includes(type)
                            ? q.options.length
                              ? q.options
                              : ["Opção 1", "Opção 2"]
                            : [],
                        });
                      }}
                      className="max-w-40 rounded-lg border border-border bg-muted px-2 py-1 text-xs text-foreground"
                    >
                      {Object.entries(TYPE_LABELS).map(([type, label]) => (
                        <option key={type} value={type}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                  {["multiple", "checkbox", "dropdown"].includes(q.type) && (
                    <div className="mt-4 rounded-xl bg-muted/50 p-3">
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Alternativas
                      </p>
                      <ul className="space-y-2">
                        {q.options.map((o, j) => (
                          <li key={j} className="flex min-w-0 items-center gap-2">
                            <span aria-hidden="true" className="text-muted-foreground">
                              ○
                            </span>
                            <input
                              aria-label={"Alternativa " + (j + 1)}
                              value={o}
                              maxLength={LIMITS.title}
                              onChange={(e) =>
                                updateQ(i, {
                                  options: q.options.map((option, index) =>
                                    index === j ? e.target.value : option,
                                  ),
                                })
                              }
                              className="min-w-0 flex-1 rounded-lg border border-border bg-card px-3 py-2 text-sm"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateQ(i, { options: q.options.filter((_, index) => index !== j) })
                              }
                              aria-label={"Remover alternativa " + (j + 1)}
                              className="rounded-lg px-2 py-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            >
                              ×
                            </button>
                          </li>
                        ))}
                      </ul>
                      <button
                        type="button"
                        disabled={q.options.length >= LIMITS.options}
                        onClick={() =>
                          updateQ(i, { options: [...q.options, "Opção " + (q.options.length + 1)] })
                        }
                        className="mt-3 text-xs font-semibold text-primary hover:underline disabled:opacity-40"
                      >
                        + Adicionar alternativa
                      </button>
                    </div>
                  )}
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={q.required}
                        onChange={(e) => updateQ(i, { required: e.target.checked })}
                      />
                      Obrigatória
                    </label>
                    <button
                      type="button"
                      onClick={() => moveQ(i, -1)}
                      disabled={i === 0}
                      className="hover:text-primary disabled:opacity-40"
                      aria-label={`Subir pergunta ${i + 1}`}
                    >
                      ↑ Subir
                    </button>
                    <button
                      type="button"
                      onClick={() => moveQ(i, 1)}
                      disabled={i === form.questions.length - 1}
                      className="hover:text-primary disabled:opacity-40"
                      aria-label={`Descer pergunta ${i + 1}`}
                    >
                      ↓ Descer
                    </button>
                    <button
                      type="button"
                      onClick={() => removeQ(i)}
                      className="text-destructive hover:underline"
                    >
                      Remover
                    </button>
                  </div>
                </li>
              ))}
            </ol>
            <button
              type="button"
              onClick={addQ}
              disabled={form.questions.length >= LIMITS.questions}
              className="mt-4 w-full rounded-xl border border-dashed border-primary/60 px-4 py-3 text-sm font-semibold text-primary hover:bg-primary/10 disabled:opacity-40"
            >
              + Adicionar pergunta ({form.questions.length}/{LIMITS.questions})
            </button>
            <div className="mt-8 rounded-2xl border-2 border-foreground bg-secondary p-5 sm:p-6">
              <h3 className="font-display text-2xl">Levar para o Google Forms</h3>
              <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
                <li>
                  Clique em <b>Copiar código</b> abaixo.
                </li>
                <li>
                  Abra{" "}
                  <a
                    className="text-primary underline"
                    href="https://script.google.com/home/projects/create"
                    target="_blank"
                    rel="noreferrer"
                  >
                    script.google.com
                  </a>{" "}
                  com sua conta Google.
                </li>
                <li>
                  Apague o que estiver lá, cole o código e clique em <b>Executar</b>.
                </li>
                <li>Autorize o acesso. O formulário aparece no seu Google Drive.</li>
              </ol>
              <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={downloadBackup}
                  className="rounded-lg border border-foreground px-4 py-2 font-semibold"
                >
                  Baixar backup (.json)
                </button>
                <button
                  type="button"
                  onClick={() => importRef.current?.click()}
                  className="rounded-lg border border-foreground px-4 py-2 font-semibold"
                >
                  Restaurar backup
                </button>
                <input
                  ref={importRef}
                  type="file"
                  accept="application/json,.json"
                  aria-label="Selecionar backup JSON"
                  className="hidden"
                  onChange={(e) => void restoreBackup(e.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => copy("script", toAppsScript(form))}
                  className="rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground"
                >
                  {copied === "script" ? "Copiado!" : "Copiar código"}
                </button>
                <button
                  type="button"
                  onClick={() => copy("text", toPlainText(form))}
                  className="rounded-lg border border-foreground px-4 py-2 font-semibold"
                >
                  {copied === "text" ? "Copiado!" : "Copiar como texto"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setForm(null);
                    setPrompt("");
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="rounded-lg px-4 py-2 font-semibold text-muted-foreground hover:text-primary"
                >
                  Novo formulário
                </button>
              </div>
              {importError && (
                <p role="alert" className="mt-3 text-sm text-destructive">
                  {importError}
                </p>
              )}
              {manual && (
                <div className="mt-4">
                  <p className="text-sm">
                    Não foi possível copiar automaticamente. Selecione o texto abaixo e copie:
                  </p>
                  <textarea
                    readOnly
                    aria-label="Conteúdo para copiar"
                    value={manual}
                    rows={8}
                    onFocus={(e) => e.target.select()}
                    className="mt-2 w-full rounded-lg bg-card p-3 font-mono text-xs"
                  />
                </div>
              )}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
