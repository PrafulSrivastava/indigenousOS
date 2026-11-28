/**
 * Car Nicobarese (Pū) key-word lookup.
 *
 * Deterministic, offline, dictionary-only: every Nicobarese form returned here is an
 * entry of the parsed Rajasingh (2019) dictionary in src/data/car-dictionary-rajasingh.json.
 * Nothing is generated. Words the dictionary lacks are reported as missing, and a
 * negated sentence is flagged because the dictionary has no word for "not".
 */
import dictionary from "../../data/car-dictionary-rajasingh.json";

export interface DictionaryEntry {
  en: string;
  car: string;
  pos: string;
  page: number;
}

export interface KeywordMatch {
  /** The English word or phrase as it appears in the dictionary gloss. */
  english: string;
  /** The Car Nicobarese form from the dictionary. */
  car: string;
  pos: string;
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

/** Short English names for long dictionary glosses. */
const ALIASES: Record<string, string> = {
  i: "i, first person singular pronoun",
  you: "you (sg), second person singular pronoun",
  we: "we (pl-incl), first person plural inclusive pronoun",
  he: "he or she, third person singular human pronoun",
  she: "he or she, third person singular human pronoun",
  they: "they (hu-pl), third person human plural pronoun",
  today: "present and future time of today",
  one: "cardinal numeral, one",
  two: "cardinal numeral, two",
  three: "cardinal numeral, three",
  stay: "to stay, to halt",
  night: "darkness",
  hill: "to climb up hill",
  "higher ground": "to climb up hill",
  tsunami: "tidal wave",
  vessel: "boat",
  hurt: "to pain",
  hungry: "hunger",
  thirsty: "thirst",
  afraid: "to fear",
};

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

const INDEX = new Map<string, DictionaryEntry>();

function addKey(phrase: string, entry: DictionaryEntry) {
  const key = keyOf(phrase);
  if (key && !INDEX.has(key)) INDEX.set(key, entry);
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
for (const [alias, gloss] of Object.entries(ALIASES)) {
  const entry = BY_GLOSS.get(gloss);
  if (entry) INDEX.set(keyOf(alias), entry);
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
    let found: { entry: DictionaryEntry; length: number } | null = null;
    for (let n = Math.min(MAX_NGRAM, tokens.length - i); n >= 1; n -= 1) {
      const slice = stems.slice(i, i + n);
      if (n === 1 && STOPWORDS.has(tokens[i]) && !(tokens[i] in ALIASES)) break;
      const entry = INDEX.get(slice.join(" "));
      if (entry) {
        found = { entry, length: n };
        break;
      }
    }
    if (found) {
      if (!seen.has(found.entry.car)) {
        seen.add(found.entry.car);
        matches.push({
          english: tokens.slice(i, i + found.length).join(" "),
          car: found.entry.car,
          pos: found.entry.pos,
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
