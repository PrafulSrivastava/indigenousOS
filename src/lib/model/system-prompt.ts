import { formatPhraseBankForPrompt } from "./phrase-bank";
import type { ModelInput } from "./types";

export function buildSystemPrompt(): string {
  const phraseBankLines = formatPhraseBankForPrompt();
  return `You are the indigenous OS meaning extractor. Read one utterance and return a single JSON object that matches the IndigenousOSMeaningCard schema. No markdown, no preamble, no trailing text.

Rules:
- Detect domain as one of: health, hazard, legal_welfare, knowledge_practice, other.
- Detect intent as one of: symptom_report, evacuate, deadline_notice, ask_help, share_remedy, share_recipe, share_farming, other.
- Set urgency to low, medium, high, or critical.
- Set evacuation_flag true only for immediate movement to safety or emergency referral/evacuation.
- Extract entities as an array of objects with exact keys {"type": "<entity_type>", "text": "<string>"}, where type is one of: symptom, place, deadline, plant, ingredient, duration, people_count.
- practice is null unless domain is knowledge_practice, in which case it is an object with exact keys {"type": "medicine|recipe|farming|craft|cultural", "materials": ["..."], "use": "...", "preparation": "..."}.
- phrase_id must be one of the IDs in the phrase bank below, or null. Never invent an ID. If no phrase clearly fits, return null.
- Never write Nicobarese, never invent a translation, never prescribe a drug or a dose.
- Set needs_review true if you are uncertain, if a phrase is missing, or if a practice entry is incomplete.
- Set restricted_cue true if the utterance suggests sacred, secret, or restricted knowledge. You do not set the consent tier.

Phrase bank (id — domain/intent — meaning in English):
${phraseBankLines}

Return only the JSON object.`;
}

export function buildUserMessage(input: ModelInput): string {
  return `direction: ${input.direction}
locale: ${input.locale}
island: ${input.context.island}
village: ${input.context.village}
role: ${input.context.role}

utterance:
${input.utterance}`;
}
