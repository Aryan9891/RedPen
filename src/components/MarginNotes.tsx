"use client";

import { useEffect, useState } from "react";
import { buildIcsFromItems, countExportableDeadlines } from "@/lib/ics";
import { buildDraftReplyLetter } from "@/lib/replyLetter";
import { SAVED_FALLBACK_DATE } from "@/lib/sampleFallback";
import type { AnalyzedItem, ItemCategory } from "@/lib/types";

interface MarginNotesProps {
  documentTitle?: string;
  items: AnalyzedItem[];
  activeItemId: string | null;
  onSelectItem: (id: string) => void;
  hasDocument: boolean;
  analysisError?: string | null;
  isSavedFallback?: boolean;
  onRetry?: () => void;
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
  onRetry,
  lang,
}: MarginNotesProps & { lang: "en" | "hi" }) {
  if (analysisError) {
    return (
      <div
        role="alert"
        className="p-3 rounded-sm border border-[var(--deadline-border)] bg-[var(--deadline-bg)] text-sm text-[var(--ink)] space-y-2.5"
      >
        <p>
          <strong>Analysis error:</strong> {analysisError}
        </p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="px-3 py-1.5 text-xs font-bold rounded-sm bg-[var(--ink)] text-white hover:bg-[#2a3036] cursor-pointer"
          >
            Retry
          </button>
        )}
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

              <p className="text-[11px] uppercase tracking-wide text-[var(--ink-muted)] mb-0.5">
                AI-written note
              </p>
              <p className="text-sm text-[var(--ink)] leading-snug">
                {lang === "hi" && item.explanationHi
                  ? item.explanationHi
                  : item.explanation}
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
  const [lang, setLang] = useState<"en" | "hi">("en");
  const [showLetter, setShowLetter] = useState(false);
  const [copied, setCopied] = useState(false);
  const exportableCount = countExportableDeadlines(props.items);
  const verifiedCount = props.items.filter((i) => i.verified).length;
  const letterText = buildDraftReplyLetter(
    props.documentTitle ?? "Official Notice",
    props.items
  );

  useEffect(() => {
    if (!props.activeItemId) return;
    const noteEl = window.document.querySelector(
      `[data-note-id="${props.activeItemId}"]`
    );
    if (noteEl) {
      const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      noteEl.scrollIntoView({
        behavior: reduced ? "auto" : "smooth",
        block: "nearest",
      });
    }
  }, [props.activeItemId]);

  function handleExportIcs() {
    const title = props.documentTitle ?? "Notice";
    const icsContent = buildIcsFromItems(title, props.items);
    const blob = new Blob([icsContent], {
      type: "text/calendar;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = window.document.createElement("a");
    const slug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40);
    a.href = url;
    a.download = `${slug || "notice"}-deadlines.ics`;
    window.document.body.appendChild(a);
    a.click();
    window.document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  return (
    <>
      {/* Desktop right-hand margin notes */}
      <aside
        aria-label="Margin notes"
        className="hidden lg:block lg:col-span-4 bg-[var(--paper-bg)] border border-[var(--rule)] rounded-sm p-5 sticky top-4 max-h-[calc(100vh-2rem)] overflow-y-auto"
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--ink-muted)]">
            Margin Notes
          </h2>
          <div className="flex items-center gap-2">
            {props.items.length > 0 && (
              <div
                className="inline-flex rounded-sm border border-[var(--rule)] overflow-hidden text-xs"
                role="group"
                aria-label="Explanation language"
              >
                <button
                  type="button"
                  onClick={() => setLang("en")}
                  className={`px-2 py-0.5 cursor-pointer ${
                    lang === "en"
                      ? "bg-[var(--ink)] text-white font-bold"
                      : "bg-[var(--desk-bg)] text-[var(--ink)]"
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => setLang("hi")}
                  className={`px-2 py-0.5 cursor-pointer ${
                    lang === "hi"
                      ? "bg-[var(--ink)] text-white font-bold"
                      : "bg-[var(--desk-bg)] text-[var(--ink)]"
                  }`}
                >
                  हिंदी
                </button>
              </div>
            )}
            {props.items.length > 0 && (
              <span className="text-xs font-mono text-[var(--ink-muted)]">
                {verifiedCount}/{props.items.length}
              </span>
            )}
          </div>
        </div>

        {(exportableCount > 0 || verifiedCount > 0) && (
          <div className="flex flex-col gap-2 mb-4">
            {props.isSavedFallback && (
              <div
                role="status"
                className="px-3 py-2 text-xs font-medium rounded-sm border border-[var(--money-border)] bg-[var(--money-bg)] text-[var(--ink)]"
              >
                Saved AI result from {SAVED_FALLBACK_DATE}. Live AI is unavailable right now.
              </div>
            )}
            {exportableCount > 0 && (
              <button
                type="button"
                onClick={handleExportIcs}
                className="w-full px-3 py-2 text-xs font-bold rounded-sm border border-[var(--ink)] bg-[var(--desk-bg)] text-[var(--ink)] hover:bg-[var(--ink)] hover:text-white transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]"
              >
                Export {exportableCount}{" "}
                {exportableCount === 1 ? "Deadline" : "Deadlines"} (.ics)
              </button>
            )}
            {verifiedCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setShowLetter((prev) => !prev);
                  setCopied(false);
                }}
                className="w-full px-3 py-2 text-xs font-bold rounded-sm border border-[var(--rule)] bg-[var(--paper-bg)] text-[var(--ink)] hover:border-[var(--ink)] transition-colors cursor-pointer"
              >
                {showLetter ? "Hide Draft Reply Letter" : "Draft Reply Letter"}
              </button>
            )}
          </div>
        )}

        {showLetter && verifiedCount > 0 && (
          <div className="mb-4 p-3 rounded-sm border border-[var(--rule)] bg-[var(--desk-bg)] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--ink)]">
                Draft Reply (based on verified items)
              </span>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(letterText);
                  setCopied(true);
                }}
                className="text-xs font-bold underline text-[var(--ink)] cursor-pointer"
              >
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <textarea
              readOnly
              rows={9}
              value={letterText}
              aria-label="Draft reply letter"
              className="w-full text-xs font-mono p-2 rounded-sm border border-[var(--rule)] bg-[var(--paper-bg)] text-[var(--ink)]"
            />
          </div>
        )}

        <NotesList {...props} lang={lang} />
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
          <div className="px-4 pb-5 pt-2 max-h-[58vh] overflow-y-auto border-t border-[var(--rule)] space-y-3">
            {props.isSavedFallback && (
              <div
                role="status"
                className="px-3 py-2 text-xs font-medium rounded-sm border border-[var(--money-border)] bg-[var(--money-bg)] text-[var(--ink)]"
              >
                Saved AI result from {SAVED_FALLBACK_DATE}. Live AI is unavailable right now.
              </div>
            )}
            {exportableCount > 0 && (
              <button
                type="button"
                onClick={handleExportIcs}
                className="w-full px-3 py-2 text-xs font-bold rounded-sm border border-[var(--ink)] bg-[var(--desk-bg)] text-[var(--ink)] cursor-pointer"
              >
                Export {exportableCount}{" "}
                {exportableCount === 1 ? "Deadline" : "Deadlines"} (.ics)
              </button>
            )}
            <NotesList {...props} lang={lang} />
          </div>
        )}
      </div>
    </>
  );
}
