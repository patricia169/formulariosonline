import { describe, expect, it } from "vitest";
import { normalizeForm } from "./form-schema";

const base = { title: "T", description: "", questions: [] };

describe("normalizeForm", () => {
  it("turns a choice question without options into a short answer", () => {
    const f = normalizeForm({
      ...base,
      questions: [{ title: "Cor?", type: "multiple", required: true, options: [" ", ""] }],
    });
    expect(f.questions[0]?.type).toBe("short");
    expect(f.questions[0]?.options).toEqual([]);
  });
  it("removes duplicate and empty options", () => {
    const f = normalizeForm({
      ...base,
      questions: [{ title: "Q", type: "checkbox", required: false, options: ["A", "A ", "", "B"] }],
    });
    expect(f.questions[0]?.options).toEqual(["A", "B"]);
  });
  it("drops questions without a title and caps at 15", () => {
    const qs = Array.from({ length: 20 }, (_, i) => ({
      title: i === 0 ? "  " : `Q${i}`,
      type: "short" as const,
      required: false,
      options: [],
    }));
    const f = normalizeForm({ ...base, questions: qs });
    expect(f.questions).toHaveLength(15);
    expect(f.questions[0]?.title).toBe("Q1");
  });
  it("gives an untitled form a default title", () => {
    expect(normalizeForm({ ...base, title: " " }).title).toBe("Formulário sem título");
  });
});
