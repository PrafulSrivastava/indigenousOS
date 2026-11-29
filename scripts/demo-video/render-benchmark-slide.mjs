import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "demo-video/assets/complete");
const OUT_PNG = path.join(OUT_DIR, "benchmark-slide-preview.png");
const LOGO_SVG_PATH = path.join(ROOT, "public/logo.svg");

const WIDTH = 1920;
const HEIGHT = 1080;

function buildBenchmarkSlideHtml(logoSvg) {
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
        padding: 136px 96px 68px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
      }
      /* Pixel-aligned header matching Act 1 & Act 2 */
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
      .header-badge {
        position: absolute;
        right: 74px;
        top: 64px;
        display: inline-flex;
        align-items: center;
        gap: 10px;
        padding: 8px 16px 8px 10px;
        border-radius: 999px;
        background: #141414;
        color: #ddf299;
        font-family: "SF Mono", Menlo, ui-monospace, monospace;
        font-size: 13px;
        font-weight: 600;
        letter-spacing: 0.10em;
        text-transform: uppercase;
      }
      .header-badge-logo {
        width: 22px;
        height: 22px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .header-badge-logo svg { width: 100%; height: 100%; }

      /* Hero row */
      .hero {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 44px;
      }
      .hero-left {
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .hero-title {
        font-size: 62px;
        font-weight: 500;
        letter-spacing: -0.035em;
        line-height: 1.08;
        color: #171717;
      }
      .hero-title .accent { color: #2563c9; }
      .hero-sub {
        font-size: 22px;
        color: #5b5750;
        letter-spacing: -0.01em;
      }
      .hero-lift {
        display: flex;
        align-items: center;
        gap: 32px;
        background: #141414;
        color: #ffffff;
        padding: 34px 48px;
        border-radius: 28px;
        box-shadow: 0 24px 54px rgba(20, 20, 20, 0.22);
        border: 1px solid rgba(255, 255, 255, 0.08);
        flex-shrink: 0;
      }
      .lift-col {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .lift-eyebrow {
        font-family: "SF Mono", Menlo, ui-monospace, monospace;
        font-size: 16px;
        letter-spacing: 0.14em;
        text-transform: uppercase;
        color: rgba(255, 255, 255, 0.62);
      }
      .lift-nums {
        display: flex;
        align-items: baseline;
        gap: 20px;
      }
      .lift-from {
        font-size: 54px;
        font-weight: 400;
        color: rgba(255, 255, 255, 0.48);
        letter-spacing: -0.035em;
      }
      .lift-arrow {
        font-size: 46px;
        color: #ddf299;
      }
      .lift-to {
        font-size: 96px;
        font-weight: 600;
        color: #ffffff;
        letter-spacing: -0.045em;
        line-height: 0.95;
      }
      .lift-badge {
        background: #ddf299;
        color: #121212;
        font-family: "SF Mono", Menlo, ui-monospace, monospace;
        font-size: 28px;
        font-weight: 700;
        padding: 16px 26px;
        border-radius: 16px;
        letter-spacing: -0.01em;
      }

      /* Main benchmark card */
      .bench-card {
        background: #ffffff;
        border: 1px solid rgba(23, 23, 23, 0.08);
        border-radius: 24px;
        padding: 34px 40px;
        box-shadow:
          0 16px 40px rgba(24, 21, 16, 0.06),
          0 2px 8px rgba(24, 21, 16, 0.03);
        display: flex;
        flex-direction: column;
        gap: 24px;
      }
      .bench-head {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
      }
      .bench-head h2 {
        font-size: 22px;
        font-weight: 600;
        letter-spacing: -0.02em;
        color: #171717;
      }
      .bench-head span {
        font-family: "SF Mono", Menlo, ui-monospace, monospace;
        font-size: 14px;
        color: #7c776e;
      }
      .bars {
        display: flex;
        flex-direction: column;
        gap: 18px;
      }
      .bar-row {
        display: grid;
        grid-template-columns: 430px minmax(0, 1fr) 125px;
        gap: 24px;
        align-items: center;
      }
      .bar-label {
        display: flex;
        flex-direction: column;
        gap: 3px;
      }
      .bar-name {
        font-size: 23px;
        font-weight: 500;
        color: #171717;
        letter-spacing: -0.015em;
      }
      .bar-row.winner .bar-name {
        font-weight: 600;
        color: #141414;
      }
      .bar-meta {
        font-family: "SF Mono", Menlo, ui-monospace, monospace;
        font-size: 13px;
        color: #7c776e;
      }
      .bar-track {
        height: 44px;
        background: #f3efe8;
        border-radius: 12px;
        overflow: hidden;
        position: relative;
      }
      .bar-fill {
        height: 100%;
        border-radius: 12px;
      }
      .bar-fill.tuned {
        width: 95%; /* scaled to 60% max axis -> 57/60 = 95% */
        background: linear-gradient(90deg, #1d56ba 0%, #2563c9 100%);
      }
      .bar-fill.v1 {
        width: 22.2%; /* 13.3/60 */
        background: #8fb4ea;
      }
      .bar-fill.base {
        width: 2.4%; /* 1.4/60 */
        background: #9c968c;
      }
      .bar-val {
        font-family: "SF Mono", Menlo, ui-monospace, monospace;
        font-size: 28px;
        font-weight: 500;
        text-align: right;
        color: #5b5750;
      }
      .bar-row.winner .bar-val {
        font-size: 34px;
        font-weight: 700;
        color: #2563c9;
      }

      /* Frontier cloud comparison strip inside card */
      .cloud-strip {
        border-top: 1px solid rgba(23, 23, 23, 0.08);
        padding-top: 20px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 24px;
      }
      .cloud-label {
        display: flex;
        flex-direction: column;
        gap: 3px;
      }
      .cloud-title {
        font-size: 16px;
        font-weight: 600;
        color: #5b5750;
      }
      .cloud-sub {
        font-family: "SF Mono", Menlo, ui-monospace, monospace;
        font-size: 12.5px;
        color: #8a847a;
      }
      .cloud-pills {
        display: flex;
        gap: 14px;
      }
      .cloud-pill {
        display: inline-flex;
        align-items: center;
        gap: 12px;
        padding: 10px 18px;
        border-radius: 12px;
        background: #f8f4ee;
        border: 1px solid rgba(23, 23, 23, 0.08);
      }
      .cloud-dot {
        width: 10px;
        height: 10px;
        border-radius: 999px;
      }
      .cloud-name {
        font-size: 17px;
        font-weight: 500;
        color: #36332e;
      }
      .cloud-score {
        font-family: "SF Mono", Menlo, ui-monospace, monospace;
        font-size: 19px;
        font-weight: 600;
        color: #b42f27;
      }

      /* Bottom 3 breakdown cards */
      .metrics-row {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 22px;
      }
      .metric-card {
        background: #ffffff;
        border: 1px solid rgba(23, 23, 23, 0.08);
        border-radius: 20px;
        padding: 26px 32px;
        box-shadow: 0 10px 26px rgba(24, 21, 16, 0.04);
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .metric-eyebrow {
        font-family: "SF Mono", Menlo, ui-monospace, monospace;
        font-size: 14px;
        font-weight: 600;
        letter-spacing: 0.13em;
        text-transform: uppercase;
        color: #7c776e;
      }
      .metric-val-row {
        display: flex;
        align-items: baseline;
        gap: 14px;
      }
      .metric-val {
        font-size: 54px;
        font-weight: 600;
        letter-spacing: -0.04em;
        color: #171717;
        line-height: 1;
      }
      .metric-delta {
        font-family: "SF Mono", Menlo, ui-monospace, monospace;
        font-size: 17px;
        font-weight: 600;
        color: #2563c9;
      }

      /* Footer note */
      .footer {
        position: absolute;
        bottom: 24px;
        left: 96px;
        right: 96px;
        display: flex;
        justify-content: space-between;
        font-family: "SF Mono", Menlo, ui-monospace, monospace;
        font-size: 12.5px;
        color: #8a847a;
      }
    </style>
  </head>
  <body>
    <div class="canvas">
      <div class="header-brand">Indigenous OS</div>
      <div class="header-section">MODEL BENCHMARK</div>
      <div class="header-badge">
        <span class="header-badge-logo">${logoSvg}</span>
        <span>Trained on Distil Labs</span>
      </div>

      <div class="hero">
        <div class="hero-left">
          <h1 class="hero-title">
            Untuned base model vs.<br />
            <span class="accent">our trained edge model.</span>
          </h1>
          <p class="hero-sub">Google Gemma 4 E4B + 16-bit Car Nicobarese (Pū) LoRA adapter · runs 100% offline</p>
        </div>
        <div class="hero-lift">
          <div class="lift-col">
            <span class="lift-eyebrow">Overall Eval Score (n = 606)</span>
            <div class="lift-nums">
              <span class="lift-from">1.4%</span>
              <span class="lift-arrow">→</span>
              <span class="lift-to">57.0%</span>
            </div>
          </div>
          <div class="lift-badge">40× LIFT</div>
        </div>
      </div>

      <div class="bench-card">
        <div class="bench-head">
          <h2>Car Nicobarese (Pū) Dictionary Assistant Benchmark</h2>
          <span>Score % · 606 tests (505 words + 101 clinical protocol sentences)</span>
        </div>
        <div class="bars">
          <div class="bar-row winner">
            <div class="bar-label">
              <span class="bar-name">Our Trained Model (v2)</span>
              <span class="bar-meta">Gemma 4 E4B + LoRA r=64 · 6,582 examples · 16-bit</span>
            </div>
            <div class="bar-track"><div class="bar-fill tuned"></div></div>
            <div class="bar-val">57.0%</div>
          </div>
          <div class="bar-row">
            <div class="bar-label">
              <span class="bar-name">Earlier Checkpoint (v1)</span>
              <span class="bar-meta">Gemma 4 E4B + LoRA r=64 · 2,566 examples · 16-bit</span>
            </div>
            <div class="bar-track"><div class="bar-fill v1"></div></div>
            <div class="bar-val">13.3%</div>
          </div>
          <div class="bar-row">
            <div class="bar-label">
              <span class="bar-name">Base Model (Untuned)</span>
              <span class="bar-meta">Google Gemma 4 E4B · out of the box, no training</span>
            </div>
            <div class="bar-track"><div class="bar-fill base"></div></div>
            <div class="bar-val">1.4%</div>
          </div>
        </div>

        <div class="cloud-strip">
          <div class="cloud-label">
            <span class="cloud-title">Frontier cloud models, out of the box</span>
            <span class="cloud-sub">Share of words right · separate 1,066-word test · require internet</span>
          </div>
          <div class="cloud-pills">
            <div class="cloud-pill">
              <span class="cloud-dot" style="background:#D97757"></span>
              <span class="cloud-name">Claude Opus 5.5</span>
              <span class="cloud-score">1.7%</span>
            </div>
            <div class="cloud-pill">
              <span class="cloud-dot" style="background:#10A37F"></span>
              <span class="cloud-name">GPT-6.2 Sol</span>
              <span class="cloud-score">0.9%</span>
            </div>
            <div class="cloud-pill">
              <span class="cloud-dot" style="background:#2B50E6"></span>
              <span class="cloud-name">GLM 5.3</span>
              <span class="cloud-score">0.3%</span>
            </div>
          </div>
        </div>
      </div>

      <div class="metrics-row">
        <div class="metric-card">
          <span class="metric-eyebrow">Dictionary Word Recall</span>
          <div class="metric-val-row">
            <span class="metric-val">54.3%</span>
            <span class="metric-delta">from 5.7% in v1</span>
          </div>
        </div>
        <div class="metric-card">
          <span class="metric-eyebrow">Clinical Protocol Sentences</span>
          <div class="metric-val-row">
            <span class="metric-val">71.0%</span>
            <span class="metric-delta">87.1% any credit</span>
          </div>
        </div>
        <div class="metric-card">
          <span class="metric-eyebrow">Full-Precision Edge Adapter</span>
          <div class="metric-val-row">
            <span class="metric-val">69 MB</span>
            <span class="metric-delta">100% offline</span>
          </div>
        </div>
      </div>

      <div class="footer">
        <span>Recall benchmark (505 test words in training set; key words only) · 95% range for v2: 53%–61%</span>
        <span>Paired with council-verified phrase bank &amp; deterministic safety rules</span>
      </div>
    </div>
  </body>
</html>`;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const logoSvg = fs.readFileSync(LOGO_SVG_PATH, "utf8");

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
    await page.setContent(buildBenchmarkSlideHtml(logoSvg));
    await page.screenshot({ path: OUT_PNG, omitBackground: false });
  } finally {
    await browser.close();
  }
  console.log(`Rendered benchmark slide preview: ${path.relative(ROOT, OUT_PNG)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
