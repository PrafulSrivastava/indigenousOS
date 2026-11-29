/**
 * Dictionary check in front of the translation model.
 *
 * A small model asked to translate a word it has never seen makes one up, and an
 * invented Nicobarese word looks exactly like a real one. So the model is only called
 * when every content word of the text is in the Car Nicobarese dictionary (directly or
 * through the English synonym list). Otherwise the call is refused with a
 * DictionaryGapError that names the missing words, and the screen shows that message.
 *
 *  - English -> Nicobarese: every content word must map to a dictionary entry, and the
 *    sentence must not be negated, because the dictionary has no word for "not".
 *  - Nicobarese -> English: every word must be a known Car Nicobarese form
 *    (hyphens and capitals ignored, diacritics kept).
 */
import studyDeck from "../../data/car-dictionary.json";
import dictionary from "../../data/car-dictionary-rajasingh.json";
import type {
  TranslationDirection,
  TranslationResult,
  TranslatorClient,
} from "../model/types";
import { lookupKeywords } from "./lookup";

export interface DictionaryCoverage {
  /** True when the model may be called. */
  ok: boolean;
  direction: TranslationDirection;
  /** Words with no dictionary entry. */
  missing: string[];
  /** English only: the sentence is negated and the dictionary has no word for "not". */
  negated: boolean;
  /** The text is one of the app's demo placeholders, not real input. */
  demo: boolean;
}

/** Demo inputs carry this marker; they are stand-ins, not Nicobarese text. */
const DEMO_MARKER = "[DEMO-NCB";

function normalizeCar(word: string): string {
  return word.normalize("NFC").toLowerCase().replace(/[-'’]/g, "");
}

const CAR_WORDS: Set<string> = (() => {
  const words = new Set<string>();
  const forms = [
    ...dictionary.entries.map((e: { car: string }) => e.car),
    ...(studyDeck as { car: string }[]).map((e) => e.car),
  ];
  for (const form of forms) {
    for (const part of form.split(/[\s.,;]+/)) {
      const w = normalizeCar(part);
      if (w) words.add(w);
    }
  }
  return words;
})();

function nicobareseWords(text: string): string[] {
  return (text.normalize("NFC").match(/[\p{L}\p{M}'’-]+/gu) ?? []).filter(
    (w) => w.replace(/[-'’]/g, "").length > 0
  );
}

export function checkDictionaryCoverage(
  text: string,
  direction: TranslationDirection
): DictionaryCoverage {
  if (text.includes(DEMO_MARKER)) {
    return { ok: true, direction, missing: [], negated: false, demo: true };
  }
  if (direction === "en_to_ncb") {
    const result = lookupKeywords(text);
    return {
      ok: result.missing.length === 0 && !result.negated,
      direction,
      missing: result.missing,
      negated: result.negated,
      demo: false,
    };
  }
  const missing: string[] = [];
  for (const word of nicobareseWords(text)) {
    if (!CAR_WORDS.has(normalizeCar(word)) && !missing.includes(word)) missing.push(word);
  }
  return { ok: missing.length === 0, direction, missing, negated: false, demo: false };
}

function quoteList(words: string[]): string {
  return words.map((w) => `"${w}"`).join(", ");
}

export class DictionaryGapError extends Error {
  readonly coverage: DictionaryCoverage;

  constructor(coverage: DictionaryCoverage) {
    const gaps = [...coverage.missing];
    if (coverage.negated) gaps.push("not");
    const message =
      coverage.direction === "en_to_ncb"
        ? `Not sent to the model. The Car Nicobarese dictionary has no word for ${quoteList(
            gaps
          )}, and the model would make one up. Use English or Hindi for this message.`
        : `Not sent to the model. These words are not in the Car Nicobarese dictionary: ${quoteList(
            gaps
          )}. Check the spelling, or ask for the message in English or Hindi.`;
    super(message);
    this.name = "DictionaryGapError";
    this.coverage = coverage;
  }
}

/** Wraps any translator so it is only called when the dictionary covers the text. */
export class DictionaryGatedTranslator implements TranslatorClient {
  constructor(private readonly inner: TranslatorClient) {}

  async translate(text: string, direction: TranslationDirection): Promise<TranslationResult> {
    const coverage = checkDictionaryCoverage(text, direction);
    if (!coverage.ok) throw new DictionaryGapError(coverage);
    return this.inner.translate(text, direction);
  }
}
