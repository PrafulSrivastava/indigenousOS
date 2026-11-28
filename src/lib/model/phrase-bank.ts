import phraseBankRaw from "../../data/phrase-bank.json";
import type { PhraseEntry } from "./types";

export const PHRASE_BANK: PhraseEntry[] = phraseBankRaw as PhraseEntry[];

export const PHRASE_MAP: Map<string, PhraseEntry> = new Map(
  PHRASE_BANK.map((entry) => [entry.id, entry])
);

export const VALID_PHRASE_IDS: Set<string> = new Set(
  PHRASE_BANK.map((entry) => entry.id)
);

export function getPhraseById(id: string | null): PhraseEntry | null {
  if (!id) return null;
  return PHRASE_MAP.get(id) ?? null;
}

export function getBroadcastablePhrases(): PhraseEntry[] {
  return PHRASE_BANK.filter((entry) => entry.verification_status !== "retired");
}

export function formatPhraseBankForPrompt(): string {
  return PHRASE_BANK.map(
    (p) => `${p.id} — ${p.domain}/${p.intent} — ${p.english_gloss}`
  ).join("\n");
}
