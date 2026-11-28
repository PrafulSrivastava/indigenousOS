import { Clock, Languages, ShieldAlert, Sparkles, Volume2 } from "lucide-react";
import { getPhraseById } from "../lib/model/phrase-bank";
import { speakNicobareseExperimental } from "../lib/voice/gradium";

interface PhrasePanelProps {
  phraseId: string | null;
  nicobareseDraft?: string | null;
  nicobareseDraftMode?: "mock" | "local";
}

export function PhrasePanel({
  phraseId,
  nicobareseDraft,
  nicobareseDraftMode,
}: PhrasePanelProps) {
  const phrase = getPhraseById(phraseId);

  if (!phrase) {
    return (
      <div className="phrase-panel phrase-empty" role="region" aria-label="Verified phrase lookup">
        <div className="row-wrap">
          <ShieldAlert size={16} strokeWidth={1.5} aria-hidden="true" />
          <span className="t-mono-12uc">no verified phrase</span>
        </div>
        <p className="t-sans-14 muted" style={{ margin: 0 }}>
          No council-verified phrase bank entry matches this utterance.
        </p>

        {nicobareseDraft && (
          <div className="phrase-nicobarese-row" style={{ marginTop: "0.75rem" }}>
            <div className="stack-xs">
              <span className="field-label">
                Nicobarese (local model draft{nicobareseDraftMode ? ` · ${nicobareseDraftMode}` : ""})
              </span>
              <p className="t-display-18" style={{ margin: 0 }}>
                {nicobareseDraft}
              </p>
            </div>
            <span className="chip chip-pending">
              <Sparkles size={12} strokeWidth={1.5} aria-hidden="true" />
              AI draft — pending council verification
            </span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="phrase-panel" role="region" aria-label="Verified phrase lookup">
      <div className="row-between">
        <div className="row-wrap">
          <Languages size={16} strokeWidth={1.5} aria-hidden="true" />
          <span className="t-mono-12uc muted">Phrase bank lookup</span>
        </div>
        <div className="badge-row">
          <span className="chip chip-neutral">{phrase.id}</span>
          <span className="chip chip-neutral">{phrase.dialect}</span>
        </div>
      </div>

      <div className="stack-xs">
        <span className="field-label">English gloss</span>
        <p className="t-display-20 phrase-gloss-en">{phrase.english_gloss}</p>
      </div>

      <div className="stack-xs">
        <span className="field-label">Hindi gloss (unverified demo gloss)</span>
        <p className="t-display-18 phrase-gloss-hi" lang="hi">
          {phrase.hindi}
        </p>
      </div>

      <div className="phrase-nicobarese-row">
        <div className="stack-xs">
          <span className="field-label">
            Nicobarese
            {nicobareseDraft
              ? ` (local model draft${nicobareseDraftMode ? ` · ${nicobareseDraftMode}` : ""})`
              : ""}
          </span>
          {nicobareseDraft ? (
            <div className="stack-xs">
              <p className="t-display-18" style={{ margin: 0 }}>
                {nicobareseDraft}
              </p>
              <div>
                <button
                  type="button"
                  className="btn btn-xs btn-secondary"
                  onClick={() =>
                    void speakNicobareseExperimental({
                      text: nicobareseDraft,
                      isOffline:
                        typeof navigator !== "undefined" ? !navigator.onLine : false,
                    })
                  }
                  title="Experimental Gradium TTS preview of Nicobarese draft"
                >
                  <Volume2 size={12} strokeWidth={1.5} aria-hidden="true" />
                  Listen Nicobarese (Gradium test)
                </button>
              </div>
            </div>
          ) : (
            <span className="t-sans-12 muted">
              Held until approved by a Nicobarese speaker and the Tribal Council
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
    </div>
  );
}
