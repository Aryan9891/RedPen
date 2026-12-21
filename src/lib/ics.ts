import type { AnalyzedItem } from "./types";
import { extractDateCandidates } from "./verify";

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function toIcsDate(year: number, month: number, day: number): string {
  return `${year}${pad2(month)}${pad2(day)}`;
}

function nextDayIcsDate(year: number, month: number, day: number): string {
  const dt = new Date(Date.UTC(year, month - 1, day + 1));
  return toIcsDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/**
 * Builds an RFC 5545 .ics calendar string containing all-day events for
 * verified items that have a parseable calendar date (with a year).
 * Unverified items are strictly excluded.
 */
export function buildIcsFromItems(
  documentTitle: string,
  items: AnalyzedItem[],
  now = new Date()
): string {
  const stamp = `${now.getUTCFullYear()}${pad2(now.getUTCMonth() + 1)}${pad2(
    now.getUTCDate()
  )}T${pad2(now.getUTCHours())}${pad2(now.getUTCMinutes())}${pad2(
    now.getUTCSeconds()
  )}Z`;

  const events: string[] = [];

  for (const item of items) {
    if (!item.verified || !item.date) continue;
    const candidates = extractDateCandidates(item.date);
    const parsed = candidates.find((c) => c.year !== null) ?? candidates[0];
    if (!parsed) continue;

    const year = parsed.year ?? now.getUTCFullYear();
    const dtStart = toIcsDate(year, parsed.month, parsed.day);
    const dtEnd = nextDayIcsDate(year, parsed.month, parsed.day);

    const summaryPrefix =
      item.category === "deadline"
        ? "Deadline"
        : item.category === "money"
        ? "Payment Due"
        : "Action Due";

    const summary = `${summaryPrefix}: ${item.explanation}`;
    const descParts = [
      `Notice: ${documentTitle}`,
      item.amount ? `Amount: ${item.amount}` : null,
      `Source quote: "${item.quote}"`,
    ].filter(Boolean);

    events.push(
      [
        "BEGIN:VEVENT",
        `UID:redpen-${item.id}-${dtStart}@redpen.local`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${dtStart}`,
        `DTEND;VALUE=DATE:${dtEnd}`,
        `SUMMARY:${escapeIcsText(summary)}`,
        `DESCRIPTION:${escapeIcsText(descParts.join("\n"))}`,
        "END:VEVENT",
      ].join("\r\n")
    );
  }

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Redpen//Notice Deadline Highlighter//EN",
    "CALSCALE:GREGORIAN",
    ...events,
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

export function countExportableDeadlines(items: AnalyzedItem[]): number {
  return items.filter(
    (item) =>
      item.verified &&
      item.date !== null &&
      extractDateCandidates(item.date).length > 0
  ).length;
}
