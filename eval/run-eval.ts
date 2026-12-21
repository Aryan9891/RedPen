import fs from "node:fs";
import path from "node:path";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { AiAnalysisResponseSchema } from "../src/lib/schema.ts";
import type { DocumentData } from "../src/lib/types.ts";
import {
  amountsMatchInQuote,
  datesMatchInQuote,
  verifyAnalysisItems,
} from "../src/lib/verify.ts";

interface EvalNotice {
  id: string;
  title: string;
  text: string;
  expectedDeadlines: string[];
  expectedAmounts: string[];
}

function makeEvalDoc(notice: EvalNotice): DocumentData {
  return {
    id: notice.id,
    title: notice.title,
    sourceType: "sample",
    fullText: notice.text,
    pages: [
      {
        pageNumber: 1,
        width: 800,
        height: 1000,
        imageUrl: "",
        text: notice.text,
        words: [],
      },
    ],
  };
}

function runVerificationOfflineBenchmark(dataset: EvalNotice[]) {
  console.log("=== Offline Verification-Layer Benchmark (15 Notices) ===");
  let totalDeadlines = 0;
  let matchedDeadlines = 0;
  let totalAmounts = 0;
  let matchedAmounts = 0;
  const failures: string[] = [];

  for (const notice of dataset) {
    const doc = makeEvalDoc(notice);
    // Simulate normalized AI extractions (ISO dates, stripped commas/currency)
    const simulatedItems = [
      ...notice.expectedDeadlines.map((d) => ({
        category: "deadline" as const,
        explanation: `Deadline: ${d}`,
        date: d,
        amount: null,
        quote: notice.text,
      })),
      ...notice.expectedAmounts.map((a) => ({
        category: "money" as const,
        explanation: `Amount: ${a}`,
        date: null,
        amount: a,
        quote: notice.text,
      })),
    ];

    const verified = verifyAnalysisItems(simulatedItems, doc);

    for (const d of notice.expectedDeadlines) {
      totalDeadlines++;
      const ok = verified.some(
        (v) => v.verified && v.date && datesMatchInQuote(d, v.quote)
      );
      if (ok) matchedDeadlines++;
      else failures.push(`${notice.id}: missed deadline "${d}"`);
    }

    for (const a of notice.expectedAmounts) {
      totalAmounts++;
      const ok = verified.some(
        (v) => v.verified && v.amount && amountsMatchInQuote(a, v.quote)
      );
      if (ok) matchedAmounts++;
      else failures.push(`${notice.id}: missed amount "${a}"`);
    }
  }

  console.log(
    `Deadlines verified: ${matchedDeadlines}/${totalDeadlines} (${(
      (matchedDeadlines / totalDeadlines) *
      100
    ).toFixed(1)}%)`
  );
  console.log(
    `Amounts verified:   ${matchedAmounts}/${totalAmounts} (${(
      (matchedAmounts / totalAmounts) *
      100
    ).toFixed(1)}%)`
  );
  if (failures.length > 0) {
    console.log("Failures:", failures);
  }
}

async function runLiveGeminiBenchmark(dataset: EvalNotice[], apiKey: string) {
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  console.log(`\n=== Live Gemini Benchmark (${model}, 15 Notices) ===`);
  const ai = new GoogleGenAI({ apiKey });

  let totalDeadlines = 0;
  let matchedDeadlines = 0;
  let totalAmounts = 0;
  let matchedAmounts = 0;
  const failures: string[] = [];

  for (const notice of dataset) {
    const doc = makeEvalDoc(notice);
    let responseText: string | undefined;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `Extract deadlines, fees/amounts, and required actions as strict JSON with exact verbatim quotes.\n\nNOTICE TEXT:\n"""\n${notice.text}\n"""`,
                },
              ],
            },
          ],
          config: {
            responseMimeType: "application/json",
            responseJsonSchema: z.toJSONSchema(AiAnalysisResponseSchema),
          },
        });
        responseText = response.text;
        break;
      } catch (err) {
        const status =
          typeof err === "object" && err !== null && "status" in err
            ? Number((err as { status: unknown }).status)
            : 0;
        if (status === 503 && attempt < 2) {
          await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
          continue;
        }
        failures.push(`${notice.id}: API error (${status || "unknown"})`);
        break;
      }
    }

    if (!responseText) {
      totalDeadlines += notice.expectedDeadlines.length;
      totalAmounts += notice.expectedAmounts.length;
      continue;
    }

    const parsed = AiAnalysisResponseSchema.safeParse(
      JSON.parse(responseText)
    );
    if (!parsed.success) {
      failures.push(`${notice.id}: Gemini returned invalid schema`);
      totalDeadlines += notice.expectedDeadlines.length;
      totalAmounts += notice.expectedAmounts.length;
      continue;
    }

    const verified = verifyAnalysisItems(parsed.data.items, doc);

    for (const d of notice.expectedDeadlines) {
      totalDeadlines++;
      const ok = verified.some(
        (v) => v.verified && v.date && datesMatchInQuote(d, v.quote)
      );
      if (ok) matchedDeadlines++;
      else failures.push(`${notice.id}: missed deadline "${d}"`);
    }

    for (const a of notice.expectedAmounts) {
      totalAmounts++;
      const ok = verified.some(
        (v) => v.verified && v.amount && amountsMatchInQuote(a, v.quote)
      );
      if (ok) matchedAmounts++;
      else failures.push(`${notice.id}: missed amount "${a}"`);
    }
  }

  console.log(
    `Deadlines accuracy: ${matchedDeadlines}/${totalDeadlines} (${(
      (matchedDeadlines / totalDeadlines) *
      100
    ).toFixed(1)}%)`
  );
  console.log(
    `Amounts accuracy:   ${matchedAmounts}/${totalAmounts} (${(
      (matchedAmounts / totalAmounts) *
      100
    ).toFixed(1)}%)`
  );
  if (failures.length > 0) {
    console.log("Failures:");
    for (const f of failures) console.log(`  - ${f}`);
  }
}

async function main() {
  const datasetPath = path.resolve(process.cwd(), "eval/dataset.json");
  const dataset = JSON.parse(
    fs.readFileSync(datasetPath, "utf8")
  ) as EvalNotice[];

  runVerificationOfflineBenchmark(dataset);

  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey && apiKey !== "your_gemini_api_key_here") {
    await runLiveGeminiBenchmark(dataset, apiKey);
  } else {
    console.log(
      "\nSkipping live Gemini benchmark (set GEMINI_API_KEY to run live model evaluation)."
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
