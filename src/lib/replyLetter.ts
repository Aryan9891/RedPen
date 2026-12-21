import type { AnalyzedItem } from "./types";

/**
 * Builds a polite, editable draft reply letter grounded only in verified items.
 */
export function buildDraftReplyLetter(
  documentTitle: string,
  items: AnalyzedItem[]
): string {
  const verified = items.filter((i) => i.verified);
  const deadlines = verified.filter((i) => i.date).map((i) => i.date);
  const amounts = verified.filter((i) => i.amount).map((i) => i.amount);
  const actions = verified
    .filter((i) => i.category === "action")
    .map((i) => `- ${i.explanation}`);

  const lines = [
    "Subject: Confirmation / Inquiry regarding " + documentTitle,
    "",
    "To the Concerned Officer,",
    "",
    `I am writing in reference to "${documentTitle}".`,
  ];

  if (deadlines.length > 0 || amounts.length > 0) {
    lines.push(
      `I have noted the stated ${
        deadlines.length > 0 ? `deadline(s) (${deadlines.join(", ")})` : "details"
      }${
        amounts.length > 0 ? ` and amount(s) (${amounts.join(", ")})` : ""
      }.`
    );
  }

  if (actions.length > 0) {
    lines.push("", "Regarding the required steps/documents:", ...actions);
  }

  lines.push(
    "",
    "Kindly confirm receipt of my submission / clarify if any additional documents are needed before the due date.",
    "",
    "Sincerely,",
    "[Your Full Name]",
    "[Roll No. / Reference ID]",
    "[Phone / Email]"
  );

  return lines.join("\n");
}
