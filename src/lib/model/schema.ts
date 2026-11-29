import type {
  Domain,
  Entity,
  EntityType,
  Intent,
  MeaningCard,
  Practice,
  PracticeType,
  Urgency,
} from "./types";

export const MEANING_CARD_JSON_SCHEMA = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "https://indigenous-os.local/schema/meaning-card.json",
  title: "IndigenousOSMeaningCard",
  type: "object",
  additionalProperties: false,
  required: [
    "domain",
    "intent",
    "urgency",
    "evacuation_flag",
    "entities",
    "practice",
    "phrase_id",
    "needs_review",
    "restricted_cue",
  ],
  properties: {
    domain: {
      type: "string",
      enum: ["health", "hazard", "legal_welfare", "knowledge_practice", "other"],
    },
    intent: {
      type: "string",
      enum: [
        "symptom_report",
        "evacuate",
        "deadline_notice",
        "ask_help",
        "share_remedy",
        "share_recipe",
        "share_farming",
        "other",
      ],
    },
    urgency: {
      type: "string",
      enum: ["low", "medium", "high", "critical"],
    },
    evacuation_flag: { type: "boolean" },
    entities: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["type", "text"],
        properties: {
          type: {
            type: "string",
            enum: [
              "symptom",
              "place",
              "deadline",
              "plant",
              "ingredient",
              "duration",
              "people_count",
            ],
          },
          text: { type: "string", minLength: 1, maxLength: 200 },
        },
      },
    },
    practice: {
      oneOf: [
        { type: "null" },
        {
          type: "object",
          additionalProperties: false,
          required: ["type", "materials", "use", "preparation"],
          properties: {
            type: {
              type: "string",
              enum: ["medicine", "recipe", "farming", "craft", "cultural"],
            },
            materials: {
              type: "array",
              items: { type: "string" },
            },
            use: { type: "string" },
            preparation: { type: "string" },
          },
        },
      ],
    },
    phrase_id: {
      oneOf: [
        { type: "null" },
        { type: "string", pattern: "^ph_[a-z0-9_]+$" },
      ],
    },
    needs_review: { type: "boolean" },
    restricted_cue: { type: "boolean" },
  },
} as const;

const VALID_DOMAINS = new Set<string>([
  "health",
  "hazard",
  "legal_welfare",
  "knowledge_practice",
  "other",
]);

const VALID_INTENTS = new Set<string>([
  "symptom_report",
  "evacuate",
  "deadline_notice",
  "ask_help",
  "share_remedy",
  "share_recipe",
  "share_farming",
  "other",
]);

const VALID_URGENCIES = new Set<string>(["low", "medium", "high", "critical"]);

const VALID_ENTITY_TYPES = new Set<string>([
  "symptom",
  "place",
  "deadline",
  "plant",
  "ingredient",
  "duration",
  "people_count",
]);

const VALID_PRACTICE_TYPES = new Set<string>([
  "medicine",
  "recipe",
  "farming",
  "craft",
  "cultural",
]);

const ROOT_KEYS = new Set<string>([
  "domain",
  "intent",
  "urgency",
  "evacuation_flag",
  "entities",
  "practice",
  "phrase_id",
  "needs_review",
  "restricted_cue",
]);

const ENTITY_KEYS = new Set<string>(["type", "text"]);
const PRACTICE_KEYS = new Set<string>([
  "type",
  "materials",
  "use",
  "preparation",
]);

const PHRASE_ID_REGEX = /^ph_[a-z0-9_]+$/;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function validateMeaningCard(
  raw: unknown
): { ok: true; card: MeaningCard } | { ok: false; errors: string[] } {
  const errors: string[] = [];

  if (!isPlainObject(raw)) {
    return { ok: false, errors: ["Card must be a JSON object"] };
  }

  for (const key of Object.keys(raw)) {
    if (!ROOT_KEYS.has(key)) {
      errors.push(`Unexpected property: "${key}"`);
    }
  }

  for (const req of ROOT_KEYS) {
    if (!(req in raw)) {
      errors.push(`Missing required property: "${req}"`);
    }
  }

  if (typeof raw.domain !== "string" || !VALID_DOMAINS.has(raw.domain)) {
    errors.push(`Invalid domain: ${JSON.stringify(raw.domain)}`);
  }

  if (typeof raw.intent !== "string" || !VALID_INTENTS.has(raw.intent)) {
    errors.push(`Invalid intent: ${JSON.stringify(raw.intent)}`);
  }

  if (typeof raw.urgency !== "string" || !VALID_URGENCIES.has(raw.urgency)) {
    errors.push(`Invalid urgency: ${JSON.stringify(raw.urgency)}`);
  }

  if (typeof raw.evacuation_flag !== "boolean") {
    errors.push("evacuation_flag must be a boolean");
  }

  if (typeof raw.needs_review !== "boolean") {
    errors.push("needs_review must be a boolean");
  }

  if (typeof raw.restricted_cue !== "boolean") {
    errors.push("restricted_cue must be a boolean");
  }

  if (raw.phrase_id !== null) {
    if (typeof raw.phrase_id !== "string" || !PHRASE_ID_REGEX.test(raw.phrase_id)) {
      errors.push(
        `phrase_id must be null or match ^ph_[a-z0-9_]+$, got ${JSON.stringify(raw.phrase_id)}`
      );
    }
  }

  const validatedEntities: Entity[] = [];
  if (!Array.isArray(raw.entities)) {
    errors.push("entities must be an array");
  } else {
    raw.entities.forEach((item, idx) => {
      if (!isPlainObject(item)) {
        errors.push(`entities[${idx}] must be an object`);
        return;
      }
      for (const key of Object.keys(item)) {
        if (!ENTITY_KEYS.has(key)) {
          errors.push(`entities[${idx}] has unexpected property: "${key}"`);
        }
      }
      if (typeof item.type !== "string" || !VALID_ENTITY_TYPES.has(item.type)) {
        errors.push(
          `entities[${idx}].type is invalid: ${JSON.stringify(item.type)}`
        );
      }
      if (
        typeof item.text !== "string" ||
        item.text.length < 1 ||
        item.text.length > 200
      ) {
        errors.push(
          `entities[${idx}].text must be a string with length 1-200`
        );
      }
      if (
        typeof item.type === "string" &&
        VALID_ENTITY_TYPES.has(item.type) &&
        typeof item.text === "string" &&
        item.text.length >= 1 &&
        item.text.length <= 200
      ) {
        validatedEntities.push({
          type: item.type as EntityType,
          text: item.text,
        });
      }
    });
  }

  let validatedPractice: Practice | null = null;
  if (raw.practice !== null) {
    if (!isPlainObject(raw.practice)) {
      errors.push("practice must be null or an object");
    } else {
      const p = raw.practice;
      for (const key of Object.keys(p)) {
        if (!PRACTICE_KEYS.has(key)) {
          errors.push(`practice has unexpected property: "${key}"`);
        }
      }
      for (const req of PRACTICE_KEYS) {
        if (!(req in p)) {
          errors.push(`practice missing required property: "${req}"`);
        }
      }
      if (typeof p.type !== "string" || !VALID_PRACTICE_TYPES.has(p.type)) {
        errors.push(`practice.type is invalid: ${JSON.stringify(p.type)}`);
      }
      if (
        !Array.isArray(p.materials) ||
        !p.materials.every((m) => typeof m === "string")
      ) {
        errors.push("practice.materials must be an array of strings");
      }
      if (typeof p.use !== "string") {
        errors.push("practice.use must be a string");
      }
      if (typeof p.preparation !== "string") {
        errors.push("practice.preparation must be a string");
      }
      if (
        typeof p.type === "string" &&
        VALID_PRACTICE_TYPES.has(p.type) &&
        Array.isArray(p.materials) &&
        p.materials.every((m) => typeof m === "string") &&
        typeof p.use === "string" &&
        typeof p.preparation === "string"
      ) {
        validatedPractice = {
          type: p.type as PracticeType,
          materials: [...p.materials],
          use: p.use,
          preparation: p.preparation,
        };
      }
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const card: MeaningCard = {
    domain: raw.domain as Domain,
    intent: raw.intent as Intent,
    urgency: raw.urgency as Urgency,
    evacuation_flag: raw.evacuation_flag as boolean,
    entities: validatedEntities,
    practice: validatedPractice,
    phrase_id: raw.phrase_id as string | null,
    needs_review: raw.needs_review as boolean,
    restricted_cue: raw.restricted_cue as boolean,
  };

  return { ok: true, card };
}

export function normalizeCardConstraints(
  card: MeaningCard,
  validPhraseIds: Set<string>
): MeaningCard {
  const normalized: MeaningCard = {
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

  if (normalized.domain !== "knowledge_practice") {
    normalized.practice = null;
  } else if (normalized.practice === null) {
    normalized.needs_review = true;
  }

  if (normalized.phrase_id !== null && !validPhraseIds.has(normalized.phrase_id)) {
    normalized.phrase_id = null;
  }

  return normalized;
}
