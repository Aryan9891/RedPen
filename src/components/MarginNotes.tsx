"use client";

import { useState } from "react";
import type { AnalyzedItem, ItemCategory } from "@/lib/types";

interface MarginNotesProps {
  items: AnalyzedItem[];
  activeItemId: string | null;
  onSelectItem: (id: string) => void;
  hasDocument: boolean;
  analysisError?: string | null;
}

const CATEGORY_META: Record<
  ItemCategory,
  { label: string; dotClass: string; badgeClass: string }
> = {
  deadline: {
    label: "Deadline",
    dotClass: "bg-[var(--deadline-border)]",
    badgeClass:
      "bg-[var(--deadline-bg)] text-[var(--deadline-ink)] border-[var(--deadline-border)]",
  },
  money: {
    label: "Fee / Penalty",
    dotClass: "bg-[var(--money-border)]",
    badgeClass:
      "bg-[var(--money-bg)] text-[var(--money-ink)] border-[var(--money-border)]",
  },
  action: {
    label: "Action / Papers",
    dotClass: "bg-[var(--action-border)]",
    badgeClass:
      "bg-[var(--action-bg)] text-[var(--action-ink)] border-[var(--action-border)]",
  },
};

function NotesList({
  items,
  activeItemId,
  onSelectItem,
  hasDocument,
  analysisError,
}: MarginNotesProps) {
  if (analysisError) {
    return (
      <div
        role="alert"
        className="p-3 rounded-sm border border-[var(--deadline-border)] bg-[var(--deadline-bg)] text-sm text-[var(--ink)]"
      >
        <strong>Analysis error:</strong> {analysisError}
      </div>
    );
  }

  if (!hasDocument) {
    return (
      <p className="text-sm text-[var(--ink-muted)]">
        Verified deadlines, fees, and required papers will appear here in plain
        language, linked to their exact quote on the document.
      </p>
    );
  }

  if (items.length === 0) {
    return (
      <p className="text-sm text-[var(--ink-muted)]">
        No deadlines, fees, or required actions were found in this notice.
      </p>
    );
  }

  return (
    <ul className="space-y-3" aria-label="Extracted notice items">
      {items.map((item) => {
        const meta = CATEGORY_META[item.category];
        const isSelected = activeItemId === item.id;
        return (
          <li key={item.id}>
            <button
              type="button"
              data-note-id={item.id}
              onClick={() => onSelectItem(item.id)}
              className={`w-full text-left p-3.5 rounded-sm border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] ${
                item.verified
                  ? isSelected
                    ? "bg-[var(--desk-bg)] border-[var(--ink)]"
                    : "bg-[var(--paper-bg)] border-[var(--rule)] hover:border-[var(--ink-muted)]"
                  : "bg-[var(--unverified-bg)] border-dashed border-[var(--unverified-border)]"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-bold px-2 py-0.5 rounded-xs border ${
                    item.verified
                      ? meta.badgeClass
                      : "bg-white text-[var(--unverified-ink)] border-[var(--unverified-border)]"
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-xs ${
                      item.verified ? meta.dotClass : "bg-[var(--unverified-border)]"
                    }`}
                  />
                  {meta.label}
                </span>

                {!item.verified && (
                  <span className="text-xs font-bold text-[var(--unverified-ink)]">
                    Couldn&apos;t verify, check yourself
                  </span>
                )}
              </div>

              {(item.date || item.amount) && (
                <div className="flex flex-wrap gap-2 mb-1.5 font-mono text-xs font-semibold text-[var(--ink)]">
                  {item.date && (
                    <span className="px-1.5 py-0.5 bg-[var(--desk-bg)] rounded-xs border border-[var(--rule)]">
                      {item.date}
                    </span>
                  )}
                  {item.amount && (
                    <span className="px-1.5 py-0.5 bg-[var(--desk-bg)] rounded-xs border border-[var(--rule)]">
                      {item.amount}
                    </span>
                  )}
                </div>
              )}

              <p className="text-sm text-[var(--ink)] leading-snug">
                {item.explanation}
              </p>

              <p className="mt-2 text-xs text-[var(--ink-muted)] border-l-2 border-[var(--rule)] pl-2 line-clamp-2">
                &ldquo;{item.quote}&rdquo;
              </p>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function MarginNotes(props: MarginNotesProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      {/* Desktop right-hand margin notes */}
      <aside
        aria-label="Margin notes"
        className="hidden lg:block lg:col-span-4 bg-[var(--paper-bg)] border border-[var(--rule)] rounded-sm p-5 sticky top-4 max-h-[calc(100vh-2rem)] overflow-y-auto"
      >
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--ink-muted)]">
            Margin Notes
          </h2>
          {props.items.length > 0 && (
            <span className="text-xs font-mono text-[var(--ink-muted)]">
              {props.items.filter((i) => i.verified).length}/{props.items.length}{" "}
              verified
            </span>
          )}
        </div>
        <NotesList {...props} />
      </aside>

      {/* Mobile bottom sheet (360px+) */}
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-30 bg-[var(--paper-bg)] border-t-2 border-[var(--ink)] shadow-lg">
        <button
          type="button"
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((prev) => !prev)}
          className="w-full px-4 py-3 flex items-center justify-between text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--ink)]"
        >
          <span className="text-sm font-bold uppercase tracking-wider text-[var(--ink)]">
            Margin Notes ({props.items.length})
          </span>
          <span className="text-xs font-mono text-[var(--ink-muted)]">
            {mobileOpen ? "Hide" : "Open"}
          </span>
        </button>

        {mobileOpen && (
          <div className="px-4 pb-5 pt-1 max-h-[58vh] overflow-y-auto border-t border-[var(--rule)]">
            <NotesList {...props} />
          </div>
        )}
      </div>
    </>
  );
}
