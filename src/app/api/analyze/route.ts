import { GoogleGenAI } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/rateLimit";
import {
  AiAnalysisResponseSchema,
  AnalyzeRequestSchema,
} from "@/lib/schema";

const SYSTEM_PROMPT = `You extract actionable obligations from official notices (deadlines, fees/penalties/grants, required actions, and required papers).
Rules:
1. Return ONLY items explicitly stated in the notice text. Never invent dates, amounts, or quotes.
2. For each item, "quote" MUST be an exact verbatim substring copied from the notice text.
3. Categorize each item as:
   - "deadline": due dates, last dates, registration windows, or time limits.
   - "money": fees, late fines, penalties, taxes, or scholarship/grant amounts.
   - "action": required steps to take, offices/portals to visit, or required documents/papers to submit.
4. Keep "explanation" concise and plain-language (1-2 short sentences in English) and "explanationHi" as the same plain-language explanation in simple Hindi (Devanagari).
5. Set "date" to the date string if a date is in the quote, otherwise null.
6. Set "amount" to the fee/penalty/percentage string if an amount is in the quote, otherwise null.`;

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return req.headers.get("x-real-ip") ?? "unknown";
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Server is missing GEMINI_API_KEY configuration." },
      { status: 500 }
    );
  }

  const ip = getClientIp(req);
  const rate = checkRateLimit(ip);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Rate limit reached. Please wait ${rate.retryAfterSec}s before analyzing another notice.`,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rate.retryAfterSec ?? 60),
        },
      }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsedReq = AnalyzeRequestSchema.safeParse(body);
  if (!parsedReq.success) {
    const firstIssue = parsedReq.error.issues[0]?.message ?? "Invalid input.";
    const status = firstIssue.includes("exceeds") ? 413 : 400;
    return NextResponse.json({ error: firstIssue }, { status });
  }

  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

  try {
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
                  text: `${SYSTEM_PROMPT}\n\nNOTICE TEXT:\n"""\n${parsedReq.data.text}\n"""`,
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
      return NextResponse.json(
        { error: "Gemini returned an empty response." },
        { status: 502 }
      );
    }

    const rawJson = JSON.parse(response.text);
    const validated = AiAnalysisResponseSchema.safeParse(rawJson);
    if (!validated.success) {
      return NextResponse.json(
        { error: "Gemini output did not match the expected schema." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      items: validated.data.items,
      model,
    });
  } catch (err) {
    console.error("Gemini analyze error:", err);
    return NextResponse.json(
      { error: "Failed to analyze notice with Gemini. Please try again." },
      { status: 502 }
    );
  }
}
