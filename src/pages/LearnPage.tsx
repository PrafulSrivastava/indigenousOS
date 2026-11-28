import { useEffect, useMemo, useState } from "react";
import {
  Award,
  BookOpen,
  BrainCircuit,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Info,
  Layers,
  PlusCircle,
  RotateCcw,
  Sparkles,
  Trash2,
  Volume2,
  XCircle,
} from "lucide-react";
import {
  deleteCustomStudyCard,
  listCustomStudyCards,
  listLearningProgress,
  saveCustomStudyCard,
  saveLearningProgress,
} from "../lib/db";
import { getTranslatorClient } from "../lib/model/client";
import { PHRASE_BANK } from "../lib/model/phrase-bank";
import type {
  CustomStudyCard,
  LearningProgressRecord,
  LearningStatus,
  PhraseEntry,
} from "../lib/model/types";
import {
  buildQuizQuestions,
  computeLearningStats,
  LESSON_TOPICS,
  type QuizQuestion,
} from "../lib/learn/helpers";

const TOPIC_KEYS = ["all", "health", "hazard", "legal_welfare", "other"] as const;
type TopicKey = (typeof TOPIC_KEYS)[number];

const STARTER_CHIPS = [
  "Hello, how are you?",
  "Where is the health clinic?",
  "Thank you for your help",
];

function makeCardId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `card_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function playSpeech(text: string, lang: "en-IN" | "hi-IN") {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang;
      window.speechSynthesis.speak(utterance);
    } catch {
      // SpeechSynthesis may be blocked or unavailable offline in some environments
    }
  }
}

export function LearnPage() {
  const [activeTab, setActiveTab] = useState<"flashcards" | "quiz" | "sandbox">(
    "flashcards"
  );
  const [progressRecords, setProgressRecords] = useState<LearningProgressRecord[]>(
    []
  );
  const [customCards, setCustomCards] = useState<CustomStudyCard[]>([]);

  // Flashcards state
  const [selectedTopic, setSelectedTopic] = useState<TopicKey>("all");
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [generatingDraft, setGeneratingDraft] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);

  // Quiz state
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizStreak, setQuizStreak] = useState(0);
  const [quizAnswered, setQuizAnswered] = useState(false);

  // Sandbox state
  const [sandboxInput, setSandboxInput] = useState("");
  const [sandboxResult, setSandboxResult] = useState<{
    english: string;
    nicobareseDraft: string;
    mode: "mock" | "local";
  } | null>(null);
  const [sandboxTranslating, setSandboxTranslating] = useState(false);
  const [sandboxError, setSandboxError] = useState<string | null>(null);
  const [sandboxNotes, setSandboxNotes] = useState("");
  const [saveSuccessNotice, setSaveSuccessNotice] = useState<string | null>(null);

  // Load from DB
  useEffect(() => {
    async function loadData() {
      try {
        const [progress, cards] = await Promise.all([
          listLearningProgress(),
          listCustomStudyCards(),
        ]);
        setProgressRecords(progress);
        setCustomCards(cards);
      } catch (err) {
        console.error("Failed to load learning data from IndexedDB", err);
      }
    }
    void loadData();
  }, []);

  // Initialize quiz questions & cancel speech on unmount
  useEffect(() => {
    setQuizQuestions(buildQuizQuestions(PHRASE_BANK));
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  // Compute stats
  const stats = useMemo(() => {
    return computeLearningStats(PHRASE_BANK, progressRecords);
  }, [progressRecords]);

  // Filter phrases for flashcards
  const filteredPhrases = useMemo(() => {
    if (selectedTopic === "all") return PHRASE_BANK;
    return PHRASE_BANK.filter((p) => p.domain === selectedTopic);
  }, [selectedTopic]);

  // Keep card index valid when topic changes
  useEffect(() => {
    setCardIndex(0);
    setIsFlipped(false);
  }, [selectedTopic]);

  const currentPhrase: PhraseEntry | undefined = filteredPhrases[cardIndex];

  const currentProgress = useMemo(() => {
    if (!currentPhrase) return undefined;
    return progressRecords.find((r) => r.phraseId === currentPhrase.id);
  }, [currentPhrase, progressRecords]);

  // Flashcards actions
  async function handleMarkStatus(newStatus: LearningStatus) {
    if (!currentPhrase) return;
    const existing = progressRecords.find((r) => r.phraseId === currentPhrase.id);
    const updated: LearningProgressRecord = {
      phraseId: currentPhrase.id,
      status: newStatus,
      correctCount: existing?.correctCount ?? (newStatus === "mastered" ? 1 : 0),
      attempts: (existing?.attempts ?? 0) + 1,
      lastReviewedAt: new Date().toISOString(),
      aiDraft: existing?.aiDraft,
    };

    try {
      await saveLearningProgress(updated);
      setProgressRecords((prev) => [
        ...prev.filter((r) => r.phraseId !== currentPhrase.id),
        updated,
      ]);
    } catch (err) {
      console.error("Failed to save learning progress", err);
    }
  }

  async function handleGenerateAiDraft() {
    if (!currentPhrase) return;
    setGeneratingDraft(true);
    setDraftError(null);
    try {
      const client = getTranslatorClient();
      const result = await client.translate(
        currentPhrase.english_gloss,
        "en_to_ncb"
      );
      const existing = progressRecords.find((r) => r.phraseId === currentPhrase.id);
      const updated: LearningProgressRecord = {
        phraseId: currentPhrase.id,
        status: existing?.status ?? "learning",
        correctCount: existing?.correctCount ?? 0,
        attempts: existing?.attempts ?? 0,
        lastReviewedAt: new Date().toISOString(),
        aiDraft: result.translatedText,
      };

      await saveLearningProgress(updated);
      setProgressRecords((prev) => [
        ...prev.filter((r) => r.phraseId !== currentPhrase.id),
        updated,
      ]);
    } catch (err) {
      setDraftError(
        err instanceof Error
          ? err.message
          : "Could not generate AI study draft. Check local translator server."
      );
    } finally {
      setGeneratingDraft(false);
    }
  }

  // Quiz actions
  const currentQuestion = quizQuestions[quizIndex];

  async function handleSelectOption(optionId: string) {
    if (quizAnswered || !currentQuestion) return;
    setSelectedOptionId(optionId);
    setQuizAnswered(true);

    const isCorrect = optionId === currentQuestion.correctPhraseId;
    if (isCorrect) {
      setQuizScore((prev) => prev + 1);
      setQuizStreak((prev) => prev + 1);
    } else {
      setQuizStreak(0);
    }

    // Persist attempt to learning progress
    const existing = progressRecords.find(
      (r) => r.phraseId === currentQuestion.correctPhraseId
    );
    const newCorrect = (existing?.correctCount ?? 0) + (isCorrect ? 1 : 0);
    const newAttempts = (existing?.attempts ?? 0) + 1;
    const newStatus: LearningStatus =
      newCorrect >= 2 ? "mastered" : newCorrect >= 1 ? "learning" : existing?.status ?? "learning";

    const updated: LearningProgressRecord = {
      phraseId: currentQuestion.correctPhraseId,
      status: newStatus,
      correctCount: newCorrect,
      attempts: newAttempts,
      lastReviewedAt: new Date().toISOString(),
      aiDraft: existing?.aiDraft,
    };

    try {
      await saveLearningProgress(updated);
      setProgressRecords((prev) => [
        ...prev.filter((r) => r.phraseId !== currentQuestion.correctPhraseId),
        updated,
      ]);
    } catch (err) {
      console.error("Failed to update quiz progress in DB", err);
    }
  }

  function handleNextQuizQuestion() {
    if (quizIndex < quizQuestions.length - 1) {
      setQuizIndex((prev) => prev + 1);
      setSelectedOptionId(null);
      setQuizAnswered(false);
    }
  }

  function handleRestartQuiz() {
    setQuizQuestions(buildQuizQuestions(PHRASE_BANK));
    setQuizIndex(0);
    setSelectedOptionId(null);
    setQuizScore(0);
    setQuizStreak(0);
    setQuizAnswered(false);
  }

  // Sandbox actions
  async function handleTranslateSandbox() {
    if (!sandboxInput.trim()) return;
    setSandboxTranslating(true);
    setSandboxError(null);
    setSaveSuccessNotice(null);
    try {
      const client = getTranslatorClient();
      const res = await client.translate(sandboxInput.trim(), "en_to_ncb");
      setSandboxResult({
        english: res.sourceText,
        nicobareseDraft: res.translatedText,
        mode: res.mode,
      });
    } catch (err) {
      setSandboxError(
        err instanceof Error
          ? err.message
          : "Translation failed. Check local translator server."
      );
    } finally {
      setSandboxTranslating(false);
    }
  }

  async function handleSaveCustomCard() {
    if (!sandboxResult) return;
    const newCard: CustomStudyCard = {
      id: makeCardId(),
      createdAt: new Date().toISOString(),
      english: sandboxResult.english,
      nicobareseDraft: sandboxResult.nicobareseDraft,
      mode: sandboxResult.mode,
      notes: sandboxNotes.trim(),
    };

    try {
      await saveCustomStudyCard(newCard);
      setCustomCards((prev) => [newCard, ...prev]);
      setSandboxNotes("");
      setSaveSuccessNotice("Saved to your study deck!");
      setTimeout(() => setSaveSuccessNotice(null), 3500);
    } catch (err) {
      console.error("Failed to save custom card", err);
    }
  }

  async function handleDeleteCustomCard(id: string) {
    try {
      await deleteCustomStudyCard(id);
      setCustomCards((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      console.error("Failed to delete custom card", err);
    }
  }

  return (
    <div className="stack-lg" style={{ maxWidth: "64rem", margin: "0 auto", padding: "1.5rem" }}>
      {/* Header section */}
      <div className="stack-md">
        <div className="row-between">
          <div>
            <div className="row-wrap" style={{ gap: "8px", marginBottom: "4px" }}>
              <span className="brand-icon" style={{ width: "1.5rem", height: "1.5rem" }} aria-hidden="true">
                <GraduationCap size={14} strokeWidth={1.5} />
              </span>
              <h1 className="t-display-24" style={{ margin: 0 }}>
                Learn Nicobarese
              </h1>
            </div>
            <p className="t-sans-14 muted" style={{ margin: 0 }}>
              Practical field study deck for volunteers, doctors, and outreach staff.
            </p>
          </div>

          <div className="row-wrap" style={{ gap: "6px" }}>
            <span className="chip chip-neutral">
              <BookOpen size={12} strokeWidth={1.5} aria-hidden="true" />
              {stats.total} Seed Phrases
            </span>
            <span className="chip chip-low">
              <Award size={12} strokeWidth={1.5} aria-hidden="true" />
              {stats.percentMastered}% Mastered
            </span>
          </div>
        </div>

        {/* Clear Honesty Banner */}
        <div
          className="card-subtle"
          style={{
            borderLeft: "4px solid var(--status-warn-text)",
            display: "flex",
            alignItems: "flex-start",
            gap: "12px",
            padding: "12px 16px",
          }}
          role="note"
        >
          <Info
            size={18}
            strokeWidth={1.5}
            style={{ color: "var(--status-warn-text)", flexShrink: 0, marginTop: "2px" }}
            aria-hidden="true"
          />
          <div className="t-sans-14">
            <strong>Offline study companion.</strong> Verified Nicobarese phrases are approved by the
            Tribal Council; local AI translations are study drafts pending council verification.
          </div>
        </div>

        {/* KPI Strip */}
        <div className="kpi-grid">
          <div className="kpi-card">
            <span className="t-mono-12uc muted">Mastered Phrases</span>
            <div className="row-between">
              <span className="t-mono-32" style={{ color: "var(--status-low-text)" }}>
                {stats.mastered}
                <span className="t-sans-14 muted" style={{ marginLeft: "4px" }}>
                  / {stats.total}
                </span>
              </span>
              <CheckCircle2 size={24} strokeWidth={1.5} style={{ color: "var(--status-low-text)" }} />
            </div>
            <div className="stat-bar-track" style={{ height: "4px", backgroundColor: "var(--divider)", borderRadius: "2px", overflow: "hidden" }}>
              <div
                style={{
                  height: "100%",
                  width: `${stats.percentMastered}%`,
                  backgroundColor: "var(--chart-2)",
                  transition: "width 300ms ease",
                }}
              />
            </div>
          </div>

          <div className="kpi-card">
            <span className="t-mono-12uc muted">In Progress</span>
            <div className="row-between">
              <span className="t-mono-32" style={{ color: "var(--status-warn-text)" }}>
                {stats.learning}
              </span>
              <Layers size={24} strokeWidth={1.5} style={{ color: "var(--status-warn-text)" }} />
            </div>
            <span className="t-sans-12 muted">Practiced in quiz or flashcards</span>
          </div>

          <div className="kpi-card">
            <span className="t-mono-12uc muted">Unreviewed</span>
            <div className="row-between">
              <span className="t-mono-32">
                {Math.max(0, stats.total - stats.mastered - stats.learning)}
              </span>
              <BookOpen size={24} strokeWidth={1.5} className="muted" />
            </div>
            <span className="t-sans-12 muted">Awaiting first review session</span>
          </div>

          <div className="kpi-card">
            <span className="t-mono-12uc muted">Saved Custom Cards</span>
            <div className="row-between">
              <span className="t-mono-32">
                {customCards.length}
              </span>
              <PlusCircle size={24} strokeWidth={1.5} className="muted" />
            </div>
            <span className="t-sans-12 muted">Generated via Phrase Sandbox</span>
          </div>
        </div>
      </div>

      {/* Mode navigation tabs */}
      <div className="row-wrap" style={{ gap: "8px", borderBottom: "1px solid var(--divider)", paddingBottom: "12px" }}>
        <button
          type="button"
          className={`tab ${activeTab === "flashcards" ? "tab-selected" : "tab-default"}`}
          onClick={() => setActiveTab("flashcards")}
        >
          <Layers size={14} strokeWidth={1.5} aria-hidden="true" />
          <span>Flashcards</span>
        </button>

        <button
          type="button"
          className={`tab ${activeTab === "quiz" ? "tab-selected" : "tab-default"}`}
          onClick={() => setActiveTab("quiz")}
        >
          <BrainCircuit size={14} strokeWidth={1.5} aria-hidden="true" />
          <span>Quick Quiz</span>
        </button>

        <button
          type="button"
          className={`tab ${activeTab === "sandbox" ? "tab-selected" : "tab-default"}`}
          onClick={() => setActiveTab("sandbox")}
        >
          <Sparkles size={14} strokeWidth={1.5} aria-hidden="true" />
          <span>Phrase Sandbox</span>
        </button>
      </div>

      {/* TAB 1: FLASHCARDS */}
      {activeTab === "flashcards" && (
        <div className="stack-md">
          {/* Topic filter pills */}
          <div className="row-between">
            <div className="row-wrap" style={{ gap: "6px" }}>
              {TOPIC_KEYS.map((key) => {
                const topic = LESSON_TOPICS[key];
                const isSelected = selectedTopic === key;
                return (
                  <button
                    key={key}
                    type="button"
                    className={`btn btn-xs ${isSelected ? "btn-highlight" : "btn-secondary"}`}
                    onClick={() => setSelectedTopic(key)}
                  >
                    {topic.label}
                  </button>
                );
              })}
            </div>

            <span className="t-mono-12uc muted">
              Card {filteredPhrases.length > 0 ? cardIndex + 1 : 0} of {filteredPhrases.length}
            </span>
          </div>

          {/* Cultural / Usage Tip */}
          <div
            className="card-subtle"
            style={{
              padding: "10px 14px",
              display: "flex",
              alignItems: "center",
              gap: "10px",
              backgroundColor: "var(--background-secondary)",
            }}
          >
            <Sparkles size={14} strokeWidth={1.5} style={{ color: "var(--primary)", flexShrink: 0 }} />
            <span className="t-sans-12 muted">
              <strong>Context tip:</strong> {LESSON_TOPICS[selectedTopic].tip}
            </span>
          </div>

          {filteredPhrases.length === 0 ? (
            <div className="card-white" style={{ textAlign: "center", padding: "48px 16px" }}>
              <p className="t-sans-14 muted">No phrases in this category.</p>
            </div>
          ) : currentPhrase ? (
            <div className="stack-md">
              {/* Interactive Flashcard */}
              <div
                className="card-white"
                style={{
                  minHeight: "260px",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  position: "relative",
                  transition: "all 200ms ease",
                  border: isFlipped ? "1px solid var(--primary)" : "1px solid var(--ds-hairline)",
                  cursor: "pointer",
                }}
                onClick={() => setIsFlipped((prev) => !prev)}
                role="region"
                aria-label="Flashcard"
              >
                {/* Card Header */}
                <div className="row-between" onClick={(e) => e.stopPropagation()}>
                  <div className="row-wrap" style={{ gap: "6px" }}>
                    <span className="chip chip-neutral" style={{ fontSize: "11px" }}>
                      {currentPhrase.domain.replace("_", " ").toUpperCase()}
                    </span>
                    {currentProgress?.status === "mastered" && (
                      <span className="chip chip-low" style={{ fontSize: "11px" }}>
                        <CheckCircle2 size={10} strokeWidth={1.5} /> Mastered
                      </span>
                    )}
                    {currentProgress?.status === "learning" && (
                      <span className="chip chip-warn" style={{ fontSize: "11px" }}>
                        Learning
                      </span>
                    )}
                    {(!currentProgress || currentProgress.status === "new") && (
                      <span className="chip chip-neutral" style={{ fontSize: "11px" }}>
                        New
                      </span>
                    )}
                  </div>

                  <span className="t-mono-12uc muted" style={{ fontSize: "10px" }}>
                    Click card to flip ({isFlipped ? "Showing Back" : "Showing Front"})
                  </span>
                </div>

                {/* Card Body */}
                <div style={{ padding: "24px 0", textAlign: "center" }}>
                  {!isFlipped ? (
                    /* Front: English */
                    <div className="stack-sm">
                      <span className="t-mono-12uc muted">English Meaning</span>
                      <p className="t-display-20" style={{ margin: "8px 0" }}>
                        "{currentPhrase.english_gloss}"
                      </p>
                      <div className="row-wrap" style={{ justifyContent: "center", marginTop: "8px" }} onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className="btn btn-xs btn-secondary"
                          onClick={() => playSpeech(currentPhrase.english_gloss, "en-IN")}
                          title="Listen to English gloss (en-IN)"
                        >
                          <Volume2 size={12} strokeWidth={1.5} />
                          Listen (en-IN)
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* Back: Hindi Gloss + Nicobarese Slot */
                    <div className="stack-md">
                      <div className="stack-sm">
                        <span className="t-mono-12uc muted">Hindi Gloss</span>
                        <p className="t-display-18" style={{ margin: "4px 0", color: "var(--foreground)" }}>
                          {currentPhrase.hindi}
                        </p>
                        <div className="row-wrap" style={{ justifyContent: "center" }} onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            className="btn btn-xs btn-secondary"
                            onClick={() => playSpeech(currentPhrase.hindi, "hi-IN")}
                            title="Listen to Hindi gloss (hi-IN)"
                          >
                            <Volume2 size={12} strokeWidth={1.5} />
                            Listen (hi-IN)
                          </button>
                        </div>
                      </div>

                      {/* Nicobarese Slot */}
                      <div
                        style={{
                          marginTop: "16px",
                          padding: "16px",
                          borderRadius: "var(--radius-md)",
                          backgroundColor: "var(--background-secondary)",
                          border: "1px dashed var(--divider)",
                        }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="row-between" style={{ marginBottom: "8px" }}>
                          <span className="t-mono-12uc muted">Nicobarese Phrasing</span>
                          <span
                            className="chip chip-warn"
                            style={{ fontSize: "10px", height: "auto", padding: "2px 6px" }}
                          >
                            AI study draft — pending council verification
                          </span>
                        </div>

                        {currentProgress?.aiDraft ? (
                          <div className="stack-xs" style={{ textAlign: "left" }}>
                            <p className="t-display-16" style={{ fontWeight: 500, margin: "4px 0" }}>
                              {currentProgress.aiDraft}
                            </p>
                            <span className="t-sans-12 muted">
                              Generated via local offline translator client. Always confirm with island elders before clinical or official use.
                            </span>
                          </div>
                        ) : (
                          <div className="stack-sm" style={{ textAlign: "center", padding: "8px 0" }}>
                            <span className="t-sans-14 muted">
                              Static phrase pending tribal council verification.
                            </span>
                            <div>
                              <button
                                type="button"
                                className="btn btn-sm btn-highlight"
                                onClick={handleGenerateAiDraft}
                                disabled={generatingDraft}
                              >
                                <Sparkles size={14} strokeWidth={1.5} />
                                {generatingDraft ? "Translating locally..." : "Generate AI study draft"}
                              </button>
                            </div>
                            {draftError && (
                              <span
                                role="alert"
                                className="t-sans-12"
                                style={{ color: "var(--status-critical-text)" }}
                              >
                                {draftError}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Card Footer Controls */}
                <div
                  className="row-between"
                  style={{ borderTop: "1px solid var(--divider)", paddingTop: "12px" }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="row-wrap" style={{ gap: "6px" }}>
                    <button
                      type="button"
                      className="btn btn-xs btn-secondary"
                      onClick={() => handleMarkStatus("learning")}
                      title="Keep practicing this phrase"
                    >
                      Still learning
                    </button>
                    <button
                      type="button"
                      className="btn btn-xs btn-primary"
                      onClick={() => handleMarkStatus("mastered")}
                      title="Mark phrase as mastered"
                    >
                      <CheckCircle2 size={12} strokeWidth={1.5} />
                      Mark mastered
                    </button>
                  </div>

                  <div className="row-wrap" style={{ gap: "6px" }}>
                    <button
                      type="button"
                      className="btn btn-xs btn-secondary"
                      onClick={() => {
                        setCardIndex((prev) => Math.max(0, prev - 1));
                        setIsFlipped(false);
                      }}
                      disabled={cardIndex === 0}
                      aria-label="Previous card"
                    >
                      <ChevronLeft size={14} strokeWidth={1.5} />
                      Prev
                    </button>
                    <button
                      type="button"
                      className="btn btn-xs btn-secondary"
                      onClick={() => {
                        setCardIndex((prev) =>
                          Math.min(filteredPhrases.length - 1, prev + 1)
                        );
                        setIsFlipped(false);
                      }}
                      disabled={cardIndex >= filteredPhrases.length - 1}
                      aria-label="Next card"
                    >
                      Next
                      <ChevronRight size={14} strokeWidth={1.5} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* TAB 2: QUICK QUIZ */}
      {activeTab === "quiz" && (
        <div className="stack-md">
          {quizQuestions.length > 0 && currentQuestion ? (
            <div className="stack-md">
              {/* Quiz Header & Score Bar */}
              <div className="row-between">
                <div>
                  <span className="t-mono-12uc muted">
                    Question {quizIndex + 1} of {quizQuestions.length}
                  </span>
                  <div className="row-wrap" style={{ gap: "8px", marginTop: "4px" }}>
                    <span className="chip chip-neutral">
                      Score: {quizScore} / {quizQuestions.length}
                    </span>
                    {quizStreak > 1 && (
                      <span className="chip chip-low">
                        🔥 Streak: {quizStreak}
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  className="btn btn-xs btn-secondary"
                  onClick={handleRestartQuiz}
                >
                  <RotateCcw size={12} strokeWidth={1.5} />
                  Restart Quiz
                </button>
              </div>

              {/* Question Card */}
              <div className="card-white stack-md" style={{ padding: "24px" }}>
                <div className="stack-sm">
                  <div className="row-between">
                    <span className="t-mono-12uc muted">
                      Domain: {currentQuestion.correctDomain.toUpperCase()}
                    </span>
                    <span className="chip chip-neutral" style={{ fontSize: "11px" }}>
                      Select the matching English meaning
                    </span>
                  </div>

                  {/* Hindi Prompt */}
                  <div
                    style={{
                      padding: "16px",
                      borderRadius: "var(--radius-md)",
                      backgroundColor: "var(--background-secondary)",
                      border: "1px solid var(--divider)",
                    }}
                  >
                    <span className="t-mono-12uc muted">Hindi Prompt</span>
                    <p className="t-display-18" style={{ margin: "6px 0 0 0" }}>
                      {currentQuestion.promptHindi}
                    </p>
                  </div>
                </div>

                {/* Multiple Choice Options */}
                <div className="stack-sm" style={{ marginTop: "8px" }}>
                  <span className="t-mono-12uc muted">Options:</span>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "8px" }}>
                    {currentQuestion.options.map((opt, i) => {
                      const isSelected = selectedOptionId === opt.phraseId;
                      const isCorrect = opt.phraseId === currentQuestion.correctPhraseId;

                      let btnStyle: React.CSSProperties = {
                        justifyContent: "flex-start",
                        textAlign: "left",
                        height: "auto",
                        whiteSpace: "normal",
                        textTransform: "none",
                        fontFamily: "var(--font-sans)",
                        padding: "12px 16px",
                        borderRadius: "var(--radius-md)",
                        border: "1px solid var(--divider)",
                        display: "flex",
                        alignItems: "center",
                        gap: "12px",
                      };

                      if (quizAnswered) {
                        if (isCorrect) {
                          btnStyle = {
                            ...btnStyle,
                            backgroundColor: "var(--status-low-bg)",
                            borderColor: "var(--status-low-border)",
                            color: "var(--status-low-text)",
                            fontWeight: 500,
                          };
                        } else if (isSelected) {
                          btnStyle = {
                            ...btnStyle,
                            backgroundColor: "var(--status-critical-bg)",
                            borderColor: "var(--status-critical-border)",
                            color: "var(--status-critical-text)",
                          };
                        }
                      }

                      return (
                        <button
                          key={opt.phraseId}
                          type="button"
                          className="btn btn-secondary"
                          style={btnStyle}
                          onClick={() => handleSelectOption(opt.phraseId)}
                          disabled={quizAnswered}
                        >
                          <span
                            className="t-mono-12uc"
                            style={{
                              width: "20px",
                              height: "20px",
                              borderRadius: "50%",
                              border: "1px solid currentColor",
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexShrink: 0,
                            }}
                          >
                            {String.fromCharCode(65 + i)}
                          </span>
                          <span className="t-sans-14" style={{ flex: 1 }}>
                            {opt.label}
                          </span>

                          {quizAnswered && isCorrect && (
                            <CheckCircle2 size={16} strokeWidth={1.5} style={{ color: "var(--status-low-text)" }} />
                          )}
                          {quizAnswered && isSelected && !isCorrect && (
                            <XCircle size={16} strokeWidth={1.5} style={{ color: "var(--status-critical-text)" }} />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Feedback and Next */}
                {quizAnswered && (
                  <div
                    className="row-between"
                    style={{
                      marginTop: "16px",
                      paddingTop: "16px",
                      borderTop: "1px solid var(--divider)",
                    }}
                  >
                    <div>
                      {selectedOptionId === currentQuestion.correctPhraseId ? (
                        <span className="t-sans-14" style={{ color: "var(--status-low-text)", fontWeight: 500 }}>
                          ✓ Correct! Nicely done.
                        </span>
                      ) : (
                        <span className="t-sans-14" style={{ color: "var(--status-critical-text)", fontWeight: 500 }}>
                          ✗ Incorrect. Correct answer: "{currentQuestion.promptEnglish}"
                        </span>
                      )}
                    </div>

                    {quizIndex < quizQuestions.length - 1 ? (
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={handleNextQuizQuestion}
                      >
                        Next Question
                        <ChevronRight size={14} strokeWidth={1.5} />
                      </button>
                    ) : (
                      <div className="row-wrap" style={{ gap: "8px" }}>
                        <span className="t-sans-14 muted">Quiz completed!</span>
                        <button
                          type="button"
                          className="btn btn-sm btn-highlight"
                          onClick={handleRestartQuiz}
                        >
                          <RotateCcw size={14} strokeWidth={1.5} />
                          Practice Again
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="card-white" style={{ textAlign: "center", padding: "48px 16px" }}>
              <p className="t-sans-14 muted">No quiz questions available.</p>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PHRASE SANDBOX */}
      {activeTab === "sandbox" && (
        <div className="stack-md">
          {/* Explanation Header */}
          <div className="card-subtle stack-sm">
            <span className="t-mono-12uc muted">Interactive Study Sandbox</span>
            <p className="t-sans-14" style={{ margin: 0 }}>
              Type any clinical or field phrase in English to generate a study draft via the offline model.
              Drafts can be saved to your custom study deck for review in the field.
            </p>
          </div>

          {/* Input Box & Starters */}
          <div className="card-white stack-md">
            <div className="stack-xs">
              <label htmlFor="sandbox-phrase-input" className="field-label">
                English Phrase
              </label>
              <textarea
                id="sandbox-phrase-input"
                className="input"
                style={{
                  minHeight: "80px",
                  padding: "10px",
                  borderRadius: "var(--radius-md)",
                  border: "1px solid var(--divider)",
                  fontFamily: "inherit",
                }}
                placeholder="Type an everyday English phrase..."
                value={sandboxInput}
                onChange={(e) => setSandboxInput(e.target.value)}
              />
            </div>

            {/* Quick Starter Chips */}
            <div className="stack-xs">
              <span className="t-mono-12uc muted">Quick Starters:</span>
              <div className="row-wrap" style={{ gap: "6px" }}>
                {STARTER_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    className="btn btn-xs btn-secondary"
                    onClick={() => setSandboxInput(chip)}
                  >
                    "{chip}"
                  </button>
                ))}
              </div>
            </div>

            <div className="row-between">
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={handleTranslateSandbox}
                disabled={sandboxTranslating || !sandboxInput.trim()}
              >
                <Sparkles size={14} strokeWidth={1.5} />
                {sandboxTranslating ? "Translating locally..." : "Translate to Nicobarese (AI draft)"}
              </button>

              {sandboxInput && (
                <button
                  type="button"
                  className="btn btn-xs btn-secondary"
                  onClick={() => {
                    setSandboxInput("");
                    setSandboxResult(null);
                  }}
                >
                  Clear
                </button>
              )}
            </div>

            {sandboxError && (
              <div className="callout callout-critical" role="alert">
                <span className="t-sans-12">{sandboxError}</span>
              </div>
            )}
          </div>

          {/* Translation Result */}
          {sandboxResult && (
            <div className="card-white stack-md" style={{ border: "1px solid var(--primary)" }}>
              <div className="row-between">
                <span className="t-mono-12uc muted">Draft Translation</span>
                <span className="chip chip-warn" style={{ fontSize: "10px" }}>
                  AI study draft — pending council verification
                </span>
              </div>

              <div className="stack-xs">
                <span className="t-mono-12uc muted">English</span>
                <p className="t-sans-14" style={{ margin: "2px 0 8px 0" }}>
                  {sandboxResult.english}
                </p>

                <span className="t-mono-12uc muted">Nicobarese Study Draft</span>
                <p className="t-display-18" style={{ margin: "4px 0", fontWeight: 500 }}>
                  {sandboxResult.nicobareseDraft}
                </p>
                <span className="t-sans-12 muted">
                  Mode: {sandboxResult.mode === "local" ? "Local Edge LLM" : "In-browser Mock Model"}
                </span>
              </div>

              {/* Notes & Save to Deck */}
              <div
                className="stack-sm"
                style={{
                  borderTop: "1px solid var(--divider)",
                  paddingTop: "14px",
                }}
              >
                <label htmlFor="custom-notes" className="field-label">
                  Study Notes (Optional)
                </label>
                <input
                  id="custom-notes"
                  type="text"
                  className="input input-sm"
                  placeholder="e.g. Learned from Malacca elder, use when visiting clinic..."
                  value={sandboxNotes}
                  onChange={(e) => setSandboxNotes(e.target.value)}
                />

                <div className="row-between">
                  <button
                    type="button"
                    className="btn btn-sm btn-highlight"
                    onClick={handleSaveCustomCard}
                  >
                    <PlusCircle size={14} strokeWidth={1.5} />
                    Save to my study deck
                  </button>

                  {saveSuccessNotice && (
                    <span className="t-sans-12" style={{ color: "var(--status-low-text)" }}>
                      ✓ {saveSuccessNotice}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Saved Custom Study Cards */}
          <div className="stack-sm" style={{ marginTop: "16px" }}>
            <div className="row-between">
              <span className="t-mono-12uc muted">
                My Saved Study Cards ({customCards.length})
              </span>
            </div>

            {customCards.length === 0 ? (
              <div className="card-subtle" style={{ textAlign: "center", padding: "24px 16px" }}>
                <span className="t-sans-14 muted">
                  No custom cards saved yet. Generate a translation above and save it to your deck!
                </span>
              </div>
            ) : (
              <div className="stack-sm">
                {customCards.map((card) => (
                  <div key={card.id} className="card-white row-between" style={{ padding: "14px 16px" }}>
                    <div className="stack-xs" style={{ flex: 1, marginRight: "16px" }}>
                      <div className="row-wrap" style={{ gap: "6px" }}>
                        <span className="chip chip-warn" style={{ fontSize: "10px", height: "auto", padding: "1px 5px" }}>
                          AI study draft — pending council verification
                        </span>
                        <span className="t-sans-12 muted">
                          {new Date(card.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="t-sans-14" style={{ margin: "4px 0 2px 0", fontWeight: 500 }}>
                        "{card.english}"
                      </p>
                      <p className="t-sans-14" style={{ margin: "0 0 4px 0", color: "var(--foreground)" }}>
                        {card.nicobareseDraft}
                      </p>
                      {card.notes && (
                        <span className="t-sans-12 muted">
                          Note: {card.notes}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      className="btn btn-xs btn-secondary"
                      onClick={() => handleDeleteCustomCard(card.id)}
                      title="Delete card"
                      aria-label={`Delete custom card "${card.english}"`}
                    >
                      <Trash2 size={14} strokeWidth={1.5} style={{ color: "var(--status-critical-text)" }} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
