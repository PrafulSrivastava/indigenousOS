import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Loader2,
  Phone,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import {
  checkCooperativeVerify,
  startCooperativeVerify,
} from "../lib/vonage/marketplace";

export interface MarketplaceVerifyWidgetProps {
  isOffline: boolean;
  verifiedPhone: string | null;
  onVerified: (phone: string) => void;
}

export function MarketplaceVerifyWidget({
  isOffline,
  verifiedPhone,
  onVerified,
}: MarketplaceVerifyWidgetProps) {
  const [phone, setPhone] = useState("+91");
  const [code, setCode] = useState("");
  const [requestId, setRequestId] = useState<string | null>(null);
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState<{
    type: "success" | "info" | "warn" | "error";
    text: string;
  } | null>(null);

  const handleSendOtp = async () => {
    const cleanPhone = phone.trim();
    if (!cleanPhone || cleanPhone === "+91") {
      setStatus({
        type: "error",
        text: "Please enter a valid mobile number in E.164 format (e.g. +919876543210).",
      });
      return;
    }

    setIsLoading(true);
    setStatus(null);

    try {
      const res = await startCooperativeVerify({
        to: cleanPhone,
        brand: "indigenousOS",
        isOffline,
      });

      if (res.ok && res.requestId) {
        setRequestId(res.requestId);
        if (res.demoCode) {
          setDemoCode(res.demoCode);
        }
        setStatus({
          type: "info",
          text:
            res.note ||
            (res.mode === "live"
              ? `OTP dispatched to ${cleanPhone}. Please enter the 6-digit code.`
              : "Verification initiated (dry run). Enter the OTP code below."),
        });
      } else {
        setStatus({
          type: "error",
          text: res.error || "Failed to initiate verification request.",
        });
      }
    } catch (err) {
      setStatus({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Error initiating verification request.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!requestId) {
      setStatus({
        type: "error",
        text: "No active verification request found. Please request a new OTP.",
      });
      return;
    }

    const cleanCode = code.trim();
    if (!cleanCode) {
      setStatus({
        type: "error",
        text: "Please enter the verification code.",
      });
      return;
    }

    setIsLoading(true);
    setStatus(null);

    try {
      const res = await checkCooperativeVerify({
        requestId,
        code: cleanCode,
        isOffline,
      });

      if (res.ok && res.verified) {
        setStatus({
          type: "success",
          text: `Phone successfully verified via Vonage Verify (${res.mode || "live"}).`,
        });
        onVerified(phone.trim());
      } else {
        setStatus({
          type: "error",
          text:
            res.error ||
            "Verification code does not match. Please verify and try again.",
        });
      }
    } catch (err) {
      setStatus({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Failed to verify OTP with Vonage.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setRequestId(null);
    setDemoCode(null);
    setCode("");
    setStatus(null);
  };

  // If phone is already verified
  if (verifiedPhone) {
    return (
      <div
        className="card"
        style={{
          border: "1px solid var(--status-low-border)",
          backgroundColor: "var(--status-low-bg)",
          padding: "calc(var(--spacing) * 3)",
        }}
      >
        <div className="row-between" style={{ alignItems: "center" }}>
          <div className="row-wrap" style={{ gap: "calc(var(--spacing) * 2)" }}>
            <span
              className="chip chip-low"
              style={{
                height: "28px",
                display: "inline-flex",
                alignItems: "center",
                gap: "calc(var(--spacing) * 1.5)",
              }}
            >
              <ShieldCheck size={16} />
              Verified via Vonage Verify ({verifiedPhone})
            </span>
            <span className="t-sans-12" style={{ color: "var(--status-low-text)" }}>
              Cooperative lead authentication confirmed for listing creation.
            </span>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-xs"
            onClick={() => onVerified("")}
            title="Change verified phone number"
          >
            Change
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="card"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "calc(var(--spacing) * 2.5)",
        border: "1px solid var(--ds-hairline)",
        backgroundColor: "var(--card)",
      }}
    >
      <div className="row-between">
        <div style={{ display: "flex", alignItems: "center", gap: "calc(var(--spacing) * 2)" }}>
          <ShieldCheck size={18} style={{ color: "var(--foreground)" }} />
          <h4 className="t-mono-12uc" style={{ margin: 0, color: "var(--text-static-dark)" }}>
            Cooperative Lead Verification (Vonage Verify OTP)
          </h4>
        </div>
        {isOffline && (
          <span className="chip chip-warn" style={{ height: "20px", fontSize: "10px" }}>
            Offline Simulation
          </span>
        )}
      </div>

      <p className="t-sans-12" style={{ color: "var(--muted-foreground)", margin: 0 }}>
        Verify cooperative leader identity via 2-factor OTP before publishing community crafts.
      </p>

      {!requestId ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "calc(var(--spacing) * 2)" }}>
          <div
            style={{
              display: "flex",
              alignItems: "flex-end",
              gap: "calc(var(--spacing) * 2)",
              flexWrap: "wrap",
            }}
          >
            <label className="field" style={{ flex: 1, minWidth: "220px" }}>
              <span className="field-label">Cooperative Leader Phone (E.164)</span>
              <input
                type="tel"
                className="input input-sm"
                placeholder="+919876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={isLoading}
              />
            </label>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void handleSendOtp()}
              disabled={isLoading}
            >
              {isLoading ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Phone size={14} />
              )}
              Send OTP
            </button>
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "calc(var(--spacing) * 2)" }}>
          <div className="row-between" style={{ alignItems: "center" }}>
            <span className="t-sans-12" style={{ color: "var(--foreground)" }}>
              OTP sent to <strong>{phone}</strong>
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-xs"
              onClick={handleReset}
              disabled={isLoading}
              style={{ background: "transparent", border: "none", textDecoration: "underline" }}
            >
              <ArrowLeft size={12} />
              Change Number
            </button>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "flex-end",
              gap: "calc(var(--spacing) * 2)",
              flexWrap: "wrap",
            }}
          >
            <label className="field" style={{ flex: 1, minWidth: "180px" }}>
              <span className="field-label">Verification Code (6 Digits)</span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={8}
                className="input input-sm"
                placeholder="e.g. 482910"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                disabled={isLoading}
              />
            </label>

            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => void handleVerifyOtp()}
              disabled={isLoading || !code.trim()}
            >
              {isLoading ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <KeyRound size={14} />
              )}
              Verify OTP
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void handleSendOtp()}
              disabled={isLoading}
              title="Resend OTP code"
            >
              <RotateCcw size={14} />
              Resend
            </button>
          </div>

          {demoCode && (
            <div
              className="row-wrap"
              style={{
                alignItems: "center",
                gap: "calc(var(--spacing) * 1.5)",
                marginTop: "calc(var(--spacing) * 0.5)",
              }}
            >
              <span
                className="t-sans-12"
                style={{
                  color: "var(--muted-foreground)",
                  fontFamily: "var(--font-mono)",
                  fontSize: "11px",
                }}
              >
                Demo OTP: <strong>{demoCode}</strong>
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-xs"
                onClick={() => setCode(demoCode)}
                style={{ height: "20px", paddingInline: "8px", fontSize: "11px" }}
              >
                Auto-fill Demo Code
              </button>
            </div>
          )}
        </div>
      )}

      {status && (
        <div
          className={`callout ${
            status.type === "success"
              ? "callout-low"
              : status.type === "info"
              ? "callout-neutral"
              : status.type === "warn"
              ? "callout-warn"
              : "callout-critical"
          }`}
          role="status"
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
  );
}
