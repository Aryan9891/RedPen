# Redpen — 3-Minute Demo Video Script

**Target length:** 3:00  
**Tone:** Clear, practical, student-friendly (no buzzwords).

---

### [0:00 – 0:30] Hook & Problem
- **Visual:** Show a dense university fee / municipal tax notice PDF.
- **Narration:**
  "Every semester, students and families miss deadlines or pay late fees—not because they didn't care, but because official notices hide dates, fines, and required papers inside walls of text.
  If you paste a notice into a normal chatbot, you get a summary—but how do you know it didn't misread a date or invent an amount?
  That's why we built **Redpen**: instead of a chat summary, Redpen marks deadlines, fees, and actions directly on the notice itself—and verifies every single one in code."

### [0:30 – 1:15] Live Demo: Sample Notice & Proof-on-the-Page
- **Visual:** Open Redpen (`https://redpen-slayhacks.vercel.app`), point out the privacy banner, click **"University Fee Notice"**.
- **Narration:**
  "No login, no file storage. You can upload a PDF or photo, or click a sample notice—and samples go through the exact same Gemini + verification pipeline as uploads.
  In a few seconds, Redpen extracts the text with word coordinates and draws highlighter strokes right on the paper:
  - **Red** for deadlines (`15th January 2027`)
  - **Yellow** for money (`₹42,500`, `Rs. 1,500` late fee)
  - **Blue** for actions and required papers.
  Clicking any highlight on the paper focuses its plain-language margin note, and clicking a margin note scrolls straight to the proof on the page."

### [1:15 – 2:00] The Verification Layer & Responsible AI
- **Visual:** Briefly show `src/lib/verify.ts` and `src/__tests__/verify.test.ts` (or show an unverified card in Margin Notes).
- **Narration:**
  "Here's the key technical piece: Redpen never trusts the AI blindly. Our verification layer checks two things in TypeScript:
  1. Does the exact quote exist in the extracted document text?
  2. Do the extracted date and amount actually appear inside that quote—even across formats like `15th January 2027` vs `15/01/2027` or `Rs. 1,500` vs `₹1500`?
  If anything fails, Redpen refuses to highlight it and marks it **'Couldn't verify, check yourself'**."

### [2:00 – 2:35] Export, Hindi Mode & Reply Letter
- **Visual:** Click **Export Deadlines (.ics)**, toggle **EN / हिंदी**, and open **Draft Reply Letter**.
- **Narration:**
  "Once verified, you can export all verified deadlines as an `.ics` calendar file in one click, switch margin notes to **Hindi** for family members, or generate a ready-to-edit **Draft Reply Letter** grounded only in verified facts."

### [2:35 – 3:00] Architecture, Benchmark & Wrap-up
- **Visual:** Show `README.md` architecture diagram, `npm test` (10/10 passing), and `npm run eval` (15-notice + 5-hard-case benchmark).
- **Narration:**
  "Under the hood, PDFs and photos are processed locally in the browser with `pdfjs-dist` and `tesseract.js`—including OCR fallback for scanned PDFs. Only extracted text goes to our rate-limited Next.js route calling Gemini, validated with Zod.
  We tested the live Gemini + verification pipeline on 15 clean-text notices—scoring 100% deadline recall and precision, and 90.5% amount recall / 95.2% amount precision—and on 5 harder PDF and OCR cases, where we hit real OCR limits on bordered tables and Hindi script (57% deadline recall, 56% amount recall), while keeping 100% precision by flagging ungrounded items instead of guessing.
  That's Redpen—proof on the page, in under a minute."
