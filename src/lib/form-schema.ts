import { z } from "zod";

export const QUESTION_TYPES = [
  "short",
  "paragraph",
  "multiple",
  "checkbox",
  "dropdown",
  "scale",
  "date",
] as const;
export const CHOICE_TYPES = ["multiple", "checkbox", "dropdown"] as const;

export const LIMITS = {
  questions: 15,
  options: 10,
  title: 300,
  description: 1000,
  prompt: { min: 5, max: 2000 },
};

export const questionSchema = z.object({
  title: z.string().max(LIMITS.title),
  type: z.enum(QUESTION_TYPES),
  required: z.boolean(),
  options: z.array(z.string().max(LIMITS.title)),
});

export const formSchema = z.object({
  title: z.string().max(LIMITS.title),
  description: z.string().max(LIMITS.description),
  questions: z.array(questionSchema),
});

export type GeneratedForm = z.infer<typeof formSchema>;
export type Question = z.infer<typeof questionSchema>;

const isChoice = (t: Question["type"]) => (CHOICE_TYPES as readonly string[]).includes(t);

/** Cleans a form so it always exports to Google Forms without errors. */
export function normalizeForm(form: GeneratedForm): GeneratedForm {
  const questions = form.questions
    .map((q) => {
      const title = q.title.trim();
      if (!title) return null;
      const options = isChoice(q.type)
        ? [...new Set(q.options.map((o) => o.trim()).filter(Boolean))].slice(0, LIMITS.options)
        : [];
      const type = isChoice(q.type) && options.length === 0 ? "short" : q.type;
      return { ...q, title, type, options };
    })
    .filter((q): q is Question => q !== null)
    .slice(0, LIMITS.questions);
  return {
    title: form.title.trim() || "Formulário sem título",
    description: form.description.trim(),
    questions,
  };
}

export const TYPE_LABELS: Record<Question["type"], string> = {
  short: "Resposta curta",
  paragraph: "Parágrafo",
  multiple: "Múltipla escolha",
  checkbox: "Caixas de seleção",
  dropdown: "Lista suspensa",
  scale: "Escala linear (1 a 5)",
  date: "Data",
};
