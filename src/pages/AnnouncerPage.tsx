import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Languages,
  Megaphone,
  Send,
  Square,
  Volume2,
  X,
} from "lucide-react";
import { ISLAND_LABELS, saveBroadcast } from "../lib/db/index";
import { getTranslatorClient } from "../lib/model/client";
import { getBroadcastablePhrases } from "../lib/model/phrase-bank";
import type { BroadcastRecord, PhraseEntry } from "../lib/model/types";
import { formatBroadcastSms, queueAndDispatchSms } from "../lib/vonage/client";
import {
  speakEnglish,
  speakHindi,
  speakNicobareseExperimental,
  stopAllSpeech,
} from "../lib/voice/gradium";
import { useSettings } from "../components/SettingsContext";

const PRIMARY_ALERT_ORDER = [
  "ph_hazard_tsunami_warning",
  "ph_hazard_cyclone_warning",
  "ph_general_help_coming",
  "ph_welfare_ration_update",
];

const ALERT_TITLES: Record<string, string> = {
  ph_hazard_tsunami_warning: "Tsunami warning",
  ph_hazard_cyclone_warning: "Cyclone warning",
  ph_general_help_coming: "Help is coming",
  ph_welfare_ration_update: "Ration notice",
};

function getAlertTitle(phrase: PhraseEntry): string {
  if (ALERT_TITLES[phrase.id]) return ALERT_TITLES[phrase.id];
  return phrase.id
    .replace(/^ph_/, "")
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function makeBroadcastId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `bc_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function AnnouncerPage() {
  const location = useLocation();
  const { settings, isOffline } = useSettings();

  const phrases = useMemo(() => {
    const all = getBroadcastablePhrases();
    return [...all].sort((a, b) => {
      const idxA = PRIMARY_ALERT_ORDER.indexOf(a.id);
      const idxB = PRIMARY_ALERT_ORDER.indexOf(b.id);
      const rankA = idxA === -1 ? 999 : idxA;
      const rankB = idxB === -1 ? 999 : idxB;
      return rankA - rankB;
    });
  }, []);

  const navState = location.state as {
    phraseId?: string;
    nicobareseDraft?: string | null;
  } | null;
  const preselectedId = navState?.phraseId ?? null;

  const [selectedId, setSelectedId] = useState<string>(() => {
    if (preselectedId && phrases.some((p) => p.id === preselectedId)) {
      return preselectedId;
    }
    return phrases[0]?.id ?? "";
  });

  const [nicobareseDraft, setNicobareseDraft] = useState<string | null>(
    navState?.nicobareseDraft ?? null
  );
  const [isTranslating, setIsTranslating] = useState(false);
  const [translateError, setTranslateError] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedId && phrases.some((p) => p.id === preselectedId)) {
      setSelectedId(preselectedId);
      setNicobareseDraft(navState?.nicobareseDraft ?? null);
    }
  }, [preselectedId, navState?.nicobareseDraft, phrases]);

  const selectedPhrase = useMemo(
    () => phrases.find((p) => p.id === selectedId) ?? phrases[0] ?? null,
    [phrases, selectedId]
  );

  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [lastLoggedAt, setLastLoggedAt] = useState<string | null>(null);
  const [speakingLang, setSpeakingLang] = useState<"hi" | "en" | "ncb" | null>(
    null
  );

  const [smsRecipientPhone, setSmsRecipientPhone] = useState("+91");
  const [isSendingSms, setIsSendingSms] = useState(false);
  const [smsStatus, setSmsStatus] = useState<{
    type: "success" | "error" | "offline";
    text: string;
  } | null>(null);

  const handleSendBroadcastSms = async () => {
    if (!selectedPhrase) return;
    setIsSendingSms(true);
    setSmsStatus(null);
    try {
      const smsText = formatBroadcastSms(selectedPhrase, settings.island);
      const result = await queueAndDispatchSms({
        to: smsRecipientPhone.trim(),
        text: smsText,
        kind: "broadcast",
        isOffline,
      });
      if (result.status === "sent") {
        setSmsStatus({
          type: "success",
          text: `Alert SMS dispatched via Vonage (${result.mode || "live"}). Message ID: ${result.messageId || result.id}`,
        });
      } else {
        setSmsStatus({
          type: "offline",
          text: `Device offline or relay unreachable. Alert queued in Outbox (${result.id}).`,
        });
      }
    } catch (err) {
      setSmsStatus({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to queue/send Alert SMS",
      });
    } finally {
      setIsSendingSms(false);
    }
  };

  const canSpeak =
    typeof window !== "undefined" &&
    (typeof Audio !== "undefined" || "speechSynthesis" in window);

  const stopSpeech = () => {
    stopAllSpeech();
    setSpeakingLang(null);
  };

  useEffect(() => {
    return () => {
      stopAllSpeech();
    };
  }, []);

  useEffect(() => {
    if (!isBroadcasting) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        stopSpeech();
        setIsBroadcasting(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isBroadcasting]);

  const handleBroadcast = async () => {
    if (!selectedPhrase) return;
    const now = new Date().toISOString();
    const record: BroadcastRecord = {
      id: makeBroadcastId(),
      createdAt: now,
      phraseId: selectedPhrase.id,
      alertType: getAlertTitle(selectedPhrase),
      island: settings.island,
      hindi: selectedPhrase.hindi,
      ...(nicobareseDraft ? { nicobareseDraft } : {}),
      nicobareseStatus: "PENDING_VERIFICATION",
      verification_status:
        selectedPhrase.verification_status === "retired"
          ? "unverified"
          : selectedPhrase.verification_status,
    };

    try {
      await saveBroadcast(record);
      setLastLoggedAt(now);
    } catch {
      // Still open broadcast screen even if storage is unavailable
    }

    setIsBroadcasting(true);
  };

  const handleTranslateAlert = async () => {
    if (!selectedPhrase || isTranslating) return;
    setIsTranslating(true);
    setTranslateError(null);
    try {
      const res = await getTranslatorClient().translate(
        selectedPhrase.english_gloss,
        "en_to_ncb"
      );
      setNicobareseDraft(res.translatedText);
    } catch (err) {
      setTranslateError(
        err instanceof Error
          ? err.message
          : "Local translation failed. Check translator server."
      );
    } finally {
      setIsTranslating(false);
    }
  };

  const handleEndBroadcast = () => {
    stopSpeech();
    setIsBroadcasting(false);
  };

  const handleSpeak = (lang: "hi" | "en" | "ncb") => {
    if (!canSpeak || !selectedPhrase) return;
    stopSpeech();

    if (lang === "en") {
      setSpeakingLang("en");
      void speakEnglish({
        text: selectedPhrase.english_gloss,
        phraseId: selectedPhrase.id,
        isOffline,
        onEnd: () => setSpeakingLang(null),
      });
      return;
    }

    if (lang === "ncb") {
      if (!nicobareseDraft) return;
      setSpeakingLang("ncb");
      void speakNicobareseExperimental({
        text: nicobareseDraft,
        isOffline,
        onEnd: () => setSpeakingLang(null),
      });
      return;
    }

    setSpeakingLang("hi");
    speakHindi({
      text: selectedPhrase.hindi,
      onEnd: () => setSpeakingLang(null),
    });
  };

  const isHazardAlert = selectedPhrase?.domain === "hazard";

  return (
    <div className="stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="t-display-32 page-title">Council Announcer</h1>
          <p className="t-sans-14 page-subtitle">
            Broadcast verified-bank alerts and community notices from this device.
          </p>
        </div>
        <span className="chip chip-neutral">
          Island: {ISLAND_LABELS[settings.island]}
        </span>
      </div>

      {/* Mandatory Disclaimer Line */}
      <div className="callout callout-warn" role="note">
        <div className="callout-header">
          <AlertTriangle size={16} strokeWidth={1.5} aria-hidden="true" />
          Alert source notice
        </div>
        <p className="t-sans-14" style={{ margin: 0 }}>
          Simulated official alert — demo. The app does not originate official
          warnings.
        </p>
      </div>

      {phrases.length === 0 ? (
        <div className="empty-state">
          No broadcastable phrases are available in the phrase bank.
        </div>
      ) : (
        <div className="two-col-grid">
          {/* Selectable Alert List */}
          <section className="stack-sm" aria-label="Alert types">
            <span className="field-label">Select alert or notice</span>
            <div className="alert-list" role="radiogroup" aria-label="Broadcastable alerts">
              {phrases.map((phrase) => {
                const isSelected = phrase.id === selectedPhrase?.id;
                const isPrimary = PRIMARY_ALERT_ORDER.includes(phrase.id);
                return (
                  <button
                    key={phrase.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    className={`alert-option ${
                      isSelected ? "alert-option-selected" : ""
                    }`}
                    onClick={() => {
                      setSelectedId(phrase.id);
                      setNicobareseDraft(null);
                      setTranslateError(null);
                    }}
                  >
                    <div className="row-between">
                      <span className="t-display-18">
                        {getAlertTitle(phrase)}
                      </span>
                      <div className="badge-row">
                        {isPrimary && (
                          <span className="chip chip-neutral">
                            {phrase.domain}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="t-sans-12 muted">{phrase.english_gloss}</span>
                    <span className="t-mono-12uc muted">{phrase.id}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Preview Pane */}
          {selectedPhrase && (
            <section
              className="card-white announcer-preview"
              aria-label="Alert preview"
            >
              <div className="row-between">
                <div className="stack-xs">
                  <span className="t-mono-12uc muted">Preview</span>
                  <h2 className="t-display-24" style={{ margin: 0 }}>
                    {getAlertTitle(selectedPhrase)}
                  </h2>
                </div>
                <span className="chip chip-neutral">{selectedPhrase.id}</span>
              </div>

              <div className="stack-xs">
                <span className="field-label">English gloss</span>
                <p className="t-display-20 phrase-gloss-en">
                  {selectedPhrase.english_gloss}
                </p>
              </div>

              <div className="stack-xs">
                <span className="field-label">Hindi gloss (unverified demo gloss)</span>
                <p className="t-display-18 phrase-gloss-hi" lang="hi">
                  {selectedPhrase.hindi}
                </p>
              </div>

              <div className="phrase-nicobarese-row">
                <div className="stack-xs">
                  <span className="field-label">
                    Nicobarese{nicobareseDraft ? " (local model draft)" : ""}
                  </span>
                  {nicobareseDraft ? (
                    <p className="t-display-18" style={{ margin: 0 }}>
                      {nicobareseDraft}
                    </p>
                  ) : (
                    <span className="t-sans-12 muted">
                      Click &ldquo;Translate to Nicobarese&rdquo; to generate a local AI draft, or hold for council verification.
                    </span>
                  )}
                </div>
                <span className="chip chip-pending">
                  <Clock size={12} strokeWidth={1.5} aria-hidden="true" />
                  {nicobareseDraft
                    ? "AI draft — pending council verification"
                    : "Pending council verification"}
                </span>
              </div>

              {translateError && (
                <div className="callout callout-critical" role="alert">
                  <span className="t-sans-12">{translateError}</span>
                </div>
              )}

              <p className="t-sans-12 muted" style={{ margin: 0 }}>
                Simulated official alert — demo. The app does not originate
                official warnings.
              </p>

              {lastLoggedAt && (
                <div className="callout callout-low" role="status">
                  <div className="row-wrap">
                    <CheckCircle2 size={16} strokeWidth={1.5} aria-hidden="true" />
                    <span className="t-sans-12">
                      Last broadcast logged offline at{" "}
                      {new Date(lastLoggedAt).toLocaleTimeString()}
                    </span>
                  </div>
                </div>
              )}

              {/* Vonage Store-and-Forward Alert SMS Bridge */}
              <div
                className="card stack-sm"
                style={{
                  marginTop: "0.5rem",
                  padding: "0.875rem",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius-lg)",
                  backgroundColor: "var(--background)",
                }}
              >
                <div className="row-between">
                  <div className="row-wrap" style={{ alignItems: "center", gap: "0.5rem" }}>
                    <Send size={14} strokeWidth={1.5} aria-hidden="true" />
                    <span className="t-mono-12uc">Vonage Alert SMS Bridge</span>
                  </div>
                  <span className="chip chip-neutral">Verified Glosses Only</span>
                </div>

                <p className="t-sans-12 muted" style={{ margin: 0 }}>
                  Dispatches verified English and Hindi glosses via SMS. Never includes unverified Nicobarese drafts.
                </p>

                <div className="row-wrap" style={{ alignItems: "flex-end", gap: "0.5rem" }}>
                  <label className="stack-xs" style={{ flex: "1 1 12rem" }}>
                    <span className="field-label">Recipient Phone (E.164 format)</span>
                    <input
                      type="tel"
                      className="input"
                      placeholder="+919876543210"
                      value={smsRecipientPhone}
                      onChange={(e) => setSmsRecipientPhone(e.target.value)}
                      disabled={isSendingSms}
                    />
                  </label>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => void handleSendBroadcastSms()}
                    disabled={isSendingSms || !smsRecipientPhone.trim() || !selectedPhrase}
                  >
                    <Send size={14} strokeWidth={1.5} aria-hidden="true" />
                    {isSendingSms ? "Dispatching…" : "Queue / Send Alert SMS"}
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
                        <AlertTriangle size={16} strokeWidth={1.5} aria-hidden="true" />
                      )}
                      <span className="t-sans-14">{smsStatus.text}</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="action-row">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => void handleTranslateAlert()}
                  disabled={isTranslating}
                >
                  <Languages size={16} strokeWidth={1.5} aria-hidden="true" />
                  {isTranslating
                    ? "Translating…"
                    : nicobareseDraft
                      ? "Re-translate Nicobarese"
                      : "Translate to Nicobarese"}
                </button>

                <button
                  type="button"
                  className={`btn ${
                    isHazardAlert ? "btn-danger" : "btn-primary"
                  }`}
                  onClick={() => void handleBroadcast()}
                >
                  <Megaphone size={16} strokeWidth={1.5} aria-hidden="true" />
                  Broadcast
                </button>
              </div>
            </section>
          )}
        </div>
      )}

      {/* Full-Screen Dark Broadcast Overlay (Readable at 2–3 metres) */}
      {isBroadcasting && selectedPhrase && (
        <div
          className="dark broadcast-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Full-screen broadcast"
        >
          <div
            className={`broadcast-strip ${
              isHazardAlert ? "" : "broadcast-strip-notice"
            }`}
          >
            <div className="row-wrap">
              <AlertTriangle size={20} strokeWidth={1.5} aria-hidden="true" />
              <span className="t-sans-16uc">
                {getAlertTitle(selectedPhrase)} · {ISLAND_LABELS[settings.island]}
              </span>
            </div>
            <span className="t-mono-12uc">{selectedPhrase.id}</span>
          </div>

          <div className="broadcast-inner">
            <h1 className="t-display-64uc broadcast-en">
              {selectedPhrase.english_gloss}
            </h1>

            <p className="t-display-40 broadcast-hi" lang="hi">
              {selectedPhrase.hindi}
            </p>

            <div className="broadcast-pending-panel">
              <div className="stack-xs">
                <span className="t-mono-12uc muted">
                  {nicobareseDraft
                    ? "Nicobarese (local model draft)"
                    : "Nicobarese phrase"}
                </span>
                {nicobareseDraft ? (
                  <p className="t-display-32" style={{ margin: 0 }}>
                    {nicobareseDraft}
                  </p>
                ) : (
                  <span className="t-sans-14">
                    Awaiting Nicobarese speaker and Tribal Council verification
                  </span>
                )}
              </div>
              <span className="chip chip-pending">
                <Clock size={14} strokeWidth={1.5} aria-hidden="true" />
                {nicobareseDraft
                  ? "AI draft — pending council verification"
                  : "Pending council verification"}
              </span>
            </div>
          </div>

          <div className="broadcast-footer">
            <div className="broadcast-footer-inner">
              <span className="t-sans-14 muted">
                Simulated official alert — demo. The app does not originate
                official warnings.
              </span>

              <div className="row-wrap">
                {canSpeak && (
                  <>
                    <button
                      type="button"
                      className={`btn ${
                        speakingLang === "hi" ? "btn-highlight" : "btn-secondary"
                      }`}
                      onClick={() => handleSpeak("hi")}
                    >
                      <Volume2 size={16} strokeWidth={1.5} aria-hidden="true" />
                      Play Hindi audio
                    </button>

                    <button
                      type="button"
                      className={`btn ${
                        speakingLang === "en" ? "btn-highlight" : "btn-secondary"
                      }`}
                      onClick={() => handleSpeak("en")}
                    >
                      <Volume2 size={16} strokeWidth={1.5} aria-hidden="true" />
                      Play English audio
                    </button>

                    {nicobareseDraft && (
                      <button
                        type="button"
                        className={`btn ${
                          speakingLang === "ncb" ? "btn-highlight" : "btn-secondary"
                        }`}
                        onClick={() => handleSpeak("ncb")}
                        title="Experimental Gradium TTS preview of Nicobarese draft"
                      >
                        <Volume2 size={16} strokeWidth={1.5} aria-hidden="true" />
                        Play Nicobarese (Gradium test)
                      </button>
                    )}

                    {speakingLang && (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={stopSpeech}
                      >
                        <Square size={14} strokeWidth={1.5} aria-hidden="true" />
                        Stop audio
                      </button>
                    )}
                  </>
                )}

                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleEndBroadcast}
                >
                  <X size={16} strokeWidth={1.5} aria-hidden="true" />
                  End broadcast
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
