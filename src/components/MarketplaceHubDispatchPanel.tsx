import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Anchor,
  CheckCircle2,
  FileText,
  Loader2,
  Send,
  Ship,
} from "lucide-react";
import type { MarketplaceOrder, OutboxKind } from "../lib/model/types";
import { queueAndDispatchSms } from "../lib/vonage/client";
import { formatHubConsolidationSms } from "../lib/vonage/marketplace";

export interface MarketplaceHubDispatchPanelProps {
  orders: MarketplaceOrder[];
  isOffline: boolean;
}

export function MarketplaceHubDispatchPanel({
  orders,
  isOffline,
}: MarketplaceHubDispatchPanelProps) {
  const [hub, setHub] = useState<"Car Nicobar Hub" | "Port Blair Hub">(
    "Car Nicobar Hub"
  );
  const [target, setTarget] = useState<"cooperative" | "buyer">("cooperative");
  const [shipEtaHours, setShipEtaHours] = useState<number>(48);
  const [phone, setPhone] = useState<string>("+91");
  const [isSending, setIsSending] = useState<boolean>(false);
  const [showPreview, setShowPreview] = useState<boolean>(false);
  const [status, setStatus] = useState<{
    type: "success" | "offline" | "error";
    text: string;
  } | null>(null);

  // Filter orders matching the selected hub if hub-specific, or all orders
  const relevantOrders = useMemo(() => {
    const hubMatches = orders.filter((o) => o.hub === hub);
    return hubMatches.length > 0 ? hubMatches : orders;
  }, [orders, hub]);

  const smsPreview = useMemo(() => {
    try {
      return formatHubConsolidationSms(
        hub,
        relevantOrders,
        target,
        shipEtaHours
      );
    } catch {
      return "";
    }
  }, [hub, relevantOrders, target, shipEtaHours]);

  const handleSendDispatchSms = async () => {
    const cleanPhone = phone.trim();
    if (!cleanPhone || cleanPhone === "+91") {
      setStatus({
        type: "error",
        text: "Please enter a valid logistics recipient phone number (E.164 format).",
      });
      return;
    }

    setIsSending(true);
    setStatus(null);

    try {
      const smsText = formatHubConsolidationSms(
        hub,
        relevantOrders,
        target,
        shipEtaHours
      );

      const result = await queueAndDispatchSms({
        to: cleanPhone,
        text: smsText,
        kind: "hub_logistics" as OutboxKind,
        isOffline,
      });

      if (result.status === "sent") {
        setStatus({
          type: "success",
          text: `Hub Alert SMS dispatched via Vonage (${
            result.mode || "live"
          }). Message ID: ${result.messageId || result.id}`,
        });
      } else {
        setStatus({
          type: "offline",
          text: `Device offline or relay unreachable. Logistics alert queued in Outbox (${result.id}) for store-and-forward dispatch.`,
        });
      }
    } catch (err) {
      setStatus({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Failed to queue/send Maritime Hub Alert SMS",
      });
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      className="card"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "calc(var(--spacing) * 3)",
        border: "1px solid var(--ds-hairline)",
      }}
    >
      <div className="row-between">
        <div style={{ display: "flex", alignItems: "center", gap: "calc(var(--spacing) * 2)" }}>
          <Ship size={20} style={{ color: "var(--foreground)" }} />
          <div>
            <h3 className="t-mono-12uc" style={{ margin: 0, color: "var(--text-static-dark)" }}>
              Maritime Hub Consolidation Alerts (Vonage SMS)
            </h3>
            <p className="t-sans-12" style={{ color: "var(--muted-foreground)", margin: 0 }}>
              Consolidated cargo manifest & inter-island shipping notices for cooperatives and freight handlers.
            </p>
          </div>
        </div>

        <div className="badge-row">
          <span className="chip chip-neutral" style={{ height: "22px", fontSize: "10px" }}>
            <Anchor size={12} />
            {relevantOrders.length} Manifest Item{relevantOrders.length === 1 ? "" : "s"}
          </span>
          {isOffline && (
            <span className="chip chip-warn" style={{ height: "22px", fontSize: "10px" }}>
              Offline Outbox
            </span>
          )}
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: "calc(var(--spacing) * 2.5)",
        }}
      >
        <label className="field">
          <span className="field-label">Maritime Hub</span>
          <select
            className="select select-sm"
            value={hub}
            onChange={(e) =>
              setHub(e.target.value as "Car Nicobar Hub" | "Port Blair Hub")
            }
            disabled={isSending}
          >
            <option value="Car Nicobar Hub">Car Nicobar Hub</option>
            <option value="Port Blair Hub">Port Blair Hub</option>
          </select>
        </label>

        <label className="field">
          <span className="field-label">Notice Target</span>
          <select
            className="select select-sm"
            value={target}
            onChange={(e) =>
              setTarget(e.target.value as "cooperative" | "buyer")
            }
            disabled={isSending}
          >
            <option value="cooperative">Cooperative Ship Drop-Off</option>
            <option value="buyer">Buyer Mainland Dispatch</option>
          </select>
        </label>

        <label className="field">
          <span className="field-label">Ship ETA (Hours)</span>
          <input
            type="number"
            min={1}
            max={168}
            className="input input-sm"
            value={shipEtaHours}
            onChange={(e) => setShipEtaHours(Math.max(1, Number(e.target.value) || 1))}
            disabled={isSending}
          />
        </label>

        <label className="field">
          <span className="field-label">Recipient Phone (E.164)</span>
          <input
            type="tel"
            className="input input-sm"
            placeholder="+919876543210"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            disabled={isSending}
          />
        </label>
      </div>

      <div className="row-between" style={{ alignItems: "center" }}>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => void handleSendDispatchSms()}
          disabled={isSending}
        >
          {isSending ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <Send size={14} />
          )}
          Queue / Send Hub Alert SMS
        </button>

        <button
          type="button"
          className="btn btn-secondary btn-xs"
          onClick={() => setShowPreview((prev) => !prev)}
          style={{ background: "transparent", border: "none", textDecoration: "underline" }}
        >
          <FileText size={12} />
          {showPreview ? "Hide SMS Preview" : "Preview Manifest SMS"}
        </button>
      </div>

      {showPreview && smsPreview && (
        <div
          className="marketplace-payout-strip"
          style={{
            backgroundColor: "var(--background-secondary)",
            border: "1px dashed var(--ds-hairline)",
          }}
        >
          <div className="row-between">
            <span className="t-mono-12uc" style={{ color: "var(--muted-foreground)" }}>
              Relay Payload Preview (Vonage SMS):
            </span>
            <span className="t-sans-12" style={{ color: "var(--muted-foreground)" }}>
              {smsPreview.length} chars
            </span>
          </div>
          <pre
            className="t-sans-12"
            style={{
              margin: "calc(var(--spacing) * 1) 0 0",
              whiteSpace: "pre-wrap",
              fontFamily: "var(--font-mono)",
              fontSize: "11px",
              color: "var(--text-static-dark)",
            }}
          >
            {smsPreview}
          </pre>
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
