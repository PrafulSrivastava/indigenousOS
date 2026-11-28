import { Clock, Languages, ShieldAlert, Sparkles, Volume2 } from "lucide-react";
import { getPhraseById } from "../lib/model/phrase-bank";
import { speakNicobareseExperimental } from "../lib/voice/gradium";
import { KeywordPanel } from "./KeywordPanel";

interface PhrasePanelProps {
  phraseId: string | null;
  nicobareseDraft?: string | null;
  nicobareseDraftMode?: "mock" | "local";
}

export function PhrasePanel({
  phraseId,
  nicobareseDraft: rawDraft,
  nicobareseDraftMode,
}: PhrasePanelProps) {
  // The mock translator returns English demo text; never present that as Nicobarese.
  const nicobareseDraft = rawDraft && !rawDraft.startsWith("[DEMO-NCB") ? rawDraft : null;
  const phrase = getPhraseById(phraseId);

  if (!phrase) {
    return (
      <div className="phrase-panel phrase-empty" role="region" aria-label="Verified phrase lookup">
        <div className="row-wrap">
          <ShieldAlert size={16} strokeWidth={1.5} aria-hidden="true" />
          <span className="t-mono-12uc">No ready-made phrase</span>
        </div>
        <p className="t-sans-14 muted" style={{ margin: 0 }}>
          There is no approved phrase for this. Use your own words.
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
              Machine draft, not approved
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
          <span className="t-mono-12uc muted">Say to the family</span>
        </div>
      </div>

      <div className="stack-xs">
        <span className="field-label">English</span>
        <p className="t-display-20 phrase-gloss-en">{phrase.english_gloss}</p>
      </div>

      <div className="stack-xs">
        <span className="field-label">Hindi (not checked)</span>
        <p className="t-display-18 phrase-gloss-hi" lang="hi">
          {phrase.hindi}
        </p>
      </div>

      <KeywordPanel text={phrase.english_gloss} />

      {nicobareseDraft && (
        <div className="phrase-nicobarese-row">
          <div className="stack-xs">
            <span className="field-label">
              Nicobarese
              {nicobareseDraft
                ? ` (local model draft${nicobareseDraftMode ? ` · ${nicobareseDraftMode}` : ""})`
                : ""}
            </span>
            {nicobareseDraft ? (
              <>
              <p className="t-display-18" style={{ margin: 0 }}>
                {nicobareseDraft}
              </p>
              <button
                type="button"
                className="btn btn-xs btn-secondary"
                style={{ alignSelf: "flex-start" }}
                onClick={() =>
                  void speakNicobareseExperimental({
                    text: nicobareseDraft,
                    isOffline: typeof navigator !== "undefined" ? !navigator.onLine : false,
                  })
                }
                title="Experimental voice preview of the Nicobarese draft"
              >
                <Volume2 size={12} strokeWidth={1.5} aria-hidden="true" />
                Listen (experimental voice)
              </button>
              </>
            ) : (
              <span className="t-sans-12 muted">
                Not shown until a Nicobarese speaker and the Tribal Council approve it
              </span>
            )}
          </div>
          <span className="chip chip-pending">
            <Clock size={12} strokeWidth={1.5} aria-hidden="true" />
            {nicobareseDraft
              ? "Machine draft, not approved"
              : "Waiting for council approval"}
          </span>
        </div>
      )}
    </div>
  );
}
