"use client";

interface EmptyStateProps {
  onSelectSample: (sampleId: string) => void;
}

export function EmptyState({ onSelectSample }: EmptyStateProps) {
  return (
    <div className="bg-[var(--paper-bg)] border border-[var(--rule)] shadow-xs rounded-sm min-h-[480px] p-6 sm:p-10 flex flex-col justify-center items-center text-center">
      <div className="max-w-md space-y-4">
        <h1 className="text-xl font-bold text-[var(--ink)]">
          Put a notice on the desk
        </h1>
        <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
          Upload a PDF or photo of an official notice, or open one of the three
          sample notices. Redpen marks verified deadlines, fees, and required
          actions directly on the page.
        </p>
        <div className="pt-2 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => onSelectSample("sample-university-fee")}
            className="px-3.5 py-2 text-xs font-bold rounded-sm bg-[var(--desk-bg)] text-[var(--ink)] border border-[var(--rule)] hover:border-[var(--ink)] cursor-pointer"
          >
            Try University Fee Notice
          </button>
          <button
            type="button"
            onClick={() => onSelectSample("sample-municipal-tax")}
            className="px-3.5 py-2 text-xs font-bold rounded-sm bg-[var(--desk-bg)] text-[var(--ink)] border border-[var(--rule)] hover:border-[var(--ink)] cursor-pointer"
          >
            Try Municipal Tax Notice
          </button>
        </div>
      </div>
    </div>
  );
}

export function LoadingState({ step }: { step: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-[var(--paper-bg)] border border-[var(--rule)] shadow-xs rounded-sm min-h-[480px] p-6 sm:p-10 flex flex-col justify-center items-center text-center"
    >
      <div className="max-w-sm space-y-3">
        <div className="w-8 h-1 bg-[var(--deadline-border)] mx-auto animate-pulse" />
        <p className="text-base font-bold text-[var(--ink)]">{step}</p>
        <p className="text-xs text-[var(--ink-muted)]">
          Text is processed locally first; only extracted text is sent to Gemini.
        </p>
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
      className="bg-[var(--paper-bg)] border border-[var(--deadline-border)] shadow-xs rounded-sm min-h-[320px] p-6 sm:p-10 flex flex-col justify-center items-center text-center"
    >
      <div className="max-w-md space-y-3">
        <h2 className="text-lg font-bold text-[var(--deadline-ink)]">
          Could not read this notice
        </h2>
        <p className="text-sm text-[var(--ink)]">{message}</p>
        <button
          type="button"
          onClick={onReset}
          className="px-4 py-2 text-xs font-bold rounded-sm bg-[var(--ink)] text-white hover:bg-[#2a3036] cursor-pointer"
        >
          Clear desk and try again
        </button>
      </div>
    </div>
  );
}

