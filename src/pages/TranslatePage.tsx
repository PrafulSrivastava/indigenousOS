import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeftRight,
  Maximize2,
  Mic,
  MicOff,
  RotateCcw,
  RotateCw,
  Send,
  Square,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import {
  CAR_DIACRITICS,
  suggestNicobareseWords,
  type ReverseSuggestion,
} from "../lib/dictionary/reverse";
import {
  translateTurn,
  type ConversationTurn,
} from "../lib/translator/conversation";
import type { TranslationDirection } from "../lib/model/types";
import {
  speakEnglish,
  speakNicobareseExperimental,
  stopAllSpeech,
} from "../lib/voice/gradium";
import { useSettings } from "../components/SettingsContext";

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

const STORAGE_KEY = "indigenous-os:translate-turns";

const EN_STARTERS = [
  "The child is vomiting",
  "Go to the church",
  "A tidal wave is coming",
  "Do not go to the sea",
];

const NCB_STARTERS = [
  "nyīö ku-vāv",
  "chuh mai",
  "kui chök",
  "tö-ki-rööng ma-hūṅvö",
];

export function TranslatePage() {
  const { isOffline } = useSettings();
  const [direction, setDirection] = useState<TranslationDirection>("en_to_ncb");
  const [draft, setDraft] = useState("");
  const [isTranslating, setIsTranslating] = useState(false);
  const [turns, setTurns] = useState<ConversationTurn[]>(() => {
    try {
      const stored = window.sessionStorage.getItem(STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored) as ConversationTurn[];
      }
    } catch {
      // sessionStorage unavailable
    }
    return [];
  });

  const [playingTurnId, setPlayingTurnId] = useState<string | null>(null);
  const [showLargeTurn, setShowLargeTurn] = useState<ConversationTurn | null>(null);
  const [isFlipped, setIsFlipped] = useState(false);

  // Speech Recognition (for English dictation)
  const speechCtor = useMemo(() => getSpeechRecognitionCtor(), []);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const turnsEndRef = useRef<HTMLDivElement | null>(null);
  const inputId = useId();

  // Persist turns in sessionStorage
  useEffect(() => {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(turns));
    } catch {
      // Ignore storage errors
    }
  }, [turns]);

  // Clean up speech synthesis & recognition on unmount
  useEffect(() => {
    return () => {
      stopAllSpeech();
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

  // Close large overlay on Escape
  useEffect(() => {
    if (!showLargeTurn) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowLargeTurn(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showLargeTurn]);

  // Suggestions for Nicobarese input (hide when user just finished a word with a space)
  const suggestions = useMemo(() => {
    if (direction !== "ncb_to_en" || !draft.trim() || /\s$/.test(draft)) return [];
    const parts = draft.trim().split(/\s+/);
    const lastWord = parts[parts.length - 1];
    return suggestNicobareseWords(lastWord, 6);
  }, [direction, draft]);

  const handleSwapDirection = () => {
    setDirection((prev) => (prev === "en_to_ncb" ? "ncb_to_en" : "en_to_ncb"));
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  const handleInsertDiacritic = (char: string) => {
    const el = textareaRef.current;
    if (!el) {
      setDraft((prev) => prev + char);
      return;
    }
    const start = el.selectionStart ?? draft.length;
    const end = el.selectionEnd ?? draft.length;
    const next = draft.slice(0, start) + char + draft.slice(end);
    setDraft(next);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + char.length, start + char.length);
    }, 0);
  };

  const handleInsertSuggestion = (s: ReverseSuggestion) => {
    const parts = draft.split(/\s+/);
    if (parts.length > 0 && parts[parts.length - 1].length > 0) {
      parts[parts.length - 1] = s.car;
      setDraft(parts.join(" ") + " ");
    } else {
      setDraft((prev) => (prev.trim() ? `${prev.trim()} ${s.car} ` : `${s.car} `));
    }
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  const handleToggleListening = () => {
    if (!speechCtor) {
      setSpeechError("Voice input is not supported in this browser.");
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    setSpeechError(null);
    try {
      const rec = new speechCtor();
      rec.lang = "en-IN";
      rec.continuous = false;
      rec.interimResults = false;

      rec.onresult = (ev) => {
        const lastResult = ev.results[ev.results.length - 1];
        if (lastResult && lastResult[0]) {
          const transcript = lastResult[0].transcript;
          setDraft((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };

      rec.onerror = (ev) => {
        setSpeechError(`Voice input error: ${ev.error}`);
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
    } catch (err) {
      setSpeechError(err instanceof Error ? err.message : "Could not start voice recognition.");
      setIsListening(false);
    }
  };

  const handleSubmit = async (textToSubmit?: string) => {
    const text = (textToSubmit ?? draft).trim();
    if (!text || isTranslating) return;

    setIsTranslating(true);
    try {
      const turn = await translateTurn(text, direction);
      setTurns((prev) => [...prev, turn]);
      setDraft("");
      // Scroll to bottom
      setTimeout(() => {
        turnsEndRef.current?.scrollIntoView({ behavior: "smooth" });
      }, 50);
    } finally {
      setIsTranslating(false);
    }
  };

  const handleClearTurns = () => {
    stopAllSpeech();
    setPlayingTurnId(null);
    setTurns([]);
    try {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const handleReplyInOtherLanguage = (turn: ConversationTurn) => {
    const nextDirection: TranslationDirection =
      turn.direction === "en_to_ncb" ? "ncb_to_en" : "en_to_ncb";
    setDirection(nextDirection);
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  const handleSpeak = async (turn: ConversationTurn) => {
    if (playingTurnId === turn.id) {
      stopAllSpeech();
      setPlayingTurnId(null);
      return;
    }

    stopAllSpeech();
    const textToSpeak = turn.primaryTranslation.trim();
    if (!textToSpeak) return;

    setPlayingTurnId(turn.id);

    if (turn.direction === "ncb_to_en") {
      // Target is English
      await speakEnglish({
        text: textToSpeak,
        isOffline,
        onEnd: () => setPlayingTurnId(null),
        onError: () => setPlayingTurnId(null),
      });
    } else {
      // Target is Nicobarese (experimental audio preview)
      await speakNicobareseExperimental({
        text: textToSpeak,
        isOffline,
        onEnd: () => setPlayingTurnId(null),
        onError: () => setPlayingTurnId(null),
      });
    }
  };

  const activeStarters = direction === "en_to_ncb" ? EN_STARTERS : NCB_STARTERS;

  return (
    <div className="split-layout">
      {/* Page Header */}
      <div className="page-header split-full" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="t-display-32 page-title">Translate (Two-Way)</h1>
          <p className="t-sans-14 page-subtitle">
            Back-and-forth English and Car Nicobarese communication, offline-first.
          </p>
        </div>
      </div>

      {/* Left Column: Composer */}
      <div className="stack-md translator-composer-pane">
        {/* Direction Switcher Bar */}
        <div
          className="translator-direction-bar"
          role="group"
          aria-label="Translation direction"
        >
          <button
            type="button"
            className={`btn ${direction === "en_to_ncb" ? "btn-primary" : "btn-tonal"} translator-dir-btn`}
            onClick={() => setDirection("en_to_ncb")}
            aria-pressed={direction === "en_to_ncb"}
          >
            English → Nicobarese
          </button>

          <button
            type="button"
            className="btn btn-tonal translator-swap-btn"
            onClick={handleSwapDirection}
            title="Swap translation direction"
            aria-label="Swap translation direction"
          >
            <ArrowLeftRight size={18} strokeWidth={2} aria-hidden="true" />
          </button>

          <button
            type="button"
            className={`btn ${direction === "ncb_to_en" ? "btn-primary" : "btn-tonal"} translator-dir-btn`}
            onClick={() => setDirection("ncb_to_en")}
            aria-pressed={direction === "ncb_to_en"}
          >
            Nicobarese → English
          </button>
        </div>

        {/* Text Input Form */}
        <form
          className="stack-sm"
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit();
          }}
        >
          <div className="row-between">
            <label htmlFor={inputId} className="field-label-plain">
              {direction === "en_to_ncb" ? "Speak or type in English" : "Type in Car Nicobarese (Pū)"}
            </label>
            {direction === "en_to_ncb" && speechCtor && (
              <button
                type="button"
                className={`btn btn-xs ${isListening ? "btn-primary" : "btn-tonal"}`}
                onClick={handleToggleListening}
                aria-label={isListening ? "Stop listening" : "Start voice dictation"}
                title={isListening ? "Stop listening" : "Speak English message"}
              >
                {isListening ? (
                  <>
                    <MicOff size={14} aria-hidden="true" />
                    <span>Listening…</span>
                  </>
                ) : (
                  <>
                    <Mic size={14} aria-hidden="true" />
                    <span>Mic</span>
                  </>
                )}
              </button>
            )}
          </div>

          {speechError && (
            <div className="keyword-warning" role="alert">
              <AlertCircle size={18} aria-hidden="true" />
              <span>{speechError}</span>
            </div>
          )}

          <textarea
            id={inputId}
            ref={textareaRef}
            className="textarea translator-textarea"
            rows={3}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            placeholder={
              direction === "en_to_ncb"
                ? "Type a sentence in English (e.g. 'The child is vomiting'). Press Enter to translate."
                : "Type Car Nicobarese (e.g. 'nyīö ku-vāv' or 'nyio kuvav'). Press Enter to translate."
            }
          />

          {/* Nicobarese Diacritic Bar */}
          {direction === "ncb_to_en" && (
            <div className="translator-diacritic-bar" aria-label="Nicobarese diacritics">
              <span className="t-sans-12 muted diacritic-label">Diacritics:</span>
              <div className="row-wrap" style={{ gap: "4px" }}>
                {CAR_DIACRITICS.map((char) => (
                  <button
                    key={char}
                    type="button"
                    className="btn btn-xs btn-tonal diacritic-btn"
                    onClick={() => handleInsertDiacritic(char)}
                    title={`Insert ${char}`}
                  >
                    {char}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Live Dictionary Suggestions */}
          {direction === "ncb_to_en" && suggestions.length > 0 && (
            <div className="translator-suggestions" aria-label="Dictionary suggestions">
              <span className="t-sans-12 muted">Suggestions:</span>
              <div className="row-wrap" style={{ gap: "6px" }}>
                {suggestions.map((s) => (
                  <button
                    key={s.car}
                    type="button"
                    className="demo-chip suggestion-chip"
                    onClick={() => handleInsertSuggestion(s)}
                    title={`${s.car} = ${s.english}`}
                  >
                    <strong>{s.car}</strong> <span className="muted">({s.english})</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quick Conversation Starters */}
          <div className="stack-xs" style={{ marginTop: "4px" }}>
            <span className="t-sans-12 muted">Quick phrases:</span>
            <div className="row-wrap" style={{ gap: "6px" }}>
              {activeStarters.map((starter) => (
                <button
                  key={starter}
                  type="button"
                  className="demo-chip"
                  onClick={() => {
                    setDraft(starter);
                    handleSubmit(starter);
                  }}
                >
                  {starter}
                </button>
              ))}
            </div>
          </div>

          <div style={{ marginTop: "8px" }}>
            <button
              type="submit"
              className="btn btn-primary btn-lg"
              style={{ width: "100%" }}
              disabled={!draft.trim() || isTranslating}
            >
              <Send size={18} strokeWidth={2} aria-hidden="true" />
              <span>{isTranslating ? "Translating…" : "Send & translate"}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Right Column: Two-Way Conversation Thread */}
      <div className="stack-md translator-thread-pane">
        <div className="row-between" style={{ alignItems: "center" }}>
          <h2 className="t-display-18" style={{ margin: 0 }}>
            Conversation {turns.length > 0 ? `(${turns.length})` : ""}
          </h2>
          {turns.length > 0 && (
            <button
              type="button"
              className="btn btn-xs btn-tonal"
              onClick={handleClearTurns}
              title="Clear all messages in this conversation"
            >
              <Trash2 size={14} aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}
        </div>

        <div className="translator-thread" role="log" aria-label="Conversation messages">
          {turns.length === 0 ? (
            <div className="empty-state translator-empty-thread">
              <p style={{ margin: 0, fontWeight: 500 }}>No messages yet.</p>
              <p className="t-sans-14 muted" style={{ margin: "6px 0 0" }}>
                Type an English or Car Nicobarese sentence to begin. Pass the device or take
                turns to converse back-and-forth.
              </p>
            </div>
          ) : (
            turns.map((turn) => {
              const isEnToNcb = turn.direction === "en_to_ncb";
              const isPlaying = playingTurnId === turn.id;

              return (
                <article
                  key={turn.id}
                  className={`translator-turn ${
                    isEnToNcb ? "translator-turn--en" : "translator-turn--ncb"
                  }`}
                  data-direction={turn.direction}
                >
                  {/* Turn Header */}
                  <div className="translator-turn-header">
                    <span className="translator-turn-direction">
                      {isEnToNcb ? "English → Nicobarese" : "Nicobarese → English"}
                    </span>
                    <time className="t-sans-12 muted">
                      {new Date(turn.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </time>
                  </div>

                  {/* Original Input Text */}
                  <div className="translator-turn-source">
                    <span className="muted t-sans-12">Original:</span>
                    <p className="translator-source-text">{turn.sourceText}</p>
                  </div>

                  {/* Translation Box */}
                  <div className={`translator-turn-target ${isEnToNcb ? "translator-turn-target--ncb" : ""}`}>
                    <div className="row-between" style={{ alignItems: "baseline", marginBottom: "4px" }}>
                      <span className="translator-target-label">
                        {isEnToNcb ? "Nicobarese (Pū):" : "English:"}
                      </span>
                      {isEnToNcb && (
                        <span className="keyword-status">
                          Dictionary words · not checked by a speaker
                        </span>
                      )}
                      {!isEnToNcb && turn.mode === "local" && (
                        <span className="keyword-status">Local model</span>
                      )}
                    </div>

                    <div
                      className="translator-primary-translation"
                      lang={isEnToNcb ? "caq" : "en"}
                    >
                      {turn.primaryTranslation || <em className="muted">(No dictionary words found)</em>}
                    </div>

                    {/* Word-by-word Breakdown */}
                    {turn.wordPairs.length > 0 && (
                      <div className="translator-word-pairs">
                        <span className="t-sans-12 muted" style={{ display: "block", marginBottom: "4px" }}>
                          Word-by-word dictionary match:
                        </span>
                        <div className="row-wrap" style={{ gap: "6px" }}>
                          {turn.wordPairs.map((pair, idx) => (
                            <span key={`${pair.source}-${idx}`} className="translator-word-chip">
                              <strong>{pair.source}</strong> = {pair.target}
                              {pair.note && <span className="muted"> {pair.note}</span>}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Negation Warning Callout */}
                    {turn.negated && (
                      <div className="keyword-warning" role="alert" style={{ marginTop: "8px" }}>
                        <AlertCircle size={18} aria-hidden="true" />
                        <span>
                          <strong>No word for &quot;not&quot;</strong> in the Car Nicobarese dictionary. The negative
                          meaning cannot be conveyed safely in Nicobarese words alone.
                        </span>
                      </div>
                    )}

                    {/* Missing Words Notice */}
                    {turn.missing.length > 0 && (
                      <div className="translator-missing-note" role="status" style={{ marginTop: "8px" }}>
                        <AlertCircle size={16} aria-hidden="true" />
                        <span>
                          Words not in dictionary: {turn.missing.map((w) => `"${w}"`).join(", ")}.
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Action Toolbar */}
                  <div className="translator-turn-actions">
                    <button
                      type="button"
                      className="btn btn-xs btn-tonal"
                      onClick={() => handleReplyInOtherLanguage(turn)}
                      title="Switch direction and reply"
                    >
                      <RotateCcw size={14} aria-hidden="true" />
                      <span>Reply in {isEnToNcb ? "Nicobarese" : "English"}</span>
                    </button>

                    {turn.primaryTranslation && (
                      <button
                        type="button"
                        className={`btn btn-xs ${isPlaying ? "btn-primary" : "btn-tonal"}`}
                        onClick={() => handleSpeak(turn)}
                        title={isPlaying ? "Stop audio" : isEnToNcb ? "Preview audio (experimental)" : "Speak English"}
                      >
                        {isPlaying ? (
                          <>
                            <Square size={14} aria-hidden="true" />
                            <span>Stop</span>
                          </>
                        ) : (
                          <>
                            <Volume2 size={14} aria-hidden="true" />
                            <span>{isEnToNcb ? "Audio preview" : "Speak"}</span>
                          </>
                        )}
                      </button>
                    )}

                    {turn.primaryTranslation && (
                      <button
                        type="button"
                        className="btn btn-xs btn-tonal"
                        onClick={() => {
                          setShowLargeTurn(turn);
                          setIsFlipped(false);
                        }}
                        title="Show large text on full screen to the other person"
                      >
                        <Maximize2 size={14} aria-hidden="true" />
                        <span>Show large</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })
          )}
          <div ref={turnsEndRef} />
        </div>
      </div>

      {/* Show Large Overlay Modal */}
      {showLargeTurn && (
        <div
          className="translator-show-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Large translation display"
          onClick={() => setShowLargeTurn(null)}
        >
          <div
            className={`translator-show-card ${isFlipped ? "translator-show-flipped" : ""}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="row-between translator-show-header">
              <span className="t-sans-14 muted">
                {showLargeTurn.direction === "en_to_ncb"
                  ? "Showing Nicobarese (Pū)"
                  : "Showing English"}
              </span>

              <div className="row" style={{ gap: "8px" }}>
                <button
                  type="button"
                  className={`btn btn-sm ${isFlipped ? "btn-primary" : "btn-tonal"}`}
                  onClick={() => setIsFlipped((prev) => !prev)}
                  title="Flip 180° for the person sitting across from you"
                >
                  <RotateCw size={16} aria-hidden="true" />
                  <span>{isFlipped ? "Flipped 180°" : "Flip 180°"}</span>
                </button>

                <button
                  type="button"
                  className="btn btn-sm btn-tonal"
                  onClick={() => setShowLargeTurn(null)}
                  aria-label="Close large view"
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="translator-show-body">
              <div className="t-sans-14 muted" style={{ marginBottom: "12px" }}>
                {showLargeTurn.sourceText}
              </div>

              <div
                className="translator-show-text"
                lang={showLargeTurn.direction === "en_to_ncb" ? "caq" : "en"}
              >
                {showLargeTurn.primaryTranslation || "(No dictionary words found)"}
              </div>

              {showLargeTurn.direction === "en_to_ncb" && (
                <div style={{ marginTop: "16px" }}>
                  <span className="keyword-status">
                    Dictionary words · not checked by a speaker
                  </span>
                </div>
              )}

              {showLargeTurn.negated && (
                <div className="keyword-warning" role="alert" style={{ marginTop: "16px" }}>
                  <AlertCircle size={18} aria-hidden="true" />
                  <span>No word for &quot;not&quot; in dictionary.</span>
                </div>
              )}
            </div>

            <div className="row-between translator-show-footer">
              <button
                type="button"
                className="btn btn-tonal btn-sm"
                onClick={() => handleSpeak(showLargeTurn)}
              >
                <Volume2 size={16} aria-hidden="true" />
                <span>
                  {showLargeTurn.direction === "en_to_ncb" ? "Preview audio" : "Speak aloud"}
                </span>
              </button>

              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setShowLargeTurn(null)}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer Attribution */}
      <footer className="split-full" style={{ marginTop: "16px" }}>
        <p className="t-sans-12 muted" style={{ margin: 0 }}>
          Source: V. R. Rajasingh, Nicobarese-Hindi-English Dictionary (2019) (529 Car Pū
          entries) supplemented by community study deck. Machine-parsed and pending speaker
          verification. Two-way offline translator.
        </p>
      </footer>
    </div>
  );
}
