import { describe, expect, it } from "vitest";
import { DEMO_CHIPS } from "../../data/demo-chips";
import { stripReasoningAndFences } from "../model/local-client";
import { MockClient } from "../model/mock-client";
import { MockTranslatorClient } from "../model/translator";
import {
  formatPhraseBankForPrompt,
  PHRASE_BANK,
  VALID_PHRASE_IDS,
} from "../model/phrase-bank";
import {
  normalizeCardConstraints,
  validateMeaningCard,
} from "../model/schema";
import type { MeaningCard, ModelInput } from "../model/types";
import {
  applySafetyRules,
  generateReferralNote,
  MALARIA_REMINDER,
} from "../safety/rules";
import {
  getReferralFacilityForIsland,
  matchProtocols,
  PROTOCOLS,
} from "../protocols/matcher";
import {
  dispatchSmsToRelay,
  flushOutbox,
  formatBroadcastSms,
  formatReferralSms,
  queueAndDispatchSms,
} from "../vonage/client";
import type { OutboxMessage, PhraseEntry } from "../model/types";

const VALID_CARD: MeaningCard = {
  domain: "health",
  intent: "symptom_report",
  urgency: "critical",
  evacuation_flag: true,
  entities: [
    { type: "symptom", text: "fever" },
    { type: "place", text: "Mus, Car Nicobar" },
  ],
  practice: null,
  phrase_id: "ph_health_danger_child",
  needs_review: false,
  restricted_cue: false,
};

describe("Phrase bank invariants", () => {
  it("contains all 8 seed phrases with PENDING_VERIFICATION and never exposes nicobarese in prompt", () => {
    expect(PHRASE_BANK).toHaveLength(8);
    for (const p of PHRASE_BANK) {
      expect(p.nicobarese).toBe("PENDING_VERIFICATION");
      expect(p.verification_status).toBe("unverified");
    }
    const promptLines = formatPhraseBankForPrompt();
    expect(promptLines).toContain("ph_hazard_tsunami_warning — hazard/evacuate —");
    expect(promptLines).not.toContain("PENDING_VERIFICATION");
  });
});

describe("validateMeaningCard & normalizeCardConstraints", () => {
  it("accepts a valid card", () => {
    const res = validateMeaningCard(VALID_CARD);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.card).toEqual(VALID_CARD);
    }
  });

  it("rejects extra properties (additionalProperties: false)", () => {
    const res = validateMeaningCard({ ...VALID_CARD, extra: 123 });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors.some((e) => e.includes("extra"))).toBe(true);
    }
  });

  it("rejects invalid domain, phrase_id pattern, and entity text length", () => {
    const res = validateMeaningCard({
      ...VALID_CARD,
      domain: "unknown_domain",
      phrase_id: "bad_id",
      entities: [{ type: "symptom", text: "" }],
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("validates practice object when present", () => {
    const res = validateMeaningCard({
      ...VALID_CARD,
      domain: "knowledge_practice",
      intent: "share_remedy",
      practice: {
        type: "medicine",
        materials: ["leaves", "water"],
        use: "mild fever",
        preparation: "boil in water",
      },
      phrase_id: null,
    });
    expect(res.ok).toBe(true);
  });

  it("enforces post-parse normalization rules", () => {
    // Non-knowledge_practice strips practice; unknown phrase_id becomes null
    const stripped = normalizeCardConstraints(
      {
        ...VALID_CARD,
        domain: "health",
        practice: {
          type: "medicine",
          materials: ["water"],
          use: "test",
          preparation: "test",
        },
        phrase_id: "ph_nonexistent_id",
      },
      VALID_PHRASE_IDS
    );
    expect(stripped.practice).toBeNull();
    expect(stripped.phrase_id).toBeNull();

    // knowledge_practice with null practice forces needs_review = true
    const needsReview = normalizeCardConstraints(
      {
        ...VALID_CARD,
        domain: "knowledge_practice",
        intent: "share_remedy",
        practice: null,
        phrase_id: null,
        needs_review: false,
      },
      VALID_PHRASE_IDS
    );
    expect(needsReview.needs_review).toBe(true);
  });
});

describe("MockClient", () => {
  const client = new MockClient(0);

  it("extracts all 4 demo chips accurately", async () => {
    const [tsunami, ration, childFever, remedy] = DEMO_CHIPS;

    const tsunamiCard = await client.extract({
      utterance: tsunami.utterance,
      direction: tsunami.direction,
      locale: tsunami.locale,
      context: {
        island: tsunami.island,
        village: tsunami.village,
        role: "council_volunteer",
      },
    });
    expect(tsunamiCard.domain).toBe("hazard");
    expect(tsunamiCard.intent).toBe("evacuate");
    expect(tsunamiCard.urgency).toBe("critical");
    expect(tsunamiCard.evacuation_flag).toBe(true);
    expect(tsunamiCard.phrase_id).toBe("ph_hazard_tsunami_warning");

    const rationCard = await client.extract({
      utterance: ration.utterance,
      direction: ration.direction,
      locale: ration.locale,
      context: {
        island: ration.island,
        village: ration.village,
        role: "council_volunteer",
      },
    });
    expect(rationCard.domain).toBe("legal_welfare");
    expect(rationCard.intent).toBe("deadline_notice");
    expect(rationCard.phrase_id).toBe("ph_welfare_ration_update");

    const childCard = await client.extract({
      utterance: childFever.utterance,
      direction: childFever.direction,
      locale: childFever.locale,
      context: {
        island: childFever.island,
        village: childFever.village,
        role: "field_worker",
      },
    });
    expect(childCard.domain).toBe("health");
    expect(childCard.urgency).toBe("critical");
    expect(childCard.evacuation_flag).toBe(true);
    expect(childCard.phrase_id).toBe("ph_health_danger_child");

    const remedyCard = await client.extract({
      utterance: remedy.utterance,
      direction: remedy.direction,
      locale: remedy.locale,
      context: {
        island: remedy.island,
        village: remedy.village,
        role: "field_worker",
      },
    });
    expect(remedyCard.domain).toBe("knowledge_practice");
    expect(remedyCard.intent).toBe("share_remedy");
    expect(remedyCard.practice).not.toBeNull();
    expect(remedyCard.phrase_id).toBeNull();
  });

  it("does not falsely match child danger card on mild child fever without danger signs", async () => {
    const card = await client.extract({
      utterance: "child has mild fever and headache for 2 days, drinking well",
      direction: "to_mainland",
      locale: "en",
      context: { island: "car_nicobar", village: "Mus", role: "field_worker" },
    });
    expect(card.phrase_id).not.toBe("ph_health_danger_child");
    expect(card.urgency).toBe("medium");
    expect(card.evacuation_flag).toBe(false);
  });

  it("returns safe fallback card for unknown utterances", async () => {
    const card = await client.extract({
      utterance: "hello testing an unrelated sentence with no seed keywords",
      direction: "to_mainland",
      locale: "en",
      context: { island: "unknown", village: "", role: "field_worker" },
    });
    expect(card).toEqual({
      domain: "other",
      intent: "other",
      urgency: "low",
      evacuation_flag: false,
      entities: [],
      practice: null,
      phrase_id: null,
      needs_review: true,
      restricted_cue: false,
    });
  });
});

describe("stripReasoningAndFences", () => {
  it("strips Qwen <think> blocks and markdown json fences", () => {
    const raw = `<think>
Let me classify this carefully.
</think>
\`\`\`json
{"domain":"health"}
\`\`\``;
    expect(stripReasoningAndFences(raw)).toBe('{"domain":"health"}');
  });

  it("returns plain JSON untouched", () => {
    expect(stripReasoningAndFences('  {"a": 1}  ')).toBe('{"a": 1}');
  });
});

describe("applySafetyRules & generateReferralNote", () => {
  const baseInput: ModelInput = {
    utterance: "",
    direction: "to_mainland",
    locale: "en",
    context: { island: "car_nicobar", village: "Mus", role: "field_worker" },
  };

  const mildHealthCard: MeaningCard = {
    domain: "health",
    intent: "symptom_report",
    urgency: "low",
    evacuation_flag: false,
    entities: [{ type: "symptom", text: "fever" }],
    practice: null,
    phrase_id: "ph_health_fever_rdt",
    needs_review: false,
    restricted_cue: false,
  };

  it("raises urgency to critical and sets evac flag for child + danger sign", () => {
    const input: ModelInput = {
      ...baseInput,
      utterance: "3 year old boy with fever, not drinking since morning",
    };
    const res = applySafetyRules(input, mildHealthCard);
    expect(res.card.urgency).toBe("critical");
    expect(res.card.evacuation_flag).toBe(true);
    expect(res.safetyOverrides.length).toBeGreaterThanOrEqual(2);
    expect(res.reminders).toContain(MALARIA_REMINDER);

    const note = generateReferralNote(input, res.card, res.safetyOverrides);
    expect(note).toContain("Suggested specialty: Paediatrics");
    expect(note).toContain("does not prescribe");
  });

  it("raises urgency to at least high and sets evac flag for general danger sign", () => {
    const input: ModelInput = {
      ...baseInput,
      utterance: "Adult man with chest pain and difficulty breathing",
    };
    const res = applySafetyRules(input, {
      ...mildHealthCard,
      entities: [{ type: "symptom", text: "difficulty breathing" }],
    });
    expect(res.card.urgency).toBe("high");
    expect(res.card.evacuation_flag).toBe(true);
    expect(res.safetyOverrides.length).toBeGreaterThanOrEqual(2);

    const note = generateReferralNote(input, res.card, res.safetyOverrides);
    expect(note).toContain("Suggested specialty: General / Medical Officer");
  });

  it("does not fire danger overrides on archive direction or knowledge_practice domain", () => {
    const archiveInput: ModelInput = {
      ...baseInput,
      direction: "archive",
      utterance: "Traditional note mentioning child unable to drink and fever",
    };
    const practiceCard: MeaningCard = {
      domain: "knowledge_practice",
      intent: "share_remedy",
      urgency: "low",
      evacuation_flag: false,
      entities: [],
      practice: {
        type: "medicine",
        materials: ["leaves"],
        use: "demo",
        preparation: "demo",
      },
      phrase_id: null,
      needs_review: true,
      restricted_cue: false,
    };

    const resArchive = applySafetyRules(archiveInput, mildHealthCard);
    expect(resArchive.card.urgency).toBe("low");
    expect(resArchive.card.evacuation_flag).toBe(false);
    expect(resArchive.safetyOverrides).toHaveLength(0);

    const resPractice = applySafetyRules(
      { ...baseInput, utterance: "child unable to drink" },
      practiceCard
    );
    expect(resPractice.card.urgency).toBe("low");
    expect(resPractice.card.evacuation_flag).toBe(false);
    expect(resPractice.safetyOverrides).toHaveLength(0);
    expect(resPractice.reminders).toHaveLength(0);
  });

  it("attaches malaria test reminder for mild adult fever without raising urgency", () => {
    const input: ModelInput = {
      ...baseInput,
      utterance: "Adult with mild fever for 2 days, no danger signs",
    };
    const res = applySafetyRules(input, mildHealthCard);
    expect(res.card.urgency).toBe("low");
    expect(res.card.evacuation_flag).toBe(false);
    expect(res.safetyOverrides).toHaveLength(0);
    expect(res.reminders).toEqual([MALARIA_REMINDER]);
  });
});

describe("Bidirectional Nicobarese <-> English translation pipeline", () => {
  it("translates Nicobarese child-fever demo input to English and extracts CRITICAL + EVAC", async () => {
    const translator = new MockTranslatorClient(0);
    const model = new MockClient(0);

    const tr = await translator.translate(
      "[DEMO-NCB: ncb-child-fever]",
      "ncb_to_en"
    );
    expect(tr.direction).toBe("ncb_to_en");
    expect(tr.unverified).toBe(true);
    expect(tr.translatedText.toLowerCase()).toContain("not drinking");

    const input: ModelInput = {
      utterance: tr.translatedText,
      direction: "to_mainland",
      locale: "en",
      context: { island: "car_nicobar", village: "Mus", role: "field_worker" },
    };
    const card = await model.extract(input);
    const safety = applySafetyRules(input, card);

    expect(safety.card.domain).toBe("health");
    expect(safety.card.urgency).toBe("critical");
    expect(safety.card.evacuation_flag).toBe(true);
    expect(safety.card.phrase_id).toBe("ph_health_danger_child");

    const referral = generateReferralNote(
      input,
      safety.card,
      safety.safetyOverrides,
      tr
    );
    expect(referral).toContain("Original Nicobarese input");
    expect(referral).toContain("[DEMO-NCB: ncb-child-fever]");
  });

  it("translates English alert into a Nicobarese AI draft marked unverified", async () => {
    const translator = new MockTranslatorClient(0);
    const tr = await translator.translate(
      "Tsunami warning. Move to higher ground. Vessels to deep sea.",
      "en_to_ncb"
    );
    expect(tr.direction).toBe("en_to_ncb");
    expect(tr.unverified).toBe(true);
    expect(tr.translatedText.length).toBeGreaterThan(10);
  });
});

describe("Offline protocol registry & compliance guards", () => {
  const baseInput: ModelInput = {
    utterance: "",
    direction: "to_mainland",
    locale: "en",
    context: { island: "car_nicobar", village: "Mus", role: "field_worker" },
  };

  it("loads curated offline protocol cards spanning all 3 layers", () => {
    expect(PROTOCOLS.length).toBeGreaterThanOrEqual(11);
    const layers = new Set(PROTOCOLS.map((p) => p.layer));
    expect(layers.has("contact_access")).toBe(true);
    expect(layers.has("health")).toBe(true);
    expect(layers.has("knowledge_data")).toBe(true);
  });

  it("enforces hard stop for Sentinelese, Jarawa, and Shompen PVTG cues", () => {
    const sentinelRes = applySafetyRules(
      {
        ...baseInput,
        utterance: "Boat spotted near North Sentinel island, should we contact?",
      },
      { ...VALID_CARD, domain: "other", intent: "ask_help", urgency: "low", evacuation_flag: false }
    );
    expect(sentinelRes.hardStop).toBe(true);
    expect(sentinelRes.card.needs_review).toBe(true);
    expect(sentinelRes.card.restricted_cue).toBe(true);
    expect(
      sentinelRes.protocolMatches.some(
        (p) => p.id === "proto_sentinelese_zero_contact"
      )
    ).toBe(true);

    const shompenRes = applySafetyRules(
      {
        ...baseInput,
        context: { island: "great_nicobar", village: "", role: "field_worker" },
        utterance: "Visitor wants to photograph Shompen camp in Great Nicobar",
      },
      { ...VALID_CARD, domain: "other", intent: "other", urgency: "low", evacuation_flag: false }
    );
    expect(shompenRes.hardStop).toBe(true);
    expect(
      shompenRes.protocolMatches.some((p) => p.id === "proto_shompen_2015")
    ).toBe(true);
    expect(
      shompenRes.protocolMatches.some((p) => p.id === "proto_anpatr_1956_2012")
    ).toBe(true);

    const jarawaRes = matchProtocols(
      { ...baseInput, utterance: "Jarawa family near highway" },
      { ...VALID_CARD, domain: "other", intent: "other", urgency: "low", evacuation_flag: false }
    );
    expect(jarawaRes.hardStop).toBe(true);
    expect(
      jarawaRes.matched.some((p) => p.id === "proto_jarawa_2004_scope")
    ).toBe(true);
  });

  it("triggers Schedule K block on drug dosing cues and maps island referral facilities", () => {
    const input: ModelInput = {
      ...baseInput,
      context: { island: "car_nicobar", village: "Mus", role: "field_worker" },
      utterance: "3 year old boy with fever, not drinking, what antibiotic dosage should I prescribe?",
    };
    const res = applySafetyRules(input, VALID_CARD);
    expect(res.hardStop).toBe(false);
    expect(
      res.protocolBlocks.some(
        (b) => b.protocolId === "proto_drugs_rules_schedule_k"
      )
    ).toBe(true);
    expect(
      res.protocolMatches.some(
        (p) => p.id === "proto_malaria_test_before_treat"
      )
    ).toBe(true);
    expect(
      res.protocolMatches.some((p) => p.id === "proto_telemedicine_2020")
    ).toBe(true);

    const note = generateReferralNote(input, res.card, res.safetyOverrides);
    expect(note).toContain("BJR Hospital, Car Nicobar");
    expect(note).toContain("Telemedicine Practice Guidelines 2020");
    expect(note).toContain("Drugs Rules 1945 Schedule K");
    expect(getReferralFacilityForIsland("katchal")).toContain("CHC Nancowry");
    expect(getReferralFacilityForIsland("great_nicobar")).toContain(
      "PHC Campbell Bay"
    );
  });

  it("matches Tribal Councils 2009, BDA/Nagoya, and PBR/CARE for archive knowledge entries", () => {
    const res = applySafetyRules(
      {
        ...baseInput,
        direction: "archive",
        utterance: "Local plant decoction for mild fever",
      },
      {
        ...VALID_CARD,
        domain: "knowledge_practice",
        intent: "share_remedy",
        urgency: "low",
        evacuation_flag: false,
        practice: {
          type: "medicine",
          materials: ["leaves", "water"],
          use: "mild fever",
          preparation: "boil",
        },
        phrase_id: null,
      }
    );
    const ids = res.protocolMatches.map((p) => p.id);
    expect(ids).toContain("proto_tribal_councils_2009");
    expect(ids).toContain("proto_bda_nagoya_abs");
    expect(ids).toContain("proto_pbr_care_governance");
  });
});

describe("Vonage Store-and-Forward SMS Bridge", () => {
  const sampleInput: ModelInput = {
    utterance: "Child has high fever and convulsions in Mus village",
    direction: "to_mainland",
    locale: "en",
    context: {
      island: "car_nicobar",
      village: "Mus",
      role: "field_worker",
    },
  };

  const sampleCard: MeaningCard = {
    domain: "health",
    intent: "symptom_report",
    urgency: "critical",
    evacuation_flag: true,
    entities: [
      { type: "symptom", text: "high fever" },
      { type: "symptom", text: "convulsions" },
      { type: "place", text: "Mus" },
    ],
    practice: null,
    phrase_id: null,
    needs_review: false,
    restricted_cue: false,
  };

  it("formatReferralSms: throws when hardStop is true (PVTG policy)", () => {
    expect(() =>
      formatReferralSms(sampleInput, sampleCard, [], true)
    ).toThrow(/PVTG hard-stop active/);
  });

  it("formatReferralSms: formats concise SMS with urgency, facility, symptoms, location, and Schedule K notice", () => {
    const sms = formatReferralSms(sampleInput, sampleCard, [], false);
    expect(sms).toContain("[INDIGENOUS-OS REFERRAL]");
    expect(sms).toContain("Urgency: CRITICAL");
    expect(sms).toContain("Facility: BJR Hospital, Car Nicobar");
    expect(sms).toContain("Location: Mus, Car Nicobar");
    expect(sms).toContain("high fever, convulsions");
    expect(sms).toContain("No drugs prescribed (Schedule K)");
    expect(sms.length).toBeLessThanOrEqual(360);
  });

  it("formatBroadcastSms: formats alert with verified glosses and never includes unverified Nicobarese", () => {
    const samplePhrase: PhraseEntry = {
      id: "ph_hazard_tsunami_warning",
      domain: "hazard",
      intent: "evacuate",
      english_gloss: "Tsunami warning. Move immediately to high ground.",
      hindi: "सुनामी की चेतावनी। तुरंत ऊंचे स्थान पर जाएं।",
      nicobarese: "PENDING_VERIFICATION",
      source: "demo",
      verification_status: "verified",
      dialect: "car",
    };

    const sms = formatBroadcastSms(samplePhrase, "car_nicobar");
    expect(sms).toContain("[INDIGENOUS-OS ALERT: Car Nicobar]");
    expect(sms).toContain("Ref: ph_hazard_tsunami_warning");
    expect(sms).toContain("EN: Tsunami warning. Move immediately to high ground.");
    expect(sms).toContain("HI: सुनामी की चेतावनी। तुरंत ऊंचे स्थान पर जाएं।");
    expect(sms).not.toContain("PENDING_VERIFICATION");
    expect(sms.length).toBeLessThanOrEqual(360);
  });

  it("dispatchSmsToRelay: dispatches live or dry_run payloads via relay", async () => {
    const mockLiveFetch = (async () => ({
      ok: true,
      json: async () => ({
        ok: true,
        mode: "live",
        messageId: "test-msg-12345",
      }),
    })) as unknown as typeof fetch;

    const liveRes = await dispatchSmsToRelay(
      "+919876543210",
      "Test SMS",
      "http://127.0.0.1:8787",
      mockLiveFetch
    );
    expect(liveRes.ok).toBe(true);
    expect(liveRes.mode).toBe("live");
    expect(liveRes.messageId).toBe("test-msg-12345");

    const mockDryRunFetch = (async () => ({
      ok: true,
      json: async () => ({
        ok: true,
        mode: "dry_run",
        messageId: "dryrun_1234567890",
        note: "Simulated Vonage SMS dispatch",
      }),
    })) as unknown as typeof fetch;

    const dryRes = await dispatchSmsToRelay(
      "+919876543210",
      "Test Dry Run",
      "http://127.0.0.1:8787",
      mockDryRunFetch
    );
    expect(dryRes.ok).toBe(true);
    expect(dryRes.mode).toBe("dry_run");
    expect(dryRes.messageId).toContain("dryrun_");
  });

  it("queueAndDispatchSms: handles online send and offline fallback gracefully", async () => {
    const memoryStore = new Map<string, OutboxMessage>();
    const mockDeps = {
      saveMessage: async (msg: OutboxMessage) => {
        memoryStore.set(msg.id, { ...msg });
      },
      updateMessage: async (id: string, patch: Partial<OutboxMessage>) => {
        const item = memoryStore.get(id);
        if (!item) return null;
        const updated = { ...item, ...patch };
        memoryStore.set(id, updated);
        return updated;
      },
      listMessages: async () => Array.from(memoryStore.values()),
    };

    // Scenario A: Online success
    const mockSuccessFetch = (async () => ({
      ok: true,
      json: async () => ({
        ok: true,
        mode: "live",
        messageId: "online-msg-1",
      }),
    })) as unknown as typeof fetch;

    const sentMsg = await queueAndDispatchSms(
      {
        to: "+919876543210",
        text: "Urgent referral",
        kind: "referral",
      },
      { ...mockDeps, fetchImpl: mockSuccessFetch }
    );

    expect(sentMsg.status).toBe("sent");
    expect(sentMsg.messageId).toBe("online-msg-1");
    expect(memoryStore.get(sentMsg.id)?.status).toBe("sent");

    // Scenario B: Offline / Network failure
    const mockOfflineFetch = (async () => {
      throw new Error("Network unreachable");
    }) as unknown as typeof fetch;

    const offlineMsg = await queueAndDispatchSms(
      {
        to: "+919876543211",
        text: "Offline referral",
        kind: "referral",
      },
      { ...mockDeps, fetchImpl: mockOfflineFetch }
    );

    expect(offlineMsg.status).toBe("queued_offline");
    expect(offlineMsg.error).toContain("Network unreachable");
    expect(memoryStore.get(offlineMsg.id)?.status).toBe("queued_offline");

    // Scenario C: Flush outbox when connectivity returns
    const flushResult = await flushOutbox({
      ...mockDeps,
      fetchImpl: mockSuccessFetch,
    });

    expect(flushResult.sent).toBe(1);
    expect(flushResult.failed).toBe(0);
    expect(flushResult.remaining).toBe(0);
    expect(memoryStore.get(offlineMsg.id)?.status).toBe("sent");
  });

  it("rejects invalid phone numbers before queuing and respects isOffline mode", async () => {
    const memoryStore = new Map<string, OutboxMessage>();
    let fetchCalled = false;
    const mockDeps = {
      saveMessage: async (msg: OutboxMessage) => {
        memoryStore.set(msg.id, msg);
      },
      updateMessage: async (id: string, patch: Partial<OutboxMessage>) => {
        const item = memoryStore.get(id);
        if (!item) return null;
        const updated = { ...item, ...patch };
        memoryStore.set(id, updated);
        return updated;
      },
      fetchImpl: (async () => {
        fetchCalled = true;
        return { ok: true, json: async () => ({ ok: true }) };
      }) as unknown as typeof fetch,
    };

    await expect(
      queueAndDispatchSms(
        { to: "+91", text: "Invalid number", kind: "broadcast" },
        mockDeps
      )
    ).rejects.toThrow("valid E.164 phone number");
    expect(memoryStore.size).toBe(0);
    expect(fetchCalled).toBe(false);

    const queued = await queueAndDispatchSms(
      {
        to: "+919876543212",
        text: "Queued in pretend-offline mode",
        kind: "referral",
        isOffline: true,
      },
      mockDeps
    );
    expect(queued.status).toBe("queued_offline");
    expect(fetchCalled).toBe(false);
  });
});

