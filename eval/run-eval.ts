import fs from "node:fs";
import path from "node:path";
import { callGeminiAnalyze } from "../src/lib/geminiAnalyze.ts";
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
  console.log(`\n=== Live Gemini Benchmark (${model}, ${dataset.length} Notices) ===`);

  let expectedDeadlinesTotal = 0;
  let recalledDeadlines = 0;
  let predictedDeadlinesTotal = 0;
  let preciseDeadlines = 0;

  let expectedAmountsTotal = 0;
  let recalledAmounts = 0;
  let predictedAmountsTotal = 0;
  let preciseAmounts = 0;

  let totalReturnedItems = 0;
  let unverifiedItems = 0;

  const failures: string[] = [];

  for (const notice of dataset) {
    const doc = makeEvalDoc(notice);
    let aiItems;
    try {
      const res = await callGeminiAnalyze(notice.text, apiKey, model);
      aiItems = res.items;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      failures.push(`${notice.id}: API error (${msg})`);
      expectedDeadlinesTotal += notice.expectedDeadlines.length;
      expectedAmountsTotal += notice.expectedAmounts.length;
      continue;
    }

    const verified = verifyAnalysisItems(aiItems, doc);
    totalReturnedItems += verified.length;
    unverifiedItems += verified.filter((v) => !v.verified).length;

    const verifiedDates = verified
      .filter((v) => v.verified && v.date)
      .map((v) => v.date as string);
    const verifiedAmounts = verified
      .filter((v) => v.verified && v.amount)
      .map((v) => v.amount as string);

    // Recall: how many expected deadlines were returned in v.date
    for (const expDate of notice.expectedDeadlines) {
      expectedDeadlinesTotal++;
      if (verifiedDates.some((vd) => datesMatchInQuote(expDate, vd))) {
        recalledDeadlines++;
      } else {
        failures.push(`${notice.id}: missed deadline "${expDate}"`);
      }
    }

    // Precision: how many returned v.date values match an expected deadline
    for (const predDate of verifiedDates) {
      predictedDeadlinesTotal++;
      if (notice.expectedDeadlines.some((ed) => datesMatchInQuote(ed, predDate))) {
        preciseDeadlines++;
      } else {
        failures.push(`${notice.id}: extra/wrong deadline "${predDate}"`);
      }
    }

    // Recall: how many expected amounts were returned in v.amount
    for (const expAmt of notice.expectedAmounts) {
      expectedAmountsTotal++;
      if (verifiedAmounts.some((va) => amountsMatchInQuote(expAmt, va))) {
        recalledAmounts++;
      } else {
        failures.push(`${notice.id}: missed amount "${expAmt}"`);
      }
    }

    // Precision: how many returned v.amount values match an expected amount
    for (const predAmt of verifiedAmounts) {
      predictedAmountsTotal++;
      if (notice.expectedAmounts.some((ea) => amountsMatchInQuote(ea, predAmt))) {
        preciseAmounts++;
      } else {
        failures.push(`${notice.id}: extra/wrong amount "${predAmt}"`);
      }
    }
  }

  const pct = (n: number, d: number) =>
    d === 0 ? "N/A" : `${((n / d) * 100).toFixed(1)}%`;

  console.log(
    `Deadlines Recall:    ${recalledDeadlines}/${expectedDeadlinesTotal} (${pct(recalledDeadlines, expectedDeadlinesTotal)})`
  );
  console.log(
    `Deadlines Precision: ${preciseDeadlines}/${predictedDeadlinesTotal} (${pct(preciseDeadlines, predictedDeadlinesTotal)})`
  );
  console.log(
    `Amounts Recall:      ${recalledAmounts}/${expectedAmountsTotal} (${pct(recalledAmounts, expectedAmountsTotal)})`
  );
  console.log(
    `Amounts Precision:   ${preciseAmounts}/${predictedAmountsTotal} (${pct(preciseAmounts, predictedAmountsTotal)})`
  );
  console.log(
    `Verification rejections: ${unverifiedItems}/${totalReturnedItems} items flagged unverified`
  );
  if (failures.length > 0) {
    console.log("Failures / Extra items:");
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
