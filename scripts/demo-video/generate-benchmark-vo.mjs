import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { GRADIUM_CONFIG } from "./script-config.mjs";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "demo-video/assets/complete");
const RAW_WAV = path.join(OUT_DIR, "benchmark-vo.raw.wav");
const CLEAN_WAV = path.join(OUT_DIR, "benchmark-vo.wav");

// Direct continuity from Act 2's closing line ("Not just translation. Translation at the edge.")
const NARRATION =
  "Trained on Distil Labs, our edge model jumps from 1.4 to 57 percent — 40 times higher, offline.";

function loadEnvLocal() {
  const envPath = path.join(ROOT, ".env.local");
  if (!fs.existsSync(envPath)) return {};
  const out = {};
  for (const rawLine of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || !line.includes("=")) continue;
    const idx = line.indexOf("=");
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
    out[key] = val;
  }
  return out;
}

function probeDurationSec(filePath) {
  return Number.parseFloat(
    execFileSync(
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
    ).trim()
  );
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const envLocal = loadEnvLocal();
  const apiKey = process.env.GRADIUM_API_KEY || envLocal.GRADIUM_API_KEY;
  if (!apiKey) {
    throw new Error("Missing GRADIUM_API_KEY in environment or .env.local");
  }

  console.log(`Synthesizing benchmark voiceover via Gradium (${GRADIUM_CONFIG.voiceId})...`);
  const response = await fetch(GRADIUM_CONFIG.url, {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      voice_id: GRADIUM_CONFIG.voiceId,
      text: NARRATION,
      output_format: GRADIUM_CONFIG.outputFormat,
      only_audio: true,
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`Gradium TTS error (HTTP ${response.status}): ${errText.slice(0, 200)}`);
  }

  fs.writeFileSync(RAW_WAV, Buffer.from(await response.arrayBuffer()));

  // Trim dead silence + match project pacing (atempo=1.06) + 2-pass loudnorm to -14.8 LUFS stereo 48kHz
  const trimTmp = path.join(OUT_DIR, "benchmark-vo.trim.wav");
  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-i",
      RAW_WAV,
      "-af",
      "silenceremove=start_periods=1:start_duration=0.02:start_threshold=-48dB,areverse,silenceremove=start_periods=1:start_duration=0.04:start_threshold=-48dB,areverse,atempo=1.06",
      "-ar",
      "48000",
      "-ac",
      "2",
      "-c:a",
      "pcm_s16le",
      trimTmp,
    ],
    { stdio: "pipe" }
  );

  const p1 = spawnSync(
    "ffmpeg",
    ["-i", trimTmp, "-af", "loudnorm=I=-14.8:TP=-1.8:LRA=7:print_format=json", "-f", "null", "-"],
    { encoding: "utf8" }
  );
  const m = JSON.parse(p1.stderr.match(/\{[\s\S]*"input_i"[\s\S]*?\}/)[0]);
  const dur = probeDurationSec(trimTmp);

  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-i",
      trimTmp,
      "-af",
      `loudnorm=I=-14.8:TP=-1.8:LRA=7:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true,alimiter=limit=0.84:level=0,afade=t=in:st=0:d=0.02,afade=t=out:st=${Math.max(0, dur - 0.03).toFixed(3)}:d=0.03`,
      "-ar",
      "48000",
      "-ac",
      "2",
      "-c:a",
      "pcm_s16le",
      CLEAN_WAV,
    ],
    { stdio: "pipe" }
  );

  fs.unlinkSync(trimTmp);
  const finalDur = probeDurationSec(CLEAN_WAV);
  console.log(`Generated ${path.relative(ROOT, CLEAN_WAV)} (${finalDur.toFixed(2)}s): "${NARRATION}"`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
