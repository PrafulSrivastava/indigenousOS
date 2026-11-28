import mockCardsData from "../../data/mock-cards.json";
import { VALID_PHRASE_IDS } from "./phrase-bank";
import { normalizeCardConstraints } from "./schema";
import type { Direction, MeaningCard, ModelClient, ModelInput } from "./types";

interface MockCardMatch {
  direction?: Direction[];
  requireAny?: string[];
  strongKeywords?: string[];
  keywords: string[];
}

interface MockCardEntry {
  id: string;
  label: string;
  match: MockCardMatch;
  card: MeaningCard;
}

interface MockCardsFile {
  version: number;
  description: string;
  items: MockCardEntry[];
}

const MOCK_ENTRIES: MockCardEntry[] = (mockCardsData as MockCardsFile).items;

const FALLBACK_CARD: MeaningCard = {
  domain: "other",
  intent: "other",
  urgency: "low",
  evacuation_flag: false,
  entities: [],
  practice: null,
  phrase_id: null,
  needs_review: true,
  restricted_cue: false,
};

function normaliseUtterance(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, " ");
}

function cloneCard(card: MeaningCard): MeaningCard {
  return {
    domain: card.domain,
    intent: card.intent,
    urgency: card.urgency,
    evacuation_flag: card.evacuation_flag,
    entities: card.entities.map((e) => ({ type: e.type, text: e.text })),
    practice: card.practice
      ? {
          type: card.practice.type,
          materials: [...card.practice.materials],
          use: card.practice.use,
          preparation: card.practice.preparation,
        }
      : null,
    phrase_id: card.phrase_id,
    needs_review: card.needs_review,
    restricted_cue: card.restricted_cue,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class MockClient implements ModelClient {
  private readonly delayMs?: number;

  constructor(delayMs?: number) {
    this.delayMs = delayMs;
  }

  async extract(input: ModelInput): Promise<MeaningCard> {
    const waitMs =
      this.delayMs !== undefined
        ? this.delayMs
        : Math.floor(400 + Math.random() * 400);
    if (waitMs > 0) {
      await sleep(waitMs);
    }

    const normalised = normaliseUtterance(input.utterance);

    let bestEntry: MockCardEntry | null = null;
    let bestScore = -1;

    for (const entry of MOCK_ENTRIES) {
      const { match } = entry;

      if (match.direction && match.direction.length > 0) {
        if (!match.direction.includes(input.direction)) {
          continue;
        }
      }

      if (match.requireAny && match.requireAny.length > 0) {
        const hasRequired = match.requireAny.some((kw) =>
          normalised.includes(kw.toLowerCase())
        );
        if (!hasRequired) {
          continue;
        }
      }

      const keywordHits = match.keywords.reduce(
        (count, kw) => (normalised.includes(kw.toLowerCase()) ? count + 1 : count),
        0
      );

      const strongHit =
        match.strongKeywords !== undefined &&
        match.strongKeywords.length > 0 &&
        match.strongKeywords.some((kw) => normalised.includes(kw.toLowerCase()));

      const qualifies = strongHit || keywordHits >= 2;
      if (!qualifies) {
        continue;
      }

      if (keywordHits > bestScore) {
        bestScore = keywordHits;
        bestEntry = entry;
      }
    }

    if (bestEntry) {
      return normalizeCardConstraints(cloneCard(bestEntry.card), VALID_PHRASE_IDS);
    }

    return cloneCard(FALLBACK_CARD);
  }
}
