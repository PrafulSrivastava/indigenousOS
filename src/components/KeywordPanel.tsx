import { AlertTriangle } from "lucide-react";
import { lookupKeywords } from "../lib/dictionary/lookup";

interface KeywordPanelProps {
  /** English text to look up. */
  text: string;
  /** Label shown on the right of the heading. */
  statusLabel?: string;
  /** Larger type for the Words screen. */
  large?: boolean;
}

/**
 * Car Nicobarese key words for an English sentence, from the offline dictionary only.
 * Always rendered as unverified: dashed outline plus a plain-text status label.
 */
export function KeywordPanel({
  text,
  statusLabel = "Not checked by a speaker",
  large = false,
}: KeywordPanelProps) {
  const result = lookupKeywords(text);
  const hasContent = result.matches.length > 0 || result.negated;

  return (
    <div className="keyword-panel" role="region" aria-label="Nicobarese key words">
      <div className="row-between">
        <span className="keyword-title">Nicobarese key words</span>
        <span className="keyword-status">{statusLabel}</span>
      </div>

      {result.matches.length > 0 ? (
        <ul className={`keyword-list ${large ? "keyword-list-large" : ""}`}>
          {result.matches.map((m) => (
            <li key={`${m.english}-${m.car}`} className="keyword-item">
              <span className="keyword-car" lang="caq">
                {m.car}
              </span>
              <span className="keyword-en">
                {m.english}
                {m.viaSynonym ? ` (dictionary: ${m.gloss.split(",")[0]})` : ""}
                {large && m.pos ? ` · ${m.pos}` : ""}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="keyword-note">No dictionary words found for this text.</p>
      )}

      {result.negated && (
        <div className="keyword-warning" role="alert">
          <AlertTriangle size={18} strokeWidth={1.8} aria-hidden="true" />
          <div>
            <strong>No word for &ldquo;not&rdquo;.</strong> These words alone could mean the
            opposite. Show the meaning with a gesture, or say it in Hindi.
          </div>
        </div>
      )}

      {result.missing.length > 0 && (
        <p className="keyword-note">
          No dictionary word for: {result.missing.join(", ")}.
        </p>
      )}

      {hasContent && (
        <p className="keyword-note">
          Dictionary words only, never a sentence.
        </p>
      )}
    </div>
  );
}
