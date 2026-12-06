import { normalizeForm, type GeneratedForm } from "./form-schema";

const s = (v: string) => JSON.stringify(v);

/** Builds a Google Apps Script that recreates the form in the user's own Google account. */
export function toAppsScript(input: GeneratedForm): string {
  const form = normalizeForm(input);
  const lines = [
    "function criarFormulario() {",
    `  var form = FormApp.create(${s(form.title)});`,
    `  form.setDescription(${s(form.description)});`,
  ];
  for (const q of form.questions) {
    const req = `.setRequired(${q.required})`;
    const opts = JSON.stringify(q.options);
    switch (q.type) {
      case "short":
        lines.push(`  form.addTextItem().setTitle(${s(q.title)})${req};`);
        break;
      case "paragraph":
        lines.push(`  form.addParagraphTextItem().setTitle(${s(q.title)})${req};`);
        break;
      case "multiple":
        lines.push(
          `  form.addMultipleChoiceItem().setTitle(${s(q.title)}).setChoiceValues(${opts})${req};`,
        );
        break;
      case "checkbox":
        lines.push(
          `  form.addCheckboxItem().setTitle(${s(q.title)}).setChoiceValues(${opts})${req};`,
        );
        break;
      case "dropdown":
        lines.push(`  form.addListItem().setTitle(${s(q.title)}).setChoiceValues(${opts})${req};`);
        break;
      case "scale":
        lines.push(`  form.addScaleItem().setTitle(${s(q.title)}).setBounds(1, 5)${req};`);
        break;
      case "date":
        lines.push(`  form.addDateItem().setTitle(${s(q.title)})${req};`);
        break;
    }
  }
  lines.push(
    '  Logger.log("Editar: " + form.getEditUrl());',
    '  Logger.log("Responder: " + form.getPublishedUrl());',
    "}",
  );
  return lines.join("\n");
}

export function toPlainText(input: GeneratedForm): string {
  const form = normalizeForm(input);
  const out = [form.title, form.description, ""];
  form.questions.forEach((q, i) => {
    out.push(`${i + 1}. ${q.title}${q.required ? " *" : ""}`);
    q.options.forEach((o) => out.push(`   - ${o}`));
  });
  return out.join("\n");
}
