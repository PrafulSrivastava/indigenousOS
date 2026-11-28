import { useState } from "react";
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type {
  ProtocolBlock,
  ProtocolCard,
  ProtocolLayer,
  ProtocolSeverity,
} from "../lib/model/types";

interface ProtocolPanelProps {
  protocols: ProtocolCard[];
  blocks: ProtocolBlock[];
  hardStop: boolean;
}

const LAYER_LABELS: Record<ProtocolLayer, string> = {
  contact_access: "Contact & Access",
  health: "Health",
  knowledge_data: "Knowledge & Data",
};

const SEVERITY_LABELS: Record<ProtocolSeverity, string> = {
  hard_stop: "HARD STOP",
  mandatory: "MANDATORY",
  advisory: "ADVISORY",
  info: "REFERENCE",
};

function severityChipClass(severity: ProtocolSeverity): string {
  if (severity === "hard_stop") return "chip chip-critical";
  if (severity === "mandatory") return "chip chip-warn";
  return "chip chip-neutral";
}

export function ProtocolPanel({
  protocols,
  blocks,
  hardStop,
}: ProtocolPanelProps) {
  const [expandedId, setExpandedId] = useState<string | null>(() => {
    // Keep the result short: only a hard stop opens by itself.
    const hardStopProtocol = protocols.find((p) => p.severity === "hard_stop");
    return hardStopProtocol?.id ?? null;
  });

  if (protocols.length === 0 && blocks.length === 0) {
    return null;
  }

  return (
    <div className="stack-sm" aria-label="Applicable official protocols">
      {/* Hard-stop / mandatory compliance blocks */}
      {blocks.length > 0 && (
        <div
          className={`callout ${hardStop ? "callout-critical" : "callout-warn"}`}
          role="alert"
        >
          <div className="callout-header">
            <ShieldAlert size={16} strokeWidth={1.5} aria-hidden="true" />
            {hardStop
              ? "Protocol hard stop — non-overridable boundary"
              : "Official protocol compliance check"}
          </div>
          <ul className="callout-list">
            {blocks.map((blk, idx) => (
              <li key={`${blk.protocolId}-${idx}`}>{blk.reason}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Offline Protocol Reference Cards */}
      {protocols.length > 0 && (
        <div className="protocol-panel">
          <div className="row-between">
            <div className="row-wrap">
              <BookOpen size={15} strokeWidth={1.5} aria-hidden="true" />
              <span className="t-mono-12uc">
                Official protocols that apply ({protocols.length}, stored on this device)
              </span>
            </div>
            <span className="chip chip-neutral">
              <ShieldCheck size={12} strokeWidth={1.5} aria-hidden="true" />
              Chosen by fixed rules
            </span>
          </div>

          <div className="protocol-list">
            {protocols.map((proto) => {
              const isOpen = expandedId === proto.id;
              return (
                <div
                  key={proto.id}
                  className={`protocol-item ${
                    proto.severity === "hard_stop" ? "protocol-item-stop" : ""
                  }`}
                >
                  <button
                    type="button"
                    className="protocol-item-header"
                    aria-expanded={isOpen}
                    onClick={() =>
                      setExpandedId((prev) =>
                        prev === proto.id ? null : proto.id
                      )
                    }
                  >
                    <div className="protocol-item-title-group">
                      <div className="row-wrap" style={{ gap: "0.375rem" }}>
                        <span className={severityChipClass(proto.severity)}>
                          {SEVERITY_LABELS[proto.severity]}
                        </span>
                        <span className="chip chip-neutral">
                          {LAYER_LABELS[proto.layer]}
                        </span>
                      </div>
                      <span className="protocol-item-title">{proto.title}</span>
                      <span className="t-sans-12 muted">
                        {proto.shortCitation} · {proto.jurisdiction}
                      </span>
                    </div>
                    <span className="protocol-chevron" aria-hidden="true">
                      {isOpen ? (
                        <ChevronUp size={16} strokeWidth={1.5} />
                      ) : (
                        <ChevronDown size={16} strokeWidth={1.5} />
                      )}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="protocol-item-body">
                      <p className="t-sans-14" style={{ margin: 0 }}>
                        {proto.summary}
                      </p>

                      {proto.mustDo.length > 0 && (
                        <div className="stack-xs">
                          <span className="field-label">Must do</span>
                          <ul className="protocol-bullets">
                            {proto.mustDo.map((item, idx) => (
                              <li key={idx} className="t-sans-12">
                                {item}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {proto.mustNotDo.length > 0 && (
                        <div className="stack-xs">
                          <span className="field-label">Must not do</span>
                          <ul className="protocol-bullets">
                            {proto.mustNotDo.map((item, idx) => (
                              <li key={idx} className="t-sans-12">
                                {item}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="protocol-meta-row">
                        <span className="t-sans-12">
                          <strong>Escalate / authority:</strong>{" "}
                          {proto.escalateTo}
                        </span>
                      </div>

                      {proto.sources.length > 0 && (
                        <div className="protocol-sources">
                          <span className="field-label">
                            Official sources (links require connectivity)
                          </span>
                          <div className="row-wrap" style={{ gap: "0.5rem" }}>
                            {proto.sources.map((src) => (
                              <a
                                key={src.url}
                                href={src.url}
                                target="_blank"
                                rel="noreferrer"
                                className="protocol-source-link"
                              >
                                <ExternalLink
                                  size={12}
                                  strokeWidth={1.5}
                                  aria-hidden="true"
                                />
                                {src.title}
                              </a>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
