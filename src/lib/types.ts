export type ItemCategory = "deadline" | "money" | "action";

export interface WordBox {
  text: string;
  /** Normalized 0..1 coordinates relative to page width/height */
  x: number;
  y: number;
  width: number;
  height: number;
  page: number;
  charStart: number;
  charEnd: number;
}

export interface PageData {
  pageNumber: number;
  width: number;
  height: number;
  imageUrl: string;
  text: string;
  words: WordBox[];
  ocrConfidence?: number;
}

export interface DocumentData {
  id: string;
  title: string;
  sourceType: "sample" | "pdf" | "image";
  pages: PageData[];
  fullText: string;
  isLowConfidence?: boolean;
}

export interface AnalyzedItem {
  id: string;
  category: ItemCategory;
  explanation: string;
  explanationHi?: string;
  date: string | null;
  amount: string | null;
  quote: string;
  verified: boolean;
  verificationNote?: string;
  boxes: WordBox[];
  /** Subset of `boxes` matching only the date (for deadline) or amount (for money), or all boxes (for action). */
  primaryBoxes?: WordBox[];
}

export type WorkspaceStatus =
  | { state: "empty" }
  | { state: "loading"; step: string }
  | { state: "error"; message: string }
  | { state: "ready" };

