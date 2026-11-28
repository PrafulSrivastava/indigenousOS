import { describe, expect, it } from "vitest";
import { PHRASE_BANK } from "../model/phrase-bank";
import {
  CAR_DICTIONARY,
  buildDictionaryQuizQuestions,
  buildQuizQuestions,
  computeDictionaryStats,
  computeLearningStats,
} from "../learn/helpers";
import type { LearningProgressRecord } from "../model/types";

describe("Learn Nicobarese helpers", () => {
  describe("buildQuizQuestions (Phrase Bank)", () => {
    it("produces valid questions for all 8 phrases, each with 4 unique options including correctPhraseId", () => {
      expect(PHRASE_BANK).toHaveLength(8);

      const questions = buildQuizQuestions(PHRASE_BANK);
      expect(questions).toHaveLength(8);

      for (const q of questions) {
        expect(q.phraseId).toBeDefined();
        expect(q.promptEnglish).toBeTruthy();
        expect(q.promptHindi).toBeTruthy();
        expect(q.correctDomain).toBeTruthy();
        expect(q.correctPhraseId).toBe(q.phraseId);

        // Exactly 4 options
        expect(q.options).toHaveLength(4);

        // 4 unique phrase IDs in options
        const optionIds = q.options.map((opt) => opt.phraseId);
        const uniqueOptionIds = new Set(optionIds);
        expect(uniqueOptionIds.size).toBe(4);

        // Includes the correct option
        expect(optionIds).toContain(q.correctPhraseId);

        // Labels are non-empty
        for (const opt of q.options) {
          expect(opt.label.length).toBeGreaterThan(0);
        }
      }
    });
  });

  describe("computeLearningStats", () => {
    it("handles zero progress accurately", () => {
      const stats = computeLearningStats(PHRASE_BANK, []);
      expect(stats.total).toBe(8);
      expect(stats.mastered).toBe(0);
      expect(stats.learning).toBe(0);
      expect(stats.percentMastered).toBe(0);
    });

    it("handles 100% mastered case accurately", () => {
      const allMastered: LearningProgressRecord[] = PHRASE_BANK.map((p) => ({
        phraseId: p.id,
        status: "mastered",
        correctCount: 3,
        attempts: 3,
        lastReviewedAt: new Date().toISOString(),
      }));

      const stats = computeLearningStats(PHRASE_BANK, allMastered);
      expect(stats.total).toBe(8);
      expect(stats.mastered).toBe(8);
      expect(stats.learning).toBe(0);
      expect(stats.percentMastered).toBe(100);
    });

    it("handles mixed progress accurately", () => {
      const mixed: LearningProgressRecord[] = [
        {
          phraseId: PHRASE_BANK[0].id,
          status: "mastered",
          correctCount: 2,
          attempts: 2,
          lastReviewedAt: new Date().toISOString(),
        },
        {
          phraseId: PHRASE_BANK[1].id,
          status: "mastered",
          correctCount: 4,
          attempts: 5,
          lastReviewedAt: new Date().toISOString(),
        },
        {
          phraseId: PHRASE_BANK[2].id,
          status: "learning",
          correctCount: 1,
          attempts: 3,
          lastReviewedAt: new Date().toISOString(),
        },
      ];

      const stats = computeLearningStats(PHRASE_BANK, mixed);
      expect(stats.total).toBe(8);
      expect(stats.mastered).toBe(2);
      expect(stats.learning).toBe(1);
      // 2 / 8 = 25%
      expect(stats.percentMastered).toBe(25);
    });
  });

  describe("CAR_DICTIONARY data integrity & safety governance", () => {
    const KNOWN_HALLUCINATIONS = [
      "sāma",
      "fanëfö",
      "kin-sēl",
      "in-ṙē-hĕ",
      "köh-höt",
      "salāi",
      "cheū-ngū",
    ];

    it("contains exactly 27 verified reference entries with valid structure", () => {
      expect(CAR_DICTIONARY).toHaveLength(27);

      for (const entry of CAR_DICTIONARY) {
        expect(entry.id).toMatch(/^dict_/);
        expect(entry.english).toBeTruthy();
        expect(entry.car).toBeTruthy();
        expect(["health_body", "clinic_actions", "village_everyday"]).toContain(
          entry.category
        );
        expect(entry.dialect).toBe("car");
        expect(entry.verification_status).toBe("unverified");
        expect(entry.source).toBe(
          "Car Nicobarese dictionary reference — pending speaker & council verification"
        );
      }
    });

    it("contains NONE of the known hallucinated Iteration 2b tokens", () => {
      for (const entry of CAR_DICTIONARY) {
        for (const token of KNOWN_HALLUCINATIONS) {
          expect(entry.car.toLowerCase()).not.toContain(token.toLowerCase());
        }
      }
    });
  });

  describe("buildDictionaryQuizQuestions", () => {
    it("returns 27 questions, each with 4 unique options including correctEntryId", () => {
      const questions = buildDictionaryQuizQuestions(CAR_DICTIONARY);
      expect(questions).toHaveLength(27);

      for (const q of questions) {
        expect(q.entryId).toBeDefined();
        expect(q.promptCar).toBeTruthy();
        expect(q.promptEnglish).toBeTruthy();
        expect(q.category).toBeTruthy();
        expect(q.correctEntryId).toBe(q.entryId);

        expect(q.options).toHaveLength(4);

        const optionIds = q.options.map((opt) => opt.entryId);
        const uniqueIds = new Set(optionIds);
        expect(uniqueIds.size).toBe(4);
        expect(optionIds).toContain(q.correctEntryId);

        for (const opt of q.options) {
          expect(opt.label.length).toBeGreaterThan(0);
        }
      }
    });
  });

  describe("computeDictionaryStats", () => {
    it("handles 0% progress correctly", () => {
      const stats = computeDictionaryStats(CAR_DICTIONARY, []);
      expect(stats.total).toBe(27);
      expect(stats.mastered).toBe(0);
      expect(stats.learning).toBe(0);
      expect(stats.percentMastered).toBe(0);
    });

    it("handles mixed progress correctly", () => {
      const records: LearningProgressRecord[] = [
        {
          phraseId: "dict_eye",
          status: "mastered",
          correctCount: 2,
          attempts: 2,
          lastReviewedAt: new Date().toISOString(),
        },
        {
          phraseId: "dict_head",
          status: "mastered",
          correctCount: 3,
          attempts: 3,
          lastReviewedAt: new Date().toISOString(),
        },
        {
          phraseId: "dict_pain",
          status: "learning",
          correctCount: 1,
          attempts: 2,
          lastReviewedAt: new Date().toISOString(),
        },
      ];

      const stats = computeDictionaryStats(CAR_DICTIONARY, records);
      expect(stats.total).toBe(27);
      expect(stats.mastered).toBe(2);
      expect(stats.learning).toBe(1);
      // 2 / 27 = 7%
      expect(stats.percentMastered).toBe(Math.round((2 / 27) * 100));
    });

    it("handles 100% mastered progress correctly", () => {
      const records: LearningProgressRecord[] = CAR_DICTIONARY.map((entry) => ({
        phraseId: entry.id,
        status: "mastered",
        correctCount: 5,
        attempts: 5,
        lastReviewedAt: new Date().toISOString(),
      }));

      const stats = computeDictionaryStats(CAR_DICTIONARY, records);
      expect(stats.total).toBe(27);
      expect(stats.mastered).toBe(27);
      expect(stats.learning).toBe(0);
      expect(stats.percentMastered).toBe(100);
    });
  });
});
