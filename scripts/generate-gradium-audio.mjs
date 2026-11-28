import fs from "node:fs";
import path from "node:path";

const GRADIUM_URL = "https://eu.api.gradium.ai/api/post/speech/tts";
const VOICE_ID = "YTpq7expH9539ERJ";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return {};
  const out = {};
  for (const rawLine of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || !line.includes("=")) continue;
    const idx = line.indexOf("=");
    const key = line.slice(0, idx).trim();
    const val = line
      .slice(idx + 1)
      .trim()
      .replace(/^["']|["']$/g, "");
    out[key] = val;
  }
  return out;
}

async function main() {
  const envLocal = loadEnvLocal();
  const apiKey = process.env.GRADIUM_API_KEY || envLocal.GRADIUM_API_KEY;
  if (!apiKey) {
    console.error("Missing GRADIUM_API_KEY in environment or .env.local");
    process.exit(1);
  }

  const phraseBankPath = path.resolve(process.cwd(), "src/data/phrase-bank.json");
  const phrases = JSON.parse(fs.readFileSync(phraseBankPath, "utf8"));
  const outDir = path.resolve(process.cwd(), "public/audio/en");
  fs.mkdirSync(outDir, { recursive: true });

  for (const phrase of phrases) {
    const outFile = path.join(outDir, `${phrase.id}.wav`);
    const response = await fetch(GRADIUM_URL, {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        voice_id: VOICE_ID,
        text: phrase.english_gloss,
        output_format: "wav",
        only_audio: true,
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw new Error(
        `Failed for ${phrase.id}: HTTP ${response.status} ${errText.slice(0, 200)}`
      );
    }

    const buf = Buffer.from(await response.arrayBuffer());
    fs.writeFileSync(outFile, buf);
    console.log(`Generated ${path.relative(process.cwd(), outFile)} (${(buf.length / 1024).toFixed(1)} KB)`);
  }

  console.log(`Done: generated ${phrases.length} offline Gradium English audio files.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
