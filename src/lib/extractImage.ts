import { removeGridLinesFromRgba } from "./preprocessOcr";
import type { DocumentData, PageData, WordBox } from "./types";

const LOW_CONFIDENCE_THRESHOLD = 60;

async function preprocessDataUrlForOcr(
  imageUrl: string,
  width: number,
  height: number
): Promise<string> {
  if (typeof document === "undefined") return imageUrl;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(imageUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const imageData = ctx.getImageData(0, 0, width, height);
      removeGridLinesFromRgba(imageData.data, width, height);
      ctx.putImageData(imageData, 0, 0);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = () => resolve(imageUrl);
    img.src = imageUrl;
  });
}

/**
 * Runs Tesseract.js OCR on a rendered page or photo data URL and returns
 * normalized word bounding boxes + confidence score.
 */
export async function extractImageFromDataUrl(
  imageUrl: string,
  pageNumber: number,
  width: number,
  height: number
): Promise<PageData> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker(["eng", "hin"]);

  try {
    const ocrInputUrl = await preprocessDataUrlForOcr(imageUrl, width, height);
    const result = await worker.recognize(ocrInputUrl, {}, { blocks: true });
    const data = result.data;

    const words: WordBox[] = [];
    const textParts: string[] = [];
    let charCursor = 0;

    const blocks = data.blocks ?? [];
    for (const block of blocks) {
      for (const paragraph of block.paragraphs) {
        for (const line of paragraph.lines) {
          let lineHasWord = false;
          for (const w of line.words) {
            const raw = w.text.trim();
            if (!raw) continue;

            if (lineHasWord) {
              textParts.push(" ");
              charCursor += 1;
            }

            const charStart = charCursor;
            const charEnd = charStart + raw.length;
            textParts.push(raw);
            charCursor = charEnd;
            lineHasWord = true;

            const x0 = Math.max(0, w.bbox.x0);
            const y0 = Math.max(0, w.bbox.y0);
            const x1 = Math.min(width, w.bbox.x1);
            const y1 = Math.min(height, w.bbox.y1);

            words.push({
              text: raw,
              x: x0 / width,
              y: y0 / height,
              width: Math.max(0, x1 - x0) / width,
              height: Math.max(0, y1 - y0) / height,
              page: pageNumber,
              charStart,
              charEnd,
            });
          }
          if (lineHasWord) {
            textParts.push("\n");
            charCursor += 1;
          }
        }
      }
    }

    const text = textParts.join("").trimEnd();

    return {
      pageNumber,
      width,
      height,
      imageUrl,
      text,
      words,
      ocrConfidence: data.confidence,
    };
  } finally {
    await worker.terminate();
  }
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not decode this image file."));
    };
    img.src = url;
  });
}

/**
 * Loads an uploaded image file, normalizes its size on a canvas, and runs OCR.
 */
export async function extractImageFile(
  file: File,
  onProgress?: (step: string) => void
): Promise<DocumentData> {
  onProgress?.("Loading image...");
  const img = await loadImageElement(file);

  const maxDim = 2000;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Browser canvas is unavailable.");
  }
  ctx.drawImage(img, 0, 0, width, height);
  const imageUrl = canvas.toDataURL("image/png");

  onProgress?.("Reading text from photo (OCR)...");
  const page = await extractImageFromDataUrl(imageUrl, 1, width, height);

  if (page.text.trim().length === 0) {
    throw new Error(
      "No readable text was found in this image. Please try a clearer photo in brighter light."
    );
  }

  const isLowConfidence =
    (page.ocrConfidence ?? 100) < LOW_CONFIDENCE_THRESHOLD ||
    page.words.length < 5;

  return {
    id: `image-${Date.now()}`,
    title: file.name,
    sourceType: "image",
    pages: [page],
    fullText: page.text,
    isLowConfidence,
  };
}

