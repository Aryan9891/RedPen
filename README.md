# Redpen

**Mark deadlines, fees, and required actions directly on official notices—verified against the original text.**

Built for **SLAY HACKS 2026**.

- **Live App:** <https://redpen-slayhacks.vercel.app>
- **Repository:** <https://github.com/Aryan9891/RedPen>

---

## Why Redpen?

People miss deadlines and pay avoidable penalties because official notices bury dates, fees, and required papers in dense text. Instead of a generic chat summary, **Redpen** treats the document like paper on a desk:

1. **Upload a PDF or photo** (or open one of 3 sample notices—no login required).
2. **Client-side text & position extraction** using `pdfjs-dist` (with automatic `tesseract.js` OCR fallback for scanned PDFs and photos).
3. **Structured AI extraction** via server-side Google Gemini (`gemini-3.5-flash-lite` through `@google/genai`), validated with **Zod**.
4. **Deterministic code verification** (`src/lib/verify.ts`): every quote must appear in the extracted document text, and every extracted date or amount must appear inside its quote (handling formats like `15th January 2027`, `15/01/2027`, `Rs. 1,500`, `₹1500`). Anything that fails is marked **"Couldn't verify, check yourself"** and never highlighted as fact.
5. **Proof-on-the-page**: clicking a highlight on the paper focuses its margin note, and clicking a margin note focuses the highlight.
6. **Export & Extras**: download verified deadlines as an `.ics` calendar file, toggle **English / हिंदी** plain-language explanations, and generate an editable **Draft Reply Letter** grounded in verified items.

---

## Architecture

```mermaid
flowchart LR
  U[User: PDF / Photo / Sample] --> E[Browser: pdfjs-dist & tesseract.js]
  E -->|Text + Word Bounding Boxes| API[/POST /api/analyze/]
  API -->|Rate Limit + Size Check + Zod| G[Google Gemini API]
  G -->|Strict JSON| V[verify.ts: Quote, Date & Amount Check]
  V -->|Verified| H[Paper Highlights + Margin Notes + .ics + Reply Letter]
  V -->|Failed Check| F[Flagged: Could not verify, check yourself]
```

---

## Local Setup

### Prerequisites

- Node.js 20+ (tested on Node 26.15.1)
- A Google Gemini API key

### Steps

```bash
git clone https://github.com/Aryan9891/RedPen.git
cd RedPen
npm install
cp .env.example .env.local
```

Add your key to `.env.local`:

```env
GEMINI_API_KEY=your_actual_key_here
```

Run the development server:

```bash
npm run dev
```

Open <http://localhost:3000>.

### Tests & Evaluation

```bash
npm test          # Vitest unit tests (verification + .ics export)
npm run lint      # ESLint
npm run build     # Next.js production build
npm run eval      # 15-notice evaluation benchmark (offline + live if GEMINI_API_KEY is set)
```

---

## Benchmark Results

Evaluated end-to-end using the exact same prompt, Zod schema, `gemini-3.5-flash-lite` model call, and `verifyAnalysisItems` pipeline used by `/api/analyze` (`npm run eval`):

| Suite | Deadlines Recall | Deadlines Precision | Amounts Recall | Amounts Precision | Verification Rejections |
| --- | --- | --- | --- | --- | --- |
| **15 Fictional Text Notices** ([`eval/dataset.json`](eval/dataset.json)) | **16/16 (100.0%)** | **17/17 (100.0%)** | **19/21 (90.5%)** | **18/18 (100.0%)** | 0/45 |
| **5 Harder PDF/OCR Cases** ([`eval/hard-cases.json`](eval/hard-cases.json)) | **7/7 (100.0%)** | **9/9 (100.0%)** | **8/9 (88.9%)** | **10/10 (100.0%)** | 1/16 |

## Benchmark Notes

### Failures & Limits
- **`notice-02` & `notice-14`:** missed percentage amounts (`1.5%` and `100%` surcharge waiver).
- **`hard-05-hindi-notice`** (`eng+hin` OCR): missed `₹300`.
- **Grid-line removal (`src/lib/preprocessOcr.ts`):** developed against our table test case (`hard-03-table`). It works on straight tables (and underlined text), but **not tilted ones** (tested on a -2.5° tilted phone-photo table holdout), and **can slightly damage Hindi text** (e.g., `विश्वविद्यालय` → `विश्वविधालय` on a large Hindi heading holdout).

### Passed hard cases
Scanned PDF, 4.5° tilted photo, straight bordered table, two dates in one sentence, and Hindi notice deadlines/`₹1,500`.

### Sample notice stability
Each of the 3 samples was run 5 times, with 0 unverified items in all 15 runs (`0/6`, `0/6`, `0/6`, `0/6`, `0/7` on University Fee; `0/4`, `0/5`, `0/4`, `0/4`, `0/4` on Municipal Tax; `0/5`, `0/4`, `0/5`, `0/5`, `0/5` on Scholarship Renewal). This shows consistency with the verifier, not accuracy.

Unit tests (`npm test`): **10/10 passed** across `src/__tests__/verify.test.ts` (9 tests) and `src/__tests__/ics.test.ts` (1 test).

---

## Responsible AI & Privacy

- **No file storage, no database:** PDFs and photos stay in your browser; only extracted plain text is sent to `/api/analyze` (max 25,000 characters, IP rate-limited).
- **Clear disclosure:** The workspace banner informs users that extracted text is sent to Google Gemini and advises not uploading sensitive personal documents.
- **Explicit uncertainty:** Unverified AI claims are never highlighted on the page or exported to `.ics`—they are labelled **"Couldn't verify, check yourself"**. Blurry/low-confidence OCR photos trigger a visible warning banner.
- **Graceful fallback for samples only:** If live AI is unavailable, the 3 built-in samples show clearly labelled saved AI results (uploaded files never do).
