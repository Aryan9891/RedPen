"use client";

import { useState } from "react";
import { buildSampleDocument } from "@/lib/samples";
import type {
  AnalyzedItem,
  DocumentData,
  WorkspaceStatus,
} from "@/lib/types";
import { UploadBar } from "@/components/UploadBar";
import { DocumentViewer } from "@/components/DocumentViewer";
import { MarginNotes } from "@/components/MarginNotes";
import { EmptyState, ErrorState, LoadingState } from "@/components/StatusStates";

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export default function Home() {
  const [document, setDocument] = useState<DocumentData | null>(null);
  const [items, setItems] = useState<AnalyzedItem[]>([]);
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [status, setStatus] = useState<WorkspaceStatus>({ state: "empty" });

  function handleSelectSample(sampleId: string) {
    setStatus({ state: "loading", step: "Putting sample notice on the desk..." });
    try {
      const doc = buildSampleDocument(sampleId);
      setDocument(doc);
      setItems([]);
      setActiveItemId(null);
      setStatus({ state: "ready" });
    } catch {
      setStatus({
        state: "error",
        message: "Failed to render the sample notice.",
      });
    }
  }

  function handleSelectFile(file: File) {
    if (file.size > MAX_FILE_BYTES) {
      setStatus({
        state: "error",
        message:
          "File is larger than 10 MB. Please upload a smaller PDF or photo.",
      });
      return;
    }

    setStatus({
      state: "error",
      message:
        "PDF & photo extraction will be enabled in Step 3. Try one of the 3 sample notices for now.",
    });
  }

  function handleReset() {
    setDocument(null);
    setItems([]);
    setActiveItemId(null);
    setStatus({ state: "empty" });
  }

  return (
    <div className="min-h-screen flex flex-col pb-16 lg:pb-6">
      <UploadBar
        activeSampleId={document?.sourceType === "sample" ? document.id : null}
        isBusy={status.state === "loading"}
        onSelectFile={handleSelectFile}
        onSelectSample={handleSelectSample}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section aria-label="Document surface" className="lg:col-span-8">
          {status.state === "empty" && (
            <EmptyState onSelectSample={handleSelectSample} />
          )}
          {status.state === "loading" && <LoadingState step={status.step} />}
          {status.state === "error" && (
            <ErrorState message={status.message} onReset={handleReset} />
          )}
          {status.state === "ready" && document && (
            <DocumentViewer
              document={document}
              items={items}
              activeItemId={activeItemId}
              onSelectItem={setActiveItemId}
            />
          )}
        </section>

        <MarginNotes
          items={items}
          activeItemId={activeItemId}
          onSelectItem={setActiveItemId}
          hasDocument={status.state === "ready" && document !== null}
        />
      </main>
    </div>
  );
}
