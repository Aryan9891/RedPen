import type { NoticeItemInput } from "./schema";
import type { AnalyzedItem, DocumentData, WordBox } from "./types";

const MONTHS: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
  जनवरी: 1,
  फरवरी: 2,
  मार्च: 3,
  अप्रैल: 4,
  मई: 5,
  जून: 6,
  जुलाई: 7,
  अगस्त: 8,
  सितंबर: 9,
  अक्टूबर: 10,
  नवंबर: 11,
  दिसंबर: 12,
};

function normalizeDevanagariDigits(input: string): string {
  return input.replace(/[०-९]/g, (d) => String("०१२३४५६७८९".indexOf(d)));
}

interface NormalizedMap {
  norm: string;
  origIndexAt: number[];
}

/**
 * Collapses whitespace runs to single spaces and normalizes smart quotes/dashes
 * while preserving a character-level map back to original string indices.
 */
function normalizeWithMap(raw: string): NormalizedMap {
  const chars: string[] = [];
  const origIndexAt: number[] = [];
  let prevWasSpace = true;

  for (let i = 0; i < raw.length; i++) {
    let ch = raw[i];
    if (ch === "\u2018" || ch === "\u2019") ch = "'";
    else if (ch === "\u201C" || ch === "\u201D") ch = '"';
    else if (ch === "\u2013" || ch === "\u2014") ch = "-";

    if (/\s/.test(ch)) {
      if (!prevWasSpace) {
        chars.push(" ");
        origIndexAt.push(i);
        prevWasSpace = true;
      }
    } else {
      chars.push(ch);
      origIndexAt.push(i);
      prevWasSpace = false;
    }
  }

  if (chars.length > 0 && chars[chars.length - 1] === " ") {
    chars.pop();
    origIndexAt.pop();
  }

  return { norm: chars.join(""), origIndexAt };
}

/**
 * Finds the [charStart, charEnd] span of `quote` in `rawText` using normalized
 * whitespace/quote matching (case-insensitive fallback).
 */
export function findQuoteSpan(
  rawText: string,
  quote: string
): { start: number; end: number } | null {
  const cleanQuote = normalizeWithMap(quote).norm;
  if (cleanQuote.length < 4) return null;

  const { norm, origIndexAt } = normalizeWithMap(rawText);

  let idx = norm.indexOf(cleanQuote);
  if (idx === -1) {
    idx = norm.toLowerCase().indexOf(cleanQuote.toLowerCase());
  }
  if (idx === -1) return null;

  const start = origIndexAt[idx];
  const lastNormIdx = idx + cleanQuote.length - 1;
  const end = origIndexAt[lastNormIdx] + 1;
  return { start, end };
}

export interface ParsedDate {
  day: number;
  month: number;
  year: number | null;
}

/**
 * Extracts all recognizable calendar date candidates from a string.
 * Supports: "15th January 2027", "15 January", "January 15, 2027",
 * "15/01/2027", "15-01-2027", "2027-01-15", "31/01/27".
 */
export function extractDateCandidates(rawInput: string): ParsedDate[] {
  const input = normalizeDevanagariDigits(rawInput);
  const results: ParsedDate[] = [];

  // 1. ISO: YYYY-MM-DD or YYYY/MM/DD
  for (const m of input.matchAll(/\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b/g)) {
    const year = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      results.push({ day, month, year });
    }
  }

  // 2. DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY (and 2-digit year variants)
  for (const m of input.matchAll(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b/g)) {
    const day = Number(m[1]);
    const month = Number(m[2]);
    let year = Number(m[3]);
    if (year < 100) year += 2000;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      results.push({ day, month, year });
    }
  }

  // 3. "15th January 2027", "15 Jan 2027", "15th January", "15 जनवरी"
  const monthNames = Object.keys(MONTHS).join("|");
  const dmyRegex = new RegExp(
    `(?<![0-9A-Za-z\\u0900-\\u097F])(\\d{1,2})(?:st|nd|rd|th)?\\s+(${monthNames})(?:,?\\s+(\\d{4}))?(?![0-9A-Za-z\\u0900-\\u097F])`,
    "gi"
  );
  for (const m of input.matchAll(dmyRegex)) {
    const day = Number(m[1]);
    const month = MONTHS[m[2].toLowerCase()];
    const year = m[3] ? Number(m[3]) : null;
    if (month && day >= 1 && day <= 31) {
      results.push({ day, month, year });
    }
  }

  // 4. "January 15, 2027" or "February 10"
  const mdyRegex = new RegExp(
    `(?<![0-9A-Za-z\\u0900-\\u097F])(${monthNames})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?(?![0-9A-Za-z\\u0900-\\u097F])`,
    "gi"
  );
  for (const m of input.matchAll(mdyRegex)) {
    const month = MONTHS[m[1].toLowerCase()];
    const day = Number(m[2]);
    const year = m[3] ? Number(m[3]) : null;
    if (month && day >= 1 && day <= 31) {
      results.push({ day, month, year });
    }
  }

  return results;
}

/**
 * Verifies that `dateStr` refers to a date actually present inside `quote`
 * by comparing parsed calendar (day, month, year) rather than substrings.
 */
export function datesMatchInQuote(dateStr: string, quote: string): boolean {
  const expected = extractDateCandidates(dateStr);
  const inQuote = extractDateCandidates(quote);
  if (expected.length === 0 || inQuote.length === 0) return false;

  return expected.some((exp) =>
    inQuote.some(
      (q) =>
        q.day === exp.day &&
        q.month === exp.month &&
        (exp.year === null || q.year === null || exp.year === q.year)
    )
  );
}

interface ParsedAmount {
  value: number;
  isPercent: boolean;
}

/**
 * Extracts numeric monetary or percentage amounts from a string, ignoring
 * currency prefixes (₹, Rs., INR, $) and thousands commas.
 */
export function extractAmountCandidates(rawInput: string): ParsedAmount[] {
  const input = normalizeDevanagariDigits(rawInput);
  const results: ParsedAmount[] = [];
  const regex = /(?:₹|Rs\.?|INR|\$)?\s*(\d{1,3}(?:,\d{2,3})+(?:\.\d+)?|\d+(?:\.\d+)?)\s*(%)?/gi;

  for (const m of input.matchAll(regex)) {
    const rawNum = m[1].replace(/,/g, "");
    const value = Number(rawNum);
    if (!Number.isFinite(value)) continue;
    const isPercent = Boolean(m[2]);
    results.push({ value, isPercent });
  }
  return results;
}

const MONTH_NAMES_PATTERN = Object.keys(MONTHS).join("|");
const DATE_PATTERNS = [
  /\b\d{4}[-/]\d{1,2}[-/]\d{1,2}\b/g,
  /\b\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}\b/g,
  new RegExp(
    `(?<![0-9A-Za-z\\u0900-\\u097F])\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${MONTH_NAMES_PATTERN})(?:,?\\s+\\d{4})?(?![0-9A-Za-z\\u0900-\\u097F])`,
    "gi"
  ),
  new RegExp(
    `(?<![0-9A-Za-z\\u0900-\\u097F])(?:${MONTH_NAMES_PATTERN})\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?(?![0-9A-Za-z\\u0900-\\u097F])`,
    "gi"
  ),
];

function stripDateSpans(input: string): string {
  let cleaned = input;
  for (const pattern of DATE_PATTERNS) {
    cleaned = cleaned.replace(pattern, " ");
  }
  return cleaned;
}

/**
 * Extracts monetary or percentage amounts that have an explicit currency
 * (₹, Rs, INR, रुपये, $) or % marker next to the number.
 */
export function extractMoneyCandidates(rawInput: string): ParsedAmount[] {
  const input = normalizeDevanagariDigits(rawInput);
  const results: ParsedAmount[] = [];
  const numPattern = "(\\d{1,3}(?:,\\d{2,3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?)";
  const prefixRegex = new RegExp(
    `(?:₹|Rs\\.?|INR|\\$|रुपये|रु\\.?|rupees?)\\s*${numPattern}`,
    "gi"
  );
  const suffixRegex = new RegExp(
    `${numPattern}\\s*(%|रुपये|रु\\.?|rupees?|Rs\\.?|INR|₹)`,
    "gi"
  );

  for (const m of input.matchAll(prefixRegex)) {
    const value = Number(m[1].replace(/,/g, ""));
    if (Number.isFinite(value)) {
      results.push({ value, isPercent: false });
    }
  }
  for (const m of input.matchAll(suffixRegex)) {
    const value = Number(m[1].replace(/,/g, ""));
    if (Number.isFinite(value)) {
      results.push({ value, isPercent: m[2] === "%" });
    }
  }
  return results;
}

/**
 * Verifies that `amountStr` (e.g. "Rs. 1,500", "₹1500", "1500 रुपये", "1.5%")
 * actually appears in `quote` with a currency/percent marker outside date spans.
 */
export function amountsMatchInQuote(amountStr: string, quote: string): boolean {
  const expected = extractAmountCandidates(amountStr);
  const inQuote = extractMoneyCandidates(stripDateSpans(quote));
  if (expected.length === 0 || inQuote.length === 0) return false;

  return expected.some((exp) =>
    inQuote.some(
      (q) =>
        q.isPercent === exp.isPercent &&
        Math.abs(q.value - exp.value) < 0.001
    )
  );
}

/**
 * Verifies that any dates or numbers mentioned inside an AI-written
 * explanation (English or Hindi) actually match the source quote.
 */
export function explanationMatchesQuote(
  explanation: string,
  quote: string
): boolean {
  const normExp = normalizeDevanagariDigits(explanation);

  const expDates = extractDateCandidates(normExp);
  if (expDates.length > 0) {
    const quoteDates = extractDateCandidates(quote);
    if (quoteDates.length === 0) return false;
    const allDatesOk = expDates.every((ed) =>
      quoteDates.some(
        (qd) =>
          qd.day === ed.day &&
          qd.month === ed.month &&
          (ed.year === null || qd.year === null || ed.year === qd.year)
      )
    );
    if (!allDatesOk) return false;
  }

  const expNums = extractAmountCandidates(stripDateSpans(normExp));
  if (expNums.length > 0) {
    const quoteNums = extractAmountCandidates(stripDateSpans(quote));
    if (quoteNums.length === 0) return false;
    const allNumsOk = expNums.every((en) =>
      quoteNums.some(
        (qn) =>
          qn.isPercent === en.isPercent &&
          Math.abs(qn.value - en.value) < 0.001
      )
    );
    if (!allNumsOk) return false;
  }

  return true;
}

function collectBoxesForSpan(
  words: WordBox[],
  start: number,
  end: number
): WordBox[] {
  return words.filter((w) => w.charEnd > start && w.charStart < end);
}

function findPrimaryBoxesInSpan(
  pageText: string,
  pageWords: WordBox[],
  spanStart: number,
  spanEnd: number,
  category: "deadline" | "money" | "action"
): WordBox[] {
  const quoteSlice = pageText.slice(spanStart, spanEnd);
  if (category === "action") {
    return collectBoxesForSpan(pageWords, spanStart, spanEnd);
  }

  const primary: WordBox[] = [];
  const seen = new Set<WordBox>();

  if (category === "deadline") {
    for (const pattern of DATE_PATTERNS) {
      const re = new RegExp(pattern.source, pattern.flags);
      for (const m of quoteSlice.matchAll(re)) {
        if (m.index === undefined) continue;
        const absStart = spanStart + m.index;
        const absEnd = absStart + m[0].length;
        for (const box of collectBoxesForSpan(pageWords, absStart, absEnd)) {
          if (!seen.has(box)) {
            seen.add(box);
            primary.push(box);
          }
        }
      }
    }
  } else if (category === "money") {
    const numPattern = "(\\d{1,3}(?:,\\d{2,3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?)";
    const moneyPatterns = [
      new RegExp(`(?:₹|Rs\\.?|INR|\\$|रुपये|रु\\.?|rupees?)\\s*${numPattern}`, "gi"),
      new RegExp(`${numPattern}\\s*(%|रुपये|रु\\.?|rupees?|Rs\\.?|INR|₹)`, "gi"),
    ];
    for (const re of moneyPatterns) {
      for (const m of quoteSlice.matchAll(re)) {
        if (m.index === undefined) continue;
        const absStart = spanStart + m.index;
        const absEnd = absStart + m[0].length;
        for (const box of collectBoxesForSpan(pageWords, absStart, absEnd)) {
          if (!seen.has(box)) {
            seen.add(box);
            primary.push(box);
          }
        }
      }
    }
  }

  return primary.length > 0
    ? primary
    : collectBoxesForSpan(pageWords, spanStart, spanEnd);
}

/**
 * Deterministic verification layer:
 * 1. Quote must appear in the extracted document text.
 * 2. Any extracted date must appear in the quote (across common date formats).
 * 3. Any extracted amount must appear in the quote (across currency/comma formats).
 * Anything failing verification is marked `verified: false` with no page highlights.
 */
export function verifyAnalysisItems(
  rawItems: NoticeItemInput[],
  document: DocumentData
): AnalyzedItem[] {
  return rawItems.map((item, idx) => {
    const id = `item-${idx + 1}`;
    let matchedBoxes: WordBox[] = [];
    let primaryBoxes: WordBox[] = [];
    let quoteFound = false;

    for (const page of document.pages) {
      const span = findQuoteSpan(page.text, item.quote);
      if (span) {
        quoteFound = true;
        matchedBoxes = collectBoxesForSpan(page.words, span.start, span.end);
        primaryBoxes = findPrimaryBoxesInSpan(
          page.text,
          page.words,
          span.start,
          span.end,
          item.category
        );
        break;
      }
    }

    // Fallback: check fullText if quote spans across page boundary
    if (!quoteFound && findQuoteSpan(document.fullText, item.quote)) {
      quoteFound = true;
    }

    const dateOk =
      item.category === "deadline"
        ? Boolean(
            item.date &&
              item.date.trim().length > 0 &&
              datesMatchInQuote(item.date, item.quote)
          )
        : !item.date || datesMatchInQuote(item.date, item.quote);
    const amountOk =
      !item.amount || amountsMatchInQuote(item.amount, item.quote);
    const explanationOk =
      explanationMatchesQuote(item.explanation, item.quote) &&
      (!item.explanationHi ||
        explanationMatchesQuote(item.explanationHi, item.quote));

    const verified = quoteFound && dateOk && amountOk && explanationOk;

    let verificationNote: string | undefined;
    if (!verified) {
      verificationNote = "Couldn't verify, check yourself";
    }

    return {
      id,
      category: item.category,
      explanation: item.explanation,
      explanationHi: item.explanationHi,
      date: item.date,
      amount: item.amount,
      quote: item.quote,
      verified,
      verificationNote,
      boxes: verified ? matchedBoxes : [],
      primaryBoxes: verified ? primaryBoxes : [],
    };
  });
}
