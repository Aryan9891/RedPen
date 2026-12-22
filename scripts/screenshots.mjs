import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const LIVE_URL = "https://redpen-slayhacks.vercel.app";
const OUT_DIR = path.resolve(process.cwd(), "docs/screenshots");
fs.mkdirSync(OUT_DIR, { recursive: true });

function readPngInfo(filePath) {
  const buf = fs.readFileSync(filePath);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const sizeBytes = buf.length;
  return { width, height, sizeBytes };
}

async function saveShot(page, filename, fullPage = false) {
  const outPath = path.join(OUT_DIR, filename);
  await page.screenshot({ path: outPath, fullPage });
  const info = readPngInfo(outPath);
  const kb = (info.sizeBytes / 1024).toFixed(1);
  console.log(
    `Saved ${filename}: ${info.width}x${info.height} (${kb} KB)${
      info.sizeBytes >= 5 * 1024 * 1024 ? " [WARNING: >= 5MB]" : ""
    }`
  );
  return info;
}

async function waitForReady(page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(700);
}

async function waitForAnalysis(page, label) {
  await page.waitForFunction(
    () =>
      document.querySelectorAll("[data-note-id]").length > 0 ||
      document.body.innerText.includes("Analysis error:") ||
      document.body.innerText.includes("Could not read this notice"),
    { timeout: 45000 }
  );
  await waitForReady(page);
  const errText = await page.evaluate(() => {
    const alert = document.querySelector('[role="alert"]');
    return alert ? alert.textContent?.trim() : null;
  });
  const hasSavedBanner = await page.evaluate(() =>
    document.body.innerText.includes("Saved AI result")
  );
  console.log(`[${label}] Saved AI result banner present: ${hasSavedBanner}`);
  if (hasSavedBanner) {
    throw new Error(`[${label}] Unexpected "Saved AI result" banner!`);
  }
}

async function maybeSaveFullAndScrolled(page, baseName, viewportHeight) {
  const docHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  if (docHeight > viewportHeight + 10) {
    await saveShot(page, `${baseName}-full.png`, true);
  }
  // Check if desktop margin notes panel scrolls internally
  const scrolled = await page.evaluate(() => {
    const aside = document.querySelector('aside[aria-label="Margin notes"]');
    if (!aside) return false;
    if (aside.scrollHeight > aside.clientHeight + 10) {
      aside.scrollTop = aside.scrollHeight;
      return true;
    }
    return false;
  });
  if (scrolled) {
    await page.waitForTimeout(250);
    await saveShot(page, `${baseName}-notes-bottom.png`, false);
    await page.evaluate(() => {
      const aside = document.querySelector('aside[aria-label="Margin notes"]');
      if (aside) aside.scrollTop = 0;
    });
  }
}

async function main() {
  const browser = await chromium.launch({ headless: true });

  try {
    // === DESKTOP (1920x1080) ===
    const desktopCtx = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
    });
    const page = await desktopCtx.newPage();
    const consoleErrors = [];
    page.on("pageerror", (e) => {
      console.error("[Desktop pageerror]", e.message);
      consoleErrors.push(e.message);
    });
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        console.error("[Desktop console.error]", msg.text());
        consoleErrors.push(msg.text());
      }
    });

    await page.goto(LIVE_URL, { waitUntil: "networkidle" });
    await waitForReady(page);

    // 1. Home screen before upload
    await saveShot(page, "01-home-desktop.png", false);

    // 2. University Fee sample with highlights, What to do first, and ticked checklist
    await page
      .getByRole("navigation", { name: "Document source" })
      .getByRole("button", { name: "University Fee Notice", exact: true })
      .click();
    await waitForAnalysis(page, "University Fee");
    const firstCheck = page
      .locator('[aria-label="Required actions and papers checklist"] input[type="checkbox"]')
      .first();
    if ((await firstCheck.count()) > 0) {
      await firstCheck.check();
      await page.waitForTimeout(200);
    }
    await saveShot(page, "02-university-fee-desktop.png", false);
    await maybeSaveFullAndScrolled(page, "02-university-fee", 1080);

    // 11. Print summary view (verified items only)
    await page.emulateMedia({ media: "print" });
    await page.waitForTimeout(300);
    await saveShot(page, "11-print-summary.png", true);
    await page.emulateMedia({ media: "screen" });
    await page.waitForTimeout(200);

    // 3. A clicked highlight with its matching note focused
    const highlight = page.locator('[data-highlight-category="deadline"]').first();
    if ((await highlight.count()) > 0) {
      await highlight.click();
      await page.waitForTimeout(500);
      await saveShot(page, "03-clicked-highlight-desktop.png", false);
    } else {
      console.warn("No [data-highlight-id] found for shot 03.");
    }

    // 4. Hindi view
    const hindiBtn = page.getByRole("button", { name: "हिंदी", exact: true });
    if ((await hindiBtn.count()) > 0) {
      await hindiBtn.click();
      await page.waitForTimeout(400);
      await saveShot(page, "04-hindi-view-desktop.png", false);
      await page.getByRole("button", { name: "EN", exact: true }).click();
    } else {
      console.warn("Hindi toggle button not found for shot 04.");
    }

    // 5. Draft Reply Letter
    const replyBtn = page.getByRole("button", { name: /Draft Reply Letter/i });
    if ((await replyBtn.count()) > 0) {
      await replyBtn.click();
      await page.waitForTimeout(400);
      await saveShot(page, "05-draft-reply-desktop.png", false);
    } else {
      console.warn("Draft Reply Letter button not found for shot 05.");
    }

    // 6. Municipal Tax sample (space out API call)
    await page.waitForTimeout(5500);
    await page
      .getByRole("navigation", { name: "Document source" })
      .getByRole("button", { name: "Municipal Tax Notice", exact: true })
      .click();
    await waitForAnalysis(page, "Municipal Tax");
    await saveShot(page, "06-municipal-tax-desktop.png", false);
    await maybeSaveFullAndScrolled(page, "06-municipal-tax", 1080);

    // 7. Scholarship sample (space out API call)
    await page.waitForTimeout(5500);
    await page
      .getByRole("navigation", { name: "Document source" })
      .getByRole("button", { name: "Scholarship Renewal", exact: true })
      .click();
    await waitForAnalysis(page, "Scholarship");
    await saveShot(page, "07-scholarship-desktop.png", false);
    await maybeSaveFullAndScrolled(page, "07-scholarship", 1080);

    // 8. Upload of a fictional PDF notice, with results
    await page.waitForTimeout(5500);
    const pdfPath =
      "C:/Users/AryanSachin/.gemini/antigravity/brain/a54c929c-6254-4427-81f9-c21958348526/scratch/semester-exam-schedule-notice.pdf";
    await page.locator('input[type="file"]').setInputFiles(pdfPath);
    await waitForAnalysis(page, "PDF Upload");
    await saveShot(page, "08-pdf-upload-desktop.png", false);
    await maybeSaveFullAndScrolled(page, "08-pdf-upload", 1080);

    await desktopCtx.close();

    // === MOBILE (360x640 @ 3x = 1080x1920) ===
    const mobileCtx = await browser.newContext({
      viewport: { width: 360, height: 640 },
      deviceScaleFactor: 3,
    });
    const mPage = await mobileCtx.newPage();
    mPage.on("pageerror", (e) => {
      console.error("[Mobile pageerror]", e.message);
      consoleErrors.push(e.message);
    });
    mPage.on("console", (msg) => {
      if (msg.type() === "error") {
        console.error("[Mobile console.error]", msg.text());
        consoleErrors.push(msg.text());
      }
    });

    await mPage.goto(LIVE_URL, { waitUntil: "networkidle" });
    await waitForReady(mPage);

    await mPage.waitForTimeout(5500);
    await mPage
      .getByRole("navigation", { name: "Document source" })
      .getByRole("button", { name: "University Fee Notice", exact: true })
      .click();
    await waitForAnalysis(mPage, "Mobile University Fee");

    // 9. Mobile: sample with highlights
    await saveShot(mPage, "09-mobile-highlights.png", false);
    await maybeSaveFullAndScrolled(mPage, "09-mobile-highlights", 640);

    // 10. Mobile: notes bottom sheet open
    const sheetBtn = mPage.locator("button[aria-expanded]").first();
    await sheetBtn.click();
    await mPage.waitForTimeout(400);
    await saveShot(mPage, "10-mobile-bottom-sheet.png", false);

    // Capture scrolled section of mobile bottom sheet if it overflows internally
    const sheetOverflow = await mPage.evaluate(() => {
      const container = document.querySelector(".lg\\:hidden .overflow-y-auto");
      if (!container) return false;
      if (container.scrollHeight > container.clientHeight + 10) {
        container.scrollTop = container.scrollHeight;
        return true;
      }
      return false;
    });
    if (sheetOverflow) {
      await mPage.waitForTimeout(250);
      await saveShot(mPage, "10-mobile-bottom-sheet-scrolled.png", false);
    }

    await mobileCtx.close();
    console.log(`Total console/page errors: ${consoleErrors.length}`);
    if (consoleErrors.length > 0) {
      throw new Error(`Console/page errors detected: ${consoleErrors.join("; ")}`);
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
