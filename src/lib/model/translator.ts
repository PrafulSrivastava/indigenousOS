import { DictionaryGatedTranslator } from "../dictionary/gate";
import { stripReasoningAndFences } from "./local-client";
import type {
  TranslationDirection,
  TranslationResult,
  TranslatorClient,
} from "./types";

const DEFAULT_TIMEOUT_MS = 60_000;

interface MockTranslationEntry {
  keywords: string[];
  en: string;
  ncbDemo: string;
}

const MOCK_TRANSLATIONS: MockTranslationEntry[] = [
  {
    keywords: ["fever", "not drinking", "vomiting", "mus", "child", "ncb-child-fever"],
    en: "3 year old boy, fever for 3 days, vomiting, not drinking, village Mus, Car Nicobar",
    ncbDemo:
      "[DEMO-NCB] Child (3y) fever 3 days, vomiting, not drinking — Mus, Car Nicobar (switch VITE_TRANSLATOR_MODE=local for live model)",
  },
  {
    keywords: ["tsunami", "higher ground", "waves", "incois", "ncb-tsunami"],
    en: "Tsunami warning from INCOIS, waves 3 to 5 metres expected in 20 minutes, move coastal villages to higher ground, vessels to deep sea",
    ncbDemo:
      "[DEMO-NCB] Tsunami warning: move to higher ground immediately, vessels to deep sea (switch VITE_TRANSLATOR_MODE=local for live model)",
  },
  {
    keywords: ["cyclone", "stay indoors", "do not go to sea", "ncb-cyclone"],
    en: "Cyclone warning. Stay indoors. Do not go to sea.",
    ncbDemo:
      "[DEMO-NCB] Cyclone warning: stay indoors, do not go to sea (switch VITE_TRANSLATOR_MODE=local for live model)",
  },
  {
    keywords: ["ration", "pds", "aadhaar", "15 december", "ncb-ration"],
    en: "Smart PDS 2.0: ration card holders must update incomplete Aadhaar-linked details at the Civil Supplies circle office by 15 December 2026",
    ncbDemo:
      "[DEMO-NCB] Update ration card details at Civil Supplies office by 15 December 2026 (switch VITE_TRANSLATOR_MODE=local for live model)",
  },
  {
    keywords: ["decoction", "leaves", "remedy", "mild fever", "ncb-remedy"],
    en: "PUBLISHED STAND-IN, not a new community recording: a decoction of the leaves of a local plant is used as a home remedy for mild fever, prepared by boiling a handful of leaves in water.",
    ncbDemo:
      "[DEMO-NCB] Home remedy: boiled leaves decoction for mild fever (switch VITE_TRANSLATOR_MODE=local for live model)",
  },
  {
    keywords: ["urgent care", "hospital"],
    en: "This child needs urgent care. We will go to the hospital.",
    ncbDemo:
      "[DEMO-NCB] This child needs urgent care; going to the hospital (switch VITE_TRANSLATOR_MODE=local for live model)",
  },
  {
    keywords: ["help is coming", "stay together"],
    en: "Help is coming. Stay together.",
    ncbDemo:
      "[DEMO-NCB] Help is coming, stay together (switch VITE_TRANSLATOR_MODE=local for live model)",
  },
];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class MockTranslatorClient implements TranslatorClient {
  private readonly delayMs?: number;

  constructor(delayMs?: number) {
    this.delayMs = delayMs;
  }

  async translate(
    text: string,
    direction: TranslationDirection
  ): Promise<TranslationResult> {
    const wait =
      this.delayMs !== undefined
        ? this.delayMs
        : 250 + Math.floor(Math.random() * 250);
    if (wait > 0) {
      await sleep(wait);
    }

    const norm = text.trim().toLowerCase().replace(/\s+/g, " ");
    let best: MockTranslationEntry | null = null;
    let bestScore = 0;

    for (const entry of MOCK_TRANSLATIONS) {
      let score = 0;
      for (const kw of entry.keywords) {
        if (norm.includes(kw)) score += 1;
      }
      if (score > bestScore) {
        bestScore = score;
        best = entry;
      }
    }

    const translatedText =
      direction === "ncb_to_en"
        ? best
          ? best.en
          : `[Mock EN translation — connect local model for live Nicobarese translation] ${text.trim()}`
        : best
          ? best.ncbDemo
          : `[DEMO-NCB draft — connect local model for live translation] ${text.trim()}`;

    return {
      sourceText: text.trim(),
      translatedText,
      direction,
      mode: "mock",
      modelName: "mock-translator",
      unverified: true,
    };
  }
}

export class LocalTranslatorClient implements TranslatorClient {
  private readonly baseUrl: string;
  private readonly modelName: string;
  private readonly timeoutMs: number;

  constructor(
    baseUrl: string,
    modelName: string,
    timeoutMs: number = DEFAULT_TIMEOUT_MS
  ) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.modelName = modelName;
    this.timeoutMs = timeoutMs;
  }

  async translate(
    text: string,
    direction: TranslationDirection
  ): Promise<TranslationResult> {
    const systemPrompt =
      direction === "ncb_to_en"
        ? "You are a Nicobarese-to-English translator. Translate the user's Nicobarese text into clear, literal English. Return only the English translation, with no preamble or commentary."
        : "You are an English-to-Nicobarese translator. Translate the user's English text into Nicobarese. Return only the Nicobarese translation, with no preamble or commentary.";

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(`${this.baseUrl}/v1/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          model: this.modelName,
          temperature: 0,
          max_tokens: 1024,
          reasoning_effort: "none",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: text.trim() },
          ],
        }),
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => "");
        throw new Error(
          `Local translator HTTP ${response.status}: ${errText || response.statusText}`
        );
      }

      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const raw = data?.choices?.[0]?.message?.content;
      if (typeof raw !== "string" || !raw.trim()) {
        throw new Error("Local translator returned an empty response.");
      }

      const cleaned = stripReasoningAndFences(raw);
      return {
        sourceText: text.trim(),
        translatedText: cleaned,
        direction,
        mode: "local",
        modelName: this.modelName,
        unverified: true,
      };
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        throw new Error(
          `Local translator timed out after ${Math.round(this.timeoutMs / 1000)}s.`
        );
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }
}

export function getTranslatorMode(): "mock" | "local" {
  const explicit = import.meta.env.VITE_TRANSLATOR_MODE;
  if (explicit === "local" || explicit === "mock") {
    return explicit;
  }
  return import.meta.env.VITE_MODEL_MODE === "local" ? "local" : "mock";
}

export function getTranslatorConfig(): {
  mode: "mock" | "local";
  url: string;
  name: string;
} {
  const mode = getTranslatorMode();
  const url = (
    import.meta.env.VITE_TRANSLATOR_URL ||
    import.meta.env.VITE_MODEL_URL ||
    "http://127.0.0.1:8080"
  ).replace(/\/+$/, "");
  const name =
    import.meta.env.VITE_TRANSLATOR_NAME ||
    import.meta.env.VITE_MODEL_NAME ||
    "indigenous-os";
  return { mode, url, name };
}

export function getTranslatorClient(): TranslatorClient {
  const config = getTranslatorConfig();
  const inner =
    config.mode === "local"
      ? new LocalTranslatorClient(config.url, config.name)
      : new MockTranslatorClient();
  // The model is only called when every word is in the Car Nicobarese dictionary.
  return new DictionaryGatedTranslator(inner);
}
