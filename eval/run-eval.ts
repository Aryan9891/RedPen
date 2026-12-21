import fs from "node:fs";
import path from "node:path";
import { PNG } from "pngjs";
import { createWorker } from "tesseract.js";
import { callGeminiAnalyze } from "../src/lib/geminiAnalyze.ts";
import { removeGridLinesFromRgba } from "../src/lib/preprocessOcr.ts";
import type { DocumentData } from "../src/lib/types.ts";
import {
  datesMatchInQuote,
  extractAmountCandidates,
  verifyAnalysisItems,
} from "../src/lib/verify.ts";

function numericAmountsMatch(expected: string, predicted: string): boolean {
  const exp = extractAmountCandidates(expected);
  const pred = extractAmountCandidates(predicted);
  if (exp.length === 0 || pred.length === 0) return false;
  return exp.some((e) =>
    pred.some((p) => p.isPercent === e.isPercent && Math.abs(p.value - e.value) < 0.001)
  );
}

function preprocessPngBufferForOcr(buf: Buffer): Buffer {
  // Check PNG signature
  if (
    buf.length < 8 ||
    buf[0] !== 0x89 ||
    buf[1] !== 0x50 ||
    buf[2] !== 0x4e ||
    buf[3] !== 0x47
  ) {
    return buf;
  }
  const png = PNG.sync.read(buf);
  const rgba = new Uint8ClampedArray(
    png.data.buffer,
    png.data.byteOffset,
    png.data.byteLength
  );
  removeGridLinesFromRgba(rgba, png.width, png.height);
  return PNG.sync.write(png);
}

interface EvalNotice {
  id: string;
  title: string;
  text: string;
  expectedDeadlines: string[];
  expectedAmounts: string[];
}

interface HardCaseSpec {
  id: string;
  file: string;
  type: "pdf" | "image";
  title: string;
  expectedDeadlines: string[];
  expectedAmounts: string[];
}

function makeEvalDoc(id: string, title: string, text: string): DocumentData {
  return {
    id,
    title,
    sourceType: "sample",
    fullText: text,
    pages: [
      {
        pageNumber: 1,
        width: 800,
        height: 1000,
        imageUrl: "",
        text,
        words: [],
      },
    ],
  };
}

function extractEmbeddedJpegFromPdf(pdfBuffer: Buffer): Buffer | null {
  const soi = pdfBuffer.indexOf(Buffer.from([0xff, 0xd8, 0xff]));
  const eoi = pdfBuffer.lastIndexOf(Buffer.from([0xff, 0xd9]));
  if (soi !== -1 && eoi > soi) {
    return pdfBuffer.subarray(soi, eoi + 2);
  }
  return null;
}

async function extractTextRealPipeline(
  spec: HardCaseSpec
): Promise<{ text: string; mode: string }> {
  const absPath = path.resolve(process.cwd(), spec.file);
  const fileBuffer = fs.readFileSync(absPath);

  if (spec.type === "pdf") {
    const pdfjsLib = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const pdf = await pdfjsLib.getDocument({
      data: new Uint8Array(fileBuffer),
    }).promise;
    const pageTexts: string[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const tc = await page.getTextContent();
      const raw = tc.items
        .map((it) => ("str" in it && typeof it.str === "string" ? it.str : ""))
        .join(" ")
        .trim();
      pageTexts.push(raw);
    }
    const combined = pageTexts.join("\n").trim();
    if (combined.length >= 15) {
      return { text: combined, mode: "pdfjs-text" };
    }

    // Scanned PDF fallback -> OCR embedded raster image
    const jpg = extractEmbeddedJpegFromPdf(fileBuffer);
    if (!jpg) {
      return { text: "", mode: "pdf-ocr-no-image" };
    }
    const worker = await createWorker(["eng", "hin"]);
    try {
      const res = await worker.recognize(jpg);
      return { text: res.data.text.trim(), mode: "pdf-ocr-fallback" };
    } finally {
      await worker.terminate();
    }
  }

  const worker = await createWorker(["eng", "hin"]);
  try {
    const cleaned = preprocessPngBufferForOcr(fileBuffer);
    const res = await worker.recognize(cleaned);
    return { text: res.data.text.trim(), mode: "tesseract-ocr" };
  } finally {
    await worker.terminate();
  }
}

async function scoreCases(
  label: string,
  cases: Array<{
    id: string;
    title: string;
    text: string;
    expectedDeadlines: string[];
    expectedAmounts: string[];
    mode?: string;
  }>,
  apiKey: string,
  model: string
) {
  console.log(`\n=== ${label} (${model}, ${cases.length} Cases) ===`);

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

  for (const c of cases) {
    if (!c.text || c.text.trim().length < 10) {
      failures.push(`${c.id} (${c.mode ?? "text"}): extracted text too short ("${c.text}")`);
      expectedDeadlinesTotal += c.expectedDeadlines.length;
      expectedAmountsTotal += c.expectedAmounts.length;
      continue;
    }

    const doc = makeEvalDoc(c.id, c.title, c.text);
    // Respect 15 RPM Free Tier quota during sequential benchmark runs
    await new Promise((r) => setTimeout(r, 4500));
    let aiItems;
    try {
      const res = await callGeminiAnalyze(c.text, apiKey, model);
      aiItems = res.items;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      failures.push(`${c.id}: API error (${msg})`);
      expectedDeadlinesTotal += c.expectedDeadlines.length;
      expectedAmountsTotal += c.expectedAmounts.length;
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

    for (const expDate of c.expectedDeadlines) {
      expectedDeadlinesTotal++;
      if (verifiedDates.some((vd) => datesMatchInQuote(expDate, vd))) {
        recalledDeadlines++;
      } else {
        failures.push(
          `${c.id}${c.mode ? ` [${c.mode}]` : ""}: missed deadline "${expDate}"`
        );
      }
    }

    for (const predDate of verifiedDates) {
      predictedDeadlinesTotal++;
      if (c.expectedDeadlines.some((ed) => datesMatchInQuote(ed, predDate))) {
        preciseDeadlines++;
      } else {
        failures.push(
          `${c.id}${c.mode ? ` [${c.mode}]` : ""}: extra/wrong deadline "${predDate}"`
        );
      }
    }

    for (const expAmt of c.expectedAmounts) {
      expectedAmountsTotal++;
      if (verifiedAmounts.some((va) => numericAmountsMatch(expAmt, va))) {
        recalledAmounts++;
      } else {
        failures.push(
          `${c.id}${c.mode ? ` [${c.mode}]` : ""}: missed amount "${expAmt}"`
        );
      }
    }

    for (const predAmt of verifiedAmounts) {
      predictedAmountsTotal++;
      if (c.expectedAmounts.some((ea) => numericAmountsMatch(ea, predAmt))) {
        preciseAmounts++;
      } else {
        failures.push(
          `${c.id}${c.mode ? ` [${c.mode}]` : ""}: extra/wrong amount "${predAmt}"`
        );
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
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "your_gemini_api_key_here") {
    console.error("GEMINI_API_KEY is required to run the evaluation benchmark.");
    process.exit(1);
  }
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

  const datasetPath = path.resolve(process.cwd(), "eval/dataset.json");
  const dataset = JSON.parse(
    fs.readFileSync(datasetPath, "utf8")
  ) as EvalNotice[];

  await scoreCases("15 Fictional Text Notices", dataset, apiKey, model);

  const hardPath = path.resolve(process.cwd(), "eval/hard-cases.json");
  const hardSpecs = JSON.parse(
    fs.readFileSync(hardPath, "utf8")
  ) as HardCaseSpec[];

  const hardCases = [];
  for (const spec of hardSpecs) {
    const extracted = await extractTextRealPipeline(spec);
    hardCases.push({
      id: spec.id,
      title: spec.title,
      text: extracted.text,
      expectedDeadlines: spec.expectedDeadlines,
      expectedAmounts: spec.expectedAmounts,
      mode: extracted.mode,
    });
  }

  await scoreCases("5 Harder PDF/OCR Pipeline Cases", hardCases, apiKey, model);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
