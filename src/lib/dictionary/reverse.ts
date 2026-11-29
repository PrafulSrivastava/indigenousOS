import rajasinghData from "../../data/car-dictionary-rajasingh.json";
import studyDeckData from "../../data/car-dictionary.json";

export interface ReverseMatch {
  /** The Car Nicobarese word or phrase as typed by the user. */
  input: string;
  /** The canonical Car Nicobarese dictionary form. */
  car: string;
  /** English translation or gloss. */
  english: string;
  /** Part of speech (e.g. n, v, adj). */
  pos: string;
  /** True when the input matched exact diacritics; false if matched via folded fallback. */
  exactDiacritics: boolean;
  /** Which dictionary source supplied this entry. */
  source: "rajasingh" | "study-deck";
}

export interface ReverseLookupResult {
  matches: ReverseMatch[];
  missing: string[];
}

export interface ReverseSuggestion {
  car: string;
  english: string;
  pos: string;
  source: "rajasingh" | "study-deck";
}

export interface InternalDictionaryEntry {
  car: string;
  english: string;
  pos: string;
  source: "rajasingh" | "study-deck";
}

/**
 * Common Car Nicobarese diacritics & characters for quick insertion.
 */
export const CAR_DIACRITICS = [
  "ö",
  "ē",
  "ū",
  "ī",
  "ā",
  "ō",
  "ĕ",
  "ë",
  "ṅ",
  "-",
] as const;

/**
 * Normalizes Car Nicobarese text strictly:
 * - NFC unicode normalization
 * - lowercase
 * - strip hyphens and apostrophes (-, ', ’)
 * - collapse whitespace and trim
 */
export function normalizeCarStrict(text: string): string {
  return text
    .normalize("NFC")
    .toLowerCase()
    .replace(/[-'’]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Normalizes Car Nicobarese text folding diacritics & special characters:
 * - NFD decomposition to separate combining marks
 * - strip combining marks (\p{M})
 * - NFC recomposition
 * - lowercase
 * - map special consonants: ḵ -> k, ṅ -> n, ṙ -> r
 * - strip hyphens and apostrophes (-, ', ’)
 * - collapse whitespace and trim
 */
export function normalizeCarFolded(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/ḵ/gi, "k")
    .replace(/ṅ/gi, "n")
    .replace(/ṙ/gi, "r")
    .replace(/[-'’]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// Build merged dictionary items, with Rajasingh taking priority.
const ALL_ENTRIES: InternalDictionaryEntry[] = [];
const STRICT_INDEX = new Map<string, InternalDictionaryEntry>();
const FOLDED_INDEX = new Map<string, InternalDictionaryEntry>();

// 1. Load Rajasingh dictionary
const rajasinghByCar = new Map<string, { enList: string[]; posList: string[]; car: string }>();
for (const entry of rajasinghData.entries as Array<{ car: string; en: string; pos: string; page: number }>) {
  const c = entry.car.trim();
  if (!c) continue;
  const existing = rajasinghByCar.get(c);
  if (existing) {
    if (!existing.enList.includes(entry.en.trim())) {
      existing.enList.push(entry.en.trim());
    }
    if (entry.pos && !existing.posList.includes(entry.pos.trim())) {
      existing.posList.push(entry.pos.trim());
    }
  } else {
    rajasinghByCar.set(c, {
      car: c,
      enList: [entry.en.trim()],
      posList: entry.pos ? [entry.pos.trim()] : [],
    });
  }
}

for (const [, item] of rajasinghByCar) {
  const entry: InternalDictionaryEntry = {
    car: item.car,
    english: item.enList.join(" / "),
    pos: item.posList.join(", ") || "n",
    source: "rajasingh",
  };
  ALL_ENTRIES.push(entry);
}

// 2. Load study deck supplements (only if not already in Rajasingh by normalized form)
const knownStrictForms = new Set(ALL_ENTRIES.map((e) => normalizeCarStrict(e.car)));

for (const item of studyDeckData as Array<{ car: string; english: string; category?: string }>) {
  const c = item.car.trim();
  if (!c) continue;
  const strict = normalizeCarStrict(c);
  if (!knownStrictForms.has(strict)) {
    knownStrictForms.add(strict);
    const entry: InternalDictionaryEntry = {
      car: c,
      english: item.english.trim(),
      pos: item.category || "phrase",
      source: "study-deck",
    };
    ALL_ENTRIES.push(entry);
  }
}

// 3. Build indices: STRICT_INDEX and FOLDED_INDEX
for (const entry of ALL_ENTRIES) {
  const strictKey = normalizeCarStrict(entry.car);
  if (strictKey && !STRICT_INDEX.has(strictKey)) {
    STRICT_INDEX.set(strictKey, entry);
  }

  const foldedKey = normalizeCarFolded(entry.car);
  if (foldedKey && !FOLDED_INDEX.has(foldedKey)) {
    FOLDED_INDEX.set(foldedKey, entry);
  }
}

const MAX_NGRAM = 4;

function tokenizeCar(text: string): string[] {
  return (text.normalize("NFC").match(/[\p{L}\p{M}'’-]+/gu) ?? []).filter(
    (w) => w.replace(/[-'’]/g, "").length > 0
  );
}

/**
 * Deterministic offline lookup of Car Nicobarese words/phrases into English.
 * Supports up to 4-token n-grams, exact diacritic matching with folded fallback,
 * and reports any missing tokens.
 */
export function lookupNicobareseToEnglish(text: string): ReverseLookupResult {
  const tokens = tokenizeCar(text);
  const matches: ReverseMatch[] = [];
  const missing: string[] = [];
  const seen = new Set<string>();

  let i = 0;
  while (i < tokens.length) {
    let matchedEntry: InternalDictionaryEntry | null = null;
    let matchLength = 0;
    let exactDiacritics = false;

    // Check n-grams from longest (up to 4) down to 1
    const maxN = Math.min(MAX_NGRAM, tokens.length - i);

    for (let n = maxN; n >= 1; n--) {
      const slice = tokens.slice(i, i + n);
      const rawSlice = slice.join(" ");
      const strict = normalizeCarStrict(rawSlice);

      // Prefer exact diacritic match
      const exactHit = STRICT_INDEX.get(strict);
      if (exactHit) {
        matchedEntry = exactHit;
        matchLength = n;
        exactDiacritics = true;
        break;
      }

      // Fallback to folded diacritic match
      const folded = normalizeCarFolded(rawSlice);
      const foldedHit = FOLDED_INDEX.get(folded);
      if (foldedHit) {
        matchedEntry = foldedHit;
        matchLength = n;
        exactDiacritics = false;
        break;
      }
    }

    if (matchedEntry && matchLength > 0) {
      const input = tokens.slice(i, i + matchLength).join(" ");
      if (!seen.has(matchedEntry.car)) {
        seen.add(matchedEntry.car);
        matches.push({
          input,
          car: matchedEntry.car,
          english: matchedEntry.english,
          pos: matchedEntry.pos,
          exactDiacritics,
          source: matchedEntry.source,
        });
      }
      i += matchLength;
    } else {
      const token = tokens[i];
      if (!missing.includes(token)) {
        missing.push(token);
      }
      i++;
    }
  }

  return { matches, missing };
}

/**
 * Autocomplete suggestions for Car Nicobarese input.
 * Matches partial Car Nicobarese (diacritic-folded prefix/substring) or English glosses.
 */
export function suggestNicobareseWords(
  query: string,
  limit = 6
): ReverseSuggestion[] {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const foldedQuery = normalizeCarFolded(trimmed);
  const normQuery = trimmed.toLowerCase();
  if (!foldedQuery) return [];

  const scored: Array<{ entry: InternalDictionaryEntry; score: number }> = [];
  const seen = new Set<string>();

  for (const entry of ALL_ENTRIES) {
    if (seen.has(entry.car)) continue;

    const entryFolded = normalizeCarFolded(entry.car);
    const entryEn = entry.english.toLowerCase();

    let score = 0;

    if (entryFolded === foldedQuery) {
      score = 100;
    } else if (entryFolded.startsWith(foldedQuery)) {
      score = 80;
    } else if (entryEn === normQuery) {
      score = 70;
    } else if (entryEn.startsWith(normQuery)) {
      score = 60;
    } else if (entryFolded.includes(foldedQuery)) {
      score = 40;
    } else if (entryEn.includes(normQuery)) {
      score = 30;
    }

    if (score > 0) {
      seen.add(entry.car);
      scored.push({ entry, score });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.entry.car.length - b.entry.car.length);

  return scored.slice(0, limit).map(({ entry }) => ({
    car: entry.car,
    english: entry.english,
    pos: entry.pos,
    source: entry.source,
  }));
}
