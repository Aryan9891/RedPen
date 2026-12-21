import type { DocumentData, WordBox } from "./types";

export interface SampleNoticeSpec {
  id: string;
  label: string;
  title: string;
  lines: string[];
}

export const SAMPLE_NOTICES: SampleNoticeSpec[] = [
  {
    id: "sample-university-fee",
    label: "University Fee Notice",
    title: "Northfield University — Semester Fee & Exam Notice",
    lines: [
      "NORTHFIELD UNIVERSITY — OFFICE OF THE REGISTRAR",
      "Circular No. NU/REG/2026-27/104   |   Date: 18 December 2026",
      "",
      "SUBJECT: SPRING 2027 SEMESTER REGISTRATION & TUITION FEE",
      "",
      "All undergraduate students are notified that tuition fees of ₹42,500",
      "for the Spring 2027 semester must be paid on or before 15th January 2027.",
      "",
      "Payments received after 15th January 2027 will attract a late fee of",
      "Rs. 1,500 until 25th January 2027, after which registration closes.",
      "",
      "Required action: Submit the online fee receipt and signed registration",
      "form at the Academic Block Counter 3 between 10:00 AM and 4:00 PM.",
      "",
      "Required papers: Carry your original Student ID card, previous",
      "semester grade sheet, and two passport-size photographs.",
    ],
  },
  {
    id: "sample-municipal-tax",
    label: "Municipal Tax Notice",
    title: "Metro Municipal Corporation — Property Tax Demand Notice",
    lines: [
      "METRO MUNICIPAL CORPORATION — REVENUE DEPARTMENT",
      "Notice Ref: MMC/TAX/2026/8841   |   Ward 14, Zone B",
      "",
      "FINAL DEMAND NOTICE: ANNUAL PROPERTY TAX (FY 2026-27)",
      "",
      "As per municipal records, your assessed property tax of ₹6,800",
      "remains unpaid for the current assessment cycle.",
      "",
      "You are directed to clear the total due of ₹6,800 on or before",
      "31/01/2027 via the citizen portal or Ward 14 Cash Counter.",
      "",
      "Failure to pay by 31/01/2027 will result in an immediate penalty of",
      "Rs. 1,200 plus 1.5% monthly interest on the unpaid balance.",
      "",
      "Required papers for offline payment: Bring this demand notice copy,",
      "last year's tax receipt, and Aadhaar or PAN for receipt verification.",
    ],
  },
  {
    id: "sample-scholarship",
    label: "Scholarship Renewal",
    title: "State Higher Education Board — Merit Scholarship Renewal",
    lines: [
      "STATE HIGHER EDUCATION BOARD — SCHOLARSHIP CELL",
      "Ref: SHEB/MERIT/2027/029   |   Renewal Cycle 2026-27",
      "",
      "NOTICE FOR MERIT-CUM-MEANS SCHOLARSHIP RENEWAL",
      "",
      "Eligible scholars receiving the annual grant of ₹18,000 must",
      "complete their renewal application by February 10, 2027.",
      "",
      "Required action: Upload attested copies of your latest semester",
      "marksheet and bank passbook front page on the state scholarship portal.",
      "",
      "Required papers: Original family income certificate issued after",
      "April 1, 2026 and a bonafide student certificate from your college.",
      "",
      "Incomplete applications or submissions after February 10, 2027 will",
      "be rejected without further reminder.",
    ],
  },
];

/**
 * Renders a sample notice onto an offscreen canvas so it looks like a real
 * printed page and produces accurate normalized word bounding boxes.
 */
export function buildSampleDocument(sampleId: string): DocumentData {
  const spec =
    SAMPLE_NOTICES.find((s) => s.id === sampleId) ?? SAMPLE_NOTICES[0];

  const pageWidth = 840;
  const pageHeight = 1080;
  const marginX = 64;
  const startY = 84;
  const lineHeight = 34;

  const canvas = document.createElement("canvas");
  canvas.width = pageWidth;
  canvas.height = pageHeight;
  const ctx = canvas.getContext("2d");

  const words: WordBox[] = [];
  const textLines: string[] = [];
  let charCursor = 0;

  if (ctx) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, pageWidth, pageHeight);

    // Subtle top rule
    ctx.fillStyle = "#14171a";
    ctx.fillRect(marginX, 52, pageWidth - marginX * 2, 2);

    ctx.textBaseline = "top";

    spec.lines.forEach((line, lineIdx) => {
      const y = startY + lineIdx * lineHeight;
      const isHeading = lineIdx === 0 || lineIdx === 3;
      ctx.font = isHeading
        ? "bold 18px Georgia, serif"
        : "16px Georgia, serif";
      ctx.fillStyle = "#14171a";

      if (line.trim().length === 0) {
        textLines.push("");
        charCursor += 1; // newline
        return;
      }

      const tokens = line.split(/(\s+)/);
      let cursorX = marginX;

      for (const token of tokens) {
        if (!token) continue;
        const tokenWidth = ctx.measureText(token).width;
        if (token.trim().length > 0) {
          ctx.fillText(token, cursorX, y);
          const charStart = charCursor;
          const charEnd = charStart + token.length;
          words.push({
            text: token,
            x: cursorX / pageWidth,
            y: (y - 2) / pageHeight,
            width: tokenWidth / pageWidth,
            height: 24 / pageHeight,
            page: 1,
            charStart,
            charEnd,
          });
        }
        charCursor += token.length;
        cursorX += tokenWidth;
      }

      textLines.push(line);
      charCursor += 1; // newline
    });
  }

  const fullText = spec.lines.join("\n");
  const imageUrl = ctx ? canvas.toDataURL("image/png") : "";

  return {
    id: spec.id,
    title: spec.title,
    sourceType: "sample",
    fullText,
    pages: [
      {
        pageNumber: 1,
        width: pageWidth,
        height: pageHeight,
        imageUrl,
        text: fullText,
        words,
      },
    ],
  };
}

