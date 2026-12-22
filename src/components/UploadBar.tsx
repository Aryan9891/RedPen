"use client";

import { useRef } from "react";
import { SAMPLE_NOTICES } from "@/lib/samples";

interface UploadBarProps {
  activeSampleId: string | null;
  isBusy: boolean;
  onSelectFile: (file: File) => void;
  onSelectSample: (sampleId: string) => void;
}

export function UploadBar({
  activeSampleId,
  isBusy,
  onSelectFile,
  onSelectSample,
}: UploadBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="print:hidden">
      <header className="sticky top-0 z-30 border-b border-[var(--rule)] bg-[var(--paper-bg)] shadow-2xs">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-2.5 sm:py-3 flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="inline-block w-2.5 h-6 rounded-xs bg-[var(--deadline-border)]"
              />
              <span className="text-xl font-bold tracking-tight text-[var(--ink)]">
                Redpen
              </span>
              <span className="text-xs sm:text-sm text-[var(--ink-muted)] hidden md:inline">
                Mark deadlines, fees, and actions on the notice itself
              </span>
            </div>

            <div
              className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs font-medium"
              aria-label="Highlight colour legend"
            >
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 sm:py-1 rounded-xs border border-[var(--rule)] bg-[var(--desk-bg)] text-[var(--ink)]">
                <span className="w-2.5 h-2.5 rounded-xs bg-[var(--deadline-border)]" />
                Deadline
              </span>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 sm:py-1 rounded-xs border border-[var(--rule)] bg-[var(--desk-bg)] text-[var(--ink)]">
                <span className="w-2.5 h-2.5 rounded-xs bg-[var(--money-border)]" />
                Fee / Penalty
              </span>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 sm:py-1 rounded-xs border border-[var(--rule)] bg-[var(--desk-bg)] text-[var(--ink)]">
                <span className="w-2.5 h-2.5 rounded-xs bg-[var(--action-border)]" />
                Action / Papers
              </span>
            </div>
          </div>

          <nav
            aria-label="Document source"
            className="flex flex-wrap items-center gap-2"
          >
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,image/png,image/jpeg,image/webp"
              className="sr-only"
              aria-label="Upload PDF or photo of a notice"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onSelectFile(file);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              disabled={isBusy}
              onClick={() => inputRef.current?.click()}
              className="px-3.5 py-2 text-sm font-bold rounded-sm bg-[var(--ink)] text-white hover:bg-[#2a3036] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] disabled:opacity-50 cursor-pointer"
            >
              Upload PDF or Photo
            </button>

            <span className="text-xs text-[var(--ink-muted)] px-1">
              or try a sample:
            </span>

            {SAMPLE_NOTICES.map((sample) => {
              const isActive = activeSampleId === sample.id;
              return (
                <button
                  key={sample.id}
                  type="button"
                  disabled={isBusy}
                  aria-pressed={isActive}
                  onClick={() => onSelectSample(sample.id)}
                  className={`px-3 py-1.5 text-xs sm:text-[13px] font-medium rounded-sm border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] disabled:opacity-50 cursor-pointer ${
                    isActive
                      ? "bg-[var(--ink)] text-white border-[var(--ink)]"
                      : "bg-[var(--desk-bg)] text-[var(--ink)] border-[var(--rule)] hover:border-[var(--ink)]"
                  }`}
                >
                  {sample.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Responsible AI & privacy notice (non-sticky so it doesn't crowd small viewports) */}
      <div className="border-b border-[var(--rule)] bg-[var(--desk-bg)]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-1.5 text-xs text-[var(--ink-muted)]">
          Privacy: Extracted text is sent to Google Gemini to locate items. Files are never stored. Do not upload sensitive personal documents. Max file size: 10 MB.
        </div>
      </div>
    </div>
  );
}
