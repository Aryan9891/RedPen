export default function Home() {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Top workspace bar */}
      <header className="border-b border-[var(--rule)] bg-[var(--paper-bg)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="inline-block w-2.5 h-6 rounded-xs bg-[var(--deadline-border)]"
            />
            <span className="text-xl font-bold tracking-tight text-[var(--ink)]">
              Redpen
            </span>
            <span className="text-xs text-[var(--ink-muted)] hidden sm:inline">
              Mark deadlines, fees, and actions on the notice itself
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded border border-[var(--rule)] bg-[var(--desk-bg)]">
              <span className="w-2.5 h-2.5 rounded-xs bg-[var(--deadline-border)]" />
              Deadline
            </span>
            <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded border border-[var(--rule)] bg-[var(--desk-bg)]">
              <span className="w-2.5 h-2.5 rounded-xs bg-[var(--money-border)]" />
              Fee / Penalty
            </span>
            <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded border border-[var(--rule)] bg-[var(--desk-bg)]">
              <span className="w-2.5 h-2.5 rounded-xs bg-[var(--action-border)]" />
              Action / Papers
            </span>
          </div>
        </div>

        {/* Responsible AI & privacy notice */}
        <div className="border-t border-[var(--rule)] bg-[var(--desk-bg)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-1.5 text-xs text-[var(--ink-muted)]">
            Privacy: Extracted text is sent to Google Gemini to locate items. Files are never stored. Do not upload sensitive personal documents.
          </div>
        </div>
      </header>

      {/* Main desk: document left, margin notes right (mobile: stacked / bottom sheet in next step) */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section
          aria-label="Document surface"
          className="lg:col-span-8 bg-[var(--paper-bg)] border border-[var(--rule)] shadow-xs rounded-sm min-h-[520px] p-6 sm:p-10 flex flex-col justify-center items-center text-center"
        >
          <div className="max-w-md space-y-3">
            <h1 className="text-xl font-bold text-[var(--ink)]">
              Put a notice on the desk
            </h1>
            <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
              Upload a PDF or photo of an official notice, or pick one of the
              three sample notices. Redpen will mark verified deadlines,
              amounts, and required actions directly on the page.
            </p>
            <p className="text-xs font-mono text-[var(--ink-muted)] pt-2">
              Workspace ready — sample notices &amp; upload controls coming in Step 2.
            </p>
          </div>
        </section>

        <aside
          aria-label="Margin notes"
          className="lg:col-span-4 bg-[var(--paper-bg)] border border-[var(--rule)] rounded-sm p-5"
        >
          <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--ink-muted)] mb-2">
            Margin Notes
          </h2>
          <p className="text-sm text-[var(--ink-muted)]">
            Verified deadlines, fees, and required papers will appear here in
            plain language, linked to their exact quote on the document.
          </p>
        </aside>
      </main>
    </div>
  );
}
