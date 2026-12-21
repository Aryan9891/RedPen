import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const RAW_DIR = path.resolve(process.cwd(), "video/raw");
const VOICE_DIR = path.resolve(process.cwd(), "video/voice");
const OUT_MP4 = path.resolve(process.cwd(), "video/redpen-demo.mp4");
const OUT_SRT = path.resolve(process.cwd(), "video/redpen-demo.srt");

const cuts = JSON.parse(
  fs.readFileSync(path.join(RAW_DIR, "cuts.json"), "utf8")
);

const CAPTIONS = [
  {
    num: 1,
    lines: [
      "Official notices hide deadlines and fees in dense text.",
      "Miss one, and you pay. Redpen marks them on the notice itself.",
    ],
  },
  {
    num: 2,
    lines: [
      "Red is a deadline, yellow is money, blue is something you need to do.",
      "Click a highlight and its note opens.",
    ],
  },
  {
    num: 3,
    lines: [
      "AI can make mistakes, so our code checks each quote, date and amount against the notice.",
      "If a check fails, Redpen says it couldn't verify it.",
    ],
  },
  {
    num: 4,
    lines: [
      "You can read the notes in Hindi, add deadlines to your calendar, and draft a reply.",
    ],
  },
  {
    num: 5,
    lines: [
      "It works with your own PDFs and photos. Your file stays in your browser.",
      "The extracted text goes to Google Gemini, so avoid sensitive documents.",
    ],
  },
  {
    num: 6,
    lines: [
      "On fifteen fictional text notices, we found every deadline and nineteen of twenty-one amounts.",
      "On five harder files, seven of seven deadlines and eight of nine amounts.",
      "We built our table fix using one of those files, and tilted tables are still a limit.",
    ],
  },
  {
    num: 7,
    lines: ["This is Redpen, built by Aryan: proof on the page."],
  },
];

function getDuration(filePath) {
  const out = execFileSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      filePath,
    ],
    { encoding: "utf8" }
  );
  return Number(out.trim());
}

function formatSrtTime(sec) {
  const ms = Math.round(sec * 1000);
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const rem = ms % 1000;
  const pad2 = (n) => String(n).padStart(2, "0");
  const pad3 = (n) => String(n).padStart(3, "0");
  return `${pad2(h)}:${pad2(m)}:${pad2(s)},${pad3(rem)}`;
}

const clipPaths = [];
let srtCursor = 0;
let srtIdx = 1;
const srtLines = [];

for (let i = 1; i <= 7; i++) {
  const key = `scene${i}`;
  const cut = cuts[key];
  const srcVideo = path.join(RAW_DIR, cut.file);
  const srcAudio = path.join(VOICE_DIR, `scene-0${i}.wav`);
  const audioDur = getDuration(srcAudio);
  const clipOut = path.join(RAW_DIR, `clip-0${i}.mp4`);

  const vidDur = cut.end - cut.start;

  if (i === 1 && cut.click && cut.ready) {
    // Keep Home + click + 1.5s loading wait, then jump to highlights so they are visible by 0:06
    const headDur = Math.min(cut.ready - cut.start, cut.click - cut.start + 1.5);
    const tailDur = Math.max(1, audioDur - headDur);
    const tailStart = cut.ready;
    const filter = [
      `[0:v]trim=start=${cut.start.toFixed(3)}:duration=${headDur.toFixed(3)},setpts=PTS-STARTPTS,fps=30,scale=1920:1080[v0]`,
      `[0:v]trim=start=${tailStart.toFixed(3)}:duration=${tailDur.toFixed(3)},setpts=PTS-STARTPTS,fps=30,scale=1920:1080[v1]`,
      `[v0][v1]concat=n=2:v=1:a=0[vout]`,
    ].join(";");
    execFileSync(
      "ffmpeg",
      [
        "-y",
        "-i",
        srcVideo,
        "-i",
        srcAudio,
        "-filter_complex",
        filter,
        "-map",
        "[vout]",
        "-map",
        "1:a",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-r",
        "30",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-t",
        audioDur.toFixed(3),
        clipOut,
      ],
      { stdio: "inherit" }
    );
  } else if (i === 5 && vidDur > audioDur + 2) {
    // Cut loading wait to 3 seconds and hold on the results
    const headDur = 3.0;
    const tailDur = Math.max(1, audioDur - headDur);
    const tailStart = Math.max(cut.start + headDur, cut.end - tailDur);
    const filter = [
      `[0:v]trim=start=${cut.start.toFixed(3)}:duration=${headDur.toFixed(3)},setpts=PTS-STARTPTS,fps=30,scale=1920:1080[v0]`,
      `[0:v]trim=start=${tailStart.toFixed(3)}:duration=${tailDur.toFixed(3)},setpts=PTS-STARTPTS,fps=30,scale=1920:1080[v1]`,
      `[v0][v1]concat=n=2:v=1:a=0[vout]`,
    ].join(";");
    execFileSync(
      "ffmpeg",
      [
        "-y",
        "-i",
        srcVideo,
        "-i",
        srcAudio,
        "-filter_complex",
        filter,
        "-map",
        "[vout]",
        "-map",
        "1:a",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-r",
        "30",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-t",
        audioDur.toFixed(3),
        clipOut,
      ],
      { stdio: "inherit" }
    );
  } else {
    execFileSync(
      "ffmpeg",
      [
        "-y",
        "-ss",
        cut.start.toFixed(3),
        "-t",
        audioDur.toFixed(3),
        "-i",
        srcVideo,
        "-i",
        srcAudio,
        "-map",
        "0:v:0",
        "-map",
        "1:a:0",
        "-vf",
        "fps=30,scale=1920:1080",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-r",
        "30",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-t",
        audioDur.toFixed(3),
        clipOut,
      ],
      { stdio: "inherit" }
    );
  }

  clipPaths.push(clipOut);

  // Build SRT entries for this scene
  const cap = CAPTIONS[i - 1];
  const subCount = cap.lines.length;
  const step = audioDur / subCount;
  for (let j = 0; j < subCount; j++) {
    const t0 = srtCursor + j * step;
    const t1 = srtCursor + (j + 1) * step - 0.05;
    srtLines.push(
      String(srtIdx++),
      `${formatSrtTime(t0)} --> ${formatSrtTime(t1)}`,
      cap.lines[j],
      ""
    );
  }
  srtCursor += audioDur;
}

const concatList = path.join(RAW_DIR, "concat.txt");
fs.writeFileSync(
  concatList,
  clipPaths.map((p) => `file '${p.replace(/\\/g, "/")}'`).join("\n")
);

execFileSync(
  "ffmpeg",
  [
    "-y",
    "-f",
    "concat",
    "-safe",
    "0",
    "-i",
    concatList,
    "-c:v",
    "libx264",
    "-crf",
    "20",
    "-preset",
    "medium",
    "-pix_fmt",
    "yuv420p",
    "-r",
    "30",
    "-c:a",
    "aac",
    "-b:a",
    "192k",
    "-movflags",
    "+faststart",
    OUT_MP4,
  ],
  { stdio: "inherit" }
);

fs.writeFileSync(OUT_SRT, srtLines.join("\n"));

const finalDur = getDuration(OUT_MP4);
const finalSize = fs.statSync(OUT_MP4).size;
console.log(
  `\nExported ${OUT_MP4}: ${finalDur.toFixed(2)}s, ${(finalSize / (1024 * 1024)).toFixed(2)} MB`
);
console.log(`Exported ${OUT_SRT}`);
