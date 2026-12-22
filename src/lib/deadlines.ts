import type { AnalyzedItem } from "./types";
import { extractDateCandidates } from "./verify";

export type DeadlineUrgency = "overdue" | "today" | "upcoming";

export interface DatedActionItem {
  item: AnalyzedItem;
  /** Calendar date in YYYY-MM-DD */
  isoDate: string;
  /** Whole calendar days from `now` (negative = overdue, 0 = today, positive = days left) */
  daysLeft: number;
  urgency: DeadlineUrgency;
  statusLabel: string;
}

const MS_PER_DAY = 86_400_000;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/**
 * Formats a calendar-day delta into a plain-language status label.
 */
export function formatDaysLeftLabel(daysLeft: number): string {
  if (daysLeft < 0) {
    const overdueDays = Math.abs(daysLeft);
    return overdueDays === 1
      ? "Overdue by 1 day"
      : `Overdue by ${overdueDays} days`;
  }
  if (daysLeft === 0) {
    return "Due today";
  }
  if (daysLeft === 1) {
    return "1 day left";
  }
  return `${daysLeft} days left`;
}

/**
 * Computes whole calendar days from `now`'s local date to (year, month, day).
 * Uses UTC midnight for both dates so DST transitions never cause off-by-one errors.
 */
export function getCalendarDaysLeft(
  year: number,
  month: number,
  day: number,
  now: Date = new Date()
): number {
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const targetUtc = Date.UTC(year, month - 1, day);
  return Math.round((targetUtc - todayUtc) / MS_PER_DAY);
}

/**
 * Returns verified items that have a parseable date, sorted chronologically
 * (overdue and soonest deadlines first) with days-left and Overdue state.
 * Unverified items are strictly excluded.
 */
export function getWhatToDoFirstItems(
  items: AnalyzedItem[],
  now: Date = new Date()
): DatedActionItem[] {
  const dated: DatedActionItem[] = [];

  for (const item of items) {
    if (!item.verified || !item.date) continue;
    const candidates = extractDateCandidates(item.date);
    const parsed = candidates.find((c) => c.year !== null) ?? candidates[0];
    if (!parsed) continue;

    const year = parsed.year ?? now.getFullYear();
    const daysLeft = getCalendarDaysLeft(year, parsed.month, parsed.day, now);
    const urgency: DeadlineUrgency =
      daysLeft < 0 ? "overdue" : daysLeft === 0 ? "today" : "upcoming";

    dated.push({
      item,
      isoDate: `${year}-${pad2(parsed.month)}-${pad2(parsed.day)}`,
      daysLeft,
      urgency,
      statusLabel: formatDaysLeftLabel(daysLeft),
    });
  }

  dated.sort((a, b) => a.daysLeft - b.daysLeft);
  return dated;
}
