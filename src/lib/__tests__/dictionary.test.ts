import { describe, expect, it } from "vitest";
import { DICTIONARY_COUNT, lookupKeywords } from "../dictionary/lookup";

describe("Car Nicobarese key-word lookup", () => {
  it("loads the parsed dictionary", () => {
    expect(DICTIONARY_COUNT).toBeGreaterThan(400);
  });

  it("returns dictionary forms for known words", () => {
    const res = lookupKeywords("Go to the sea");
    expect(res.matches.map((m) => m.car)).toEqual(["chuh", "mai"]);
    expect(res.negated).toBe(false);
  });

  it("flags negation instead of inventing a word for not", () => {
    const res = lookupKeywords("Do not go to the sea");
    expect(res.negated).toBe(true);
    expect(res.matches.map((m) => m.car)).toEqual(["chuh", "mai"]);
    expect(res.matches.some((m) => m.english === "not")).toBe(false);
  });

  it("handles simple inflection", () => {
    const res = lookupKeywords("The child is vomiting and coughing");
    expect(res.matches.map((m) => m.car)).toEqual(["nyīö", "ku-vāv", "ë-he"]);
  });

  it("reports content words the dictionary lacks", () => {
    const res = lookupKeywords("Take the medicine");
    expect(res.missing).toContain("medicine");
    expect(res.matches).toHaveLength(0);
  });

  it("prefers the longest match", () => {
    const res = lookupKeywords("A tidal wave is coming");
    expect(res.matches[0].car).toBe("tö-ki-rööng ma-hūṅvö");
  });
});
