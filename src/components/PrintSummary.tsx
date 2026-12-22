import { getWhatToDoFirstItems } from "@/lib/deadlines";
import type { AnalyzedItem, DocumentData } from "@/lib/types";

interface PrintSummaryProps {
  document: DocumentData;
  items: AnalyzedItem[];
  today?: Date | null;
}

export function PrintSummary({ document, items, today }: PrintSummaryProps) {
  const verifiedItems = items.filter((item) => item.verified);
  const unverifiedCount = items.length - verifiedItems.length;
  const datedItems = today ? getWhatToDoFirstItems(items, today) : [];
  const moneyItems = verifiedItems.filter((i) => i.category === "money");
  const actionItems = verifiedItems.filter((i) => i.category === "action");
  const printedOn = today
    ? today.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "";

  return (
    <section
      aria-label="Printable verified notice summary"
      className="hidden print:block max-w-3xl mx-auto p-2 text-black bg-white space-y-5"
    >
      <header className="border-b-2 border-black pb-3 flex items-baseline justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-wider">
            Redpen — AI-written notes, verified items only
          </p>
          <h1 className="text-xl font-bold mt-0.5">{document.title}</h1>
        </div>
        <span className="text-xs font-mono">Printed {printedOn}</span>
      </header>

      {verifiedItems.length === 0 ? (
        <p className="text-sm">
          No verified items were found in this notice. Check the original
          document carefully.
        </p>
      ) : (
        <>
          {datedItems.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-sm font-bold uppercase tracking-wider border-b border-gray-400 pb-1">
                What to do first (Verified Deadlines &amp; Dated Items)
              </h2>
              <ul className="space-y-2.5">
                {datedItems.map((entry) => (
                  <li
                    key={`print-due-${entry.item.id}`}
                    className="border border-gray-400 p-2.5 break-inside-avoid"
                  >
                    <div className="flex items-baseline justify-between gap-2 font-mono text-xs font-bold">
                      <span>{entry.item.date}</span>
                      <span>{entry.statusLabel}</span>
                    </div>
                    <p className="text-sm font-bold mt-1">
                      {entry.item.explanation}
                    </p>
                    <p className="text-xs text-gray-700 mt-1 border-l-2 border-gray-400 pl-2">
                      &ldquo;{entry.item.quote}&rdquo;
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {moneyItems.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-sm font-bold uppercase tracking-wider border-b border-gray-400 pb-1">
                Verified Fees &amp; Penalties
              </h2>
              <ul className="space-y-2">
                {moneyItems.map((item) => (
                  <li
                    key={`print-money-${item.id}`}
                    className="border border-gray-300 p-2.5 break-inside-avoid"
                  >
                    <div className="font-mono text-xs font-bold">
                      {[item.amount, item.date].filter(Boolean).join(" · ")}
                    </div>
                    <p className="text-sm mt-0.5">{item.explanation}</p>
                    <p className="text-xs text-gray-700 mt-1 border-l-2 border-gray-400 pl-2">
                      &ldquo;{item.quote}&rdquo;
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {actionItems.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-sm font-bold uppercase tracking-wider border-b border-gray-400 pb-1">
                Verified Required Actions &amp; Papers
              </h2>
              <ul className="space-y-2">
                {actionItems.map((item) => (
                  <li
                    key={`print-action-${item.id}`}
                    className="border border-gray-300 p-2.5 break-inside-avoid flex items-start gap-2.5"
                  >
                    <span
                      aria-hidden="true"
                      className="inline-block w-3.5 h-3.5 border border-black mt-0.5 shrink-0"
                    />
                    <div>
                      {item.date && (
                        <div className="font-mono text-xs font-bold">
                          {item.date}
                        </div>
                      )}
                      <p className="text-sm">{item.explanation}</p>
                      <p className="text-xs text-gray-700 mt-1 border-l-2 border-gray-400 pl-2">
                        &ldquo;{item.quote}&rdquo;
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}

      {unverifiedCount > 0 && (
        <p className="text-xs text-gray-700 border-t border-gray-300 pt-2">
          Note: {unverifiedCount} unverified{" "}
          {unverifiedCount === 1 ? "item was" : "items were"} excluded from this
          summary. Check the original notice.
        </p>
      )}
    </section>
  );
}
