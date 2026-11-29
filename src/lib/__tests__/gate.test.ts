import { describe, expect, it, vi } from "vitest";
import {
  checkDictionaryCoverage,
  DictionaryGapError,
  DictionaryGatedTranslator,
} from "../dictionary/gate";
import { entryForGloss, lookupKeywords, SYNONYMS } from "../dictionary/lookup";
import type { TranslatorClient } from "../model/types";

describe("English synonym list", () => {
  it("every key is a real dictionary gloss", () => {
    const unknown = Object.keys(SYNONYMS).filter((gloss) => !entryForGloss(gloss));
    expect(unknown).toEqual([]);
  });

  it("no synonym points at two different entries", () => {
    const seen = new Map<string, string>();
    const clashes: string[] = [];
    for (const [gloss, words] of Object.entries(SYNONYMS)) {
      for (const w of words) {
        const key = w.toLowerCase();
        const prev = seen.get(key);
        if (prev && prev !== gloss) clashes.push(`${w}: ${prev} / ${gloss}`);
        seen.set(key, gloss);
      }
    }
    expect(clashes).toEqual([]);
  });

  it("matches through a synonym and says so", () => {
    const res = lookupKeywords("The kid is throwing up");
    expect(res.missing).toEqual([]);
    expect(res.matches.map((m) => [m.english, m.car, m.gloss, m.viaSynonym])).toEqual([
      ["kid", "nyīö", "child", true],
      ["throwing up", "ku-vāv", "to vomit", true],
    ]);
  });

  it("a real gloss wins over a synonym", () => {
    const res = lookupKeywords("child");
    expect(res.matches[0].viaSynonym).toBe(false);
  });
});

describe("Dictionary check before the model", () => {
  it("allows English whose words are all in the dictionary", () => {
    expect(checkDictionaryCoverage("Go to the sea", "en_to_ncb").ok).toBe(true);
    expect(checkDictionaryCoverage("The kid is hungry", "en_to_ncb").ok).toBe(true);
  });

  it("blocks English with a word the dictionary lacks", () => {
    const c = checkDictionaryCoverage("Take the medicine", "en_to_ncb");
    expect(c.ok).toBe(false);
    expect(c.missing).toContain("medicine");
  });

  it("blocks negated English, since there is no word for not", () => {
    const c = checkDictionaryCoverage("Do not go to the sea", "en_to_ncb");
    expect(c.ok).toBe(false);
    expect(c.negated).toBe(true);
    expect(c.missing).toEqual([]);
  });

  it("allows Nicobarese made of dictionary words, ignoring hyphens and capitals", () => {
    expect(checkDictionaryCoverage("Chuh mai", "ncb_to_en").ok).toBe(true);
    expect(checkDictionaryCoverage("kuvāv nyīö", "ncb_to_en").ok).toBe(true);
  });

  it("blocks Nicobarese with an unknown word", () => {
    const c = checkDictionaryCoverage("chuh blorp", "ncb_to_en");
    expect(c.ok).toBe(false);
    expect(c.missing).toEqual(["blorp"]);
  });

  it("lets the app's demo placeholders through", () => {
    const c = checkDictionaryCoverage("[DEMO-NCB: ncb-child-fever] (demo)", "ncb_to_en");
    expect(c).toMatchObject({ ok: true, demo: true });
  });
});

describe("Gated translator", () => {
  const fake = (): TranslatorClient & { translate: ReturnType<typeof vi.fn> } => ({
    translate: vi.fn(async (text: string, direction) => ({
      sourceText: text,
      translatedText: "translated",
      direction,
      mode: "mock" as const,
      modelName: "fake",
      unverified: true as const,
    })),
  });

  it("never calls the model when a word is missing", async () => {
    const inner = fake();
    const gated = new DictionaryGatedTranslator(inner);
    await expect(gated.translate("Take the medicine", "en_to_ncb")).rejects.toBeInstanceOf(
      DictionaryGapError
    );
    await expect(gated.translate("Take the medicine", "en_to_ncb")).rejects.toThrow(
      /Not sent to the model.*"medicine"/
    );
    expect(inner.translate).not.toHaveBeenCalled();
  });

  it("calls the model when the dictionary covers the text", async () => {
    const inner = fake();
    const gated = new DictionaryGatedTranslator(inner);
    const res = await gated.translate("Go to the sea", "en_to_ncb");
    expect(res.translatedText).toBe("translated");
    expect(inner.translate).toHaveBeenCalledTimes(1);
  });
});
