/**
 * Car Nicobarese (Pū) key-word lookup.
 *
 * Deterministic, offline, dictionary-only: every Nicobarese form returned here is an
 * entry of the parsed Rajasingh (2019) dictionary in src/data/car-dictionary-rajasingh.json.
 * Nothing is generated. Words the dictionary lacks are reported as missing, and a
 * negated sentence is flagged because the dictionary has no word for "not".
 *
 * English coverage is widened by src/data/english-synonyms.json: a key-value list of
 * dictionary glosses and other English words with the same meaning ("kid" -> "child").
 * A synonym only ever points at an existing dictionary entry, so it never adds a new
 * Nicobarese word, and it never overrides a real dictionary gloss.
 */
import dictionary from "../../data/car-dictionary-rajasingh.json";
import synonymData from "../../data/english-synonyms.json";

export interface DictionaryEntry {
  en: string;
  car: string;
  pos: string;
  page: number;
}

export interface KeywordMatch {
  /** The English word or phrase as it appears in the sentence. */
  english: string;
  /** The Car Nicobarese form from the dictionary. */
  car: string;
  pos: string;
  /** The dictionary's English gloss for this entry. */
  gloss: string;
  /** True when the sentence's word matched through the synonym list, not the gloss itself. */
  viaSynonym: boolean;
}

export interface KeywordResult {
  matches: KeywordMatch[];
  /** True when the sentence is negated; the dictionary has no word for "not". */
  negated: boolean;
  /** Content words of the sentence that have no dictionary entry. */
  missing: string[];
}

export const DICTIONARY_SOURCE: string = dictionary.source;
export const DICTIONARY_COUNT: number = dictionary.count;

const ENTRIES = dictionary.entries as DictionaryEntry[];

const STOPWORDS = new Set([
  "a", "an", "the", "is", "are", "was", "were", "be", "been", "am", "do", "does", "did",
  "to", "of", "in", "on", "at", "for", "with", "from", "by", "and", "or", "but", "if",
  "this", "that", "these", "those", "it", "its", "there", "here", "have", "has", "had",
  "will", "would", "can", "could", "should", "must", "may", "your", "my", "our", "their",
  "his", "her", "any", "as", "so", "up", "down", "into", "then", "than", "please", "back",
]);

const NEGATION = /\b(not|no|never|cannot|don't|doesn't|didn't|won't|can't|isn't|aren't|n't)\b/i;

/** English synonyms, keyed by the exact dictionary gloss. */
export const SYNONYMS: Record<string, string[]> = synonymData.synonyms;

function stem(word: string): string {
  let w = word.toLowerCase();
  if (w.length > 4 && w.endsWith("ing")) w = w.slice(0, -3);
  else if (w.length > 3 && w.endsWith("ies")) w = `${w.slice(0, -3)}y`;
  else if (w.length > 3 && w.endsWith("es") && !w.endsWith("ses")) w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith("ed")) w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) w = w.slice(0, -1);
  if (w.length > 3 && w.endsWith("e")) w = w.slice(0, -1);
  return w;
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/n't\b/g, " not")
    .replace(/[^a-z\s-]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function keyOf(phrase: string): string {
  return tokenize(phrase)
    .filter((t) => t !== "to" || tokenize(phrase).length === 1)
    .map(stem)
    .join(" ");
}

interface IndexedEntry {
  entry: DictionaryEntry;
  viaSynonym: boolean;
}

const INDEX = new Map<string, IndexedEntry>();

function addKey(phrase: string, entry: DictionaryEntry, viaSynonym = false) {
  const key = keyOf(phrase);
  if (key && !INDEX.has(key)) INDEX.set(key, { entry, viaSynonym });
}

const BY_GLOSS = new Map<string, DictionaryEntry>();
for (const entry of ENTRIES) {
  const gloss = entry.en.toLowerCase();
  if (!BY_GLOSS.has(gloss)) BY_GLOSS.set(gloss, entry);
}
for (const entry of ENTRIES) {
  // Plain glosses first so that "fish" wins over a longer gloss that merely contains it.
  if (!/[,(]/.test(entry.en)) addKey(entry.en, entry);
}
for (const entry of ENTRIES) {
  if (/[,(]/.test(entry.en)) {
    const head = entry.en.split(/[,(]/)[0].trim();
    if (head.split(/\s+/).length <= 3) addKey(head, entry);
  }
}
/** Single words that are normally skipped as filler but are synonyms of a dictionary entry. */
const SYNONYM_WORDS = new Set<string>();
// Synonyms come last: a real dictionary gloss always wins over a synonym.
for (const [gloss, words] of Object.entries(SYNONYMS)) {
  const entry = BY_GLOSS.get(gloss.toLowerCase());
  if (!entry) continue;
  for (const word of words) {
    addKey(word, entry, true);
    if (!word.includes(" ")) SYNONYM_WORDS.add(word.toLowerCase());
  }
}

const MAX_NGRAM = 4;

export function lookupKeywords(sentence: string): KeywordResult {
  const negated = NEGATION.test(sentence);
  const tokens = tokenize(sentence).filter((t) => t !== "not" && t !== "no" && t !== "never");
  const stems = tokens.map(stem);
  const matches: KeywordMatch[] = [];
  const missing: string[] = [];
  const seen = new Set<string>();

  let i = 0;
  while (i < tokens.length) {
    let found: { hit: IndexedEntry; length: number } | null = null;
    for (let n = Math.min(MAX_NGRAM, tokens.length - i); n >= 1; n -= 1) {
      const slice = stems.slice(i, i + n);
      if (n === 1 && STOPWORDS.has(tokens[i]) && !SYNONYM_WORDS.has(tokens[i])) break;
      const hit = INDEX.get(slice.join(" "));
      if (hit) {
        found = { hit, length: n };
        break;
      }
    }
    if (found) {
      const { entry, viaSynonym } = found.hit;
      if (!seen.has(entry.car)) {
        seen.add(entry.car);
        matches.push({
          english: tokens.slice(i, i + found.length).join(" "),
          car: entry.car,
          pos: entry.pos,
          gloss: entry.en,
          viaSynonym,
        });
      }
      i += found.length;
    } else {
      const word = tokens[i];
      if (!STOPWORDS.has(word) && word.length > 1 && !missing.includes(word)) missing.push(word);
      i += 1;
    }
  }

  return { matches, negated, missing };
}

/** The dictionary entry for an exact English gloss, or undefined. */
export function entryForGloss(gloss: string): DictionaryEntry | undefined {
  return BY_GLOSS.get(gloss.toLowerCase());
}
