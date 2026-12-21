import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const LIVE_URL = "https://redpen-slayhacks.vercel.app";
const REPO_URL = "https://github.com/Aryan9891/RedPen#benchmark-results";
const DEMO_PDF =
  "C:/Users/AryanSachin/.gemini/antigravity/brain/a54c929c-6254-4427-81f9-c21958348526/scratch/semester-exam-schedule-notice.pdf";
const RAW_DIR = path.resolve(process.cwd(), "video/raw");
fs.mkdirSync(RAW_DIR, { recursive: true });

async function injectCursorAndZoom(page, zoom = 1.25) {
  await page.addInitScript((z) => {
    const apply = () => {
      document.documentElement.style.zoom = String(z);
      if (document.getElementById("redpen-demo-cursor")) return;
      const dot = document.createElement("div");
      dot.id = "redpen-demo-cursor";
      Object.assign(dot.style, {
        position: "fixed",
        width: "16px",
        height: "16px",
        borderRadius: "50%",
        backgroundColor: "rgba(220, 38, 38, 0.85)",
        border: "2px solid #ffffff",
        boxShadow: "0 1px 4px rgba(0,0,0,0.35)",
        pointerEvents: "none",
        zIndex: "999999",
        transform: "translate(-50%, -50%)",
        left: "-100px",
        top: "-100px",
        transition: "transform 120ms ease-out",
      });
      document.documentElement.appendChild(dot);
      window.addEventListener(
        "mousemove",
        (e) => {
          dot.style.left = `${e.clientX}px`;
          dot.style.top = `${e.clientY}px`;
        },
        { passive: true }
      );
      window.addEventListener(
        "mousedown",
        () => {
          dot.style.transform = "translate(-50%, -50%) scale(0.75)";
        },
        { passive: true }
      );
      window.addEventListener(
        "mouseup",
        () => {
          dot.style.transform = "translate(-50%, -50%) scale(1)";
        },
        { passive: true }
      );
    };
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", apply);
    } else {
      apply();
    }
  }, zoom);
}

async function moveAndClick(page, locator, steps = 18) {
  await locator.scrollIntoViewIfNeeded();
  await page.waitForTimeout(150);
  const box = await locator.boundingBox();
  if (!box) throw new Error("Target element has no boundingBox");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y, { steps });
  await page.waitForTimeout(180);
  await page.mouse.click(x, y);
}

async function waitForAnalysis(page, label = "page") {
  await page.waitForFunction(
    () =>
      document.querySelectorAll("[data-note-id]").length > 0 ||
      document.body.innerText.includes("Analysis error:") ||
      document.body.innerText.includes("Could not read this notice"),
    null,
    { timeout: 60000 }
  );
  const noteCount = await page.locator("[data-note-id]").count();
  if (noteCount === 0) {
    const alertText = await page.evaluate(
      () => document.querySelector('[role="alert"]')?.textContent ?? document.body.innerText.slice(-400)
    );
    throw new Error(`[${label}] Analysis failed or returned 0 notes: ${alertText}`);
  }
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800);
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const cuts = {};

  try {
    // === SESSION A: Scenes 1, 2, 3, 4 ===
    const ctxA = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
      acceptDownloads: true,
      recordVideo: { dir: RAW_DIR, size: { width: 1920, height: 1080 } },
    });
    const pageA = await ctxA.newPage();
    await injectCursorAndZoom(pageA, 1.25);
    const startA = Date.now();
    const secA = () => (Date.now() - startA) / 1000;

    await pageA.goto(LIVE_URL, { waitUntil: "load", timeout: 45000 });
    await pageA.evaluate(() => document.fonts.ready);

    // Scene 1 (~20.01s): Home -> open University Fee Notice (record click & analysisReady timestamps)
    const s1Start = secA();
    await pageA.waitForTimeout(3000);
    await moveAndClick(
      pageA,
      pageA.getByRole("button", { name: "University Fee Notice", exact: true })
    );
    const s1Clicked = secA();
    await waitForAnalysis(pageA, "Scene 1");
    const s1Ready = secA();
    // Hold at least 16s after highlights appear so trimming loading wait leaves full audioDur
    await pageA.waitForTimeout(16000);
    const s1End = secA();
    cuts.scene1 = {
      file: "session-a.webm",
      start: s1Start,
      click: s1Clicked,
      ready: s1Ready,
      end: s1End,
    };

    // Scene 2 (~12.26s): Click two actual highlights on the paper (deadline + money)
    const s2Start = secA();
    const deadlineHl = pageA.locator('[data-highlight-category="deadline"]').first();
    const moneyHl = pageA.locator('[data-highlight-category="money"]').first();
    if ((await deadlineHl.count()) === 0 || (await moneyHl.count()) === 0) {
      throw new Error("Scene 2: expected both deadline and money highlights on paper");
    }
    await moveAndClick(pageA, deadlineHl);
    await pageA.waitForTimeout(4500);
    await moveAndClick(pageA, moneyHl);
    const s2Elapsed = secA() - s2Start;
    if (s2Elapsed < 12.26) {
      await pageA.waitForTimeout((12.26 - s2Elapsed) * 1000);
    }
    const s2End = secA();
    cuts.scene2 = { file: "session-a.webm", start: s2Start, end: s2End };

    // Scene 3 (~41.11s): Show notes and quotes calmly
    const s3Start = secA();
    const notes = pageA.locator("[data-note-id]");
    const noteCount = await notes.count();
    for (let idx = 0; idx < Math.min(noteCount, 6); idx++) {
      await moveAndClick(pageA, notes.nth(idx));
      await pageA.waitForTimeout(5500);
    }
    const s3Elapsed = secA() - s3Start;
    if (s3Elapsed < 41.11) {
      await pageA.waitForTimeout((41.11 - s3Elapsed) * 1000);
    }
    const s3End = secA();
    cuts.scene3 = { file: "session-a.webm", start: s3Start, end: s3End };

    // Scene 4 (~10.19s): Visibly show Hindi toggle, .ics download, and Draft Reply Letter
    const s4Start = secA();
    const hindiBtn = pageA.getByRole("button", { name: "हिंदी", exact: true });
    await moveAndClick(pageA, hindiBtn);
    await pageA.waitForTimeout(300);
    const hasDevanagari = await pageA.evaluate(() =>
      /[\u0900-\u097F]/.test(
        document.querySelector('aside[aria-label="Margin notes"]')?.textContent ?? ""
      )
    );
    if (!hasDevanagari) {
      throw new Error("Scene 4: Hindi toggle did not display Devanagari explanations");
    }
    await pageA.waitForTimeout(2400);

    await moveAndClick(pageA, pageA.getByRole("button", { name: "EN", exact: true }));
    await pageA.waitForTimeout(400);

    const icsBtn = pageA.getByRole("button", { name: /Export .*\.ics/i });
    if ((await icsBtn.count()) === 0) {
      throw new Error("Scene 4: Export .ics button not found");
    }
    const downloadPromise = pageA.waitForEvent("download", { timeout: 10000 });
    await moveAndClick(pageA, icsBtn);
    const download = await downloadPromise;
    if (!download.suggestedFilename().endsWith(".ics")) {
      throw new Error(`Scene 4: unexpected download ${download.suggestedFilename()}`);
    }
    await pageA.waitForTimeout(1600);

    const replyBtn = pageA.getByRole("button", { name: /Draft Reply Letter/i });
    await moveAndClick(pageA, replyBtn);
    await pageA.waitForSelector('textarea[aria-label="Draft reply letter"]', {
      timeout: 5000,
    });
    const s4Elapsed = secA() - s4Start;
    if (s4Elapsed < 10.19) {
      await pageA.waitForTimeout((10.19 - s4Elapsed) * 1000);
    }
    const s4End = secA();
    cuts.scene4 = { file: "session-a.webm", start: s4Start, end: s4End };

    const videoA = pageA.video();
    await ctxA.close();
    fs.renameSync(await videoA.path(), path.join(RAW_DIR, "session-a.webm"));

    // === SESSION B: Scene 5 (~21.25s) - Upload multi-line fictional PDF ===
    await new Promise((r) => setTimeout(r, 5500));
    const ctxB = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
      recordVideo: { dir: RAW_DIR, size: { width: 1920, height: 1080 } },
    });
    const pageB = await ctxB.newPage();
    await injectCursorAndZoom(pageB, 1.25);
    const startB = Date.now();
    const secB = () => (Date.now() - startB) / 1000;

    await pageB.goto(LIVE_URL, { waitUntil: "load", timeout: 45000 });
    await pageB.evaluate(() => document.fonts.ready);
    const s5Start = secB();
    await pageB.waitForTimeout(1500);
    await pageB.locator('input[type="file"]').setInputFiles(DEMO_PDF);
    await waitForAnalysis(pageB, "Scene 5 PDF");
    await pageB.waitForTimeout(2500);
    const notesB = pageB.locator("[data-note-id]");
    await moveAndClick(pageB, notesB.first());
    // Hold on results for at least 18s after analysis finishes so we have plenty after cutting loading wait to 3s
    await pageB.waitForTimeout(16000);
    const s5End = secB();
    cuts.scene5 = { file: "session-b.webm", start: s5Start, end: s5End };

    const videoB = pageB.video();
    await ctxB.close();
    fs.renameSync(await videoB.path(), path.join(RAW_DIR, "session-b.webm"));

    // === SESSION C: Scene 6 (~17.20s) - GitHub README benchmark section ===
    const ctxC = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
      recordVideo: { dir: RAW_DIR, size: { width: 1920, height: 1080 } },
    });
    const pageC = await ctxC.newPage();
    await injectCursorAndZoom(pageC, 1.25);
    const startC = Date.now();
    const secC = () => (Date.now() - startC) / 1000;

    await pageC.goto(REPO_URL, { waitUntil: "domcontentloaded", timeout: 60000 });
    await pageC.waitForSelector('a[href="#benchmark-results"]', { timeout: 30000 });
    const s6Start = secC();
    await pageC.evaluate(() => {
      const el =
        document.querySelector('[href="#benchmark-results"]')?.closest("h2") ||
        document.getElementById("user-content-benchmark-results");
      if (el) el.scrollIntoView({ behavior: "instant", block: "start" });
    });
    await pageC.waitForTimeout(7500);
    await pageC.evaluate(() => window.scrollBy({ top: 240, behavior: "smooth" }));
    const s6Elapsed = secC() - s6Start;
    if (s6Elapsed < 17.2) {
      await pageC.waitForTimeout((17.2 - s6Elapsed) * 1000);
    }
    const s6End = secC();
    cuts.scene6 = { file: "session-c.webm", start: s6Start, end: s6End };

    const videoC = pageC.video();
    await ctxC.close();
    fs.renameSync(await videoC.path(), path.join(RAW_DIR, "session-c.webm"));

    // === SESSION D: Scene 7 (~13.81s) - Return to highlights ===
    await new Promise((r) => setTimeout(r, 8000));
    const ctxD = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
      recordVideo: { dir: RAW_DIR, size: { width: 1920, height: 1080 } },
    });
    const pageD = await ctxD.newPage();
    await injectCursorAndZoom(pageD, 1.25);
    const startD = Date.now();
    const secD = () => (Date.now() - startD) / 1000;

    await pageD.goto(LIVE_URL, { waitUntil: "load", timeout: 45000 });
    await pageD.evaluate(() => document.fonts.ready);
    await moveAndClick(
      pageD,
      pageD.getByRole("button", { name: "Scholarship Renewal", exact: true })
    );
    await waitForAnalysis(pageD, "Scene 7");
    const s7Start = secD();
    await pageD.waitForTimeout(2000);
    const notesD = pageD.locator("[data-note-id]");
    await moveAndClick(pageD, notesD.first());
    const s7Elapsed = secD() - s7Start;
    if (s7Elapsed < 13.81) {
      await pageD.waitForTimeout((13.81 - s7Elapsed) * 1000);
    }
    const s7End = secD();
    cuts.scene7 = { file: "session-d.webm", start: s7Start, end: s7End };

    const videoD = pageD.video();
    await ctxD.close();
    fs.renameSync(await videoD.path(), path.join(RAW_DIR, "session-d.webm"));

    fs.writeFileSync(
      path.join(RAW_DIR, "cuts.json"),
      JSON.stringify(cuts, null, 2)
    );
    console.log("Recorded all 7 scenes:", cuts);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
