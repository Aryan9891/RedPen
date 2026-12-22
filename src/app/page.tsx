"use client";

import { useState } from "react";
import { buildSampleDocument } from "@/lib/samples";
import { getSavedSampleItems } from "@/lib/sampleFallback";
import { extractImageFile } from "@/lib/extractImage";
import { extractPdfFile } from "@/lib/extractPdf";
import { verifyAnalysisItems } from "@/lib/verify";
import type { NoticeItemInput } from "@/lib/schema";
import type {
  AnalyzedItem,
  DocumentData,
  WorkspaceStatus,
} from "@/lib/types";
import { UploadBar } from "@/components/UploadBar";
import { DocumentViewer } from "@/components/DocumentViewer";
import { MarginNotes } from "@/components/MarginNotes";
import { PrintSummary } from "@/components/PrintSummary";
import { EmptyState, ErrorState, LoadingState } from "@/components/StatusStates";

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const ANALYZE_TIMEOUT_MS = 25000;

export default function Home() {
  const [document, setDocument] = useState<DocumentData | null>(null);
  const [items, setItems] = useState<AnalyzedItem[]>([]);
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [status, setStatus] = useState<WorkspaceStatus>({ state: "empty" });
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [isSavedFallback, setIsSavedFallback] = useState(false);
  const [analysisDate, setAnalysisDate] = useState<Date | null>(null);

  async function analyzeDocument(doc: DocumentData) {
    setDocument(doc);
    setItems([]);
    setActiveItemId(null);
    setAnalysisError(null);
    setIsSavedFallback(false);
    setAnalysisDate(new Date());
    setStatus({
      state: "loading",
      step: "Finding deadlines, fees, and actions with Gemini...",
    });

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ANALYZE_TIMEOUT_MS);

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: doc.fullText }),
        signal: controller.signal,
      });

      const payload = (await res.json()) as {
        items?: NoticeItemInput[];
        error?: string;
      };

      if (!res.ok || !Array.isArray(payload.items)) {
        if (doc.sourceType === "sample") {
          const saved = getSavedSampleItems(doc.id);
          if (saved) {
            setItems(verifyAnalysisItems(saved, doc));
            setIsSavedFallback(true);
            setStatus({ state: "ready" });
            return;
          }
        }
        setAnalysisError(
          payload.error ?? "Analysis failed. Please try again."
        );
        setStatus({ state: "ready" });
        return;
      }

      const verified = verifyAnalysisItems(payload.items, doc);
      setItems(verified);
      setStatus({ state: "ready" });
    } catch {
      if (doc.sourceType === "sample") {
        const saved = getSavedSampleItems(doc.id);
        if (saved) {
          setItems(verifyAnalysisItems(saved, doc));
          setIsSavedFallback(true);
          setStatus({ state: "ready" });
          return;
        }
      }
      setAnalysisError(
        "Could not reach the analysis service. Check your connection and try again."
      );
      setStatus({ state: "ready" });
    } finally {
      clearTimeout(timer);
    }
  }

  async function handleSelectSample(sampleId: string) {
    setStatus({ state: "loading", step: "Putting sample notice on the desk..." });
    setAnalysisError(null);
    setIsSavedFallback(false);
    try {
      const doc = buildSampleDocument(sampleId);
      await analyzeDocument(doc);
    } catch {
      setStatus({
        state: "error",
        message: "Failed to render the sample notice.",
      });
    }
  }

  async function handleSelectFile(file: File) {
    setDocument(null);
    setItems([]);
    setActiveItemId(null);
    setAnalysisError(null);
    setIsSavedFallback(false);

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

      await analyzeDocument(doc);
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
    setAnalysisError(null);
    setIsSavedFallback(false);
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

      <main className="print:hidden flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section
          aria-label="Document surface"
          className="lg:col-span-7 xl:col-span-8"
        >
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
          key={document?.id ?? "empty"}
          documentTitle={document?.title}
          items={items}
          activeItemId={activeItemId}
          onSelectItem={setActiveItemId}
          hasDocument={status.state === "ready" && document !== null}
          analysisError={analysisError}
          isSavedFallback={isSavedFallback}
          today={analysisDate}
          onRetry={document ? () => analyzeDocument(document) : undefined}
        />
      </main>

      {status.state === "ready" && document && (
        <PrintSummary document={document} items={items} today={analysisDate} />
      )}
    </div>
  );
}
