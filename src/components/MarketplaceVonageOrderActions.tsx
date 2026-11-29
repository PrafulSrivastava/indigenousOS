import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  MessageSquare,
  PhoneCall,
  Volume2,
  VolumeX,
} from "lucide-react";
import type {
  MarketplaceListing,
  MarketplaceOrder,
  OutboxKind,
} from "../lib/model/types";
import { queueAndDispatchSms } from "../lib/vonage/client";
import {
  dispatchArtisanVoiceAlert,
  formatArtisanVoiceScript,
  formatOrderPayoutSms,
} from "../lib/vonage/marketplace";

export interface MarketplaceVonageOrderActionsProps {
  order: MarketplaceOrder;
  listing: MarketplaceListing;
  isOffline: boolean;
}

export function MarketplaceVonageOrderActions({
  order,
  listing,
  isOffline,
}: MarketplaceVonageOrderActionsProps) {
  const [phone, setPhone] = useState("+91");
  const [isSendingSms, setIsSendingSms] = useState(false);
  const [isCallingVoice, setIsCallingVoice] = useState(false);
  const [isPlayingSpeech, setIsPlayingSpeech] = useState(false);
  const [showScriptPreview, setShowScriptPreview] = useState(false);
  const [status, setStatus] = useState<{
    type: "success" | "offline" | "error";
    text: string;
  } | null>(null);

  const script = formatArtisanVoiceScript(order, listing);

  const handleSendSms = async () => {
    const cleanPhone = phone.trim();
    if (!cleanPhone || cleanPhone === "+91") {
      setStatus({
        type: "error",
        text: "Please enter a valid artisan / cooperative phone number.",
      });
      return;
    }

    setIsSendingSms(true);
    setStatus(null);

    try {
      const smsText = formatOrderPayoutSms(order, listing);
      const result = await queueAndDispatchSms({
        to: cleanPhone,
        text: smsText,
        kind: "marketplace_order" as OutboxKind,
        isOffline,
      });

      if (result.status === "sent") {
        setStatus({
          type: "success",
          text: `Order & Payout SMS dispatched via Vonage (${
            result.mode || "live"
          }). Message ID: ${result.messageId || result.id}`,
        });
      } else {
        setStatus({
          type: "offline",
          text: `Device offline or relay unreachable. SMS queued in Outbox (${result.id}) for store-and-forward dispatch.`,
        });
      }
    } catch (err) {
      setStatus({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Failed to dispatch Order & Payout SMS",
      });
    } finally {
      setIsSendingSms(false);
    }
  };

  const handleDispatchVoiceAlert = async () => {
    const cleanPhone = phone.trim();
    if (!cleanPhone || cleanPhone === "+91") {
      setStatus({
        type: "error",
        text: "Please enter a valid artisan / cooperative phone number for voice alert.",
      });
      return;
    }

    setIsCallingVoice(true);
    setStatus(null);

    try {
      const result = await dispatchArtisanVoiceAlert({
        to: cleanPhone,
        order,
        listing,
        language: "en-IN",
        isOffline,
      });

      if (result.ok) {
        if (result.mode === "offline_queued") {
          setStatus({
            type: "offline",
            text: `Artisan voice alert queued offline. ${result.note || ""}`,
          });
        } else {
          setStatus({
            type: "success",
            text: `Artisan Voice Alert dispatched via Vonage Voice (${
              result.mode || "live"
            }). Call ID: ${result.callId || "call_active"}.${
              result.note ? " " + result.note : ""
            }`,
          });
        }
      } else {
        setStatus({
          type: "error",
          text: result.error || "Failed to trigger artisan voice alert.",
        });
      }
    } catch (err) {
      setStatus({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Failed to dispatch artisan voice alert",
      });
    } finally {
      setIsCallingVoice(false);
    }
  };

  const handleToggleSpeech = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setStatus({
        type: "error",
        text: "Web Speech Synthesis API is not supported in this browser.",
      });
      return;
    }

    if (isPlayingSpeech) {
      window.speechSynthesis.cancel();
      setIsPlayingSpeech(false);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(script);
    utterance.lang = "en-IN";
    utterance.rate = 0.95;

    utterance.onend = () => {
      setIsPlayingSpeech(false);
    };
    utterance.onerror = () => {
      setIsPlayingSpeech(false);
    };

    setIsPlayingSpeech(true);
    setShowScriptPreview(true);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div
      className="marketplace-section-box"
      style={{
        marginTop: "calc(var(--spacing) * 3)",
        border: "1px solid var(--ds-hairline)",
      }}
    >
      <div className="row-between">
        <div style={{ display: "flex", alignItems: "center", gap: "calc(var(--spacing) * 2)" }}>
          <MessageSquare size={18} style={{ color: "var(--foreground)" }} />
          <span className="t-mono-12uc" style={{ color: "var(--text-static-dark)" }}>
            Artisan Vonage Dispatch (SMS & Voice Alert)
          </span>
        </div>
        {isOffline && (
          <span className="chip chip-warn" style={{ fontSize: "10px", height: "20px" }}>
            Offline Mode Active
          </span>
        )}
      </div>

      <p className="t-sans-12" style={{ color: "var(--muted-foreground)", margin: 0 }}>
        Dispatch transparent payout verification to {listing.artisanName} ({listing.cooperativeName}) via Vonage SMS or synthesize a voice call notice in Hindi/English.
      </p>

      <div style={{ display: "flex", flexDirection: "column", gap: "calc(var(--spacing) * 2)", marginTop: "calc(var(--spacing) * 1)" }}>
        <label className="field">
          <span className="field-label">Artisan / Cooperative Phone (E.164)</span>
          <input
            type="tel"
            className="input input-sm"
            placeholder="+919876543210"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            disabled={isSendingSms || isCallingVoice}
          />
        </label>

        <div className="row-wrap" style={{ gap: "calc(var(--spacing) * 2)", marginTop: "calc(var(--spacing) * 1)" }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => void handleSendSms()}
            disabled={isSendingSms || isCallingVoice}
          >
            {isSendingSms ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <MessageSquare size={14} />
            )}
            Send Order & Payout SMS (Vonage)
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => void handleDispatchVoiceAlert()}
            disabled={isSendingSms || isCallingVoice}
          >
            {isCallingVoice ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <PhoneCall size={14} />
            )}
            Call Artisan Voice Alert (Vonage Voice)
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleToggleSpeech}
            title="Listen to the synthesized voice notice"
          >
            {isPlayingSpeech ? (
              <VolumeX size={14} style={{ color: "var(--destructive)" }} />
            ) : (
              <Volume2 size={14} />
            )}
            {isPlayingSpeech ? "Stop Voice Audio" : "Preview Voice Script"}
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-xs"
            onClick={() => setShowScriptPreview((prev) => !prev)}
            style={{ marginLeft: "auto", textDecoration: "underline", background: "transparent", border: "none" }}
          >
            {showScriptPreview ? "Hide Script" : "View Script"}
          </button>
        </div>

        {showScriptPreview && (
          <div
            className="marketplace-payout-strip"
            style={{
              marginTop: "calc(var(--spacing) * 1.5)",
              backgroundColor: "var(--card)",
              border: "1px dashed var(--ds-hairline)",
            }}
          >
            <div className="row-between">
              <span className="t-mono-12uc" style={{ color: "var(--muted-foreground)" }}>
                Spoken Voice Script (NCCO TTS):
              </span>
              {isPlayingSpeech && (
                <span className="chip chip-low" style={{ fontSize: "10px", height: "18px" }}>
                  Speaking…
                </span>
              )}
            </div>
            <p className="t-sans-12" style={{ margin: "calc(var(--spacing) * 1) 0 0", whiteSpace: "pre-wrap" }}>
              "{script}"
            </p>
          </div>
        )}

        {status && (
          <div
            className={`callout ${
              status.type === "success"
                ? "callout-low"
                : status.type === "offline"
                ? "callout-warn"
                : "callout-critical"
            }`}
            role="status"
            style={{ marginTop: "calc(var(--spacing) * 1.5)" }}
          >
            <div className="row-wrap" style={{ alignItems: "flex-start" }}>
              {status.type === "success" ? (
                <CheckCircle2
                  size={16}
                  strokeWidth={1.5}
                  style={{ marginTop: "2px", flexShrink: 0 }}
                  aria-hidden="true"
                />
              ) : (
                <AlertTriangle
                  size={16}
                  strokeWidth={1.5}
                  style={{ marginTop: "2px", flexShrink: 0 }}
                  aria-hidden="true"
                />
              )}
              <span className="t-sans-14">{status.text}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
