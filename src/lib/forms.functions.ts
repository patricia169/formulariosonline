import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { streamResponse } from "@lovable.dev/ai-gateway";
import { getRequestIP } from "@tanstack/react-start/server";
import {
  formSchema,
  normalizeForm,
  LIMITS,
  QUESTION_TYPES,
  type GeneratedForm,
} from "./form-schema";

// Best-effort per-instance limit; Workers are stateless, so this only slows bursts.
const hits = new Map<string, number[]>();
function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > 6;
}

const jsonSchema = {
  type: "object",
  additionalProperties: false,
  required: ["title", "description", "questions"],
  properties: {
    title: { type: "string" },
    description: { type: "string" },
    questions: {
      type: "array",
      maxItems: LIMITS.questions,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "type", "required", "options"],
        properties: {
          title: { type: "string" },
          type: { type: "string", enum: [...QUESTION_TYPES] },
          required: { type: "boolean" },
          options: { type: "array", maxItems: LIMITS.options, items: { type: "string" } },
        },
      },
    },
  },
};

export const generateForm = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ prompt: z.string().trim().min(LIMITS.prompt.min).max(LIMITS.prompt.max) }).parse(d),
  )
  .handler(async ({ data }): Promise<{ form: GeneratedForm | null; error: string | null }> => {
    const ip = getRequestIP({ xForwardedFor: true }) ?? "unknown";
    if (rateLimited(ip)) {
      return { form: null, error: "Muitos pedidos seguidos. Espere um minuto e tente de novo." };
    }
    try {
      const stream = await streamResponse({
        model: "openai/gpt-6-astra",
        instructions:
          "Você cria formulários no estilo Google Forms. Escreva no idioma do pedido. Gere de 5 a 12 perguntas claras. Para múltipla escolha, caixas de seleção e lista suspensa, dê de 3 a 6 opções; para os demais tipos, options deve ser uma lista vazia.",
        input: data.prompt,
        text: {
          format: { type: "json_schema", name: "formulario", schema: jsonSchema, strict: true },
        },
      });
      let text = "";
      for await (const ev of stream) {
        if (ev.type === "response.output_text.delta") text += ev.delta;
      }
      return { form: normalizeForm(formSchema.parse(JSON.parse(text))), error: null };
    } catch (e) {
      console.error("generateForm failed", e);
      return {
        form: null,
        error: "Não foi possível gerar o formulário agora. Tente novamente em instantes.",
      };
    }
  });
