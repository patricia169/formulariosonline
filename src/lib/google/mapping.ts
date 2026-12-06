// Pure mapping between Google Forms API shapes and Formulista's stored shapes (client-safe, tested).

export type ImportedItem = {
  itemId: string;
  questionId: string | null;
  title: string;
  type:
    | "short"
    | "paragraph"
    | "multiple"
    | "checkbox"
    | "dropdown"
    | "scale"
    | "date"
    | "time"
    | "file"
    | "rating"
    | "grid"
    | "section";
  required: boolean;
  options: string[];
};
export type ImportedStructure = { items: ImportedItem[] };

type GQuestion = {
  questionId?: string;
  required?: boolean;
  textQuestion?: { paragraph?: boolean };
  choiceQuestion?: { type?: string; options?: { value?: string; isOther?: boolean }[] };
  scaleQuestion?: { low?: number; high?: number };
  dateQuestion?: object;
  timeQuestion?: object;
  fileUploadQuestion?: object;
  ratingQuestion?: object;
};
export type GItem = {
  itemId?: string;
  title?: string;
  questionItem?: { question?: GQuestion };
  questionGroupItem?: {
    questions?: GQuestion[];
    rows?: { questions?: GQuestion[] };
    grid?: { columns?: { options?: { value?: string }[] } };
  };
  pageBreakItem?: object;
};
export type GForm = {
  formId?: string;
  revisionId?: string;
  info?: { title?: string; documentTitle?: string; description?: string };
  items?: GItem[];
};

function mapQuestion(q: GQuestion): Pick<ImportedItem, "type" | "options"> {
  if (q.textQuestion)
    return { type: q.textQuestion.paragraph ? "paragraph" : "short", options: [] };
  if (q.choiceQuestion) {
    const options = (q.choiceQuestion.options ?? [])
      .map((o) => (o.isOther ? "Outro" : (o.value ?? "")))
      .filter(Boolean);
    const t = q.choiceQuestion.type;
    return {
      type: t === "CHECKBOX" ? "checkbox" : t === "DROP_DOWN" ? "dropdown" : "multiple",
      options,
    };
  }
  if (q.scaleQuestion) {
    const lo = q.scaleQuestion.low ?? 1;
    const hi = q.scaleQuestion.high ?? 5;
    return { type: "scale", options: [`${lo}`, `${hi}`] };
  }
  if (q.dateQuestion) return { type: "date", options: [] };
  if (q.timeQuestion) return { type: "time", options: [] };
  if (q.fileUploadQuestion) return { type: "file", options: [] };
  if (q.ratingQuestion) return { type: "rating", options: [] };
  return { type: "short", options: [] };
}

export function mapForm(form: GForm): {
  title: string;
  description: string;
  structure: ImportedStructure;
} {
  const items: ImportedItem[] = [];
  for (const it of form.items ?? []) {
    const base = { itemId: it.itemId ?? "", title: it.title ?? "" };
    const q = it.questionItem?.question;
    if (q) {
      items.push({
        ...base,
        questionId: q.questionId ?? null,
        required: !!q.required,
        ...mapQuestion(q),
      });
    } else if (it.questionGroupItem) {
      const cols = (it.questionGroupItem.grid?.columns?.options ?? [])
        .map((o) => o.value ?? "")
        .filter(Boolean);
      items.push({ ...base, questionId: null, required: false, type: "grid", options: cols });
    } else if (it.pageBreakItem) {
      items.push({ ...base, questionId: null, required: false, type: "section", options: [] });
    }
  }
  return {
    title: form.info?.title || form.info?.documentTitle || "Formulário sem título",
    description: form.info?.description ?? "",
    structure: { items },
  };
}

type GAnswer = {
  questionId?: string;
  textAnswers?: { answers?: { value?: string }[] };
  fileUploadAnswers?: { answers?: { fileName?: string }[] };
};
export type GResponse = {
  responseId?: string;
  createTime?: string;
  lastSubmittedTime?: string;
  respondentEmail?: string;
  answers?: Record<string, GAnswer>;
};

export function mapResponse(r: GResponse): { answers: Record<string, string[]> } {
  const answers: Record<string, string[]> = {};
  for (const [qid, a] of Object.entries(r.answers ?? {})) {
    const text = (a.textAnswers?.answers ?? []).map((x) => x.value ?? "");
    const files = (a.fileUploadAnswers?.answers ?? []).map((x) => x.fileName ?? "arquivo");
    answers[a.questionId ?? qid] = [...text, ...files];
  }
  return { answers };
}

export type StructureDiff = {
  added: ImportedItem[];
  removed: ImportedItem[];
  changed: { before: ImportedItem; after: ImportedItem }[];
  affectsData: boolean;
};

export function diffStructure(before: ImportedStructure, after: ImportedStructure): StructureDiff {
  const prev = new Map(before.items.map((i) => [i.itemId, i]));
  const next = new Map(after.items.map((i) => [i.itemId, i]));
  const added = after.items.filter((i) => !prev.has(i.itemId));
  const removed = before.items.filter((i) => !next.has(i.itemId));
  const changed: StructureDiff["changed"] = [];
  for (const a of after.items) {
    const b = prev.get(a.itemId);
    if (
      b &&
      (b.title !== a.title ||
        b.type !== a.type ||
        b.required !== a.required ||
        b.options.join("\u0000") !== a.options.join("\u0000"))
    ) {
      changed.push({ before: b, after: a });
    }
  }
  const affectsData =
    removed.some((i) => i.questionId) ||
    changed.some(
      (c) =>
        c.before.type !== c.after.type ||
        c.before.options.some((o) => !c.after.options.includes(o)),
    );
  return { added, removed, changed, affectsData };
}

/** Retry policy: retry on 429 and 5xx with exponential backoff. */
export function shouldRetry(status: number): boolean {
  return status === 429 || status >= 500;
}
export function backoffMs(attempt: number): number {
  return Math.min(8000, 500 * 2 ** attempt);
}
