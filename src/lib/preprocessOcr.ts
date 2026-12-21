/**
 * General morphological grid-line removal on an RGBA pixel buffer.
 * Detects long straight horizontal and vertical dark runs (typical of table
 * borders) and erases pixels along those runs when they are not part of a
 * thicker crossing character stroke, turning them white so OCR can read cell text.
 */
export function removeGridLinesFromRgba(
  data: Uint8ClampedArray,
  width: number,
  height: number
): void {
  const total = width * height;
  const dark = new Uint8Array(total);
  const DARK_THRESHOLD = 175;

  for (let i = 0; i < total; i++) {
    const idx = i * 4;
    const lum =
      0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
    if (lum < DARK_THRESHOLD) {
      dark[i] = 1;
    }
  }

  const minHorizLen = Math.max(40, Math.round(width * 0.12));
  const minVertLen = Math.max(40, Math.round(height * 0.12));
  const toErase = new Uint8Array(total);

  // Horizontal lines
  for (let y = 0; y < height; y++) {
    let runStart = -1;
    for (let x = 0; x <= width; x++) {
      const isDark = x < width && dark[y * width + x] === 1;
      if (isDark && runStart === -1) {
        runStart = x;
      } else if (!isDark && runStart !== -1) {
        const runLen = x - runStart;
        if (runLen >= minHorizLen) {
          for (let lx = runStart; lx < x; lx++) {
            const aboveClear = y >= 2 && dark[(y - 2) * width + lx] === 0;
            const belowClear = y + 2 < height && dark[(y + 2) * width + lx] === 0;
            if (aboveClear || belowClear) {
              toErase[y * width + lx] = 1;
            }
          }
        }
        runStart = -1;
      }
    }
  }

  // Vertical lines
  for (let x = 0; x < width; x++) {
    let runStart = -1;
    for (let y = 0; y <= height; y++) {
      const isDark = y < height && dark[y * width + x] === 1;
      if (isDark && runStart === -1) {
        runStart = y;
      } else if (!isDark && runStart !== -1) {
        const runLen = y - runStart;
        if (runLen >= minVertLen) {
          for (let ly = runStart; ly < y; ly++) {
            const leftClear = x >= 2 && dark[ly * width + (x - 2)] === 0;
            const rightClear = x + 2 < width && dark[ly * width + (x + 2)] === 0;
            if (leftClear || rightClear) {
              toErase[ly * width + x] = 1;
            }
          }
        }
        runStart = -1;
      }
    }
  }

  // Replace marked grid-line pixels with white
  for (let i = 0; i < total; i++) {
    if (toErase[i] === 1) {
      const idx = i * 4;
      data[idx] = 255;
      data[idx + 1] = 255;
      data[idx + 2] = 255;
      data[idx + 3] = 255;
    }
  }
}
