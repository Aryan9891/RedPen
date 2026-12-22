import { describe, expect, it } from "vitest";
import {
  formatDaysLeftLabel,
  getCalendarDaysLeft,
  getWhatToDoFirstItems,
} from "@/lib/deadlines";
import type { AnalyzedItem } from "@/lib/types";

function makeItem(overrides: Partial<AnalyzedItem>): AnalyzedItem {
  return {
    id: "item-1",
    category: "deadline",
    explanation: "Pay tuition fee",
    date: "15th January 2027",
    amount: null,
    quote: "Pay tuition fee on or before 15th January 2027.",
    verified: true,
    boxes: [],
    ...overrides,
  };
}

describe("getCalendarDaysLeft & formatDaysLeftLabel", () => {
  it("handles due today regardless of time of day", () => {
    const morning = new Date(2026, 11, 22, 0, 5, 0);
    const lateNight = new Date(2026, 11, 22, 23, 55, 0);

    expect(getCalendarDaysLeft(2026, 12, 22, morning)).toBe(0);
    expect(getCalendarDaysLeft(2026, 12, 22, lateNight)).toBe(0);
    expect(formatDaysLeftLabel(0)).toBe("Due today");
  });

  it("handles singular and plural upcoming days across year boundaries", () => {
    const dec31 = new Date(2026, 11, 31, 14, 0, 0);
    expect(getCalendarDaysLeft(2027, 1, 1, dec31)).toBe(1);
    expect(formatDaysLeftLabel(1)).toBe("1 day left");

    expect(getCalendarDaysLeft(2027, 1, 15, dec31)).toBe(15);
    expect(formatDaysLeftLabel(15)).toBe("15 days left");
  });

  it("handles singular and plural overdue days across year boundaries", () => {
    const jan1 = new Date(2027, 0, 1, 9, 0, 0);
    expect(getCalendarDaysLeft(2026, 12, 31, jan1)).toBe(-1);
    expect(formatDaysLeftLabel(-1)).toBe("Overdue by 1 day");

    expect(getCalendarDaysLeft(2026, 12, 27, jan1)).toBe(-5);
    expect(formatDaysLeftLabel(-5)).toBe("Overdue by 5 days");
  });

  it("handles leap year vs non-leap year February 28 to March 1", () => {
    const feb28NonLeap = new Date(2027, 1, 28, 12, 0, 0);
    expect(getCalendarDaysLeft(2027, 3, 1, feb28NonLeap)).toBe(1);

    const feb28Leap = new Date(2028, 1, 28, 12, 0, 0);
    expect(getCalendarDaysLeft(2028, 3, 1, feb28Leap)).toBe(2);
  });
});

describe("getWhatToDoFirstItems", () => {
  it("excludes unverified items and items without a parseable date", () => {
    const now = new Date(2026, 11, 22, 11, 0, 0);
    const items: AnalyzedItem[] = [
      makeItem({
        id: "unverified-soon",
        date: "2026-12-23",
        verified: false,
      }),
      makeItem({
        id: "no-date",
        category: "action",
        date: null,
        verified: true,
      }),
      makeItem({
        id: "verified-jan",
        date: "15th January 2027",
        verified: true,
      }),
    ];

    const result = getWhatToDoFirstItems(items, now);
    expect(result).toHaveLength(1);
    expect(result[0].item.id).toBe("verified-jan");
    expect(result[0].isoDate).toBe("2027-01-15");
    expect(result[0].daysLeft).toBe(24);
    expect(result[0].urgency).toBe("upcoming");
  });

  it("sorts overdue, due today, and upcoming verified items chronologically", () => {
    const now = new Date(2027, 0, 15, 10, 0, 0);
    const items: AnalyzedItem[] = [
      makeItem({ id: "future", date: "25.01.2027", verified: true }),
      makeItem({ id: "overdue", date: "10/01/2027", verified: true }),
      makeItem({ id: "today", date: "15 January 2027", verified: true }),
    ];

    const result = getWhatToDoFirstItems(items, now);
    expect(result.map((r) => r.item.id)).toEqual(["overdue", "today", "future"]);
    expect(result[0].urgency).toBe("overdue");
    expect(result[0].statusLabel).toBe("Overdue by 5 days");
    expect(result[1].urgency).toBe("today");
    expect(result[1].statusLabel).toBe("Due today");
    expect(result[2].urgency).toBe("upcoming");
    expect(result[2].statusLabel).toBe("10 days left");
  });

  it("defaults yearless dates to now's year", () => {
    const now = new Date(2027, 0, 10, 8, 0, 0);
    const items: AnalyzedItem[] = [
      makeItem({ id: "hindi-date", date: "15 जनवरी", verified: true }),
    ];

    const result = getWhatToDoFirstItems(items, now);
    expect(result).toHaveLength(1);
    expect(result[0].isoDate).toBe("2027-01-15");
    expect(result[0].daysLeft).toBe(5);
  });
});
