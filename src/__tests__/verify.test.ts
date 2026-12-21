import { describe, expect, it } from "vitest";
import type { DocumentData } from "@/lib/types";
import {
  amountsMatchInQuote,
  datesMatchInQuote,
  findQuoteSpan,
  verifyAnalysisItems,
} from "@/lib/verify";

function makeDoc(text: string): DocumentData {
  const words = text.split(/\s+/).map((w, i) => {
    const start = text.indexOf(w);
    return {
      text: w,
      x: 0.1 + i * 0.05,
      y: 0.1,
      width: 0.04,
      height: 0.02,
      page: 1,
      charStart: start,
      charEnd: start + w.length,
    };
  });

  return {
    id: "test-doc",
    title: "Test Notice",
    sourceType: "sample",
    fullText: text,
    pages: [
      {
        pageNumber: 1,
        width: 800,
        height: 1000,
        imageUrl: "",
        text,
        words,
      },
    ],
  };
}

describe("findQuoteSpan", () => {
  it("matches exact and whitespace-collapsed quotes", () => {
    const text = "Pay tuition fee of ₹42,500\nby 15th January 2027.";
    const span = findQuoteSpan(text, "Pay tuition fee of ₹42,500 by 15th January 2027.");
    expect(span).not.toBeNull();
  });

  it("returns null for hallucinated quotes", () => {
    const text = "Pay tuition fee of ₹42,500 by 15th January 2027.";
    expect(findQuoteSpan(text, "Pay ₹99,999 by December 31")).toBeNull();
  });
});

describe("datesMatchInQuote", () => {
  it("matches ordinal day-month-year against ISO and slash formats", () => {
    expect(
      datesMatchInQuote("2027-01-15", "must be paid on or before 15th January 2027.")
    ).toBe(true);
    expect(
      datesMatchInQuote("15 Jan 2027", "clear the total due on or before 15/01/2027.")
    ).toBe(true);
    expect(
      datesMatchInQuote("15th January", "submit forms by 15 January without fail.")
    ).toBe(true);
    expect(
      datesMatchInQuote("10/02/2027", "complete renewal by February 10, 2027.")
    ).toBe(true);
    expect(
      datesMatchInQuote("2027-01-15", "pay fee before 15.01.2027.")
    ).toBe(true);
    expect(
      datesMatchInQuote("15 जनवरी तक", "15th January 2027")
    ).toBe(true);
  });

  it("rejects partial substring dates and dates not in the quote", () => {
    expect(
      datesMatchInQuote("5 January", "must be paid on or before 15 January 2027.")
    ).toBe(false);
    expect(
      datesMatchInQuote("2027-03-20", "must be paid on or before 15th January 2027.")
    ).toBe(false);
  });
});

describe("amountsMatchInQuote", () => {
  it("matches Rs., ₹, commas, and decimals uniformly", () => {
    expect(
      amountsMatchInQuote("₹1500", "attract a late fee of Rs. 1,500 until 25th January.")
    ).toBe(true);
    expect(
      amountsMatchInQuote("Rs. 42,500", "tuition fees of ₹42,500 for Spring 2027.")
    ).toBe(true);
    expect(
      amountsMatchInQuote("1.5%", "plus 1.5% monthly interest on unpaid balance.")
    ).toBe(true);
    expect(
      amountsMatchInQuote("₹1500", "Pay 1500 रुपये fine immediately.")
    ).toBe(true);
    expect(
      amountsMatchInQuote("₹300", "Late fee is 300 rupees after due date.")
    ).toBe(true);
  });

  it("rejects amounts that do not appear in the quote or only belong to dates or non-money numbers", () => {
    expect(
      amountsMatchInQuote("₹5,000", "attract a late fee of Rs. 1,500 until 25th January.")
    ).toBe(false);
    expect(
      amountsMatchInQuote("Rs. 15", "Pay by 15 January 2027.")
    ).toBe(false);
    expect(
      amountsMatchInQuote("₹2027", "Pay by 15 January 2027.")
    ).toBe(false);
    expect(
      amountsMatchInQuote("Rs. 3", "Submit form at Counter 3.")
    ).toBe(false);
    expect(
      amountsMatchInQuote("₹10", "Visit between 10:00 AM and 4:00 PM.")
    ).toBe(false);
  });
});

describe("verifyAnalysisItems", () => {
  it("marks valid items verified with boxes and flags unverified items", () => {
    const doc = makeDoc(
      "Tuition fee of ₹42,500 must be paid by 15th January 2027. Late fee is Rs. 1,500."
    );

    const results = verifyAnalysisItems(
      [
        {
          category: "deadline",
          explanation: "Pay tuition by Jan 15, 2027.",
          date: "2027-01-15",
          amount: "₹42500",
          quote: "Tuition fee of ₹42,500 must be paid by 15th January 2027.",
        },
        {
          category: "money",
          explanation: "Hallucinated penalty.",
          date: null,
          amount: "₹9,000",
          quote: "Late fee is Rs. 1,500.",
        },
        {
          category: "action",
          explanation: "Hallucinated quote.",
          date: null,
          amount: null,
          quote: "Visit Building Z tomorrow.",
        },
      ],
      doc
    );

    expect(results[0].verified).toBe(true);
    expect(results[0].boxes.length).toBeGreaterThan(0);

    expect(results[1].verified).toBe(false);
    expect(results[1].boxes).toEqual([]);
    expect(results[1].verificationNote).toBe("Couldn't verify, check yourself");

    expect(results[2].verified).toBe(false);
    expect(results[2].boxes).toEqual([]);
  });

  it("rejects deadline items that have no date", () => {
    const doc = makeDoc("Submit your registration form soon.");
    const results = verifyAnalysisItems(
      [
        {
          category: "deadline",
          explanation: "Submit registration form.",
          date: null,
          amount: null,
          quote: "Submit your registration form soon.",
        },
      ],
      doc
    );

    expect(results[0].verified).toBe(false);
    expect(results[0].verificationNote).toBe("Couldn't verify, check yourself");
  });

  it("checks dates and numbers inside explanation and explanationHi against quote", () => {
    const doc = makeDoc(
      "Tuition fee of ₹42,500 must be paid by 15th January 2027."
    );
    const quote = "Tuition fee of ₹42,500 must be paid by 15th January 2027.";

    const mismatchedNum = verifyAnalysisItems(
      [
        {
          category: "money",
          explanation: "Pay ₹9,999 by 15th January 2027.",
          date: "2027-01-15",
          amount: "₹42,500",
          quote,
        },
      ],
      doc
    );
    expect(mismatchedNum[0].verified).toBe(false);

    const mismatchedHindiDate = verifyAnalysisItems(
      [
        {
          category: "deadline",
          explanation: "Pay ₹42,500 by 15th January 2027.",
          explanationHi: "20 जनवरी 2027 तक ₹42,500 जमा करें।",
          date: "2027-01-15",
          amount: "₹42,500",
          quote,
        },
      ],
      doc
    );
    expect(mismatchedHindiDate[0].verified).toBe(false);

    const validBoth = verifyAnalysisItems(
      [
        {
          category: "deadline",
          explanation: "Pay ₹42,500 by 15th January 2027.",
          explanationHi: "15 जनवरी 2027 तक ₹42,500 जमा करें।",
          date: "2027-01-15",
          amount: "₹42,500",
          quote,
        },
      ],
      doc
    );
    expect(validBoth[0].verified).toBe(true);
    expect(
      validBoth[0].primaryBoxes?.map((b) => b.text).join(" ")
    ).toBe("15th January 2027.");
  });
});
