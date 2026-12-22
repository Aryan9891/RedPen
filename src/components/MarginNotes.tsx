"use client";

import { useEffect, useState } from "react";
import { getWhatToDoFirstItems } from "@/lib/deadlines";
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
  today?: Date | null;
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
        className="p-3.5 rounded-sm border border-[var(--deadline-border)] bg-[var(--deadline-bg)] text-sm text-[var(--ink)] space-y-2.5"
      >
        <p>
          <strong>Analysis error:</strong> {analysisError}
        </p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="px-3 py-1.5 text-xs font-bold rounded-sm bg-[var(--ink)] text-white hover:bg-[#2a3036] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] cursor-pointer"
          >
            Retry
          </button>
        )}
      </div>
    );
  }

  if (!hasDocument) {
    return (
      <p className="text-[15px] text-[var(--ink-muted)] leading-relaxed">
        Verified deadlines, fees, and required papers will appear here in plain
        language, linked to their exact quote on the document.
      </p>
    );
  }

  if (items.length === 0) {
    return (
      <p className="text-[15px] text-[var(--ink-muted)] leading-relaxed">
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
              aria-pressed={isSelected}
              onClick={() => onSelectItem(item.id)}
              className={`w-full text-left p-4 rounded-sm border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] ${
                item.verified
                  ? isSelected
                    ? "bg-[var(--desk-bg)] border-[var(--ink)] ring-1 ring-[var(--ink)]"
                    : "bg-[var(--paper-bg)] border-[var(--rule)] hover:border-[var(--ink)]"
                  : "bg-[var(--unverified-bg)] border-dashed border-[var(--unverified-border)]"
              }`}
            >
              {/* 1. Category */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-bold px-2 py-0.5 rounded-xs border ${
                    item.verified
                      ? meta.badgeClass
                      : "bg-white text-[var(--unverified-ink)] border-[var(--unverified-border)]"
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-xs ${
                      item.verified
                        ? meta.dotClass
                        : "bg-[var(--unverified-border)]"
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

              {/* 2. Date or amount */}
              {(item.date || item.amount) && (
                <div className="mt-2.5 flex flex-wrap gap-2 font-mono text-sm sm:text-[15px] font-semibold text-[var(--ink)]">
                  {item.date && (
                    <span className="px-2 py-0.5 bg-[var(--desk-bg)] rounded-xs border border-[var(--rule)]">
                      {item.date}
                    </span>
                  )}
                  {item.amount && (
                    <span className="px-2 py-0.5 bg-[var(--desk-bg)] rounded-xs border border-[var(--rule)]">
                      {item.amount}
                    </span>
                  )}
                </div>
              )}

              {/* 3. Explanation */}
              <div className="mt-2.5">
                <p className="text-[11px] uppercase tracking-wider font-medium text-[var(--ink-muted)] mb-0.5">
                  AI-written note
                </p>
                <p className="text-[15px] text-[var(--ink)] leading-relaxed">
                  {lang === "hi" && item.explanationHi
                    ? item.explanationHi
                    : item.explanation}
                </p>
              </div>

              {/* 4. Exact source quote */}
              <p className="mt-2.5 text-[13px] text-[var(--ink-muted)] leading-snug border-l-2 border-[var(--rule)] pl-2.5 line-clamp-3">
                &ldquo;{item.quote}&rdquo;
              </p>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function MarginNotesBody({
  props,
  lang,
  setLang,
  showLetter,
  setShowLetter,
  copied,
  setCopied,
  checkedIds,
  onToggleCheck,
  onExportIcs,
  letterText,
  exportableCount,
  verifiedCount,
}: {
  props: MarginNotesProps;
  lang: "en" | "hi";
  setLang: (l: "en" | "hi") => void;
  showLetter: boolean;
  setShowLetter: (fn: (prev: boolean) => boolean) => void;
  copied: boolean;
  setCopied: (v: boolean) => void;
  checkedIds: Record<string, boolean>;
  onToggleCheck: (id: string) => void;
  onExportIcs: () => void;
  letterText: string;
  exportableCount: number;
  verifiedCount: number;
}) {
  const whatToDoFirst = props.today
    ? getWhatToDoFirstItems(props.items, props.today)
    : [];
  const actionChecklist = props.items.filter(
    (item) => item.category === "action" && item.verified
  );
  const doneCount = actionChecklist.filter((item) => checkedIds[item.id]).length;

  return (
    <div className="space-y-4">
      {props.isSavedFallback && (
        <div
          role="status"
          className="px-3 py-2 text-xs font-medium rounded-sm border border-[var(--money-border)] bg-[var(--money-bg)] text-[var(--ink)]"
        >
          Saved AI result from {SAVED_FALLBACK_DATE}. Live AI is unavailable right now.
        </div>
      )}

      {props.items.length > 0 && (
        <div className="flex items-center justify-between gap-2">
          <div
            className="inline-flex rounded-sm border border-[var(--rule)] overflow-hidden text-xs"
            role="group"
            aria-label="Explanation language"
          >
            <button
              type="button"
              onClick={() => setLang("en")}
              className={`px-2.5 py-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--ink)] ${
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
              className={`px-2.5 py-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--ink)] ${
                lang === "hi"
                  ? "bg-[var(--ink)] text-white font-bold"
                  : "bg-[var(--desk-bg)] text-[var(--ink)]"
              }`}
            >
              हिंदी
            </button>
          </div>

          <span className="text-xs font-mono text-[var(--ink-muted)]">
            {verifiedCount}/{props.items.length} verified
          </span>
        </div>
      )}

      {/* Feature 1: What to do first (verified dated items only, sorted by date) */}
      {whatToDoFirst.length > 0 && (
        <section
          aria-label="What to do first"
          className="border border-[var(--rule)] bg-[var(--desk-bg)] rounded-sm p-3.5 space-y-2.5"
        >
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--ink)]">
            What to do first
          </h3>
          <ul className="space-y-2">
            {whatToDoFirst.map((entry) => {
              const isOverdueOrToday =
                entry.urgency === "overdue" || entry.urgency === "today";
              return (
                <li key={`first-${entry.item.id}`}>
                  <button
                    type="button"
                    onClick={() => props.onSelectItem(entry.item.id)}
                    className="w-full text-left p-2.5 rounded-sm bg-[var(--paper-bg)] border border-[var(--rule)] hover:border-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-[var(--ink)]">
                        {entry.item.date}
                      </span>
                      <span
                        className={`font-mono text-[11px] font-bold px-1.5 py-0.5 rounded-xs border ${
                          isOverdueOrToday
                            ? "bg-[var(--deadline-bg)] text-[var(--deadline-ink)] border-[var(--deadline-border)]"
                            : "bg-[var(--desk-bg)] text-[var(--ink)] border-[var(--rule)]"
                        }`}
                      >
                        {entry.statusLabel}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-[var(--ink)] leading-snug">
                      {lang === "hi" && entry.item.explanationHi
                        ? entry.item.explanationHi
                        : entry.item.explanation}
                    </p>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Feature 2: Tickable checklist for required actions and papers (in memory only) */}
      {actionChecklist.length > 0 && (
        <section
          aria-label="Required actions and papers checklist"
          className="border border-[var(--rule)] bg-[var(--paper-bg)] rounded-sm p-3.5 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--ink)]">
              Actions &amp; Papers Checklist
            </h3>
            <span className="font-mono text-xs text-[var(--ink-muted)]">
              {doneCount}/{actionChecklist.length} done
            </span>
          </div>
          <ul className="space-y-2">
            {actionChecklist.map((item) => {
              const checked = Boolean(checkedIds[item.id]);
              const checkboxId = `check-${item.id}`;
              return (
                <li
                  key={checkboxId}
                  className="flex items-start justify-between gap-2 text-sm"
                >
                  <label
                    htmlFor={checkboxId}
                    className={`flex items-start gap-2.5 cursor-pointer select-none leading-snug ${
                      checked
                        ? "line-through text-[var(--ink-muted)]"
                        : "text-[var(--ink)]"
                    }`}
                  >
                    <input
                      id={checkboxId}
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleCheck(item.id)}
                      className="mt-1 h-4 w-4 accent-[var(--ink)] rounded-xs cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]"
                    />
                    <span>
                      {lang === "hi" && item.explanationHi
                        ? item.explanationHi
                        : item.explanation}
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => props.onSelectItem(item.id)}
                    className="shrink-0 text-xs font-medium underline text-[var(--ink-muted)] hover:text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] cursor-pointer"
                  >
                    Locate
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {(exportableCount > 0 || verifiedCount > 0) && (
        <div className="flex flex-col gap-2">
          {exportableCount > 0 && (
            <button
              type="button"
              onClick={onExportIcs}
              className="w-full px-3 py-2 text-xs sm:text-sm font-bold rounded-sm border border-[var(--ink)] bg-[var(--desk-bg)] text-[var(--ink)] hover:bg-[var(--ink)] hover:text-white transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]"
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
              className="w-full px-3 py-2 text-xs sm:text-sm font-bold rounded-sm border border-[var(--rule)] bg-[var(--paper-bg)] text-[var(--ink)] hover:border-[var(--ink)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]"
            >
              {showLetter ? "Hide Draft Reply Letter" : "Draft Reply Letter"}
            </button>
          )}
          {verifiedCount > 0 && (
            <p className="text-xs text-[var(--ink-muted)] px-0.5">
              Print or Save PDF: press{" "}
              <kbd className="font-mono px-1 py-0.5 bg-[var(--desk-bg)] border border-[var(--rule)] rounded-xs text-[11px] text-[var(--ink)]">
                Ctrl+P
              </kbd>{" "}
              (or{" "}
              <kbd className="font-mono px-1 py-0.5 bg-[var(--desk-bg)] border border-[var(--rule)] rounded-xs text-[11px] text-[var(--ink)]">
                Cmd+P
              </kbd>
              ) for a verified summary.
            </p>
          )}
        </div>
      )}

      {showLetter && verifiedCount > 0 && (
        <div className="p-3 rounded-sm border border-[var(--rule)] bg-[var(--desk-bg)] space-y-2">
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
              className="text-xs font-bold underline text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] cursor-pointer"
            >
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <textarea
            readOnly
            rows={9}
            value={letterText}
            aria-label="Draft reply letter"
            className="w-full text-xs sm:text-[13px] font-mono p-2.5 rounded-sm border border-[var(--rule)] bg-[var(--paper-bg)] text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]"
          />
        </div>
      )}

      <NotesList {...props} lang={lang} />
    </div>
  );
}

export function MarginNotes(props: MarginNotesProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [lang, setLang] = useState<"en" | "hi">("en");
  const [showLetter, setShowLetter] = useState(false);
  const [copied, setCopied] = useState(false);
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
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

  function handleToggleCheck(id: string) {
    setCheckedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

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

  const sharedProps = {
    props,
    lang,
    setLang,
    showLetter,
    setShowLetter,
    copied,
    setCopied,
    checkedIds,
    onToggleCheck: handleToggleCheck,
    onExportIcs: handleExportIcs,
    letterText,
    exportableCount,
    verifiedCount,
  };

  return (
    <>
      {/* Desktop right-hand margin notes */}
      <aside
        aria-label="Margin notes"
        className="print:hidden hidden lg:block lg:col-span-5 xl:col-span-4 bg-[var(--paper-bg)] border border-[var(--rule)] rounded-sm p-5 sticky top-28 max-h-[calc(100vh-8rem)] overflow-y-auto"
      >
        <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--ink-muted)] mb-3">
          Margin Notes
        </h2>
        <MarginNotesBody {...sharedProps} />
      </aside>

      {/* Mobile bottom sheet (360px+) */}
      <div className="print:hidden lg:hidden fixed inset-x-0 bottom-0 z-30 bg-[var(--paper-bg)] border-t-2 border-[var(--ink)] shadow-lg">
        <button
          type="button"
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((prev) => !prev)}
          className="w-full px-4 py-3 flex items-center justify-between text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--ink)]"
        >
          <span className="text-sm font-bold uppercase tracking-wider text-[var(--ink)]">
            Margin Notes ({props.items.length})
          </span>
          <span className="text-xs font-mono font-bold text-[var(--ink)]">
            {mobileOpen ? "Hide" : "Open"}
          </span>
        </button>

        {mobileOpen && (
          <div className="px-4 pb-5 pt-3 max-h-[62vh] overflow-y-auto border-t border-[var(--rule)]">
            <MarginNotesBody {...sharedProps} />
          </div>
        )}
      </div>
    </>
  );
}
