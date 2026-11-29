import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { chromium } from "@playwright/test";

const ROOT = process.cwd();
const SNIPPETS_DIR = path.join(ROOT, "demo-video/Snippets");
const ASSETS_DIR = path.join(ROOT, "demo-video/assets/complete");
const OUTPUT_DIR = path.join(ROOT, "demo-video/output");
const LOGO_SVG_PATH = path.join(ROOT, "public/logo.svg");

const INTRO_PATH = path.join(SNIPPETS_DIR, "team_intro.mp4");
const PROBLEM_PATH = path.join(SNIPPETS_DIR, "indigenous_os_problem_voiced.mp4");
const MEDICAL_PATH = path.join(SNIPPETS_DIR, "indigenous-os-medical-demo.mp4");
const TRANSLATE_PATH = path.join(SNIPPETS_DIR, "indigenous-os-translate-10s.mp4");
const PRACTICE_PATH = path.join(SNIPPETS_DIR, "indigenous-os-practice-10s.mp4");
const LEARN_PATH = path.join(SNIPPETS_DIR, "indigenous-os-learn-10s.mp4");

const BENCHMARK_IMG_PATH = path.join(ASSETS_DIR, "benchmark-slide-preview.png");
const BENCHMARK_VO_PATH = path.join(ASSETS_DIR, "benchmark-vo-tight.wav");
const FINAL_MP4_PATH = path.join(OUTPUT_DIR, "indigenous-os-complete-demo.mp4");

const WIDTH = 1920;
const HEIGHT = 1080;
const FPS = 30;

// Portrait slot on the 1920x1080 Act 1 editorial canvas (exact 3:4 aspect ratio)
const SLOT = {
  x: 132,
  y: 150,
  w: 624,
  h: 832,
  radius: 28,
};

// Measured clean trim boundaries (stripping each individual dark closing slate & non-speech padding; zero clipped words)
const INTRO_TRIM_START = 0.45;
const INTRO_DUR = 26.65; // 0.45s -> 27.10s (speech ends 26.37s inside clip)
const PROBLEM_TRIM_START = 0.25; // leading silence is 0.73s -> 0.48s clean lead-in
const PROBLEM_DUR = 27.30; // 0.25s -> 27.55s (speech ends 26.96s inside clip)
const BENCHMARK_DUR = 4.05; // ~4s benchmark slide hold with 3.42s continuity voiceover + warm Cmaj9 swell
const MEDICAL_DUR = 39.00; // UI narration ends 38.86s, individual end slate starts 39.25s
const BUMPER_DUR = 1.20; // crisp "Beyond Clinical Triage" section bridge
const TRANSLATE_DUR = 6.30; // UI narration ends 6.12s
const PRACTICE_DUR = 6.82; // UI narration ends 6.68s
const LEARN_DUR = 6.92; // UI narration ends 6.77s
const CLOSING_DUR = 4.05; // unified 4-achievement closing slate

// Crossfade durations
const XF_1_2 = 0.50;
const XF_2_BM = 0.45;
const XF_BM_3 = 0.45;
const XF_3_B = 0.35;
const XF_B_4A = 0.35;
const XF_4A_4B = 0.35;
const XF_4B_4C = 0.35;
const XF_4C_END = 0.50;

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
      .logo-badge svg { width: 100%; height: 100%; }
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
      .headline .accent { color: #2563c9; }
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
      .card-sub strong { color: #2563c9; font-weight: 500; }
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

/**
 * Clean 1.65s editorial interstitial card signaling transition from flagship clinical demo
 * to the three additional offline use cases (matching the exact #f8f4ee cream aesthetic).
 */
function buildUseCasesBumperHtml(logoSvg) {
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
        background: #f8f4ee;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 34px;
      }
      .header-brand {
        position: absolute;
        left: 74px;
        top: 69px;
        font-size: 26px;
        font-weight: 400;
        letter-spacing: -0.015em;
        color: #1c1b19;
      }
      .header-section {
        position: absolute;
        left: 0;
        right: 0;
        top: 74px;
        text-align: center;
        font-family: "SF Mono", Menlo, ui-monospace, monospace;
        font-size: 16px;
        letter-spacing: 0.28em;
        text-transform: uppercase;
        color: #7c776e;
      }
      .eyebrow {
        display: inline-flex;
        align-items: center;
        gap: 12px;
        padding: 10px 22px 10px 14px;
        border-radius: 999px;
        background: #141414;
        color: #ddf299;
        font-family: "SF Mono", Menlo, ui-monospace, monospace;
        font-size: 16px;
        font-weight: 600;
        letter-spacing: 0.12em;
        text-transform: uppercase;
      }
      .logo-mini {
        width: 26px;
        height: 26px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .logo-mini svg { width: 100%; height: 100%; }
      .headline {
        font-size: 74px;
        font-weight: 500;
        letter-spacing: -0.032em;
        line-height: 1.12;
        text-align: center;
        color: #171717;
      }
      .headline .accent { color: #2563c9; }
      .pills {
        display: flex;
        gap: 20px;
        margin-top: 6px;
      }
      .pill {
        background: #ffffff;
        border: 1px solid rgba(23, 23, 23, 0.08);
        border-radius: 16px;
        padding: 16px 28px;
        font-size: 23px;
        font-weight: 500;
        color: #1c1b19;
        box-shadow: 0 8px 24px rgba(24, 21, 16, 0.05);
      }
    </style>
  </head>
  <body>
    <div class="canvas">
      <div class="header-brand">Indigenous OS</div>
      <div class="header-section">MORE USE CASES</div>
      <div class="eyebrow">
        <span class="logo-mini">${logoSvg}</span>
        <span>BEYOND CLINICAL TRIAGE</span>
      </div>
      <h1 class="headline">
        More field workflows,<br />
        <span class="accent">all running offline.</span>
      </h1>
      <div class="pills">
        <div class="pill">Two-Way Translation</div>
        <div class="pill">Consent-Gated Knowledge</div>
        <div class="pill">Nicobarese Study Deck</div>
      </div>
    </div>
  </body>
</html>`;
}

/**
 * Unified dark-editorial closing brand slate consolidating ALL FOUR end screens & taglines
 * from medical triage, two-way translation, consent-gated archive, and offline language learning.
 */
function buildUnifiedClosingSlateHtml(logoSvg) {
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      html, body {
        width: ${WIDTH}px;
        height: ${HEIGHT}px;
        background: #141414;
        overflow: hidden;
        font-family: -apple-system, BlinkMacSystemFont, "Inter", "SF Pro Display", "Helvetica Neue", sans-serif;
        -webkit-font-smoothing: antialiased;
        color: #ffffff;
      }
      .canvas {
        position: relative;
        width: ${WIDTH}px;
        height: ${HEIGHT}px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: 58px 96px 76px;
        background:
          radial-gradient(1000px 560px at 50% 24%, rgba(221, 242, 153, 0.11), transparent 68%),
          radial-gradient(760px 460px at 18% 82%, rgba(44, 142, 102, 0.14), transparent 65%),
          radial-gradient(640px 420px at 84% 78%, rgba(37, 99, 201, 0.12), transparent 64%),
          #141414;
      }
      .top-brand {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 18px;
        margin-bottom: 42px;
      }
      .brand-row {
        display: flex;
        align-items: center;
        gap: 18px;
      }
      .logo-box {
        width: 68px;
        height: 68px;
        border-radius: 18px;
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.14);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 10px;
      }
      .logo-box svg { width: 100%; height: 100%; }
      .wordmark {
        font-size: 48px;
        font-weight: 400;
        letter-spacing: -0.035em;
        color: #ffffff;
      }
      .master-pill {
        display: inline-flex;
        align-items: center;
        padding: 9px 22px;
        border-radius: 999px;
        background: #ddf299;
        color: #121212;
        font-family: "SF Mono", Menlo, ui-monospace, monospace;
        font-size: 15px;
        font-weight: 600;
        letter-spacing: 0.10em;
        text-transform: uppercase;
      }
      .grid {
        width: 100%;
        max-width: 1680px;
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 24px;
      }
      .card {
        background: rgba(255, 255, 255, 0.048);
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 22px;
        padding: 30px 34px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 18px;
        box-shadow: 0 18px 42px rgba(0, 0, 0, 0.24);
      }
      .card-top {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .card-eyebrow-row {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .dot {
        width: 8px;
        height: 8px;
        border-radius: 999px;
        background: #ddf299;
        flex-shrink: 0;
      }
      .card-eyebrow {
        font-family: "SF Mono", Menlo, ui-monospace, monospace;
        font-size: 13px;
        font-weight: 600;
        letter-spacing: 0.11em;
        text-transform: uppercase;
        color: #ddf299;
      }
      .card-tagline {
        font-size: 32px;
        font-weight: 500;
        letter-spacing: -0.025em;
        line-height: 1.2;
        color: #ffffff;
      }
      .tags {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
      }
      .tag {
        padding: 8px 14px;
        border-radius: 10px;
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.11);
        font-size: 16px;
        color: rgba(255, 255, 255, 0.84);
      }
      .footer {
        position: absolute;
        bottom: 34px;
        left: 0;
        right: 0;
        text-align: center;
        font-family: "SF Mono", Menlo, ui-monospace, monospace;
        font-size: 14px;
        letter-spacing: 0.07em;
        text-transform: uppercase;
        color: rgba(255, 255, 255, 0.44);
      }
    </style>
  </head>
  <body>
    <div class="canvas">
      <div class="top-brand">
        <div class="brand-row">
          <div class="logo-box">${logoSvg}</div>
          <div class="wordmark">indigenous OS</div>
        </div>
        <div class="master-pill">Offline-first · On-device edge AI · Nicobar field suite</div>
      </div>

      <div class="grid">
        <div class="card">
          <div class="card-top">
            <div class="card-eyebrow-row">
              <span class="dot"></span>
              <span class="card-eyebrow">01 · Rule-Governed Clinical Care</span>
            </div>
            <div class="card-tagline">Clearer frontline clinical triage and referrals — even offline.</div>
          </div>
          <div class="tags">
            <span class="tag">Deterministic danger-sign rules</span>
            <span class="tag">Non-prescribing guardrails</span>
            <span class="tag">Referrals &amp; offline SMS</span>
          </div>
        </div>

        <div class="card">
          <div class="card-top">
            <div class="card-eyebrow-row">
              <span class="dot"></span>
              <span class="card-eyebrow">02 · Car Nicobarese (Pū) Translation</span>
            </div>
            <div class="card-tagline">Two-way English and Nicobarese, offline.</div>
          </div>
          <div class="tags">
            <span class="tag">English ↔ Car Nicobarese turns</span>
            <span class="tag">529 Rajsingh dictionary entries</span>
            <span class="tag">Unverified drafts marked</span>
          </div>
        </div>

        <div class="card">
          <div class="card-top">
            <div class="card-eyebrow-row">
              <span class="dot"></span>
              <span class="card-eyebrow">03 · Consent-Gated On-Device Archive</span>
            </div>
            <div class="card-tagline">Community knowledge, saved with consent.</div>
          </div>
          <div class="tags">
            <span class="tag">Remedies, recipes &amp; practices</span>
            <span class="tag">Community &amp; council-only tiers</span>
            <span class="tag">100% local on-device storage</span>
          </div>
        </div>

        <div class="card">
          <div class="card-top">
            <div class="card-eyebrow-row">
              <span class="dot"></span>
              <span class="card-eyebrow">04 · Offline Field Study Deck</span>
            </div>
            <div class="card-tagline">Learn Nicobarese, offline.</div>
          </div>
          <div class="tags">
            <span class="tag">27 dictionary flashcards</span>
            <span class="tag">Interactive quick quizzes</span>
            <span class="tag">Local on-device progress</span>
          </div>
        </div>
      </div>

      <div class="footer">Practice prototype · Synthetic &amp; published demo data · Not a medical device · Pending speaker &amp; council verification</div>
    </div>
  </body>
</html>`;
}

async function renderStaticAssets() {
  const logoSvg = fs.readFileSync(LOGO_SVG_PATH, "utf8");
  const bgPath = path.join(ASSETS_DIR, "intro-frame-bg.png");
  const fgPath = path.join(ASSETS_DIR, "intro-frame-fg.png");
  const bumperPath = path.join(ASSETS_DIR, "use-cases-bumper.png");
  const closingPath = path.join(ASSETS_DIR, "unified-closing-slate.png");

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

    await page.setContent(buildUseCasesBumperHtml(logoSvg));
    await page.screenshot({ path: bumperPath, omitBackground: false });

    await page.setContent(buildUnifiedClosingSlateHtml(logoSvg));
    await page.screenshot({ path: closingPath, omitBackground: false });
  } finally {
    await browser.close();
  }

  return { bgPath, fgPath, bumperPath, closingPath };
}

function buildNormalizedIntroAudio(outWavPath) {
  const preChain =
    "highpass=f=85,lowpass=f=13000,acompressor=threshold=-22dB:ratio=2.0:attack=15:release=180";

  const p1 = spawnSync(
    "ffmpeg",
    [
      "-ss",
      INTRO_TRIM_START.toFixed(3),
      "-t",
      INTRO_DUR.toFixed(3),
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
    throw new Error(`Could not parse loudnorm JSON:\n${p1.stderr}`);
  }
  const m = JSON.parse(jsonMatch[0]);

  const pass2Filter = [
    preChain,
    `loudnorm=I=-14.5:TP=-1.8:LRA=7:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`,
    "alimiter=limit=0.84:level=0",
    "afade=t=in:st=0:d=0.12",
    `afade=t=out:st=${(INTRO_DUR - 0.35).toFixed(3)}:d=0.35`,
  ].join(",");

  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-ss",
      INTRO_TRIM_START.toFixed(3),
      "-t",
      INTRO_DUR.toFixed(3),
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
 * Generates a single cohesive minimalist Cmaj9 harmonic ambient bed across the entire video
 * that gently breathes up during non-narrated segments (Act 2 problem deck, Act 4 bumper,
 * and Act 5 unified closing slate) and tucks silently away under already-scored product clips.
 */
function buildMasterAmbientBed(
  outWavPath,
  { totalDur, benchStart, act3Start, bumperStart, translateStart, closingStart }
) {
  const expr =
    "0.22*sin(2*PI*130.81*t)*(0.86+0.14*sin(2*PI*0.09*t))" +
    "+0.17*sin(2*PI*196.00*t)*(0.82+0.18*sin(2*PI*0.13*t+0.7))" +
    "+0.11*sin(2*PI*246.94*t)*(0.75+0.25*sin(2*PI*0.07*t+1.4))" +
    "+0.10*sin(2*PI*293.66*t)*(0.78+0.22*sin(2*PI*0.11*t+2.1))" +
    "+0.09*sin(2*PI*329.63*t)*(0.75+0.25*sin(2*PI*0.06*t+2.9))" +
    "+0.05*sin(2*PI*392.00*t)*(0.50+0.50*sin(2*PI*0.25*t+0.4))";

  // Smooth piecewise volume envelope:
  //  - Act 1 & Act 2 (0 .. benchStart): subtle 0.045 underscore behind founder intro & voiced problem deck
  //  - Benchmark Slide (benchStart .. act3Start): warm Cmaj9 swell up to 0.140 supporting the benchmark voiceover
  //  - Act 3 (act3Start .. bumperStart): silent 0.000 (medical clip has its own mixed ambient bed)
  //  - Bumper (bumperStart .. translateStart): gentle 0.220 bridge
  //  - Act 4a-c (translateStart .. closingStart): silent 0.000 (use-case clips have native beds)
  //  - Act 5 Closing Slate (closingStart .. totalDur): warm 0.290 resolving chord, fading out cleanly over final 1.4s
  const bmIn0 = (benchStart - 0.35).toFixed(3);
  const bmIn1 = (benchStart + 0.45).toFixed(3);
  const bmOut0 = (act3Start - 0.45).toFixed(3);
  const bmOut1 = (act3Start + 0.45).toFixed(3);
  const bIn0 = (bumperStart - 0.25).toFixed(3);
  const bIn1 = (bumperStart + 0.30).toFixed(3);
  const bOut0 = (translateStart - 0.25).toFixed(3);
  const bOut1 = (translateStart + 0.30).toFixed(3);
  const cIn0 = (closingStart - 0.35).toFixed(3);
  const cIn1 = (closingStart + 0.50).toFixed(3);
  const endFadeStart = (totalDur - 1.4).toFixed(3);

  const volExpr =
    `if(lt(t,${bmIn0}),0.045,` +
    `if(lt(t,${bmIn1}),0.045+(0.140-0.045)*(t-${bmIn0})/(${bmIn1}-${bmIn0}),` +
    `if(lt(t,${bmOut0}),0.140,` +
    `if(lt(t,${bmOut1}),0.140*(1-(t-${bmOut0})/(${bmOut1}-${bmOut0})),` +
    `if(lt(t,${bIn0}),0.0,` +
    `if(lt(t,${bIn1}),0.220*(t-${bIn0})/(${bIn1}-${bIn0}),` +
    `if(lt(t,${bOut0}),0.220,` +
    `if(lt(t,${bOut1}),0.220*(1-(t-${bOut0})/(${bOut1}-${bOut0})),` +
    `if(lt(t,${cIn0}),0.0,` +
    `if(lt(t,${cIn1}),0.290*(t-${cIn0})/(${cIn1}-${cIn0}),` +
    `0.290))))))))))`;

  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-f",
      "lavfi",
      "-i",
      `aevalsrc='${expr}':s=48000:d=${totalDur.toFixed(3)}`,
      "-af",
      `lowpass=f=480,highpass=f=80,aecho=0.8:0.88:75:0.25,volume='${volExpr}':eval=frame,afade=t=in:st=0:d=1.2,afade=t=out:st=${endFadeStart}:d=1.4,pan=stereo|c0=c0|c1=c0`,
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
  for (const required of [
    INTRO_PATH,
    PROBLEM_PATH,
    BENCHMARK_IMG_PATH,
    BENCHMARK_VO_PATH,
    MEDICAL_PATH,
    TRANSLATE_PATH,
    PRACTICE_PATH,
    LEARN_PATH,
    LOGO_SVG_PATH,
  ]) {
    if (!fs.existsSync(required)) {
      throw new Error(`Missing required file: ${required}`);
    }
  }

  fs.mkdirSync(ASSETS_DIR, { recursive: true });
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  // Exact timeline offsets
  const tProblem = Number((INTRO_DUR - XF_1_2).toFixed(3));
  const tBench = Number((tProblem + PROBLEM_DUR - XF_2_BM).toFixed(3));
  const tMedical = Number((tBench + BENCHMARK_DUR - XF_BM_3).toFixed(3));
  const tBumper = Number((tMedical + MEDICAL_DUR - XF_3_B).toFixed(3));
  const tTranslate = Number((tBumper + BUMPER_DUR - XF_B_4A).toFixed(3));
  const tPractice = Number((tTranslate + TRANSLATE_DUR - XF_4A_4B).toFixed(3));
  const tLearn = Number((tPractice + PRACTICE_DUR - XF_4B_4C).toFixed(3));
  const tClosing = Number((tLearn + LEARN_DUR - XF_4C_END).toFixed(3));
  const totalDur = Number((tClosing + CLOSING_DUR).toFixed(3));

  if (totalDur > 119.5) {
    throw new Error(`Planned duration ${totalDur.toFixed(2)}s exceeds strict <= 1m 59s target!`);
  }

  console.log(
    `Complete 6-Clip + Benchmark Timeline Plan (strictly <= 1m 59s):\n` +
      `  Act 1     (Team Intro):        0.00s -> ${INTRO_DUR.toFixed(2)}s\n` +
      `  Act 2     (Voiced Problem):   ${tProblem.toFixed(2)}s -> ${(tProblem + PROBLEM_DUR).toFixed(2)}s\n` +
      `  Benchmark (1.4% -> 57.0%):    ${tBench.toFixed(2)}s -> ${(tBench + BENCHMARK_DUR).toFixed(2)}s\n` +
      `  Act 3     (Medical Triage):   ${tMedical.toFixed(2)}s -> ${(tMedical + MEDICAL_DUR).toFixed(2)}s\n` +
      `  Bridge    (More Use Cases):   ${tBumper.toFixed(2)}s -> ${(tBumper + BUMPER_DUR).toFixed(2)}s\n` +
      `  Act 4a    (Two-Way Translate):${tTranslate.toFixed(2)}s -> ${(tTranslate + TRANSLATE_DUR).toFixed(2)}s\n` +
      `  Act 4b    (Save a Practice):  ${tPractice.toFixed(2)}s -> ${(tPractice + PRACTICE_DUR).toFixed(2)}s\n` +
      `  Act 4c    (Learn Nicobarese): ${tLearn.toFixed(2)}s -> ${(tLearn + LEARN_DUR).toFixed(2)}s\n` +
      `  Act 5     (Unified Closing):  ${tClosing.toFixed(2)}s -> ${totalDur.toFixed(2)}s\n` +
      `  TOTAL RUNTIME:                ${totalDur.toFixed(2)}s (${Math.floor(totalDur / 60)}m ${(totalDur % 60).toFixed(2)}s)`
  );

  console.log("Rendering editorial intro frame, bridge bumper, and unified 4-achievement closing slate...");
  const { bgPath, fgPath, bumperPath, closingPath } = await renderStaticAssets();

  console.log("Normalizing Act 1 vocals and synthesizing unified ambient underscore...");
  const introWavPath = path.join(ASSETS_DIR, "act1-normalized.wav");
  const bedWavPath = path.join(ASSETS_DIR, "master-ambient-bed.wav");
  buildNormalizedIntroAudio(introWavPath);
  buildMasterAmbientBed(bedWavPath, {
    totalDur,
    benchStart: tBench,
    act3Start: tMedical,
    bumperStart: tBumper,
    translateStart: tTranslate,
    closingStart: tClosing,
  });

  // FFmpeg inputs:
  //  0: intro-frame-bg.png
  //  1: team_intro.mp4 (trimmed)
  //  2: intro-frame-fg.png
  //  3: indigenous_os_problem_voiced.mp4 (trimmed)
  //  4: benchmark-slide-preview.png
  //  5: indigenous-os-medical-demo.mp4 (trimmed)
  //  6: use-cases-bumper.png
  //  7: indigenous-os-translate-10s.mp4 (trimmed)
  //  8: indigenous-os-practice-10s.mp4 (trimmed)
  //  9: indigenous-os-learn-10s.mp4 (trimmed)
  // 10: unified-closing-slate.png
  // 11: act1-normalized.wav
  // 12: master-ambient-bed.wav
  // 13: benchmark-vo-tight.wav (3.42s continuity voiceover)
  const endFadeOut = (totalDur - 0.5).toFixed(3);
  const benchVoStartMs = Math.round((tBench + 0.30) * 1000);
  const filterLines = [
    // --- VIDEO ---
    `[0:v]fps=${FPS},scale=${WIDTH}:${HEIGHT},format=rgba[bg]`,
    `[1:v]fps=${FPS},scale=${SLOT.w}:${SLOT.h}:flags=lanczos,setsar=1,format=rgba[intro_raw]`,
    `[2:v]fps=${FPS},scale=${WIDTH}:${HEIGHT},format=rgba[fg]`,
    `[bg][intro_raw]overlay=${SLOT.x}:${SLOT.y}:shortest=1[intro_mid]`,
    `[intro_mid][fg]overlay=0:0:shortest=1,trim=0:${INTRO_DUR.toFixed(3)},setpts=PTS-STARTPTS,fade=t=in:st=0:d=0.35,setsar=1,format=yuv420p[v1]`,

    `[3:v]fps=${FPS},scale=${WIDTH}:${HEIGHT}:flags=lanczos,setsar=1,trim=0:${PROBLEM_DUR.toFixed(3)},setpts=PTS-STARTPTS,format=yuv420p[v2]`,
    `[4:v]fps=${FPS},scale=${WIDTH}:${HEIGHT},setsar=1,trim=0:${BENCHMARK_DUR.toFixed(3)},setpts=PTS-STARTPTS,format=yuv420p[vbm]`,
    `[5:v]fps=${FPS},scale=${WIDTH}:${HEIGHT}:flags=lanczos,setsar=1,trim=0:${MEDICAL_DUR.toFixed(3)},setpts=PTS-STARTPTS,format=yuv420p[v3]`,
    `[6:v]fps=${FPS},scale=${WIDTH}:${HEIGHT},setsar=1,trim=0:${BUMPER_DUR.toFixed(3)},setpts=PTS-STARTPTS,format=yuv420p[vb]`,
    `[7:v]fps=${FPS},scale=${WIDTH}:${HEIGHT}:flags=lanczos,setsar=1,trim=0:${TRANSLATE_DUR.toFixed(3)},setpts=PTS-STARTPTS,format=yuv420p[v4a]`,
    `[8:v]fps=${FPS},scale=${WIDTH}:${HEIGHT}:flags=lanczos,setsar=1,trim=0:${PRACTICE_DUR.toFixed(3)},setpts=PTS-STARTPTS,format=yuv420p[v4b]`,
    `[9:v]fps=${FPS},scale=${WIDTH}:${HEIGHT}:flags=lanczos,setsar=1,trim=0:${LEARN_DUR.toFixed(3)},setpts=PTS-STARTPTS,format=yuv420p[v4c]`,
    `[10:v]fps=${FPS},scale=${WIDTH}:${HEIGHT},setsar=1,trim=0:${CLOSING_DUR.toFixed(3)},setpts=PTS-STARTPTS,format=yuv420p[v5]`,

    // Seamless crossfade chain
    `[v1][v2]xfade=transition=fade:duration=${XF_1_2.toFixed(3)}:offset=${tProblem.toFixed(3)}[x12]`,
    `[x12][vbm]xfade=transition=fade:duration=${XF_2_BM.toFixed(3)}:offset=${tBench.toFixed(3)}[x1bm]`,
    `[x1bm][v3]xfade=transition=fade:duration=${XF_BM_3.toFixed(3)}:offset=${tMedical.toFixed(3)}[x13]`,
    `[x13][vb]xfade=transition=fade:duration=${XF_3_B.toFixed(3)}:offset=${tBumper.toFixed(3)}[x1b]`,
    `[x1b][v4a]xfade=transition=fade:duration=${XF_B_4A.toFixed(3)}:offset=${tTranslate.toFixed(3)}[x14a]`,
    `[x14a][v4b]xfade=transition=fade:duration=${XF_4A_4B.toFixed(3)}:offset=${tPractice.toFixed(3)}[x14b]`,
    `[x14b][v4c]xfade=transition=fade:duration=${XF_4B_4C.toFixed(3)}:offset=${tLearn.toFixed(3)}[x14c]`,
    `[x14c][v5]xfade=transition=fade:duration=${XF_4C_END.toFixed(3)}:offset=${tClosing.toFixed(3)},fade=t=out:st=${endFadeOut}:d=0.50,format=yuv420p[vout]`,

    // --- AUDIO (all loudness-matched to ~-14.8 LUFS, 48kHz stereo, zero clipping) ---
    `[11:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,apad=whole_dur=${totalDur.toFixed(3)}[a_act1]`,
    `[12:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,apad=whole_dur=${totalDur.toFixed(3)}[a_bed]`,
    // Act 2 Voiced Problem Deck (-16.71 -> -14.8 LUFS via +1.9 dB), delayed cleanly to tProblem
    `[3:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,atrim=0:${PROBLEM_DUR.toFixed(3)},asetpts=PTS-STARTPTS,volume=+1.9dB,afade=t=in:st=0:d=0.08,afade=t=out:st=${(PROBLEM_DUR - 0.12).toFixed(3)}:d=0.12,adelay=${Math.round(tProblem * 1000)}|${Math.round(tProblem * 1000)},apad=whole_dur=${totalDur.toFixed(3)}[a_prob]`,
    // Benchmark Slide continuity voiceover (-14.8 LUFS), starts 0.30s into benchmark slide
    `[13:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,adelay=${benchVoStartMs}|${benchVoStartMs},apad=whole_dur=${totalDur.toFixed(3)}[a_bench]`,
    // Medical (-13.10 -> -15.0 LUFS via -1.9 dB)
    `[5:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,atrim=0:${MEDICAL_DUR.toFixed(3)},asetpts=PTS-STARTPTS,volume=-1.9dB,afade=t=out:st=${(MEDICAL_DUR - 0.10).toFixed(3)}:d=0.10,adelay=${Math.round(tMedical * 1000)}|${Math.round(tMedical * 1000)},apad=whole_dur=${totalDur.toFixed(3)}[a_med]`,
    // Translate (-13.28 -> -15.0 LUFS via -1.7 dB)
    `[7:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,atrim=0:${TRANSLATE_DUR.toFixed(3)},asetpts=PTS-STARTPTS,volume=-1.7dB,afade=t=in:st=0:d=0.06,afade=t=out:st=${(TRANSLATE_DUR - 0.10).toFixed(3)}:d=0.10,adelay=${Math.round(tTranslate * 1000)}|${Math.round(tTranslate * 1000)},apad=whole_dur=${totalDur.toFixed(3)}[a_tr]`,
    // Practice (-12.31 -> -15.0 LUFS via -2.7 dB)
    `[8:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,atrim=0:${PRACTICE_DUR.toFixed(3)},asetpts=PTS-STARTPTS,volume=-2.7dB,afade=t=in:st=0:d=0.06,afade=t=out:st=${(PRACTICE_DUR - 0.10).toFixed(3)}:d=0.10,adelay=${Math.round(tPractice * 1000)}|${Math.round(tPractice * 1000)},apad=whole_dur=${totalDur.toFixed(3)}[a_pr]`,
    // Learn (-12.67 -> -15.0 LUFS via -2.3 dB)
    `[9:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,atrim=0:${LEARN_DUR.toFixed(3)},asetpts=PTS-STARTPTS,volume=-2.3dB,afade=t=in:st=0:d=0.06,afade=t=out:st=${(LEARN_DUR - 0.10).toFixed(3)}:d=0.10,adelay=${Math.round(tLearn * 1000)}|${Math.round(tLearn * 1000)},apad=whole_dur=${totalDur.toFixed(3)}[a_ln]`,

    `[a_act1][a_bed][a_prob][a_bench][a_med][a_tr][a_pr][a_ln]amix=inputs=8:duration=first:normalize=0,alimiter=limit=0.89:level=0,atrim=0:${totalDur.toFixed(3)}[aout]`,
  ];

  const args = [
    "-y",
    "-loop", "1", "-t", INTRO_DUR.toFixed(3), "-i", bgPath,
    "-ss", INTRO_TRIM_START.toFixed(3), "-t", INTRO_DUR.toFixed(3), "-i", INTRO_PATH,
    "-loop", "1", "-t", INTRO_DUR.toFixed(3), "-i", fgPath,
    "-ss", PROBLEM_TRIM_START.toFixed(3), "-t", PROBLEM_DUR.toFixed(3), "-i", PROBLEM_PATH,
    "-loop", "1", "-t", BENCHMARK_DUR.toFixed(3), "-i", BENCHMARK_IMG_PATH,
    "-t", MEDICAL_DUR.toFixed(3), "-i", MEDICAL_PATH,
    "-loop", "1", "-t", BUMPER_DUR.toFixed(3), "-i", bumperPath,
    "-t", TRANSLATE_DUR.toFixed(3), "-i", TRANSLATE_PATH,
    "-t", PRACTICE_DUR.toFixed(3), "-i", PRACTICE_PATH,
    "-t", LEARN_DUR.toFixed(3), "-i", LEARN_PATH,
    "-loop", "1", "-t", CLOSING_DUR.toFixed(3), "-i", closingPath,
    "-i", introWavPath,
    "-i", bedWavPath,
    "-i", BENCHMARK_VO_PATH,
    "-filter_complex", filterLines.join(";"),
    "-map", "[vout]",
    "-map", "[aout]",
    "-c:v", "libx264",
    "-preset", "medium",
    "-crf", "18",
    "-pix_fmt", "yuv420p",
    "-color_primaries", "bt709",
    "-color_trc", "bt709",
    "-colorspace", "bt709",
    "-r", String(FPS),
    "-c:a", "aac",
    "-b:a", "192k",
    "-ar", "48000",
    "-ac", "2",
    "-movflags", "+faststart",
    "-shortest",
    FINAL_MP4_PATH,
  ];

  console.log("Compositing and encoding complete 6-clip merged demo video...");
  execFileSync("ffmpeg", args, { stdio: "inherit" });

  const finalInfo = probe(FINAL_MP4_PATH);
  const finalDur = Number.parseFloat(finalInfo.format.duration);
  const sizeMb = (Number.parseInt(finalInfo.format.size, 10) / (1024 * 1024)).toFixed(2);
  console.log(
    `\nExported complete merged demo: ${path.relative(ROOT, FINAL_MP4_PATH)} (${finalDur.toFixed(2)}s, ${sizeMb} MB)`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
