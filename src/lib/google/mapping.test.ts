import { describe, expect, it } from "vitest";
import { diffStructure, mapForm, mapResponse, shouldRetry } from "./mapping";

describe("google mapping", () => {
  it("maps choice questions with options and ids", () => {
    const m = mapForm({
      info: { title: "T" },
      items: [
        {
          itemId: "i1",
          title: "Cor",
          questionItem: {
            question: {
              questionId: "q1",
              required: true,
              choiceQuestion: { type: "CHECKBOX", options: [{ value: "A" }, { isOther: true }] },
            },
          },
        },
      ],
    });
    expect(m.structure.items[0]).toMatchObject({
      itemId: "i1",
      questionId: "q1",
      type: "checkbox",
      required: true,
      options: ["A", "Outro"],
    });
  });
  it("maps response answers by question id", () => {
    expect(
      mapResponse({
        answers: { q1: { questionId: "q1", textAnswers: { answers: [{ value: "x" }] } } },
      }).answers,
    ).toEqual({ q1: ["x"] });
  });
  it("flags removed questions as affecting data", () => {
    const a = {
      items: [
        {
          itemId: "i1",
          questionId: "q1",
          title: "A",
          type: "short" as const,
          required: false,
          options: [],
        },
      ],
    };
    expect(diffStructure(a, { items: [] }).affectsData).toBe(true);
  });
  it("retries only on 429 and 5xx", () => {
    expect([429, 503, 400, 404].map(shouldRetry)).toEqual([true, true, false, false]);
  });
});
