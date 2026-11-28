import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Archive,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Languages,
  Megaphone,
  Mic,
  MicOff,
  Printer,
  Send,
  ShieldAlert,
  Sparkles,
  Square,
  Stethoscope,
  Volume2,
  X,
} from "lucide-react";
import { DEMO_CHIPS } from "../data/demo-chips";
import {
  ISLAND_LABELS,
  saveEncounter,
  updateEncounter,
} from "../lib/db/index";
import { getModelClient, getTranslatorClient } from "../lib/model/client";
import { getPhraseById } from "../lib/model/phrase-bank";
import type {
  Direction,
  Domain,
  EncounterRecord,
  Intent,
  Locale,
  MeaningCard,
  ModelInput,
  Practice,
  PracticeType,
  ProtocolBlock,
  ProtocolCard,
  TranslationResult,
} from "../lib/model/types";
import { applySafetyRules, generateReferralNote } from "../lib/safety/rules";
import { speakEnglish, stopAllSpeech } from "../lib/voice/gradium";
import { formatReferralSms, queueAndDispatchSms } from "../lib/vonage/client";
import { PhrasePanel } from "../components/PhrasePanel";
import { ProtocolPanel } from "../components/ProtocolPanel";
import { useSettings } from "../components/SettingsContext";
import { UrgencyBadge } from "../components/UrgencyBadge";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  readonly resultIndex: number;
  readonly results: {
    readonly length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  readonly error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function makeId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `enc_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

const DOMAIN_LABELS: Record<Domain, string> = {
  health: "Health",
  hazard: "Hazard",
  legal_welfare: "Legal / Welfare",
  knowledge_practice: "Knowledge Practice",
  other: "Other",
};

const INTENT_LABELS: Record<Intent, string> = {
  symptom_report: "Symptom report",
  evacuate: "Evacuate",
  deadline_notice: "Deadline notice",
  ask_help: "Ask for help",
  share_remedy: "Share remedy",
  share_recipe: "Share recipe",
  share_farming: "Share farming",
  other: "Other",
};

const DIRECTION_TABS: { value: Direction; label: string }[] = [
  { value: "to_mainland", label: "To clinic" },
  { value: "to_tribe", label: "To village" },
  { value: "archive", label: "Save a practice" },
];

const FIRST_AID_PROTOCOLS = [
  "IMNCI danger sign — refer",
  "ORS for diarrhoea (protocol)",
  "Basic wound cleaning & observation",
  "Oral hydration & cooling — monitor",
];

const PRACTICE_TYPES: PracticeType[] = [
  "medicine",
  "recipe",
  "farming",
  "craft",
  "cultural",
];

interface EditablePracticeState {
  type: PracticeType;
  materialsText: string;
  use: string;
  preparation: string;
}

interface IntakePageProps {
  /** When set, this screen serves a single use case and the direction cannot be changed. */
  fixedDirection?: Direction;
}

const FLOW_COPY: Record<
  Direction,
  { title: string; subtitle: string; label: string; placeholder: string; action: string; example: string }
> = {
  to_mainland: {
    title: "Report an illness or injury",
    subtitle: "Write what the person said. The app checks it on this device and shows what to do.",
    label: "What did the person say?",
    placeholder: "Type what the person said, in English or Hindi",
    action: "Check this report",
    example: "Use an example report",
  },
  to_tribe: {
    title: "Pass on an official notice",
    subtitle: "Paste the notice or warning. The app pulls out the place, the date and what people must do.",
    label: "What does the notice say?",
    placeholder: "Paste or type the notice, in English or Hindi",
    action: "Read this notice",
    example: "Use an example notice",
  },
  archive: {
    title: "Save a remedy, recipe or practice",
    subtitle: "Write what was shared. Nothing is saved without the owner's permission.",
    label: "What was shared?",
    placeholder: "Type what was shared, in English or Hindi",
    action: "Check this practice",
    example: "Use an example practice",
  },
};

export function IntakePage({ fixedDirection }: IntakePageProps = {}) {
  const navigate = useNavigate();
  const { settings, updateSettings, isOffline } = useSettings();

  const [direction, setDirection] = useState<Direction>(fixedDirection ?? "to_mainland");
  const [utterance, setUtterance] = useState("");
  const [activeChipId, setActiveChipId] = useState<string | null>(null);

  const [isExtracting, setIsExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);

  const [lastInput, setLastInput] = useState<ModelInput | null>(null);
  const [rawCard, setRawCard] = useState<MeaningCard | null>(null);
  const [card, setCard] = useState<MeaningCard | null>(null);
  const [safetyOverrides, setSafetyOverrides] = useState<string[]>([]);
  const [reminders, setReminders] = useState<string[]>([]);
  const [protocolMatches, setProtocolMatches] = useState<ProtocolCard[]>([]);
  const [protocolBlocks, setProtocolBlocks] = useState<ProtocolBlock[]>([]);
  const [hardStop, setHardStop] = useState(false);
  const [inboundTranslation, setInboundTranslation] =
    useState<TranslationResult | null>(null);
  const [outboundTranslation, setOutboundTranslation] =
    useState<TranslationResult | null>(null);

  const [editablePractice, setEditablePractice] =
    useState<EditablePracticeState>({
      type: "medicine",
      materialsText: "",
      use: "",
      preparation: "",
    });

  const [savedEncounter, setSavedEncounter] = useState<EncounterRecord | null>(
    null
  );
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const [protocolOpen, setProtocolOpen] = useState(false);
  const [selectedProtocol, setSelectedProtocol] = useState<string>(
    FIRST_AID_PROTOCOLS[0]
  );

  const [referralSheetText, setReferralSheetText] = useState<string | null>(
    null
  );
  const [isSpeakingReferral, setIsSpeakingReferral] = useState(false);

  const [recipientPhone, setRecipientPhone] = useState("+91");
  const [isSendingSms, setIsSendingSms] = useState(false);
  const [smsStatus, setSmsStatus] = useState<{
    type: "success" | "error" | "offline";
    text: string;
  } | null>(null);

  const handleSendReferralSms = async () => {
    if (!lastInput || !card || hardStop) return;
    setIsSendingSms(true);
    setSmsStatus(null);
    try {
      const smsText = formatReferralSms(
        lastInput,
        card,
        safetyOverrides,
        hardStop
      );
      const result = await queueAndDispatchSms({
        to: recipientPhone.trim(),
        text: smsText,
        kind: "referral",
        isOffline,
      });
      if (result.status === "sent") {
        setSmsStatus({
          type: "success",
          text: `SMS dispatched via Vonage (${result.mode || "live"}). Message ID: ${result.messageId || result.id}`,
        });
      } else {
        setSmsStatus({
          type: "offline",
          text: `Device offline or relay unreachable. Message queued in Outbox (${result.id}).`,
        });
      }
    } catch (err) {
      setSmsStatus({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to queue/send SMS",
      });
    } finally {
      setIsSendingSms(false);
    }
  };

  // Web Speech API (best-effort, English or Hindi only)
  const speechCtor = useMemo(() => getSpeechRecognitionCtor(), []);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  const effectiveCard = useMemo<MeaningCard | null>(() => {
    if (!card) return null;
    if (card.domain === "knowledge_practice" && card.practice === null) {
      const materials = editablePractice.materialsText
        .split(",")
        .map((m) => m.trim())
        .filter(Boolean);
      const hasAnyValue =
        materials.length > 0 ||
        editablePractice.use.trim().length > 0 ||
        editablePractice.preparation.trim().length > 0;
      const practiceObj: Practice | null = hasAnyValue
        ? {
            type: editablePractice.type,
            materials,
            use: editablePractice.use.trim(),
            preparation: editablePractice.preparation.trim(),
          }
        : null;
      return { ...card, practice: practiceObj };
    }
    return card;
  }, [card, editablePractice]);

  const handleToggleMic = () => {
    if (!speechCtor) return;
    setSpeechError(null);

    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      return;
    }

    try {
      const rec = new speechCtor();
      rec.lang = settings.locale === "hi" ? "hi-IN" : "en-IN";
      rec.continuous = false;
      rec.interimResults = false;

      rec.onresult = (event) => {
        const parts: string[] = [];
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          if (result && result.length > 0 && result[0]?.transcript) {
            parts.push(result[0].transcript.trim());
          }
        }
        const transcript = parts.join(" ").trim();
        if (transcript) {
          setUtterance((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
        }
      };

      rec.onerror = (event) => {
        // Never clear the textarea on mic failure
        setSpeechError(
          `Voice input paused (${event.error || "unavailable"}). You can keep typing above.`
        );
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = rec;
      setIsListening(true);
      rec.start();
    } catch {
      // Never clear the textarea on mic failure
      setSpeechError("Voice input could not start. Please type your note.");
      setIsListening(false);
    }
  };

  const handleDemoChipClick = async (chipId: string) => {
    const chip = DEMO_CHIPS.find((c) => c.id === chipId);
    if (!chip) return;

    setActiveChipId(chip.id);
    setUtterance(chip.utterance);
    if (!fixedDirection) setDirection(chip.direction);
    setExtractError(null);
    setActionMessage(null);

    await updateSettings({
      island: chip.island,
      village: chip.village,
      locale: chip.locale,
    });
  };

  const handleExtract = async () => {
    const trimmed = utterance.trim();
    if (!trimmed || isExtracting) return;

    setIsExtracting(true);
    setExtractError(null);
    setActionMessage(null);
    setProtocolOpen(false);
    setSavedEncounter(null);
    setInboundTranslation(null);
    setOutboundTranslation(null);

    try {
      const translator = getTranslatorClient();
      let textForExtraction = trimmed;
      let inbound: TranslationResult | null = null;

      if (settings.locale === "ncb") {
        inbound = await translator.translate(trimmed, "ncb_to_en");
        textForExtraction = inbound.translatedText;
      }

      const input: ModelInput = {
        utterance: textForExtraction,
        direction,
        locale: settings.locale === "ncb" ? "en" : settings.locale,
        context: {
          island: settings.island,
          village: settings.village,
          role: settings.role,
        },
      };

      const client = getModelClient();
      const extracted = await client.extract(input);
      const safety = applySafetyRules(input, extracted);

      let outbound: TranslationResult | null = null;
      if (direction === "to_tribe" && settings.locale !== "ncb") {
        const phrase = getPhraseById(safety.card.phrase_id);
        const englishSource = phrase ? phrase.english_gloss : trimmed;
        try {
          outbound = await translator.translate(englishSource, "en_to_ncb");
        } catch {
          outbound = null;
        }
      }

      setInboundTranslation(inbound);
      setOutboundTranslation(outbound);
      setLastInput(input);
      setRawCard(extracted);
      setCard(safety.card);
      setSafetyOverrides(safety.safetyOverrides);
      setReminders(safety.reminders);
      setProtocolMatches(safety.protocolMatches);
      setProtocolBlocks(safety.protocolBlocks);
      setHardStop(safety.hardStop);

      if (
        safety.card.domain === "knowledge_practice" &&
        safety.card.practice === null
      ) {
        setEditablePractice({
          type: "medicine",
          materialsText: "",
          use: "",
          preparation: "",
        });
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Extraction failed. Check local model server or switch to mock mode.";
      setExtractError(msg);
      setCard(null);
      setRawCard(null);
      setLastInput(null);
      setSafetyOverrides([]);
      setReminders([]);
      setProtocolMatches([]);
      setProtocolBlocks([]);
      setHardStop(false);
      setInboundTranslation(null);
      setOutboundTranslation(null);
    } finally {
      setIsExtracting(false);
    }
  };

  const persistEncounter = async (
    status: EncounterRecord["status"],
    referralNote?: string
  ): Promise<EncounterRecord | null> => {
    if (!lastInput || !rawCard || !effectiveCard) return null;

    if (savedEncounter) {
      const updated: EncounterRecord = {
        ...savedEncounter,
        card: effectiveCard,
        status,
        ...(referralNote ? { referralNote } : {}),
      };
      await updateEncounter(updated.id, updated);
      setSavedEncounter(updated);
      return updated;
    }

    const record: EncounterRecord = {
      id: makeId(),
      createdAt: new Date().toISOString(),
      input: lastInput,
      rawCard,
      card: effectiveCard,
      safetyOverrides,
      island: lastInput.context.island,
      village: lastInput.context.village,
      status,
      ...(referralNote ? { referralNote } : {}),
      ...(inboundTranslation
        ? { translation: inboundTranslation }
        : outboundTranslation
          ? { translation: outboundTranslation }
          : {}),
    };
    await saveEncounter(record);
    setSavedEncounter(record);
    return record;
  };

  const handleConfirmAndLog = async () => {
    try {
      await persistEncounter("logged");
      setActionMessage("Encounter logged offline to this device.");
    } catch {
      setActionMessage("Could not save encounter to IndexedDB.");
    }
  };

  const handleLogFirstAid = async () => {
    try {
      await persistEncounter("logged");
      setProtocolOpen(false);
      setActionMessage(
        `Protocol logged offline: "${selectedProtocol}". No drugs prescribed or dispensed.`
      );
    } catch {
      setActionMessage("Could not save protocol log to IndexedDB.");
    }
  };

  const handleStartReferral = async () => {
    if (!lastInput || !effectiveCard) return;
    const note = generateReferralNote(
      lastInput,
      effectiveCard,
      safetyOverrides,
      inboundTranslation
    );
    try {
      await persistEncounter("referred", note);
      setReferralSheetText(note);
      setActionMessage("Referral note generated and saved offline.");
    } catch {
      setReferralSheetText(note);
      setActionMessage("Referral note generated (storage unavailable).");
    }
  };

  const handleOpenInAnnouncer = () => {
    if (!effectiveCard?.phrase_id) return;
    navigate("/alert", {
      state: {
        phraseId: effectiveCard.phrase_id,
        nicobareseDraft: outboundTranslation?.translatedText ?? null,
      },
    });
  };

  const handleSendToArchive = async () => {
    if (!lastInput || !effectiveCard) return;
    let encounterId: string | null = savedEncounter?.id ?? null;
    if (!encounterId) {
      try {
        const rec = await persistEncounter("logged");
        encounterId = rec?.id ?? null;
      } catch {
        encounterId = null;
      }
    }
    navigate("/practice", {
      state: {
        card: effectiveCard,
        utterance: lastInput.utterance,
        encounterId,
      },
    });
  };

  const showReferralAction =
    effectiveCard !== null &&
    (effectiveCard.domain === "health" || effectiveCard.domain === "hazard") &&
    (effectiveCard.evacuation_flag || effectiveCard.urgency === "critical");

  const resolvedPhrase =
    effectiveCard !== null ? getPhraseById(effectiveCard.phrase_id) : null;

  const showOpenAnnouncerAction =
    effectiveCard !== null &&
    lastInput?.direction === "to_tribe" &&
    resolvedPhrase !== null;

  const showSendToArchiveAction =
    effectiveCard !== null && effectiveCard.domain === "knowledge_practice";

  return (
    <div className="split-layout">
      <div className="page-header split-full" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="t-display-32 page-title">{FLOW_COPY[direction].title}</h1>
          <p className="t-sans-14 page-subtitle">
            {FLOW_COPY[direction].subtitle}
          </p>
        </div>
      </div>

      {/* Input Card */}
      <section className="card stack-md split-sticky" aria-label="Your note">
        <div className="row-between">
          {!fixedDirection && (
            <div className="tab-group" role="tablist" aria-label="Message direction">
              {DIRECTION_TABS.map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={direction === tab.value}
                  className={`tab ${
                    direction === tab.value ? "tab-selected" : "tab-default"
                  }`}
                  onClick={() => setDirection(tab.value)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          <div className="context-strip">
            <span>{ISLAND_LABELS[settings.island]}</span>
            {settings.village && <span>· {settings.village}</span>}
            <span>
              ·{" "}
              {settings.locale === "ncb"
                ? "Nicobarese (ncb → EN)"
                : settings.locale === "hi"
                  ? "Hindi (hi-IN)"
                  : "English (en-IN)"}
            </span>
          </div>
        </div>

        {/* Input Language Selector */}
        <div className="row-between" style={{ gap: "0.75rem", flexWrap: "wrap" }}>
          <div className="row-wrap" role="group" aria-label="Input language">
            <span className="field-label" style={{ marginRight: "0.25rem" }}>
              Written in:
            </span>
            {(
              [
                { value: "en", label: "English" },
                { value: "hi", label: "Hindi" },
                { value: "ncb", label: "Nicobarese" },
              ] as { value: Locale; label: string }[]
            ).map((lang) => (
              <button
                key={lang.value}
                type="button"
                className={`demo-chip ${
                  settings.locale === lang.value ? "demo-chip-active" : ""
                }`}
                onClick={() => void updateSettings({ locale: lang.value })}
              >
                {lang.label}
              </button>
            ))}
          </div>
        </div>

        {/* Textarea */}
        <div className="field">
          <label htmlFor="intake-utterance" className="field-label">
            {settings.locale === "ncb"
              ? "What did the person say, in Nicobarese?"
              : FLOW_COPY[direction].label}
          </label>
          <textarea
            id="intake-utterance"
            className="textarea"
            rows={4}
            value={utterance}
            onChange={(e) => {
              setUtterance(e.target.value);
              setActiveChipId(null);
            }}
            placeholder={
              settings.locale === "ncb"
                ? "Type or paste the Nicobarese text. It is translated to English on this device first."
                : FLOW_COPY[direction].placeholder
            }
          />
        </div>

        {/* Mic + Extract Row */}
        <div className="utterance-toolbar">
          <div className="row-wrap">
            {settings.locale === "ncb" ? (
              <span className="mic-unsupported">
                Voice dictation supports English/Hindi only — type or paste Nicobarese above
              </span>
            ) : speechCtor ? (
              <button
                type="button"
                className={`btn btn-secondary ${
                  isListening ? "mic-btn-listening" : ""
                }`}
                onClick={handleToggleMic}
                disabled={isOffline && !isListening}
                title={isOffline ? "Dictation needs a network connection" : undefined}
              >
                {isListening ? (
                  <>
                    <MicOff size={16} strokeWidth={1.5} aria-hidden="true" />
                    Stop listening
                  </>
                ) : (
                  <>
                    <Mic size={16} strokeWidth={1.5} aria-hidden="true" />
                    {isOffline
                      ? "Dictate (needs network)"
                      : `Dictate in ${settings.locale === "hi" ? "Hindi" : "English"}`}
                  </>
                )}
              </button>
            ) : (
              <span className="mic-unsupported">
                Voice input not supported in this browser
              </span>
            )}
          </div>

          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void handleExtract()}
            disabled={isExtracting || !utterance.trim()}
          >
            {isExtracting ? (
              <>
                <span className="spinner" aria-hidden="true" />
                {settings.locale === "ncb"
                  ? "Translating and checking…"
                  : "Checking…"}
              </>
            ) : (
              <>
                <Sparkles size={16} strokeWidth={1.5} aria-hidden="true" />
                {settings.locale === "ncb"
                  ? "Translate and check"
                  : FLOW_COPY[direction].action}
              </>
            )}
          </button>
        </div>

        {/* Example reports (collapsed so the note field comes first) */}
        <details className="demo-details">
          <summary>{FLOW_COPY[direction].example}</summary>
          <div className="demo-chips-bar">
            {DEMO_CHIPS.filter(
              (chip) => !fixedDirection || chip.direction === fixedDirection
            ).map((chip) => (
              <button
                key={chip.id}
                type="button"
                className={`demo-chip ${
                  activeChipId === chip.id ? "demo-chip-active" : ""
                }`}
                onClick={() => void handleDemoChipClick(chip.id)}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </details>

        {speechError && (
          <div className="callout callout-neutral" role="status">
            <span className="t-sans-12">{speechError}</span>
          </div>
        )}

        {extractError && (
          <div className="callout callout-critical" role="alert">
            <div className="callout-header">
              <AlertCircle size={16} strokeWidth={1.5} aria-hidden="true" />
              Could not check this report
            </div>
            <span className="t-sans-14">{extractError}</span>
          </div>
        )}
      </section>

      {/* Shown on wide screens until there is a result, so the layout does not jump */}
      {!(effectiveCard && lastInput) && (
        <div className="result-placeholder" aria-hidden="true">
          <span className="field-label">Result</span>
          <p>
            What to do next appears here: how urgent it is, the actions to take, what the app
            understood, and what to say.
          </p>
        </div>
      )}

      {/* Result Card */}
      {effectiveCard && lastInput && (
        <section className="result-card" aria-label="Result">
          <div className="result-header">
            <div className="result-domain-group">
              <span className="t-mono-12uc muted">
                {DOMAIN_LABELS[effectiveCard.domain]}
              </span>
              <h2 className="t-display-24" style={{ margin: 0 }}>
                {INTENT_LABELS[effectiveCard.intent]}
              </h2>
            </div>

            <div className="badge-row">
              <UrgencyBadge
                urgency={effectiveCard.urgency}
                evacuationFlag={effectiveCard.evacuation_flag}
              />
              {effectiveCard.needs_review && (
                <span className="chip chip-warn">Check with a medical officer</span>
              )}
              {effectiveCard.restricted_cue && (
                <span className="chip chip-critical">Sensitive. Ask the council first.</span>
              )}
            </div>
          </div>

          {/* Translation Bridge (when Nicobarese input was translated to English) */}
          {inboundTranslation && (
            <div className="phrase-panel" role="region" aria-label="Nicobarese to English translation">
              <div className="row-between">
                <div className="row-wrap">
                  <Languages size={16} strokeWidth={1.5} aria-hidden="true" />
                  <span className="t-mono-12uc">
                    Nicobarese → English translation ({inboundTranslation.mode})
                  </span>
                </div>
                <span className="chip chip-pending">Machine translation, not checked</span>
              </div>
              <div className="stack-xs">
                <span className="field-label">What was written in Nicobarese</span>
                <p className="t-sans-14 muted" style={{ margin: 0 }}>
                  {inboundTranslation.sourceText}
                </p>
              </div>
              <div className="stack-xs">
                <span className="field-label">English translation used for the check</span>
                <p className="t-display-18" style={{ margin: 0 }}>
                  {inboundTranslation.translatedText}
                </p>
              </div>
            </div>
          )}

          {/* Safety Overrides */}
          {safetyOverrides.length > 0 && (
            <div className="callout callout-critical" role="alert">
              <div className="callout-header">
                <ShieldAlert size={16} strokeWidth={1.5} aria-hidden="true" />
                Why this is urgent
              </div>
              <ul className="callout-list">
                {safetyOverrides.map((msg, idx) => (
                  <li key={idx}>{msg}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Practice Panel (Read-only or Editable when missing on knowledge_practice) */}
          {card?.domain === "knowledge_practice" && card.practice === null ? (
            <div className="practice-panel">
              <div className="row-between">
                <span className="t-mono-12uc">Practice details (fill in before archiving)</span>
                <span className="chip chip-warn">Incomplete</span>
              </div>
              <div className="form-grid-2">
                <label className="field">
                  <span className="field-label">Practice type</span>
                  <select
                    className="select select-sm"
                    value={editablePractice.type}
                    onChange={(e) =>
                      setEditablePractice((prev) => ({
                        ...prev,
                        type: e.target.value as PracticeType,
                      }))
                    }
                  >
                    {PRACTICE_TYPES.map((pt) => (
                      <option key={pt} value={pt}>
                        {pt}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span className="field-label">Materials (comma-separated)</span>
                  <input
                    type="text"
                    className="input input-sm"
                    placeholder="e.g. leaves of a local plant, water"
                    value={editablePractice.materialsText}
                    onChange={(e) =>
                      setEditablePractice((prev) => ({
                        ...prev,
                        materialsText: e.target.value,
                      }))
                    }
                  />
                </label>

                <label className="field">
                  <span className="field-label">Use</span>
                  <input
                    type="text"
                    className="input input-sm"
                    placeholder="e.g. mild fever, home remedy"
                    value={editablePractice.use}
                    onChange={(e) =>
                      setEditablePractice((prev) => ({
                        ...prev,
                        use: e.target.value,
                      }))
                    }
                  />
                </label>

                <label className="field">
                  <span className="field-label">Preparation</span>
                  <input
                    type="text"
                    className="input input-sm"
                    placeholder="e.g. boil leaves in water"
                    value={editablePractice.preparation}
                    onChange={(e) =>
                      setEditablePractice((prev) => ({
                        ...prev,
                        preparation: e.target.value,
                      }))
                    }
                  />
                </label>
              </div>
            </div>
          ) : effectiveCard.practice ? (
            <div className="practice-panel">
              <span className="t-mono-12uc">Knowledge practice</span>
              <dl className="practice-dl">
                <div>
                  <dt>Type</dt>
                  <dd>{effectiveCard.practice.type}</dd>
                </div>
                <div>
                  <dt>Materials</dt>
                  <dd>{effectiveCard.practice.materials.join(", ") || "—"}</dd>
                </div>
                <div>
                  <dt>Use</dt>
                  <dd>{effectiveCard.practice.use || "—"}</dd>
                </div>
                <div>
                  <dt>Preparation</dt>
                  <dd>{effectiveCard.practice.preparation || "—"}</dd>
                </div>
              </dl>
            </div>
          ) : null}

          {/* Actions sit directly under the urgency and safety result */}
          <div className="action-row action-row-primary">
            {showReferralAction && (
              <button
                type="button"
                className="btn btn-danger btn-lg"
                onClick={() => void handleStartReferral()}
              >
                <FileText size={16} strokeWidth={1.5} aria-hidden="true" />
                Start referral
              </button>
            )}

            <button
              type="button"
              className={`btn ${showReferralAction ? "btn-tonal" : "btn-primary btn-lg"}`}
              onClick={() => void handleConfirmAndLog()}
            >
              <ClipboardCheck size={16} strokeWidth={1.5} aria-hidden="true" />
              {savedEncounter?.status === "logged"
                ? "Report saved"
                : "Save report"}
            </button>

            <button
              type="button"
              className="btn btn-tonal"
              onClick={() => setProtocolOpen((prev) => !prev)}
            >
              <Stethoscope size={16} strokeWidth={1.5} aria-hidden="true" />
              Record first aid given
            </button>

            {showOpenAnnouncerAction && (
              <button
                type="button"
                className="btn btn-highlight"
                onClick={handleOpenInAnnouncer}
              >
                <Megaphone size={16} strokeWidth={1.5} aria-hidden="true" />
                Show as an alert
              </button>
            )}

            {showSendToArchiveAction && (
              <button
                type="button"
                className="btn btn-highlight"
                onClick={() => void handleSendToArchive()}
              >
                <Archive size={16} strokeWidth={1.5} aria-hidden="true" />
                Save this practice
              </button>
            )}
          </div>
          {/* Optional Inline First Aid Protocol Drawer (never prescribes or doses) */}
          {protocolOpen && (
            <div className="protocol-box">
              <div className="row-between">
                <span className="t-mono-12uc">
                  Which first aid was given? (No medicines or doses.)
                </span>
                <button
                  type="button"
                  className="btn btn-xs btn-secondary"
                  onClick={() => setProtocolOpen(false)}
                >
                  Cancel
                </button>
              </div>
              <div className="row-wrap">
                <select
                  className="select select-sm"
                  style={{ flex: "1 1 16rem" }}
                  value={selectedProtocol}
                  onChange={(e) => setSelectedProtocol(e.target.value)}
                  aria-label="Select public first aid protocol"
                >
                  {FIRST_AID_PROTOCOLS.map((proto) => (
                    <option key={proto} value={proto}>
                      {proto}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => void handleLogFirstAid()}
                >
                  Save first aid
                </button>
              </div>
            </div>
          )}

          {/* Action Feedback */}
          {actionMessage && (
            <div className="callout callout-low" role="status">
              <div className="row-wrap">
                <CheckCircle2 size={16} strokeWidth={1.5} aria-hidden="true" />
                <span className="t-sans-14">{actionMessage}</span>
              </div>
            </div>
          )}

          {/* Non-dismissible Reminders (e.g. Malaria RDT) */}
          {reminders.length > 0 && (
            <div className="callout callout-warn" role="note" aria-label="Clinical guidance reminder">
              <div className="callout-header">
                <Stethoscope size={16} strokeWidth={1.5} aria-hidden="true" />
                Before you treat
              </div>
              {reminders.map((rem, idx) => (
                <p key={idx} className="t-sans-14" style={{ margin: 0 }}>
                  {rem}
                </p>
              ))}
            </div>
          )}

          {/* Entities */}
          <div className="stack-xs">
            <span className="field-label">What the app understood</span>
            {effectiveCard.entities.length > 0 ? (
              <div className="entity-list">
                {effectiveCard.entities.map((ent, idx) => (
                  <span key={`${ent.type}-${idx}`} className="entity-chip">
                    <span className="entity-type">{ent.type}</span>
                    <span className="entity-text">{ent.text}</span>
                  </span>
                ))}
              </div>
            ) : (
              <span className="t-sans-14 muted">The app could not pick out details. Check the note and try again.</span>
            )}
          </div>

          {/* Phrase Bank Panel */}
          <PhrasePanel
            phraseId={effectiveCard.phrase_id}
            nicobareseDraft={outboundTranslation?.translatedText ?? null}
            nicobareseDraftMode={outboundTranslation?.mode}
          />

          {/* Applicable Official Protocols (Offline Registry) */}
          <ProtocolPanel
            protocols={protocolMatches}
            blocks={protocolBlocks}
            hardStop={hardStop}
          />

        </section>
      )}

      {/* Printable One-Page Referral Sheet Modal */}
      {referralSheetText && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="referral-sheet-title"
        >
          <div className="modal-sheet">
            <div className="row-between">
              <div className="stack-xs">
                <span className="t-mono-12uc muted">One-page referral sheet</span>
                <h2 id="referral-sheet-title" className="t-display-24" style={{ margin: 0 }}>
                  Clinical Referral Note
                </h2>
              </div>
              <div className="row-wrap no-print">
                <button
                  type="button"
                  className={`btn btn-sm ${
                    isSpeakingReferral ? "btn-highlight" : "btn-secondary"
                  }`}
                  onClick={() => {
                    if (isSpeakingReferral) {
                      stopAllSpeech();
                      setIsSpeakingReferral(false);
                      return;
                    }
                    setIsSpeakingReferral(true);
                    void speakEnglish({
                      text: referralSheetText,
                      isOffline,
                      onEnd: () => setIsSpeakingReferral(false),
                    });
                  }}
                >
                  {isSpeakingReferral ? (
                    <>
                      <Square size={14} strokeWidth={1.5} aria-hidden="true" />
                      Stop audio
                    </>
                  ) : (
                    <>
                      <Volume2 size={14} strokeWidth={1.5} aria-hidden="true" />
                      Read aloud
                    </>
                  )}
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => window.print()}
                >
                  <Printer size={14} strokeWidth={1.5} aria-hidden="true" />
                  Print
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    stopAllSpeech();
                    setIsSpeakingReferral(false);
                    setReferralSheetText(null);
                  }}
                >
                  <X size={14} strokeWidth={1.5} aria-hidden="true" />
                  Close
                </button>
              </div>
            </div>

            <pre className="referral-pre">{referralSheetText}</pre>

            {/* Vonage Store-and-Forward SMS Bridge */}
            <div className="card stack-sm no-print" style={{ margin: "1rem 0" }}>
              <div className="row-between">
                <div className="row-wrap" style={{ alignItems: "center", gap: "0.5rem" }}>
                  <Send size={16} strokeWidth={1.5} aria-hidden="true" />
                  <span className="t-mono-12uc">Send referral by text message</span>
                </div>
                {hardStop ? (
                  <span className="chip chip-critical">PVTG Hard Stop Active</span>
                ) : (
                  <span className="chip chip-neutral">Max 360 chars</span>
                )}
              </div>

              {hardStop ? (
                <div className="callout callout-critical">
                  <div className="row-wrap">
                    <ShieldAlert size={16} strokeWidth={1.5} aria-hidden="true" />
                    <span className="t-sans-14">
                      Text messages are blocked for protected groups (Sentinelese, Jarawa, Shompen).
                    </span>
                  </div>
                </div>
              ) : (
                <>
                  <p className="t-sans-12 muted" style={{ margin: 0 }}>
                    Dispatch concise clinical referral notice to facility MO via Vonage SMS. Queued offline if connectivity is unavailable.
                  </p>
                  <div className="row-wrap" style={{ alignItems: "flex-end", gap: "0.5rem" }}>
                    <label className="stack-xs" style={{ flex: "1 1 12rem" }}>
                      <span className="field-label">Recipient Phone (E.164 format)</span>
                      <input
                        type="tel"
                        className="input"
                        placeholder="+919876543210"
                        value={recipientPhone}
                        onChange={(e) => setRecipientPhone(e.target.value)}
                        disabled={isSendingSms}
                      />
                    </label>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => void handleSendReferralSms()}
                      disabled={isSendingSms || !recipientPhone.trim() || hardStop}
                    >
                      <Send size={14} strokeWidth={1.5} aria-hidden="true" />
                      {isSendingSms ? "Sending…" : "Send text message"}
                    </button>
                  </div>

                  {smsStatus && (
                    <div
                      className={`callout ${
                        smsStatus.type === "success"
                          ? "callout-low"
                          : smsStatus.type === "offline"
                          ? "callout-warn"
                          : "callout-critical"
                      }`}
                      role="status"
                    >
                      <div className="row-wrap">
                        {smsStatus.type === "success" ? (
                          <CheckCircle2 size={16} strokeWidth={1.5} aria-hidden="true" />
                        ) : (
                          <AlertCircle size={16} strokeWidth={1.5} aria-hidden="true" />
                        )}
                        <span className="t-sans-14">{smsStatus.text}</span>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            <span className="t-sans-12 muted">
              Demo referral summary only. Not a medical device or prescription.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
