import { extractImageFromDataUrl } from "./extractImage";
import type { DocumentData, PageData, WordBox } from "./types";

const MAX_PDF_PAGES = 10;
const MIN_TEXT_CHARS_PER_PAGE = 15;
const LOW_CONFIDENCE_THRESHOLD = 60;

interface PdfTextItemLike {
  str: string;
  transform: number[];
  width: number;
  height: number;
  hasEOL?: boolean;
}

/**
 * Extracts text and normalized word bounding boxes from a PDF using pdfjs-dist.
 * If a page has no embedded text layer (scanned PDF), falls back to Tesseract OCR.
 */
export async function extractPdfFile(
  file: File,
  onProgress?: (step: string) => void
): Promise<DocumentData> {
  onProgress?.("Loading PDF...");
  const pdfjsLib = await import("pdfjs-dist");
  pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: buffer });
  const pdf = await loadingTask.promise;

  if (pdf.numPages > MAX_PDF_PAGES) {
    throw new Error(
      `This PDF has ${pdf.numPages} pages. Please upload a notice up to ${MAX_PDF_PAGES} pages.`
    );
  }

  const pages: PageData[] = [];
  let isLowConfidence = false;

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    onProgress?.(`Rendering page ${pageNum} of ${pdf.numPages}...`);
    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale: 2 });

    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Browser canvas is unavailable.");
    }

    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    const imageUrl = canvas.toDataURL("image/png");

    const textContent = await page.getTextContent();
    const rawItems = textContent.items.filter(
      (it): it is typeof it & PdfTextItemLike =>
        "str" in it && typeof it.str === "string"
    );

    const joinedRaw = rawItems.map((it) => it.str.trim()).join("");

    if (joinedRaw.length < MIN_TEXT_CHARS_PER_PAGE) {
      // Scanned PDF page with no text layer -> fall back to OCR
      onProgress?.(
        `Page ${pageNum} has no text layer — running OCR...`
      );
      const ocrPage = await extractImageFromDataUrl(
        imageUrl,
        pageNum,
        canvas.width,
        canvas.height
      );
      if ((ocrPage.ocrConfidence ?? 100) < LOW_CONFIDENCE_THRESHOLD) {
        isLowConfidence = true;
      }
      pages.push(ocrPage);
      continue;
    }

    const words: WordBox[] = [];
    const textParts: string[] = [];
    let charCursor = 0;

    for (const item of rawItems) {
      const str = item.str;
      if (!str || str.trim().length === 0) {
        if (item.hasEOL) {
          textParts.push("\n");
          charCursor += 1;
        }
        continue;
      }

      const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
      const itemX = tx[4];
      const fontHeight = Math.hypot(tx[2], tx[3]) || (item.height * viewport.scale) || 16;
      const itemY = tx[5] - fontHeight * 0.85;
      const totalItemWidth = Math.max(1, item.width * viewport.scale);

      ctx.font = `${fontHeight}px Arial, Helvetica, sans-serif`;
      const totalMeasuredWidth = Math.max(0.01, ctx.measureText(str).width);

      const tokens = str.split(/(\s+)/);
      let offsetChars = 0;

      for (const token of tokens) {
        if (!token) continue;
        const prefixMeasured = ctx.measureText(str.slice(0, offsetChars)).width;
        const tokenMeasured = ctx.measureText(token).width;
        const tokenWidth = totalItemWidth * (tokenMeasured / totalMeasuredWidth);
        const tokenX = itemX + totalItemWidth * (prefixMeasured / totalMeasuredWidth);

        if (token.trim().length > 0) {
          if (
            textParts.length > 0 &&
            !textParts[textParts.length - 1].endsWith("\n") &&
            !textParts[textParts.length - 1].endsWith(" ")
          ) {
            textParts.push(" ");
            charCursor += 1;
          }

          const charStart = charCursor;
          const charEnd = charStart + token.length;
          textParts.push(token);
          charCursor = charEnd;

          words.push({
            text: token,
            x: Math.max(0, tokenX / canvas.width),
            y: Math.max(0, itemY / canvas.height),
            width: Math.min(1, tokenWidth / canvas.width),
            height: Math.min(1, (fontHeight * 1.15) / canvas.height),
            page: pageNum,
            charStart,
            charEnd,
          });
        }

        offsetChars += token.length;
      }

      if (item.hasEOL) {
        textParts.push("\n");
        charCursor += 1;
      }
    }

    pages.push({
      pageNumber: pageNum,
      width: canvas.width,
      height: canvas.height,
      imageUrl,
      text: textParts.join("").trimEnd(),
      words,
    });
  }

  const fullText = pages.map((p) => p.text).join("\n\n").trim();
  if (!fullText) {
    throw new Error("No readable text was found in this PDF.");
  }

  return {
    id: `pdf-${Date.now()}`,
    title: file.name,
    sourceType: "pdf",
    pages,
    fullText,
    isLowConfidence,
  };
}
