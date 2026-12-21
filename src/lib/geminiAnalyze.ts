import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import {
  AiAnalysisResponseSchema,
  type NoticeItemInput,
} from "./schema.ts";

export const ANALYZE_SYSTEM_PROMPT = `You extract actionable obligations from official notices (deadlines, fees/penalties/grants, required actions, and required papers).
Rules:
1. Return ONLY items explicitly stated in the notice text. Never invent dates, amounts, or quotes.
2. For each item, "quote" MUST be the full sentence containing the item, copied verbatim from the notice text, so that it includes every date and number used in your explanation.
3. Categorize each item as:
   - "deadline": due dates, last dates, registration windows, or time limits.
   - "money": fees, late fines, penalties, taxes, or scholarship/grant amounts.
   - "action": required steps to take, offices/portals to visit, or required documents/papers to submit.
4. Keep "explanation" concise and plain-language (1-2 short sentences in English) and "explanationHi" as the same plain-language explanation in simple Hindi (Devanagari). Neither explanation may mention any date or number that is not present inside "quote".
5. Set "date" to the date string if a date is in the quote, otherwise null.
6. Set "amount" to the fee/penalty/percentage string if an amount is in the quote, otherwise null.`;

export async function callGeminiAnalyze(
  text: string,
  apiKey: string,
  model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite"
): Promise<{ items: NoticeItemInput[]; model: string }> {
  const ai = new GoogleGenAI({ apiKey });
  let response: Awaited<ReturnType<typeof ai.models.generateContent>> | null =
    null;
  let lastError: unknown = null;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      response = await ai.models.generateContent({
        model,
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `${ANALYZE_SYSTEM_PROMPT}\n\nNOTICE TEXT:\n"""\n${text}\n"""`,
              },
            ],
          },
        ],
        config: {
          responseMimeType: "application/json",
          responseJsonSchema: z.toJSONSchema(AiAnalysisResponseSchema),
        },
      });
      break;
    } catch (err) {
      lastError = err;
      const status =
        typeof err === "object" && err !== null && "status" in err
          ? Number((err as { status: unknown }).status)
          : 0;
      if (status === 503 && attempt < 2) {
        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }

  if (!response) {
    throw lastError ?? new Error("Gemini request failed.");
  }

  if (!response.text) {
    throw new Error("Gemini returned an empty response.");
  }

  const rawJson = JSON.parse(response.text);
  const validated = AiAnalysisResponseSchema.safeParse(rawJson);
  if (!validated.success) {
    throw new Error("Gemini output did not match the expected schema.");
  }

  return { items: validated.data.items, model };
}
