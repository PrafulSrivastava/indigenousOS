import { describe, expect, it } from "vitest";
import { PHRASE_BANK } from "../model/phrase-bank";
import { buildQuizQuestions, computeLearningStats } from "../learn/helpers";
import type { LearningProgressRecord } from "../model/types";

describe("Learn Nicobarese helpers", () => {
  describe("buildQuizQuestions", () => {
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
});
