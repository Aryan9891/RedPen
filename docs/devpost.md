# Devpost Submission — Redpen

## Overview
**Redpen** marks deadlines, fees/penalties, and required actions directly on official PDFs and photos of notices—with every AI-extracted claim verified in code against the original document text before it is highlighted.

## The Problem
Students and citizens routinely miss tuition deadlines, scholarship renewals, or municipal tax due dates—and pay avoidable late fees—because official notices are dense, poorly formatted, and hard to scan. Generic AI chatbots can summarize text, but they also hallucinate dates and amounts without showing proof on the original page.

## Our Solution
Redpen puts the document on a digital desk like paper marked with highlighters:
- **Red** = Deadline
- **Yellow** = Fee / Penalty / Amount
- **Blue** = Required Action / Papers

Every item extracted by AI is checked by a deterministic verification layer (`src/lib/verify.ts`):
1. The exact `quote` must exist in the extracted text.
2. Any extracted `date` or `amount` must appear inside that `quote` (supporting formats like `15th January 2027`, `15/01/2027`, `Rs. 1,500`, and `₹1500`).
3. Anything that fails is flagged **"Couldn't verify, check yourself"** and is never highlighted on the page or exported to `.ics`.

Users can click any highlight on the page to jump to its plain-language margin note (in English or Hindi), export verified deadlines to an `.ics` calendar file, and copy a draft reply letter.

## AI Used
- **Google Gemini (`gemini-3.5-flash-lite`)** via the official `@google/genai` SDK on a server-side Next.js API route (`/api/analyze`), using `responseMimeType: "application/json"` and `responseJsonSchema` generated from **Zod** schemas.
- Sample notices go through the exact same Gemini + verification pipeline as uploaded files.

## Limits & Known Failure Modes
- **Table grid-line removal & Devanagari OCR:** We added morphological grid-line removal (`src/lib/preprocessOcr.ts`) developed against our bordered table test case. On our 5 harder PDF/OCR benchmark cases, it brought deadline recall to **7/7 (100.0%)** (100% precision) and amount recall to **8/9 (88.9%)** (100% precision; missed `₹300` on the Hindi notice; 1/16 items flagged unverified; vs **100% deadline recall/precision** and **90.5% amount recall / 100% precision** on 15 clean-text notices, 10/10 unit tests passing). However, grid-line removal works on **straight tables** (and underlined text), **not tilted ones** (tested on a -2.5° tilted phone-photo table holdout), and **can slightly damage Hindi text** (e.g., `विश्वविद्यालय` → `विश्वविधालय` on a large Hindi heading holdout).
- **Blurry or low-light photos:** Client-side OCR (`tesseract.js`) accuracy drops on skewed, shadowed, or handwritten notices. Redpen detects low OCR confidence (< 60%) and displays a warning banner.
- **Multi-page / long notices:** Uploads are capped at 10 MB, 10 PDF pages, and 25,000 characters of extracted text, with IP rate limiting to protect the API quota.
- **Privacy:** Extracted plain text is sent to Google Gemini for analysis. Files are never stored on a server or database, and users are warned not to upload sensitive personal documents.

## Third-Party Tools & Libraries
- **Next.js 16 (App Router), TypeScript, Tailwind CSS** — UI & server-side API route
- **pdfjs-dist** — Client-side PDF rendering and text/word-box extraction
- **tesseract.js** — Client-side OCR for photos and scanned PDFs without a text layer
- **@google/genai** — Official Google Gemini SDK
- **Zod** — Runtime schema validation for API requests and AI outputs
- **Vitest** — Unit tests for verification and `.ics` generation
- **Vercel** — Hosting and deployment
