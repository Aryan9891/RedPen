import { z } from "zod";

export const NoticeItemSchema = z.object({
  category: z
    .enum(["deadline", "money", "action"])
    .describe(
      "deadline = due dates/timeframes; money = fees, fines, penalties, grants; action = required steps or required documents/papers"
    ),
  explanation: z
    .string()
    .min(1)
    .max(300)
    .describe("Short, plain-language explanation for a student or citizen."),
  explanationHi: z
    .string()
    .min(1)
    .max(400)
    .optional()
    .describe("Short, plain-language explanation in simple Hindi (Devanagari)."),
  date: z
    .string()
    .nullable()
    .describe(
      "Exact date or deadline string if mentioned in the quote, otherwise null."
    ),
  amount: z
    .string()
    .nullable()
    .describe(
      "Exact fee, penalty, or monetary/percentage amount if mentioned in the quote, otherwise null."
    ),
  quote: z
    .string()
    .min(1)
    .describe(
      "Exact verbatim substring copied from the notice text that proves this item."
    ),
});

export const AiAnalysisResponseSchema = z.object({
  items: z.array(NoticeItemSchema).max(25),
});

export type NoticeItemInput = z.infer<typeof NoticeItemSchema>;
export type AiAnalysisResponse = z.infer<typeof AiAnalysisResponseSchema>;

export const MAX_ANALYZE_TEXT_CHARS = 25000;

export const AnalyzeRequestSchema = z.object({
  text: z
    .string()
    .trim()
    .min(10, "Notice text is too short to analyze.")
    .max(
      MAX_ANALYZE_TEXT_CHARS,
      `Notice text exceeds ${MAX_ANALYZE_TEXT_CHARS} characters.`
    ),
});
