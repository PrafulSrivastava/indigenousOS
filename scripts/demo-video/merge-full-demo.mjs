import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { chromium } from "@playwright/test";

const ROOT = process.cwd();
const SNIPPETS_DIR = path.join(ROOT, "demo-video/Snippets");
const ASSETS_DIR = path.join(ROOT, "demo-video/assets/merged");
const OUTPUT_DIR = path.join(ROOT, "demo-video/output");
const LOGO_SVG_PATH = path.join(ROOT, "public/logo.svg");

const INTRO_PATH = path.join(SNIPPETS_DIR, "team_intro.mp4");
const PROBLEM_PATH = path.join(SNIPPETS_DIR, "indigenous_os_problem.mp4");
const DEMO_PATH = path.join(SNIPPETS_DIR, "indigenous-os-medical-demo.mp4");
const FINAL_MP4_PATH = path.join(OUTPUT_DIR, "indigenous-os-full-demo.mp4");

const WIDTH = 1920;
const HEIGHT = 1080;
const FPS = 30;

// Exact portrait slot on the 1920x1080 canvas (3:4 aspect ratio matching 720x960)
const SLOT = {
  x: 132,
  y: 150,
  w: 624,
  h: 832,
  radius: 28,
};

// Timing parameters
const INTRO_TRIM_START = 0.45; // trims leading dead breath; speech starts at ~0.72s
const INTRO_DURATION = 27.05; // speech ends ~26.82s -> 0.68s tail for clean crossfade
const XFADE_1_2 = 0.55; // Act 1 -> Act 2 seamless cream dissolve
const XFADE_2_3 = 0.50; // Act 2 -> Act 3 dissolve into live app

function probe(filePath) {
  const raw = execFileSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-show_entries",
      "format=duration,size,bit_rate:stream=codec_type,codec_name,width,height,r_frame_rate,sample_rate,channels",
      "-of",
      "json",
      filePath,
    ],
    { encoding: "utf8" }
  );
  return JSON.parse(raw);
}

function buildIntroBackgroundHtml(logoSvg) {
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      html, body {
        width: ${WIDTH}px;
        height: ${HEIGHT}px;
        background: #f8f4ee;
        overflow: hidden;
        font-family: -apple-system, BlinkMacSystemFont, "Inter", "SF Pro Display", "Helvetica Neue", sans-serif;
        -webkit-font-smoothing: antialiased;
        color: #171717;
      }
      .canvas {
        position: relative;
        width: ${WIDTH}px;
        height: ${HEIGHT}px;
        overflow: hidden;
        background: #f8f4ee;
      }
      /* Pixel-aligned header matching indigenous_os_problem.mp4 */
      .header-brand {
        position: absolute;
        left: 74px;
        top: 69px;
        font-size: 26px;
        font-weight: 400;
        letter-spacing: -0.015em;
        color: #1c1b19;
        line-height: 1.2;
      }
      .header-section {
        position: absolute;
        left: 0;
        right: 0;
        top: 74px;
        text-align: center;
        font-family: "SF Mono", Menlo, ui-monospace, monospace;
        font-size: 16px;
        font-weight: 400;
        letter-spacing: 0.28em;
        text-transform: uppercase;
        color: #7c776e;
      }
      /* Soft studio shadow behind the portrait video slot */
      .video-shadow {
        position: absolute;
        left: ${SLOT.x}px;
        top: ${SLOT.y}px;
        width: ${SLOT.w}px;
        height: ${SLOT.h}px;
        border-radius: ${SLOT.radius}px;
        background: #e9e3d8;
        box-shadow:
          0 28px 70px rgba(24, 21, 16, 0.14),
          0 6px 18px rgba(24, 21, 16, 0.08);
      }
      /* Right-side editorial narrative column */
      .editorial {
        position: absolute;
        left: ${SLOT.x + SLOT.w + 96}px;
        top: ${SLOT.y}px;
        width: ${WIDTH - (SLOT.x + SLOT.w + 96) - 120}px;
        height: ${SLOT.h}px;
        display: flex;
        flex-direction: column;
        justify-content: center;
        gap: 32px;
      }
      .brand-pill {
        display: inline-flex;
        align-items: center;
        gap: 14px;
        align-self: flex-start;
        padding: 10px 20px 10px 12px;
        border-radius: 999px;
        background: #ffffff;
        border: 1px solid rgba(23, 23, 23, 0.08);
        box-shadow: 0 4px 16px rgba(24, 21, 16, 0.05);
      }
      .logo-badge {
        width: 34px;
        height: 34px;
        border-radius: 10px;
        background: #141414;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 5px;
      }
      .logo-badge svg {
        width: 100%;
        height: 100%;
      }
      .brand-pill-text {
        font-family: "SF Mono", Menlo, ui-monospace, monospace;
        font-size: 15px;
        font-weight: 600;
        letter-spacing: 0.10em;
        text-transform: uppercase;
        color: #1c1b19;
      }
      .headline {
        font-size: 62px;
        font-weight: 500;
        letter-spacing: -0.032em;
        line-height: 1.12;
        color: #171717;
      }
      .headline .accent {
        color: #2563c9;
      }
      .cards {
        display: flex;
        flex-direction: column;
        gap: 18px;
        margin-top: 4px;
      }
      .card {
        background: #ffffff;
        border: 1px solid rgba(23, 23, 23, 0.07);
        border-radius: 20px;
        padding: 22px 28px;
        box-shadow:
          0 10px 30px rgba(24, 21, 16, 0.05),
          0 2px 6px rgba(24, 21, 16, 0.03);
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .card-eyebrow {
        font-family: "SF Mono", Menlo, ui-monospace, monospace;
        font-size: 13px;
        font-weight: 600;
        letter-spacing: 0.14em;
        text-transform: uppercase;
        color: #7c776e;
      }
      .card-title {
        font-size: 25px;
        font-weight: 500;
        letter-spacing: -0.02em;
        color: #171717;
      }
      .card-sub {
        font-size: 19px;
        font-weight: 400;
        color: #5b5750;
        line-height: 1.38;
      }
      .card-sub strong {
        color: #2563c9;
        font-weight: 500;
      }
    </style>
  </head>
  <body>
    <div class="canvas">
      <div class="header-brand">Indigenous OS</div>
      <div class="header-section">THE MISSION</div>
      <div class="video-shadow"></div>
      <div class="editorial">
        <div class="brand-pill">
          <div class="logo-badge">${logoSvg}</div>
          <span class="brand-pill-text">Founder Introduction</span>
        </div>
        <h1 class="headline">
          Solving for the<br />
          <span class="accent">tribes of the world.</span>
        </h1>
        <div class="cards">
          <div class="card">
            <div class="card-eyebrow">LIVED EXPERIENCE</div>
            <div class="card-title">Praful &amp; Vivek</div>
            <div class="card-sub">19 years growing up alongside <strong>6 indigenous tribes</strong> — building back for the community.</div>
          </div>
          <div class="card">
            <div class="card-eyebrow">FIELD REALITY · 2026</div>
            <div class="card-title">Two frontline clinical barriers</div>
            <div class="card-sub">Doctors serving remote islands face daily breakdowns in <strong>communication</strong> and <strong>connectivity</strong>.</div>
          </div>
          <div class="card">
            <div class="card-eyebrow">ON-DEVICE SOLUTION</div>
            <div class="card-title">Built with Distil Labs</div>
            <div class="card-sub">Compact offline language &amp; clinical triage running directly on local hardware.</div>
          </div>
        </div>
      </div>
    </div>
  </body>
</html>`;
}

/**
 * Transparent foreground overlay with:
 *  - Exact #f8f4ee rounded-corner matte around the portrait video slot (razor-sharp 28px corners)
 *  - Subtle crisp hairline inner border around the video card
 *  - Minimalist frosted speaker badge anchored at the bottom-left inside the portrait frame
 */
function buildIntroForegroundMaskHtml() {
  const { x, y, w, h, radius } = SLOT;
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      html, body {
        width: ${WIDTH}px;
        height: ${HEIGHT}px;
        background: transparent;
        overflow: hidden;
        font-family: -apple-system, BlinkMacSystemFont, "Inter", "SF Pro Display", "Helvetica Neue", sans-serif;
        -webkit-font-smoothing: antialiased;
      }
      .canvas {
        position: relative;
        width: ${WIDTH}px;
        height: ${HEIGHT}px;
        overflow: hidden;
        background: transparent;
      }
      svg.matte {
        position: absolute;
        left: 0;
        top: 0;
        width: ${WIDTH}px;
        height: ${HEIGHT}px;
      }
      .speaker-pill {
        position: absolute;
        left: ${x + 22}px;
        top: ${y + h - 72}px;
        display: inline-flex;
        align-items: center;
        gap: 10px;
        padding: 11px 18px;
        border-radius: 14px;
        background: rgba(18, 18, 18, 0.80);
        border: 1px solid rgba(255, 255, 255, 0.16);
        box-shadow: 0 10px 26px rgba(0, 0, 0, 0.28);
      }
      .dot {
        width: 8px;
        height: 8px;
        border-radius: 999px;
        background: #ddf299;
      }
      .speaker-name {
        font-size: 18px;
        font-weight: 500;
        letter-spacing: -0.01em;
        color: #ffffff;
      }
      .speaker-role {
        font-family: "SF Mono", Menlo, ui-monospace, monospace;
        font-size: 13px;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: #ddf299;
      }
    </style>
  </head>
  <body>
    <div class="canvas">
      <svg class="matte" viewBox="0 0 ${WIDTH} ${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
        <!-- Mask only the bounding box of the video slot outside the rounded rectangle -->
        <defs>
          <mask id="cutout">
            <rect x="${x - 2}" y="${y - 2}" width="${w + 4}" height="${h + 4}" fill="white" />
            <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" ry="${radius}" fill="black" />
          </mask>
        </defs>
        <rect x="${x - 2}" y="${y - 2}" width="${w + 4}" height="${h + 4}" fill="#f8f4ee" mask="url(#cutout)" />
        <rect
          x="${x + 0.75}"
          y="${y + 0.75}"
          width="${w - 1.5}"
          height="${h - 1.5}"
          rx="${radius}"
          ry="${radius}"
          fill="none"
          stroke="rgba(23, 23, 23, 0.10)"
          stroke-width="1.5"
        />
      </svg>
      <div class="speaker-pill">
        <span class="dot"></span>
        <span class="speaker-name">Praful &amp; Vivek</span>
        <span class="speaker-role">· Founders</span>
      </div>
    </div>
  </body>
</html>`;
}

async function renderEditorialIntroAssets() {
  const logoSvg = fs.readFileSync(LOGO_SVG_PATH, "utf8");
  const bgPath = path.join(ASSETS_DIR, "intro-frame-bg.png");
  const fgPath = path.join(ASSETS_DIR, "intro-frame-fg.png");

  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--headless=new", "--disable-gpu", `--window-size=${WIDTH},${HEIGHT}`],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: WIDTH, height: HEIGHT },
      deviceScaleFactor: 1,
    });

    await page.setContent(buildIntroBackgroundHtml(logoSvg));
    await page.screenshot({ path: bgPath, omitBackground: false });

    await page.setContent(buildIntroForegroundMaskHtml());
    await page.screenshot({ path: fgPath, omitBackground: true });
  } finally {
    await browser.close();
  }

  return { bgPath, fgPath };
}

/**
 * Two-pass EBU R128 loudness normalization + gentle vocal cleanup for Act 1 (team_intro.mp4).
 * Brings Praful & Vivek's quiet room recording (-26.9 LUFS) smoothly up to -15.0 LUFS at 48kHz stereo.
 */
function buildNormalizedIntroAudio(outWavPath) {
  const preChain =
    "highpass=f=85,lowpass=f=13000,acompressor=threshold=-22dB:ratio=2.0:attack=15:release=180";

  const p1 = spawnSync(
    "ffmpeg",
    [
      "-ss",
      INTRO_TRIM_START.toFixed(3),
      "-t",
      INTRO_DURATION.toFixed(3),
      "-i",
      INTRO_PATH,
      "-af",
      `${preChain},loudnorm=I=-14.5:TP=-1.8:LRA=7:print_format=json`,
      "-f",
      "null",
      "-",
    ],
    { encoding: "utf8" }
  );
  if (p1.status !== 0) {
    throw new Error(`loudnorm pass 1 failed:\n${p1.stderr}`);
  }

  const jsonMatch = p1.stderr.match(/\{[\s\S]*"input_i"[\s\S]*?\}/);
  if (!jsonMatch) {
    throw new Error(`Could not parse loudnorm JSON from pass 1:\n${p1.stderr}`);
  }
  const m = JSON.parse(jsonMatch[0]);
  console.log(
    `Act 1 loudnorm measured: input_i=${m.input_i} LUFS, input_tp=${m.input_tp} dBTP, input_lra=${m.input_lra}`
  );

  const pass2Filter = [
    preChain,
    `loudnorm=I=-14.5:TP=-1.8:LRA=7:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`,
    "alimiter=limit=0.84:level=0",
    "afade=t=in:st=0:d=0.12",
    `afade=t=out:st=${(INTRO_DURATION - 0.35).toFixed(3)}:d=0.35`,
  ].join(",");

  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-ss",
      INTRO_TRIM_START.toFixed(3),
      "-t",
      INTRO_DURATION.toFixed(3),
      "-i",
      INTRO_PATH,
      "-af",
      pass2Filter,
      "-ar",
      "48000",
      "-ac",
      "2",
      "-c:a",
      "pcm_s16le",
      outWavPath,
    ],
    { stdio: "pipe" }
  );
}

/**
 * Generates a warm, cohesive minimalist ambient music bed in Cmaj9 (exact harmonic palette
 * of Clip 3's underscore) spanning Act 1 + Act 2 and crossfading cleanly into Act 3.
 * - Ultra-subtle during Act 1 speech (sidechain-ducked)
 * - Gently elevated during the silent 28s Act 2 motion graphics so there is zero dead air
 * - Smoothly fades down into Act 3's native audio bed
 */
function buildUnifiedBridgeBed(outWavPath, totalBridgeDurSec, act2StartSec) {
  // Warm Cmaj9 harmonic pad + gentle slow pulse harmonics (C3, G3, B3, D4, E4, G4)
  const expr =
    "0.22*sin(2*PI*130.81*t)*(0.86+0.14*sin(2*PI*0.09*t))" +
    "+0.17*sin(2*PI*196.00*t)*(0.82+0.18*sin(2*PI*0.13*t+0.7))" +
    "+0.11*sin(2*PI*246.94*t)*(0.75+0.25*sin(2*PI*0.07*t+1.4))" +
    "+0.10*sin(2*PI*293.66*t)*(0.78+0.22*sin(2*PI*0.11*t+2.1))" +
    "+0.09*sin(2*PI*329.63*t)*(0.75+0.25*sin(2*PI*0.06*t+2.9))" +
    "+0.05*sin(2*PI*392.00*t)*(0.50+0.50*sin(2*PI*0.25*t+0.4))";

  // Volume envelope: very gentle during Act 1 (0.045), smoothly swells to 0.27 (~-26 LUFS) during silent Act 2,
  // then fades smoothly down across the Act 2 -> Act 3 transition.
  const swellStart = (act2StartSec - 0.6).toFixed(3);
  const swellEnd = (act2StartSec + 1.0).toFixed(3);
  const fadeOutStart = (totalBridgeDurSec - 1.2).toFixed(3);
  const volExpr =
    `if(lt(t,${swellStart}),0.045,` +
    `if(lt(t,${swellEnd}),0.045+(0.270-0.045)*(t-${swellStart})/(${swellEnd}-${swellStart}),` +
    `0.270))`;

  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-f",
      "lavfi",
      "-i",
      `aevalsrc='${expr}':s=48000:d=${totalBridgeDurSec.toFixed(3)}`,
      "-af",
      `lowpass=f=480,highpass=f=80,aecho=0.8:0.88:75:0.25,volume='${volExpr}':eval=frame,afade=t=in:st=0:d=1.2,afade=t=out:st=${fadeOutStart}:d=1.2,pan=stereo|c0=c0|c1=c0`,
      "-ar",
      "48000",
      "-c:a",
      "pcm_s16le",
      outWavPath,
    ],
    { stdio: "pipe" }
  );
}

async function main() {
  for (const required of [INTRO_PATH, PROBLEM_PATH, DEMO_PATH, LOGO_SVG_PATH]) {
    if (!fs.existsSync(required)) {
      throw new Error(`Missing required file: ${required}`);
    }
  }

  fs.mkdirSync(ASSETS_DIR, { recursive: true });
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  const problemInfo = probe(PROBLEM_PATH);
  const demoInfo = probe(DEMO_PATH);
  const problemDur = Number.parseFloat(problemInfo.format.duration);
  const demoDur = Number.parseFloat(demoInfo.format.duration);

  // Video xfade offsets
  const offset12 = Number((INTRO_DURATION - XFADE_1_2).toFixed(3));
  const offset23 = Number((offset12 + problemDur - XFADE_2_3).toFixed(3));
  const totalDur = Number((offset23 + demoDur).toFixed(3));

  console.log(
    `Timeline plan:\n` +
      `  Act 1 (Team Intro):    0.00s -> ${INTRO_DURATION.toFixed(2)}s (crossfade at ${offset12.toFixed(2)}s)\n` +
      `  Act 2 (Problem Deck):  ${offset12.toFixed(2)}s -> ${(offset12 + problemDur).toFixed(2)}s (crossfade at ${offset23.toFixed(2)}s)\n` +
      `  Act 3 (Product Demo):  ${offset23.toFixed(2)}s -> ${totalDur.toFixed(2)}s\n` +
      `  Total duration:        ${totalDur.toFixed(2)}s`
  );

  // 1. Render crisp 1080p editorial background + rounded-corner matte for Act 1
  console.log("Rendering editorial frame assets for Act 1...");
  const { bgPath, fgPath } = await renderEditorialIntroAssets();

  // 2. Normalize Act 1 vocal track to -15.0 LUFS and build cohesive ambient bridge bed
  console.log("Normalizing Act 1 audio and building unified ambient bed...");
  const introWavPath = path.join(ASSETS_DIR, "act1-normalized.wav");
  const bedWavPath = path.join(ASSETS_DIR, "bridge-ambient-bed.wav");
  buildNormalizedIntroAudio(introWavPath);
  const bridgeBedDur = Number((offset23 + 1.0).toFixed(3));
  buildUnifiedBridgeBed(bedWavPath, bridgeBedDur, offset12);

  // 3. Build single unified FFmpeg compositing & mastering pipeline
  // Inputs:
  //   0: intro-frame-bg.png (looped)
  //   1: team_intro.mp4 (trimmed, auto-rotated to portrait)
  //   2: intro-frame-fg.png (looped transparent matte + speaker pill)
  //   3: indigenous_os_problem.mp4 (1920x1080 30fps, silent)
  //   4: indigenous-os-medical-demo.mp4 (1920x1080 30fps, audio -13.1 LUFS)
  //   5: act1-normalized.wav (48kHz stereo, -15.0 LUFS)
  //   6: bridge-ambient-bed.wav (48kHz stereo, spans Act 1 + Act 2 into Act 3)
  const filterLines = [
    // --- VIDEO ---
    // Act 1: composite portrait intro cleanly inside the 1920x1080 editorial frame
    `[0:v]fps=${FPS},scale=${WIDTH}:${HEIGHT},format=rgba[bg]`,
    `[1:v]fps=${FPS},scale=${SLOT.w}:${SLOT.h}:flags=lanczos,setsar=1,format=rgba[intro_raw]`,
    `[2:v]fps=${FPS},scale=${WIDTH}:${HEIGHT},format=rgba[fg]`,
    `[bg][intro_raw]overlay=${SLOT.x}:${SLOT.y}:shortest=1[intro_mid]`,
    `[intro_mid][fg]overlay=0:0:shortest=1,trim=start=0:duration=${INTRO_DURATION.toFixed(3)},setpts=PTS-STARTPTS,fade=t=in:st=0:d=0.35,setsar=1,format=yuv420p[v1]`,

    // Act 2: exact 1080p30 normalized format
    `[3:v]fps=${FPS},scale=${WIDTH}:${HEIGHT}:flags=lanczos,setsar=1,setpts=PTS-STARTPTS,format=yuv420p[v2]`,

    // Act 3: exact 1080p30 normalized format
    `[4:v]fps=${FPS},scale=${WIDTH}:${HEIGHT}:flags=lanczos,setsar=1,setpts=PTS-STARTPTS,format=yuv420p[v3]`,

    // Seamless crossfades across all 3 acts
    `[v1][v2]xfade=transition=fade:duration=${XFADE_1_2.toFixed(3)}:offset=${offset12.toFixed(3)}[v12]`,
    `[v12][v3]xfade=transition=fade:duration=${XFADE_2_3.toFixed(3)}:offset=${offset23.toFixed(3)},format=yuv420p[vout]`,

    // --- AUDIO ---
    // Act 1 voiceover (already -15.0 LUFS, 48kHz stereo)
    `[5:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,apad=whole_dur=${totalDur.toFixed(3)}[a_act1]`,
    // Unified ambient bed spanning Act 1 (subtle) -> Act 2 (warm underscore) -> fading out into Act 3
    `[6:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,apad=whole_dur=${totalDur.toFixed(3)}[a_bed]`,
    // Act 3 native audio trimmed by -1.9 dB so speaking loudness matches Act 1 (-15.0 LUFS), delayed to offset23
    `[4:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,volume=-1.9dB,adelay=${Math.round(offset23 * 1000)}|${Math.round(offset23 * 1000)},apad=whole_dur=${totalDur.toFixed(3)}[a_act3]`,

    // Mix all three cleanly without normalize=1 attenuation, protect true peaks with level=0 limiter
    `[a_act1][a_bed][a_act3]amix=inputs=3:duration=first:normalize=0,alimiter=limit=0.89:level=0,atrim=0:${totalDur.toFixed(3)}[aout]`,
  ];

  const args = [
    "-y",
    "-loop",
    "1",
    "-t",
    INTRO_DURATION.toFixed(3),
    "-i",
    bgPath,
    "-ss",
    INTRO_TRIM_START.toFixed(3),
    "-t",
    INTRO_DURATION.toFixed(3),
    "-i",
    INTRO_PATH,
    "-loop",
    "1",
    "-t",
    INTRO_DURATION.toFixed(3),
    "-i",
    fgPath,
    "-i",
    PROBLEM_PATH,
    "-i",
    DEMO_PATH,
    "-i",
    introWavPath,
    "-i",
    bedWavPath,
    "-filter_complex",
    filterLines.join(";"),
    "-map",
    "[vout]",
    "-map",
    "[aout]",
    "-c:v",
    "libx264",
    "-preset",
    "medium",
    "-crf",
    "18",
    "-pix_fmt",
    "yuv420p",
    "-color_primaries",
    "bt709",
    "-color_trc",
    "bt709",
    "-colorspace",
    "bt709",
    "-r",
    String(FPS),
    "-c:a",
    "aac",
    "-b:a",
    "192k",
    "-ar",
    "48000",
    "-ac",
    "2",
    "-movflags",
    "+faststart",
    "-shortest",
    FINAL_MP4_PATH,
  ];

  console.log("Compositing and encoding full merged demo video...");
  execFileSync("ffmpeg", args, { stdio: "inherit" });

  const finalInfo = probe(FINAL_MP4_PATH);
  const finalDur = Number.parseFloat(finalInfo.format.duration);
  const sizeMb = (Number.parseInt(finalInfo.format.size, 10) / (1024 * 1024)).toFixed(2);
  console.log(
    `\nExported merged full demo: ${path.relative(ROOT, FINAL_MP4_PATH)} (${finalDur.toFixed(2)}s, ${sizeMb} MB)`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
