"use client";

import { useEffect } from "react";
import type { AnalyzedItem, DocumentData } from "@/lib/types";

interface DocumentViewerProps {
  document: DocumentData;
  items: AnalyzedItem[];
  activeItemId: string | null;
  onSelectItem: (id: string) => void;
}

const CATEGORY_STYLES = {
  deadline: {
    bg: "var(--deadline-bg)",
    border: "var(--deadline-border)",
    label: "Deadline",
  },
  money: {
    bg: "var(--money-bg)",
    border: "var(--money-border)",
    label: "Fee / Penalty",
  },
  action: {
    bg: "var(--action-bg)",
    border: "var(--action-border)",
    label: "Action / Papers",
  },
} as const;

export function DocumentViewer({
  document,
  items,
  activeItemId,
  onSelectItem,
}: DocumentViewerProps) {
  const verifiedItems = items.filter((item) => item.verified && item.boxes.length > 0);

  useEffect(() => {
    if (!activeItemId) return;
    const el = window.document.querySelector(
      `[data-highlight-id="${activeItemId}"]`
    );
    if (el) {
      const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      el.scrollIntoView({
        behavior: reduced ? "auto" : "smooth",
        block: "center",
      });
    }
  }, [activeItemId]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <h1 className="text-base sm:text-lg font-bold text-[var(--ink)]">
          {document.title}
        </h1>
        <span className="text-xs font-mono text-[var(--ink-muted)]">
          {document.pages.length}{" "}
          {document.pages.length === 1 ? "page" : "pages"}
        </span>
      </div>

      {document.isLowConfidence && (
        <div
          role="alert"
          className="border border-[var(--money-border)] bg-[var(--money-bg)] text-[var(--ink)] px-4 py-3 rounded-sm text-sm"
        >
          <strong>Blurry or low-contrast image detected:</strong> OCR confidence
          is low. Some words may be misread—please check every highlight against
          the original photo or retake it in brighter light.
        </div>
      )}

      {document.pages.map((page) => {
        const pageContextHighlights = verifiedItems.flatMap((item) => {
          const primarySet = new Set(item.primaryBoxes ?? item.boxes);
          return item.boxes
            .filter((b) => b.page === page.pageNumber && !primarySet.has(b))
            .map((box, idx) => ({ item, box, idx }));
        });
        const pagePrimaryHighlights = verifiedItems.flatMap((item) =>
          (item.primaryBoxes ?? item.boxes)
            .filter((b) => b.page === page.pageNumber)
            .map((box, idx) => ({ item, box, idx }))
        );

        return (
          <div
            key={page.pageNumber}
            className="relative bg-[var(--paper-bg)] border border-[var(--rule)] shadow-sm rounded-sm overflow-hidden"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={page.imageUrl}
              alt={`${document.title} — Page ${page.pageNumber}`}
              className="w-full h-auto block select-none"
            />

            {/* Marker highlight overlay */}
            <div
              className="absolute inset-0 pointer-events-none"
              aria-hidden="false"
            >
              {/* Faint neutral underline for supporting context words in the quote */}
              {pageContextHighlights.map(({ item, box, idx }) => (
                <span
                  key={`${item.id}-ctx-${idx}`}
                  style={{
                    left: `${box.x * 100}%`,
                    top: `${box.y * 100}%`,
                    width: `${box.width * 100}%`,
                    height: `${box.height * 100}%`,
                    borderBottom: "1.5px solid rgba(82, 91, 102, 0.38)",
                  }}
                  className="absolute pointer-events-none"
                />
              ))}

              {/* Primary semantic highlights: red=date, yellow=money, blue=action */}
              {pagePrimaryHighlights.map(({ item, box, idx }) => {
                const style = CATEGORY_STYLES[item.category];
                const isSelected = activeItemId === item.id;
                return (
                  <button
                    key={`${item.id}-${idx}`}
                    type="button"
                    data-highlight-id={item.id}
                    data-highlight-category={item.category}
                    onClick={() => onSelectItem(item.id)}
                    aria-label={`${style.label}: ${item.explanation}`}
                    style={{
                      left: `${box.x * 100}%`,
                      top: `${box.y * 100}%`,
                      width: `${box.width * 100}%`,
                      height: `${box.height * 100}%`,
                      backgroundColor: style.bg,
                      borderBottom: `2px solid ${style.border}`,
                      animationDelay: `${Math.min(idx * 40, 240)}ms`,
                    }}
                    className={`marker-highlight pointer-events-auto absolute z-10 rounded-[2px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ink)] ${
                      isSelected ? "ring-2 ring-[var(--ink)] z-20" : ""
                    }`}
                  />
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

