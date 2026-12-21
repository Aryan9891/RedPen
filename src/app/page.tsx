"use client";

import { useState } from "react";
import { buildSampleDocument } from "@/lib/samples";
import { extractImageFile } from "@/lib/extractImage";
import { extractPdfFile } from "@/lib/extractPdf";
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

  async function handleSelectFile(file: File) {
    if (file.size > MAX_FILE_BYTES) {
      setStatus({
        state: "error",
        message:
          "File is larger than 10 MB. Please upload a smaller PDF or photo.",
      });
      return;
    }

    const isPdf =
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf");
    const isImage =
      file.type.startsWith("image/") ||
      /\.(png|jpe?g|webp)$/i.test(file.name);

    if (!isPdf && !isImage) {
      setStatus({
        state: "error",
        message: "Please upload a PDF or a PNG/JPG/WebP photo.",
      });
      return;
    }

    setStatus({ state: "loading", step: "Reading document..." });

    try {
      const onProgress = (step: string) =>
        setStatus({ state: "loading", step });

      const doc = isPdf
        ? await extractPdfFile(file, onProgress)
        : await extractImageFile(file, onProgress);

      setDocument(doc);
      setItems([]);
      setActiveItemId(null);
      setStatus({ state: "ready" });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Could not read this file. Please try another notice.";
      setStatus({ state: "error", message });
    }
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
