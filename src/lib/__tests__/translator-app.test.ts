import { describe, expect, it } from "vitest";
import {
  CAR_DIACRITICS,
  lookupNicobareseToEnglish,
  normalizeCarFolded,
  normalizeCarStrict,
  suggestNicobareseWords,
} from "../dictionary/reverse";
import { translateTurn } from "../translator/conversation";

describe("Two-Way Translator: Reverse Dictionary Engine", () => {
  it("exports common Car Nicobarese diacritics", () => {
    expect(CAR_DIACRITICS).toContain("ö");
    expect(CAR_DIACRITICS).toContain("ē");
    expect(CAR_DIACRITICS).toContain("ū");
    expect(CAR_DIACRITICS).toContain("ī");
    expect(CAR_DIACRITICS).toContain("ā");
    expect(CAR_DIACRITICS).toContain("ō");
    expect(CAR_DIACRITICS).toContain("ĕ");
    expect(CAR_DIACRITICS).toContain("ë");
    expect(CAR_DIACRITICS).toContain("ṅ");
    expect(CAR_DIACRITICS).toContain("-");
  });

  describe("Normalization", () => {
    it("normalizeCarStrict strips hyphens/apostrophes and lowercases", () => {
      expect(normalizeCarStrict("Ku-Vāv")).toBe("kuvāv");
      expect(normalizeCarStrict("tö-ki-rööng")).toBe("tökirööng");
    });

    it("normalizeCarFolded strips diacritics and maps special consonants", () => {
      expect(normalizeCarFolded("nyīö")).toBe("nyio");
      expect(normalizeCarFolded("ku-vāv")).toBe("kuvav");
      expect(normalizeCarFolded("ma-hūṅvö")).toBe("mahunvo");
      expect(normalizeCarFolded("a-kḵō")).toBe("akko");
    });
  });

  describe("lookupNicobareseToEnglish", () => {
    it("finds exact diacritic matches", () => {
      const res = lookupNicobareseToEnglish("nyīö ku-vāv");
      expect(res.missing).toEqual([]);
      expect(res.matches).toHaveLength(2);

      const [m1, m2] = res.matches;
      expect(m1.car).toBe("nyīö");
      expect(m1.english.toLowerCase()).toContain("child");
      expect(m1.exactDiacritics).toBe(true);

      expect(m2.car).toBe("ku-vāv");
      expect(m2.english.toLowerCase()).toContain("vomit");
      expect(m2.exactDiacritics).toBe(true);
    });

    it("falls back gracefully to folded diacritic matches", () => {
      const res = lookupNicobareseToEnglish("nyio kuvav");
      expect(res.missing).toEqual([]);
      expect(res.matches).toHaveLength(2);

      expect(res.matches[0].car).toBe("nyīö");
      expect(res.matches[0].exactDiacritics).toBe(false);

      expect(res.matches[1].car).toBe("ku-vāv");
      expect(res.matches[1].exactDiacritics).toBe(false);
    });

    it("matches multi-word phrases up to 4 tokens", () => {
      // "tö-ki-rööng ma-hūṅvö" is the 2-word phrase for "tidal wave"
      const resExact = lookupNicobareseToEnglish("tö-ki-rööng ma-hūṅvö");
      expect(resExact.missing).toEqual([]);
      expect(resExact.matches).toHaveLength(1);
      expect(resExact.matches[0].car).toBe("tö-ki-rööng ma-hūṅvö");
      expect(resExact.matches[0].english.toLowerCase()).toContain("tidal wave");
      expect(resExact.matches[0].exactDiacritics).toBe(true);

      // Folded multi-word phrase
      const resFolded = lookupNicobareseToEnglish("tokiroong mahunvo");
      expect(resFolded.missing).toEqual([]);
      expect(resFolded.matches).toHaveLength(1);
      expect(resFolded.matches[0].car).toBe("tö-ki-rööng ma-hūṅvö");
      expect(resFolded.matches[0].exactDiacritics).toBe(false);

      // Another multi-word phrase: "el pin-nāmö" = village
      const resVillage = lookupNicobareseToEnglish("el pin-nāmö");
      expect(resVillage.matches).toHaveLength(1);
      expect(resVillage.matches[0].english.toLowerCase()).toContain("village");
    });

    it("handles case and hyphen insensitivity", () => {
      const res1 = lookupNicobareseToEnglish("KU-VĀV");
      expect(res1.matches).toHaveLength(1);
      expect(res1.matches[0].car).toBe("ku-vāv");
      expect(res1.matches[0].exactDiacritics).toBe(true);

      const res2 = lookupNicobareseToEnglish("kuvav");
      expect(res2.matches).toHaveLength(1);
      expect(res2.matches[0].car).toBe("ku-vāv");
      expect(res2.matches[0].exactDiacritics).toBe(false);
    });

    it("reports missing words alongside known matches", () => {
      const res = lookupNicobareseToEnglish("nyīö ku-vāv blorp xyz");
      expect(res.matches.map((m) => m.car)).toEqual(["nyīö", "ku-vāv"]);
      expect(res.missing).toEqual(["blorp", "xyz"]);
    });

    it("deduplicates repeated words", () => {
      const res = lookupNicobareseToEnglish("chuh chuh mai");
      expect(res.matches.map((m) => m.car)).toEqual(["chuh", "mai"]);
    });
  });

  describe("suggestNicobareseWords", () => {
    it("suggests words based on folded prefix or substring", () => {
      const s1 = suggestNicobareseWords("nyio");
      expect(s1.length).toBeGreaterThan(0);
      expect(s1.some((s) => s.car === "nyīö")).toBe(true);

      const s2 = suggestNicobareseWords("chuh");
      expect(s2.some((s) => s.car === "chuh")).toBe(true);
    });

    it("suggests words based on English gloss match", () => {
      const s = suggestNicobareseWords("child");
      expect(s.length).toBeGreaterThan(0);
      expect(s.some((item) => item.car === "nyīö")).toBe(true);
    });

    it("respects the limit argument", () => {
      const s = suggestNicobareseWords("a", 3);
      expect(s.length).toBeLessThanOrEqual(3);
    });

    it("returns empty array for whitespace or punctuation-only query", () => {
      expect(suggestNicobareseWords("  ")).toEqual([]);
      expect(suggestNicobareseWords("-")).toEqual([]);
      expect(suggestNicobareseWords("'")).toEqual([]);
    });
  });
});

describe("Two-Way Translator: Conversation Orchestrator", () => {
  it("translates English to Car Nicobarese (en_to_ncb)", async () => {
    const turn = await translateTurn("The child is vomiting", "en_to_ncb");
    expect(turn.direction).toBe("en_to_ncb");
    expect(turn.sourceText).toBe("The child is vomiting");
    expect(turn.primaryTranslation).toContain("nyīö");
    expect(turn.primaryTranslation).toContain("ku-vāv");
    expect(turn.wordPairs.length).toBeGreaterThanOrEqual(2);
    expect(turn.negated).toBe(false);
    expect(turn.missing).toEqual([]);
    expect(turn.unverified).toBe(true);
  });

  it("flags negation on English input", async () => {
    const turn = await translateTurn("Do not go to the sea", "en_to_ncb");
    expect(turn.negated).toBe(true);
    expect(turn.primaryTranslation).toContain("chuh");
    expect(turn.primaryTranslation).toContain("mai");
  });

  it("translates Car Nicobarese to English (ncb_to_en)", async () => {
    const turn = await translateTurn("nyīö ku-vāv", "ncb_to_en");
    expect(turn.direction).toBe("ncb_to_en");
    expect(turn.sourceText).toBe("nyīö ku-vāv");
    expect(turn.primaryTranslation.toLowerCase()).toContain("child");
    expect(turn.primaryTranslation.toLowerCase()).toContain("vomit");
    expect(turn.wordPairs).toHaveLength(2);
    expect(turn.missing).toEqual([]);
  });

  it("reports missing Car Nicobarese words without failing", async () => {
    const turn = await translateTurn("chuh blorp", "ncb_to_en");
    expect(turn.missing).toEqual(["blorp"]);
    expect(turn.primaryTranslation.toLowerCase()).toContain("to go");
  });

  it("creates valid IDs and timestamps", async () => {
    const turn = await translateTurn("hello", "en_to_ncb");
    expect(turn.id).toBeTruthy();
    expect(turn.createdAt).toBeTruthy();
    expect(new Date(turn.createdAt).getTime()).not.toBeNaN();
  });
});
