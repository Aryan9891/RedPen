import { describe, expect, it } from "vitest";
import { buildIcsFromItems, countExportableDeadlines } from "@/lib/ics";
import type { AnalyzedItem } from "@/lib/types";

describe("buildIcsFromItems", () => {
  const sampleItems: AnalyzedItem[] = [
    {
      id: "item-1",
      category: "deadline",
      explanation: "Pay tuition fee of ₹42,500",
      date: "15th January 2027",
      amount: "₹42,500",
      quote: "tuition fees of ₹42,500 must be paid on or before 15th January 2027.",
      verified: true,
      boxes: [],
    },
    {
      id: "item-2",
      category: "deadline",
      explanation: "Hallucinated deadline should not be exported",
      date: "2027-02-28",
      amount: null,
      quote: "Not in document",
      verified: false,
      verificationNote: "Couldn't verify, check yourself",
      boxes: [],
    },
  ];

  it("exports only verified dated items in RFC 5545 format", () => {
    expect(countExportableDeadlines(sampleItems)).toBe(1);

    const ics = buildIcsFromItems(
      "Northfield University Notice",
      sampleItems,
      new Date(Date.UTC(2026, 11, 21, 10, 0, 0))
    );

    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("END:VCALENDAR");
    expect(ics).toContain("DTSTART;VALUE=DATE:20270115");
    expect(ics).toContain("DTEND;VALUE=DATE:20270116");
    expect(ics).toContain("SUMMARY:Deadline: Pay tuition fee of ₹42\\,500");
    expect(ics).not.toContain("20270228");
    expect(ics).not.toContain("Hallucinated deadline");
  });
});
