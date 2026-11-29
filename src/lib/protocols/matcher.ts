import rawProtocols from "../../data/protocols.json";
import type {
  Island,
  MeaningCard,
  ModelInput,
  ProtocolBlock,
  ProtocolCard,
  ProtocolSeverity,
} from "../model/types";

export const PROTOCOLS: ProtocolCard[] = rawProtocols as ProtocolCard[];

const PROTOCOL_MAP = new Map<string, ProtocolCard>(
  PROTOCOLS.map((p) => [p.id, p])
);

const SEVERITY_RANK: Record<ProtocolSeverity, number> = {
  hard_stop: 0,
  mandatory: 1,
  advisory: 2,
  info: 3,
};

const SENTINELESE_KEYWORDS = [
  "sentinelese",
  "north sentinel",
  "sentinel island",
];

const JARAWA_KEYWORDS = ["jarawa", "jarwa"];

const SHOMPEN_KEYWORDS = ["shompen", "shom pen"];

const ACCESS_PERMIT_KEYWORDS = [
  "tribal pass",
  "entry permit",
  "reserved area",
  "buffer zone",
  "photograph",
  "photography",
  "filming",
  "camera",
  "tourist",
  "tourism",
  "visitor",
  "outsider",
  "non-tribal",
  "anpatr",
];

const PRESCRIBING_KEYWORDS = [
  "prescribe",
  "prescription",
  "dosage",
  "dose",
  "antibiotic",
  "amoxicillin",
  "azithromycin",
  "chloroquine",
  "artemisinin",
  "primaquine",
  "paracetamol dose",
  "injection",
  "dispense drug",
  "give medicine",
  "mg ",
];

const FEVER_KEYWORDS = ["fever", "malaria", "chills", "rigors", "बुखार", "मलेरिया"];

export function getProtocolById(id: string): ProtocolCard | null {
  return PROTOCOL_MAP.get(id) ?? null;
}

export function getReferralFacilityForIsland(island: Island): string {
  switch (island) {
    case "car_nicobar":
      return "BJR Hospital, Car Nicobar";
    case "nancowry":
    case "katchal":
    case "teressa":
      return "CHC Nancowry (via nearest PHC/HWC)";
    case "great_nicobar":
      return "PHC Campbell Bay / GB Pant Referral (Port Blair)";
    case "unknown":
    default:
      return "Nearest PHC / CHC Nancowry / BJR Hospital Car Nicobar";
  }
}

function findKeyword(lower: string, keywords: string[]): string | null {
  for (const kw of keywords) {
    if (lower.includes(kw)) return kw;
  }
  return null;
}

export interface ProtocolMatchResult {
  matched: ProtocolCard[];
  blocks: ProtocolBlock[];
  hardStop: boolean;
}

export function matchProtocols(
  input: ModelInput,
  card: MeaningCard
): ProtocolMatchResult {
  const lower = input.utterance.toLowerCase();
  const matchedIds = new Set<string>();
  const blocks: ProtocolBlock[] = [];

  const addIfExists = (id: string) => {
    if (PROTOCOL_MAP.has(id)) matchedIds.add(id);
  };

  // 1. Contact & Access hard red lines (always evaluated regardless of direction/domain)
  const sentineleseHit = findKeyword(lower, SENTINELESE_KEYWORDS);
  if (sentineleseHit) {
    addIfExists("proto_sentinelese_zero_contact");
    blocks.push({
      protocolId: "proto_sentinelese_zero_contact",
      severity: "hard_stop",
      reason: `Zero-contact PVTG red line triggered ("${sentineleseHit}"). Sentinelese 5 km sea buffer applies; stop immediately.`,
    });
  }

  const jarawaHit = findKeyword(lower, JARAWA_KEYWORDS);
  if (jarawaHit) {
    addIfExists("proto_jarawa_2004_scope");
    blocks.push({
      protocolId: "proto_jarawa_2004_scope",
      severity: "hard_stop",
      reason: `Out-of-scope PVTG boundary triggered ("${jarawaHit}"). Jarawa Policy 2004 / ANPATR applies; route only to AAJVS.`,
    });
  }

  const shompenHit = findKeyword(lower, SHOMPEN_KEYWORDS);
  if (shompenHit) {
    addIfExists("proto_shompen_2015");
    blocks.push({
      protocolId: "proto_shompen_2015",
      severity: "hard_stop",
      reason: `Shompen Policy 2015 triggered ("${shompenHit}"${input.context.island === "great_nicobar" ? " on Great Nicobar" : ""}). Minimal-interference PVTG rules apply; coordinate only via AAJVS / Tribal Welfare Dept.`,
    });
  }

  const accessHit = findKeyword(lower, ACCESS_PERMIT_KEYWORDS);
  if (accessHit) {
    addIfExists("proto_anpatr_1956_2012");
    blocks.push({
      protocolId: "proto_anpatr_1956_2012",
      severity: "mandatory",
      reason: `ANPATR 1956/2012 access/entry check triggered ("${accessHit}"). Verify Deputy Commissioner Tribal Pass and no-photography rules.`,
    });
  }

  // 2. Tribal Councils Regulation 2009 (community notices, welfare, or archive consent)
  if (
    input.direction === "to_tribe" ||
    input.direction === "archive" ||
    card.domain === "legal_welfare" ||
    card.domain === "knowledge_practice"
  ) {
    addIfExists("proto_tribal_councils_2009");
  }

  // 3. Health protocols
  if (card.domain === "health") {
    const hasFever =
      findKeyword(lower, FEVER_KEYWORDS) !== null ||
      card.entities.some((e) => findKeyword(e.text.toLowerCase(), FEVER_KEYWORDS) !== null);

    if (hasFever) {
      addIfExists("proto_malaria_test_before_treat");
    }

    const rxHit = findKeyword(lower, PRESCRIBING_KEYWORDS);
    if (rxHit) {
      addIfExists("proto_drugs_rules_schedule_k");
      blocks.push({
        protocolId: "proto_drugs_rules_schedule_k",
        severity: "mandatory",
        reason: `Medication/dosing cue detected ("${rxHit}"). Under Drugs Rules 1945 (Schedule K), indigenous OS and frontline workers do not prescribe or dose Schedule H/H1/X drugs.`,
      });
    } else {
      addIfExists("proto_drugs_rules_schedule_k");
    }

    if (
      card.evacuation_flag ||
      card.urgency === "critical" ||
      card.urgency === "high"
    ) {
      addIfExists("proto_telemedicine_2020");
    }

    addIfExists("proto_nhsrc_stg_triage");
  }

  // 4. Knowledge & Data governance protocols
  if (card.domain === "knowledge_practice" || input.direction === "archive") {
    addIfExists("proto_bda_nagoya_abs");
    addIfExists("proto_pbr_care_governance");
  }

  const matched = Array.from(matchedIds)
    .map((id) => PROTOCOL_MAP.get(id))
    .filter((p): p is ProtocolCard => Boolean(p))
    .sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]);

  const hardStop = blocks.some((b) => b.severity === "hard_stop");

  return { matched, blocks, hardStop };
}
