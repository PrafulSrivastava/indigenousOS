import { AlertTriangle } from "lucide-react";
import type { Urgency } from "../lib/model/types";

interface UrgencyBadgeProps {
  urgency: Urgency;
  evacuationFlag: boolean;
}

const URGENCY_CONFIG: Record<Urgency, { className: string; label: string }> = {
  low: { className: "chip chip-low", label: "LOW" },
  medium: { className: "chip chip-warn", label: "MEDIUM" },
  high: { className: "chip chip-warn", label: "HIGH" },
  critical: { className: "chip chip-critical", label: "CRITICAL" },
};

export function UrgencyBadge({ urgency, evacuationFlag }: UrgencyBadgeProps) {
  const config = URGENCY_CONFIG[urgency] ?? URGENCY_CONFIG.low;

  return (
    <div className="badge-row" role="group" aria-label="Urgency status">
      <span className={config.className}>{config.label}</span>
      {evacuationFlag && (
        <span className="chip chip-critical">
          <AlertTriangle size={12} strokeWidth={1.5} aria-hidden="true" />
          EVACUATION
        </span>
      )}
    </div>
  );
}
