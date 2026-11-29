import type {
  MeaningCard,
  ModelInput,
  SafetyResult,
  TranslationResult,
  Urgency,
} from "../model/types";
import {
  getReferralFacilityForIsland,
  matchProtocols,
} from "../protocols/matcher";

const URGENCY_RANK: Record<Urgency, number> = {
  low: 0,
  medium: 1,
  high: 2,
  critical: 3,
};

const CHILD_KEYWORDS = [
  "child",
  "boy",
  "girl",
  "infant",
  "toddler",
  "baby",
  "बच्चा",
  "बच्ची",
  "शिशु",
];

const CHILD_DANGER_SIGNS = [
  "not drinking",
  "unable to drink",
  "cannot drink",
  "can't drink",
  "unconscious",
  "convulsion",
  "letharg",
  "not waking",
  "no drink",
  "पी नहीं",
  "नहीं पी",
];

const GENERAL_DANGER_SIGNS = [
  "unconscious",
  "convulsion",
  "not waking",
  "severe bleeding",
  "chest pain and breathless",
  "difficulty breathing",
  "cannot breathe",
  "can't breathe",
  "breathless",
];

export const MALARIA_REMINDER =
  "National guidance: test (RDT or microscopy) before any antimalarial. The app does not prescribe.";

function matchesChild(lower: string): boolean {
  if (CHILD_KEYWORDS.some((kw) => lower.includes(kw))) {
    return true;
  }

  const yearMatch = lower.match(/\b(\d+)\s*(?:-|\s)?(?:year|yr)s?\s*old\b/);
  if (yearMatch) {
    const age = Number.parseInt(yearMatch[1], 10);
    if (!Number.isNaN(age) && age <= 5) {
      return true;
    }
  }

  const monthMatch = lower.match(/\b(\d+)\s*(?:-|\s)?(?:month|mo)s?\s*old\b/);
  if (monthMatch) {
    return true;
  }

  return false;
}

function findMatchingPhrase(lower: string, phrases: string[]): string | null {
  for (const phrase of phrases) {
    if (lower.includes(phrase)) {
      return phrase;
    }
  }
  return null;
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

export function applySafetyRules(
  input: ModelInput,
  card: MeaningCard
): SafetyResult {
  const safeCard = cloneCard(card);
  const safetyOverrides: string[] = [];
  const reminders: string[] = [];

  const lower = input.utterance.toLowerCase();
  const dangerRulesApply =
    input.direction !== "archive" && safeCard.domain !== "knowledge_practice";

  if (dangerRulesApply) {
    // Rule 1: Child + danger sign -> critical + evacuation_flag = true
    const isChild = matchesChild(lower);
    const childDangerSign = isChild
      ? findMatchingPhrase(lower, CHILD_DANGER_SIGNS)
      : null;

    if (isChild && childDangerSign) {
      if (URGENCY_RANK[safeCard.urgency] < URGENCY_RANK.critical) {
        const prev = safeCard.urgency;
        safeCard.urgency = "critical";
        safetyOverrides.push(
          `Raised urgency ${prev}→critical: child with danger sign ("${childDangerSign}")`
        );
      }
      if (!safeCard.evacuation_flag) {
        safeCard.evacuation_flag = true;
        safetyOverrides.push(
          `Set evacuation_flag=true: child with danger sign ("${childDangerSign}")`
        );
      }
    }

    // Rule 2: General danger signs (any age) -> at least high + evacuation_flag = true
    const generalDangerSign = findMatchingPhrase(lower, GENERAL_DANGER_SIGNS);
    if (generalDangerSign) {
      if (URGENCY_RANK[safeCard.urgency] < URGENCY_RANK.high) {
        const prev = safeCard.urgency;
        safeCard.urgency = "high";
        safetyOverrides.push(
          `Raised urgency ${prev}→high: danger sign ("${generalDangerSign}")`
        );
      }
      if (!safeCard.evacuation_flag) {
        safeCard.evacuation_flag = true;
        safetyOverrides.push(
          `Set evacuation_flag=true: danger sign ("${generalDangerSign}")`
        );
      }
    }
  }

  // Rule 4: Malaria test reminder when fever is mentioned and domain is health
  if (safeCard.domain === "health") {
    const hasFeverInUtterance =
      lower.includes("fever") || lower.includes("बुखार");
    const hasFeverInEntities = safeCard.entities.some((e) => {
      const t = e.text.toLowerCase();
      return t.includes("fever") || t.includes("बुखार");
    });

    if (hasFeverInUtterance || hasFeverInEntities) {
      reminders.push(MALARIA_REMINDER);
    }
  }

  const { matched, blocks, hardStop } = matchProtocols(input, safeCard);

  if (hardStop) {
    safeCard.needs_review = true;
    safeCard.restricted_cue = true;
  }

  return {
    card: safeCard,
    safetyOverrides,
    reminders,
    protocolMatches: matched,
    protocolBlocks: blocks,
    hardStop,
  };
}

export function generateReferralNote(
  input: ModelInput,
  card: MeaningCard,
  safetyOverrides: string[],
  translation?: TranslationResult | null
): string {
  const lower = input.utterance.toLowerCase();
  const isChildWithDanger =
    matchesChild(lower) &&
    (findMatchingPhrase(lower, CHILD_DANGER_SIGNS) !== null ||
      card.urgency === "critical" ||
      card.evacuation_flag);

  const suggestedSpecialty = isChildWithDanger
    ? "Paediatrics"
    : "General / Medical Officer";

  const locationParts = [
    input.context.village.trim(),
    input.context.island !== "unknown"
      ? input.context.island.replace(/_/g, " ")
      : "",
  ].filter(Boolean);
  const locationText =
    locationParts.length > 0 ? locationParts.join(", ") : "Unspecified island";

  const symptomEntities = card.entities
    .filter((e) => e.type === "symptom" || e.type === "duration")
    .map((e) => `${e.type}: ${e.text}`);

  const targetFacility = getReferralFacilityForIsland(input.context.island);
  const isEmergency = card.evacuation_flag || card.urgency === "critical";

  const lines: string[] = [
    "INDIGENOUS OS — FIELD REFERRAL SUMMARY (DEMO)",
    `Suggested specialty: ${suggestedSpecialty}`,
    `Target referral facility (HWC CPHC ladder): ${targetFacility}`,
    `Urgency: ${card.urgency.toUpperCase()}${card.evacuation_flag ? " — EVACUATION / URGENT REFERRAL FLAGGED" : ""}`,
    `Location: ${locationText}`,
    `Reported by role: ${input.context.role.replace(/_/g, " ")}`,
    `Domain / Intent: ${card.domain} / ${card.intent}`,
    "",
    "Telemedicine Practice Guidelines 2020 (Health Worker → RMP):",
    isEmergency
      ? "- EMERGENCY: Stabilize and initiate physical evacuation/referral immediately. Do NOT wait for remote teleconsultation."
      : "- Non-emergency RMP handoff: Confirm explicit patient consent, record vitals, and attach RDT result if fever is present.",
    "",
    "Field note (English / processed):",
    input.utterance.trim(),
  ];

  if (translation && translation.direction === "ncb_to_en") {
    lines.push(
      "",
      `Original Nicobarese input (translated via ${translation.modelName}, unverified AI draft):`,
      translation.sourceText
    );
  }

  if (symptomEntities.length > 0) {
    lines.push("", "Extracted clinical details:", ...symptomEntities.map((s) => `- ${s}`));
  }

  if (safetyOverrides.length > 0) {
    lines.push("", "App safety rules applied:", ...safetyOverrides.map((s) => `- ${s}`));
  }

  lines.push(
    "",
    "Legal & clinical boundary (Drugs Rules 1945 Schedule K / NCVBDC 2023–27):",
    "This referral summary is generated offline for triage handoff. The app does not prescribe medications or doses; test (RDT/microscopy) before any antimalarial."
  );

  return lines.join("\n");
}
