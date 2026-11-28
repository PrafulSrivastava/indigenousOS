import type { Domain, LearningProgressRecord, PhraseEntry } from "../model/types";

export interface LessonTopic {
  id: "all" | Domain;
  label: string;
  description: string;
  tip: string;
}

export const LESSON_TOPICS: Record<string, LessonTopic> = {
  all: {
    id: "all",
    label: "All Topics",
    description: "Complete phrase bank across all field domains.",
    tip: "Practice listening and repetition daily. Always remember AI drafts require tribal council verification.",
  },
  health: {
    id: "health",
    label: "Health & Care",
    description: "Essential medical, pediatric, and danger sign communication.",
    tip: "In severe or danger-sign cases, emergency clinical referral takes precedence over dialect nuances.",
  },
  hazard: {
    id: "hazard",
    label: "Hazard & Safety",
    description: "Tsunami, cyclone, and emergency evacuation notices.",
    tip: "Official emergency alerts follow island-wide SOPs and sirens; always repeat instructions clearly.",
  },
  legal_welfare: {
    id: "legal_welfare",
    label: "Welfare & Notices",
    description: "Ration distribution, administrative timelines, and civil supplies.",
    tip: "Always clarify statutory deadlines with local circle offices and community elders.",
  },
  other: {
    id: "other",
    label: "General & Etiquette",
    description: "Clarifications, polite field inquiries, and everyday reassurance.",
    tip: "Speaking slowly and respectfully fosters trust and mutual understanding.",
  },
};

export interface QuizQuestion {
  phraseId: string;
  promptEnglish: string;
  promptHindi: string;
  correctDomain: string;
  options: Array<{ phraseId: string; label: string }>;
  correctPhraseId: string;
}

export function buildQuizQuestions(phrases: PhraseEntry[]): QuizQuestion[] {
  return phrases.map((phrase, idx) => {
    const otherPhrases = phrases.filter((p) => p.id !== phrase.id);
    const distractors: PhraseEntry[] = [];
    for (let i = 0; i < otherPhrases.length && distractors.length < 3; i++) {
      const pickIndex = (idx + i) % otherPhrases.length;
      distractors.push(otherPhrases[pickIndex]);
    }

    const allOptions = [phrase, ...distractors];
    // Deterministically rotate position based on index so the correct option is distributed
    const targetPos = idx % allOptions.length;
    const finalOptions = [...allOptions];
    const temp = finalOptions[0];
    finalOptions[0] = finalOptions[targetPos];
    finalOptions[targetPos] = temp;

    return {
      phraseId: phrase.id,
      promptEnglish: phrase.english_gloss,
      promptHindi: phrase.hindi,
      correctDomain: phrase.domain,
      correctPhraseId: phrase.id,
      options: finalOptions.map((p) => ({
        phraseId: p.id,
        label: p.english_gloss,
      })),
    };
  });
}

export function computeLearningStats(
  phrases: PhraseEntry[],
  progress: LearningProgressRecord[]
): {
  total: number;
  mastered: number;
  learning: number;
  percentMastered: number;
} {
  const total = phrases.length;
  const progressMap = new Map<string, LearningProgressRecord>();
  for (const record of progress) {
    progressMap.set(record.phraseId, record);
  }

  let mastered = 0;
  let learning = 0;

  for (const phrase of phrases) {
    const rec = progressMap.get(phrase.id);
    if (rec?.status === "mastered") {
      mastered += 1;
    } else if (rec?.status === "learning") {
      learning += 1;
    }
  }

  const percentMastered = total > 0 ? Math.round((mastered / total) * 100) : 0;

  return {
    total,
    mastered,
    learning,
    percentMastered,
  };
}
