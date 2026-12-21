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
| **15 Fictional Text Notices** ([`eval/dataset.json`](eval/dataset.json)) | **16/16 (100.0%)** | **19/19 (100.0%)** | **19/21 (90.5%)** | **20/21 (95.2%)** | 0/46 |
| **5 Harder PDF/OCR Cases** ([`eval/hard-cases.json`](eval/hard-cases.json)) | **4/7 (57.1%)** | **4/4 (100.0%)** | **5/9 (55.6%)** | **5/5 (100.0%)** | 3/12 |

### Real Failures Observed
- **15 Fictional Text Notices:** `notice-06` (AI returned bare `"450"` without `"Rs."`, rejected by strict currency-marker check) and `notice-14` (missed `"100%"` surcharge waiver).
- **`hard-01-scanned-pdf`** (scanned PDF → OCR fallback), **`hard-02-tilted-photo`** (4.5° rotated photo), and **`hard-04-two-dates-pdf`** (two dates in one sentence): **Passed**.
- **`hard-03-table`** (bordered fee table PNG): **Failed** — missed `18.01.2027`, `25.01.2027`, `Rs. 28,500`, and `Rs. 14,000` because `tesseract.js` struggled with grid-line table segmentation.
- **`hard-05-hindi-notice`** (Devanagari notice PNG with `eng+hin` OCR): **Failed** — missed `15 जनवरी 2027`, `₹1,500`, and `₹300` due to mixed-script OCR errors on synthetic Devanagari + `₹` text; verification rejected ungrounded outputs so precision remained **100.0%**.
- **Sample notice stability (15 live runs — 5 per sample):** **0 unverified items** across all 15 runs (`0/6`, `0/6`, `0/6`, `0/6`, `0/7` on University Fee; `0/4`, `0/5`, `0/4`, `0/4`, `0/4` on Municipal Tax; `0/5`, `0/4`, `0/5`, `0/5`, `0/5` on Scholarship Renewal).

Unit tests (`npm test`): **10/10 passed** across `src/__tests__/verify.test.ts` (9 tests) and `src/__tests__/ics.test.ts` (1 test).

---

## Responsible AI & Privacy

- **No file storage, no database:** PDFs and photos stay in your browser; only extracted plain text is sent to `/api/analyze` (max 25,000 characters, IP rate-limited).
- **Clear disclosure:** The workspace banner informs users that extracted text is sent to Google Gemini and advises not uploading sensitive personal documents.
- **Explicit uncertainty:** Unverified AI claims are never highlighted on the page or exported to `.ics`—they are labelled **"Couldn't verify, check yourself"**. Blurry/low-confidence OCR photos trigger a visible warning banner.
