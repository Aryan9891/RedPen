"use client";

import { SAMPLE_NOTICES } from "@/lib/samples";

interface EmptyStateProps {
  onSelectSample: (sampleId: string) => void;
}

export function EmptyState({ onSelectSample }: EmptyStateProps) {
  return (
    <div className="bg-[var(--paper-bg)] border border-[var(--rule)] shadow-xs rounded-sm min-h-[520px] p-6 sm:p-10 flex flex-col justify-center items-center">
      <div className="max-w-lg w-full space-y-6">
        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-bold text-[var(--ink)]">
            Put a notice on the desk
          </h1>
          <p className="text-base text-[var(--ink-muted)] leading-relaxed">
            Upload a PDF or photo of an official notice, or open one of the
            three sample notices below. Redpen marks verified deadlines, fees,
            and required actions directly on the page.
          </p>
        </div>

        <ol className="border-y border-[var(--rule)] py-4 space-y-2 text-sm text-[var(--ink)]">
          <li className="flex items-baseline gap-3">
            <span className="font-mono text-xs font-bold text-[var(--ink-muted)]">
              01
            </span>
            <span>Text is read locally in your browser (PDF text or OCR).</span>
          </li>
          <li className="flex items-baseline gap-3">
            <span className="font-mono text-xs font-bold text-[var(--ink-muted)]">
              02
            </span>
            <span>
              Gemini locates deadlines, fees, and actions with exact quotes.
            </span>
          </li>
          <li className="flex items-baseline gap-3">
            <span className="font-mono text-xs font-bold text-[var(--ink-muted)]">
              03
            </span>
            <span>
              Code checks every quote, date, and amount before highlighting.
            </span>
          </li>
        </ol>

        <div className="space-y-2 text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
            Try a sample notice
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {SAMPLE_NOTICES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => onSelectSample(sample.id)}
                className="px-3.5 py-2 text-sm font-bold rounded-sm bg-[var(--desk-bg)] text-[var(--ink)] border border-[var(--rule)] hover:border-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] cursor-pointer"
              >
                {sample.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function getLoadingStage(step: string): number {
  const lower = step.toLowerCase();
  if (lower.includes("gemini") || lower.includes("finding")) return 2;
  if (lower.includes("verify")) return 3;
  return 1;
}

export function LoadingState({ step }: { step: string }) {
  const stage = getLoadingStage(step);
  const stages = [
    { num: 1, label: "Read document" },
    { num: 2, label: "Find items" },
    { num: 3, label: "Verify quotes" },
  ];

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-[var(--paper-bg)] border border-[var(--rule)] shadow-xs rounded-sm min-h-[520px] p-6 sm:p-10 flex flex-col justify-center items-center"
    >
      <div className="max-w-md w-full space-y-6">
        <div className="space-y-2 text-center">
          <div className="w-10 h-1 bg-[var(--deadline-border)] mx-auto motion-safe:animate-pulse" />
          <p className="text-lg font-bold text-[var(--ink)]">{step}</p>
          <p className="text-sm text-[var(--ink-muted)]">
            Files stay in your browser; only extracted text goes to Gemini.
          </p>
        </div>

        <ol className="flex items-center justify-between gap-2 border border-[var(--rule)] bg-[var(--desk-bg)] rounded-sm px-3 py-2.5 text-xs">
          {stages.map((s) => {
            const active = stage === s.num;
            const done = stage > s.num;
            return (
              <li
                key={s.num}
                className={`flex items-center gap-1.5 ${
                  active
                    ? "font-bold text-[var(--ink)]"
                    : done
                    ? "text-[var(--ink)]"
                    : "text-[var(--ink-muted)]"
                }`}
              >
                <span
                  className={`inline-flex items-center justify-center w-5 h-5 rounded-xs font-mono text-[11px] border ${
                    active
                      ? "bg-[var(--ink)] text-white border-[var(--ink)]"
                      : done
                      ? "bg-white text-[var(--ink)] border-[var(--ink)]"
                      : "bg-white text-[var(--ink-muted)] border-[var(--rule)]"
                  }`}
                >
                  {s.num}
                </span>
                <span>{s.label}</span>
              </li>
            );
          })}
        </ol>

        {/* Subtle paper skeleton */}
        <div
          aria-hidden="true"
          className="border border-[var(--rule)] rounded-sm p-5 space-y-3 bg-white"
        >
          <div className="h-3.5 w-2/3 bg-[var(--desk-bg)] rounded-xs motion-safe:animate-pulse" />
          <div className="h-2.5 w-full bg-[var(--desk-bg)] rounded-xs motion-safe:animate-pulse" />
          <div className="h-2.5 w-5/6 bg-[var(--desk-bg)] rounded-xs motion-safe:animate-pulse" />
          <div className="h-2.5 w-4/6 bg-[var(--desk-bg)] rounded-xs motion-safe:animate-pulse" />
        </div>
      </div>
    </div>
  );
}

export function ErrorState({
  message,
  onReset,
}: {
  message: string;
  onReset: () => void;
}) {
  return (
    <div
      role="alert"
      className="bg-[var(--paper-bg)] border border-[var(--deadline-border)] shadow-xs rounded-sm min-h-[340px] p-6 sm:p-10 flex flex-col justify-center items-center text-center"
    >
      <div className="max-w-md space-y-4">
        <h2 className="text-xl font-bold text-[var(--deadline-ink)]">
          Could not read this notice
        </h2>
        <p className="text-base text-[var(--ink)] leading-relaxed">{message}</p>
        <button
          type="button"
          onClick={onReset}
          className="px-4 py-2 text-sm font-bold rounded-sm bg-[var(--ink)] text-white hover:bg-[#2a3036] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] cursor-pointer"
        >
          Clear desk and try again
        </button>
      </div>
    </div>
  );
}
