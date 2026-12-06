import { describe, expect, it } from "vitest";
import { toAppsScript } from "./apps-script";

describe("toAppsScript", () => {
  it("escapes quotes and line breaks in titles", () => {
    const code = toAppsScript({ title: 'Diga "oi"\nagora', description: "", questions: [] });
    expect(code).toContain('FormApp.create("Diga \\"oi\\"\\nagora")');
  });
  it("never emits an empty choice list", () => {
    const code = toAppsScript({
      title: "T",
      description: "",
      questions: [{ title: "Q", type: "dropdown", required: true, options: [] }],
    });
    expect(code).not.toContain("setChoiceValues([])");
    expect(code).toContain("addTextItem");
  });
});
