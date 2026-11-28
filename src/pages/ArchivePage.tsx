import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  FileText,
  Filter,
  Loader2,
  Lock,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";
import type {
  ArchiveEntry,
  ConsentTier,
  Domain,
  Locale,
  MeaningCard,
  ModelInput,
  Practice,
  PracticeType,
  SourceLabel,
} from "../lib/model/types";
import { getModelClient, getTranslatorClient } from "../lib/model/client";
import { applySafetyRules } from "../lib/safety/rules";
import {
  ISLAND_LABELS,
  listArchiveEntries,
  saveArchiveEntry,
} from "../lib/db";
import { useSettings } from "../components/SettingsContext";

interface ArchiveLocationState {
  card?: MeaningCard;
  utterance?: string;
  encounterId?: string | null;
}

const STANDIN_DEMO_UTTERANCE =
  "PUBLISHED STAND-IN, not a new community recording: a decoction of the leaves of a local plant is used as a home remedy for mild fever, prepared by boiling a handful of leaves in water. Source: published ethnomedicine survey of Car Nicobar.";

const TIER_OPTIONS: { value: ConsentTier; label: string; description: string }[] = [
  {
    value: "public",
    label: "Everyone",
    description: "May be shared openly with attribution (demo only).",
  },
  {
    value: "community",
    label: "Our community only",
    description: "Default tier — visible within council-approved community access.",
  },
  {
    value: "restricted",
    label: "Council only",
    description: "Council-restricted access; required default when restricted cues appear.",
  },
];

const SOURCE_LABEL_OPTIONS: { value: SourceLabel; label: string }[] = [
  { value: "published_standin", label: "Published stand-in" },
  { value: "demo", label: "Demo" },
  { value: "synthetic", label: "Synthetic" },
];

const DOMAIN_LABELS: Record<Domain, string> = {
  health: "Health",
  hazard: "Hazard",
  legal_welfare: "Legal / Welfare",
  knowledge_practice: "Knowledge & Practice",
  other: "Other",
};

const PRACTICE_TYPES: PracticeType[] = [
  "medicine",
  "recipe",
  "farming",
  "craft",
  "cultural",
];

function defaultReviewDateOneYearOut(): string {
  const date = new Date();
  date.setFullYear(date.getFullYear() + 1);
  return date.toISOString().slice(0, 10);
}

function suggestTitle(card: MeaningCard): string {
  if (card.practice?.use && card.practice.use.trim().length > 0) {
    return card.practice.use.trim();
  }
  return card.intent.replace(/_/g, " ");
}

function inferSourceLabel(utterance: string): SourceLabel {
  const lower = utterance.toLowerCase();
  if (
    lower.includes("published") ||
    lower.includes("stand-in") ||
    lower.includes("standin")
  ) {
    return "published_standin";
  }
  return "demo";
}

function tierChipClass(tier: ConsentTier): string {
  if (tier === "restricted") return "chip chip-critical";
  if (tier === "community") return "chip chip-warn";
  return "chip chip-low";
}

export function ArchivePage() {
  const location = useLocation();
  const { settings } = useSettings();

  const [entries, setEntries] = useState<ArchiveEntry[]>([]);
  const [loadingEntries, setLoadingEntries] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Search & filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [tierFilter, setTierFilter] = useState<ConsentTier | "all">("all");
  const [domainFilter, setDomainFilter] = useState<Domain | "all">("all");

  // Composer / consent workflow state
  const [composerOpen, setComposerOpen] = useState(false);
  const [inputLocale, setInputLocale] = useState<Locale>(settings.locale);
  const [utterance, setUtterance] = useState("");
  const [encounterId, setEncounterId] = useState<string | null>(null);
  const [extractedCard, setExtractedCard] = useState<MeaningCard | null>(null);
  const [safetyOverrides, setSafetyOverrides] = useState<string[]>([]);
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);

  // Optional practice editor when domain === knowledge_practice and practice was null
  const [practiceType, setPracticeType] = useState<PracticeType>("medicine");
  const [practiceMaterials, setPracticeMaterials] = useState("");
  const [practiceUse, setPracticeUse] = useState("");
  const [practicePrep, setPracticePrep] = useState("");

  // Mandatory consent form state
  const [title, setTitle] = useState("");
  const [tier, setTier] = useState<ConsentTier>("community");
  const [overrideReason, setOverrideReason] = useState("");
  const [whoAgreed, setWhoAgreed] = useState("DEMO — not a real consent");
  const [purpose, setPurpose] = useState(
    "Community knowledge archive (hackathon demo)"
  );
  const [reviewDate, setReviewDate] = useState(defaultReviewDateOneYearOut);
  const [benefitSharingNoted, setBenefitSharingNoted] = useState(true);
  const [sourceLabel, setSourceLabel] = useState<SourceLabel>("demo");
  const [demoAckChecked, setDemoAckChecked] = useState(false);

  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const initConsentForCard = (
    card: MeaningCard,
    noteText: string,
    linkedEncounterId: string | null
  ) => {
    setExtractedCard(card);
    setUtterance(noteText);
    setEncounterId(linkedEncounterId);
    setTitle(suggestTitle(card));
    setTier(card.restricted_cue ? "restricted" : "community");
    setOverrideReason("");
    setWhoAgreed("DEMO — not a real consent");
    setPurpose("Community knowledge archive (hackathon demo)");
    setReviewDate(defaultReviewDateOneYearOut());
    setBenefitSharingNoted(true);
    setSourceLabel(inferSourceLabel(noteText));
    setDemoAckChecked(false);
    setSaveError(null);

    if (card.practice) {
      setPracticeType(card.practice.type);
      setPracticeMaterials(card.practice.materials.join(", "));
      setPracticeUse(card.practice.use);
      setPracticePrep(card.practice.preparation);
    } else {
      setPracticeType("medicine");
      setPracticeMaterials("");
      setPracticeUse("");
      setPracticePrep("");
    }
  };

  // Load saved archive entries from IndexedDB
  const refreshEntries = async () => {
    setLoadingEntries(true);
    try {
      const list = await listArchiveEntries();
      setEntries(list);
      if (list.length > 0 && !selectedId) {
        setSelectedId(list[0].id);
      }
    } finally {
      setLoadingEntries(false);
    }
  };

  useEffect(() => {
    void refreshEntries();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Accept prefilled router state from Screen 1 ("Send to archive")
  useEffect(() => {
    const state = location.state as ArchiveLocationState | null;
    if (state?.card) {
      setComposerOpen(true);
      setSafetyOverrides([]);
      initConsentForCard(
        state.card,
        state.utterance ?? "",
        state.encounterId ?? null
      );
    }
  }, [location.state]);

  const handleOpenNewComposer = () => {
    setComposerOpen(true);
    setExtractedCard(null);
    setSafetyOverrides([]);
    setExtractError(null);
    setSaveError(null);
    setSaveMessage(null);
    setUtterance("");
    setEncounterId(null);
  };

  const handleExtract = async () => {
    const trimmed = utterance.trim();
    if (!trimmed) return;

    setExtracting(true);
    setExtractError(null);
    setSaveError(null);
    try {
      let textForExtraction = trimmed;
      let storedBody = trimmed;

      if (inputLocale === "ncb") {
        const translation = await getTranslatorClient().translate(
          trimmed,
          "ncb_to_en"
        );
        textForExtraction = translation.translatedText;
        storedBody = `[Original Nicobarese]\n${trimmed}\n\n[English AI translation — unverified]\n${translation.translatedText}`;
      }

      const input: ModelInput = {
        utterance: textForExtraction,
        direction: "archive",
        locale: inputLocale === "ncb" ? "en" : inputLocale,
        context: {
          island: settings.island,
          village: settings.village,
          role: settings.role,
        },
      };
      const rawCard = await getModelClient().extract(input);
      const safety = applySafetyRules(input, rawCard);
      setSafetyOverrides(safety.safetyOverrides);
      initConsentForCard(safety.card, storedBody, null);
    } catch (err) {
      setExtractError(
        err instanceof Error ? err.message : "Failed to extract archive entry."
      );
    } finally {
      setExtracting(false);
    }
  };

  const needsOverrideReason = Boolean(
    extractedCard?.restricted_cue && tier !== "restricted"
  );
  const whoAgreedValid = whoAgreed.trim().startsWith("DEMO");
  const canSave =
    Boolean(extractedCard) &&
    Boolean(tier) &&
    demoAckChecked &&
    whoAgreedValid &&
    title.trim().length > 0 &&
    (!needsOverrideReason || overrideReason.trim().length > 0) &&
    !saving;

  const handleSave = async () => {
    if (!extractedCard || !canSave) return;
    setSaving(true);
    setSaveError(null);

    try {
      let finalPractice: Practice | null = extractedCard.practice;
      if (
        extractedCard.domain === "knowledge_practice" &&
        !extractedCard.practice &&
        (practiceUse.trim() || practiceMaterials.trim() || practicePrep.trim())
      ) {
        finalPractice = {
          type: practiceType,
          materials: practiceMaterials
            .split(",")
            .map((m) => m.trim())
            .filter(Boolean),
          use: practiceUse.trim(),
          preparation: practicePrep.trim(),
        };
      }

      const cardToSave: MeaningCard = {
        ...extractedCard,
        practice: finalPractice,
      };

      const entry: ArchiveEntry = {
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        encounterId,
        card: cardToSave,
        title: title.trim(),
        body: utterance.trim(),
        consent: {
          tier,
          whoAgreed: whoAgreed.trim(),
          purpose: purpose.trim(),
          reviewDate,
          benefitSharingNoted,
          ...(needsOverrideReason
            ? { overrideReason: overrideReason.trim() }
            : {}),
        },
        sourceLabel,
        island: settings.island,
      };

      await saveArchiveEntry(entry);
      const updated = await listArchiveEntries();
      setEntries(updated);
      setSelectedId(entry.id);
      setComposerOpen(false);
      setExtractedCard(null);
      setSaveMessage(`Saved "${entry.title}" with ${entry.consent.tier} consent.`);
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Failed to save archive entry."
      );
    } finally {
      setSaving(false);
    }
  };

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((entry) => {
      if (tierFilter !== "all" && entry.consent.tier !== tierFilter) {
        return false;
      }
      if (domainFilter !== "all" && entry.card.domain !== domainFilter) {
        return false;
      }
      if (!q) return true;

      const haystack = [
        entry.title,
        entry.body,
        entry.island,
        ISLAND_LABELS[entry.island] ?? "",
        entry.card.practice?.use ?? "",
        entry.card.practice?.preparation ?? "",
        ...(entry.card.practice?.materials ?? []),
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [entries, searchQuery, tierFilter, domainFilter]);

  const selectedEntry = useMemo(
    () =>
      filteredEntries.find((e) => e.id === selectedId) ??
      entries.find((e) => e.id === selectedId) ??
      filteredEntries[0] ??
      null,
    [filteredEntries, entries, selectedId]
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
      {/* Persistent hackathon demo banner (PRD §8.3) */}
      <div
        role="status"
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.75rem",
          padding: "0.875rem 1.25rem",
          borderRadius: "var(--radius-xl)",
          backgroundColor: "var(--status-warn-bg)",
          color: "var(--status-warn-text)",
          border: "1px solid var(--status-warn-border)",
        }}
      >
        <AlertTriangle size={18} strokeWidth={1.5} style={{ flexShrink: 0 }} />
        <span className="t-display-14m">
          Practice version. Everything here is made up or from published sources.
        </span>
      </div>

      {/* Page Header */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: "1rem",
        }}
      >
        <div>
          <span
            className="t-mono-12uc"
            style={{ color: "var(--text-muted)", display: "block", marginBottom: "0.35rem" }}
          >
            Community knowledge, kept on this device
          </span>
          <h1 className="t-display-32" style={{ margin: 0 }}>
            Save a remedy, recipe or practice
          </h1>
          <p
            className="t-sans-14"
            style={{ color: "var(--text-muted)", margin: "0.35rem 0 0" }}
          >
            Living remedies, recipes, and practices stored locally with mandatory consent tags.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={handleOpenNewComposer}
        >
          <Plus size={16} strokeWidth={1.5} />
          Add a practice
        </button>
      </div>

      {saveMessage && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.75rem",
            padding: "0.75rem 1rem",
            borderRadius: "var(--radius-xl)",
            backgroundColor: "var(--status-low-bg)",
            color: "var(--status-low-text)",
            border: "1px solid var(--status-low-border)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <CheckCircle2 size={16} strokeWidth={1.5} />
            <span className="t-sans-14">{saveMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setSaveMessage(null)}
            style={{
              background: "transparent",
              border: 0,
              color: "inherit",
              cursor: "pointer",
              padding: "0.25rem",
            }}
            aria-label="Dismiss notification"
          >
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>
      )}

      {/* Composer & Mandatory Consent Form */}
      {composerOpen && (
        <section
          className="card"
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "1.25rem",
            backgroundColor: "var(--background)",
            border: "1px solid var(--divider)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "1rem",
              borderBottom: "1px solid var(--divider)",
              paddingBottom: "0.875rem",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <BookOpen size={20} strokeWidth={1.5} />
              <h2 className="t-display-20" style={{ margin: 0 }}>
                {extractedCard
                  ? "Check the details and who may see it"
                  : "New Archive Entry"}
              </h2>
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setComposerOpen(false)}
            >
              <X size={16} strokeWidth={1.5} />
              Cancel
            </button>
          </div>

          {/* Step 1: Note input if not yet extracted */}
          {!extractedCard && (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              <div className="row-wrap" role="group" aria-label="Archive input language">
                <span className="field-label" style={{ marginRight: "0.25rem" }}>
                  Input language:
                </span>
                {(
                  [
                    { value: "en", label: "English" },
                    { value: "hi", label: "Hindi" },
                    { value: "ncb", label: "Nicobarese" },
                  ] as { value: Locale; label: string }[]
                ).map((lang) => (
                  <button
                    key={lang.value}
                    type="button"
                    className={`demo-chip ${
                      inputLocale === lang.value ? "demo-chip-active" : ""
                    }`}
                    onClick={() => setInputLocale(lang.value)}
                  >
                    {lang.label}
                  </button>
                ))}
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: "0.5rem",
                }}
              >
                <label htmlFor="archive-note" className="t-sans-12uc">
                  Practice, remedy, recipe, or farming note (direction: archive)
                </label>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ height: "2rem", fontSize: "0.75rem" }}
                  onClick={() => setUtterance(STANDIN_DEMO_UTTERANCE)}
                >
                  <Sparkles size={14} strokeWidth={1.5} />
                  Load published stand-in example
                </button>
              </div>
              <textarea
                id="archive-note"
                rows={4}
                value={utterance}
                onChange={(e) => setUtterance(e.target.value)}
                placeholder="Describe a synthetic or published stand-in remedy, recipe, or farming practice..."
                className="t-sans-14"
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  padding: "0.875rem",
                  borderRadius: "var(--radius-lg)",
                  border: "1px solid var(--divider)",
                  backgroundColor: "var(--background-foreground)",
                  color: "var(--text-default)",
                  resize: "vertical",
                }}
              />
              {extractError && (
                <div
                  className="t-sans-14"
                  style={{
                    color: "var(--status-critical-text)",
                    backgroundColor: "var(--status-critical-bg)",
                    border: "1px solid var(--status-critical-border)",
                    borderRadius: "var(--radius-lg)",
                    padding: "0.75rem 1rem",
                  }}
                >
                  {extractError}
                </div>
              )}
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!utterance.trim() || extracting}
                  onClick={handleExtract}
                >
                  {extracting ? (
                    <>
                      <Loader2 size={16} strokeWidth={1.5} className="spin" />
                      Extracting…
                    </>
                  ) : (
                    "Extract & prepare consent"
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Step 2: Extracted card preview + Mandatory Consent Block */}
          {extractedCard && (
            <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
              {/* Extracted Card Summary */}
              <div
                style={{
                  padding: "1rem 1.25rem",
                  borderRadius: "var(--radius-xl)",
                  backgroundColor: "var(--background-foreground)",
                  border: "1px solid var(--divider)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.75rem",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: "0.5rem",
                  }}
                >
                  <span className="chip">{DOMAIN_LABELS[extractedCard.domain]}</span>
                  <span className="chip">{extractedCard.intent.replace(/_/g, " ")}</span>
                  <span className="chip">{ISLAND_LABELS[settings.island]}</span>
                  {extractedCard.restricted_cue && (
                    <span className="chip chip-critical">
                      <Lock size={12} strokeWidth={1.5} />
                      Restricted cue detected
                    </span>
                  )}
                  {extractedCard.needs_review && (
                    <span className="chip chip-pending">Needs council review</span>
                  )}
                </div>

                {utterance && (
                  <p className="t-sans-14" style={{ margin: 0 }}>
                    {utterance}
                  </p>
                )}

                {extractedCard.practice && (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                      gap: "0.75rem",
                      paddingTop: "0.5rem",
                      borderTop: "1px solid var(--divider)",
                    }}
                  >
                    <div>
                      <span className="t-mono-12uc" style={{ color: "var(--text-muted)" }}>
                        Practice type
                      </span>
                      <div className="t-display-14m" style={{ textTransform: "capitalize" }}>
                        {extractedCard.practice.type}
                      </div>
                    </div>
                    <div>
                      <span className="t-mono-12uc" style={{ color: "var(--text-muted)" }}>
                        Materials
                      </span>
                      <div className="t-sans-14">
                        {extractedCard.practice.materials.length > 0
                          ? extractedCard.practice.materials.join(", ")
                          : "—"}
                      </div>
                    </div>
                    <div>
                      <span className="t-mono-12uc" style={{ color: "var(--text-muted)" }}>
                        Use
                      </span>
                      <div className="t-sans-14">{extractedCard.practice.use || "—"}</div>
                    </div>
                    <div>
                      <span className="t-mono-12uc" style={{ color: "var(--text-muted)" }}>
                        Preparation
                      </span>
                      <div className="t-sans-14">
                        {extractedCard.practice.preparation || "—"}
                      </div>
                    </div>
                  </div>
                )}

                {extractedCard.domain === "knowledge_practice" &&
                  !extractedCard.practice && (
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                        gap: "0.75rem",
                        paddingTop: "0.75rem",
                        borderTop: "1px solid var(--divider)",
                      }}
                    >
                      <div style={{ gridColumn: "1 / -1" }}>
                        <span className="t-sans-12uc" style={{ color: "var(--text-muted)" }}>
                          Practice details missing — fill in optionally
                        </span>
                      </div>
                      <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                        <span className="t-sans-12">Type</span>
                        <select
                          value={practiceType}
                          onChange={(e) => setPracticeType(e.target.value as PracticeType)}
                          className="t-sans-14"
                          style={{
                            padding: "0.5rem",
                            borderRadius: "var(--radius-lg)",
                            border: "1px solid var(--divider)",
                            backgroundColor: "var(--background)",
                            color: "var(--text-default)",
                          }}
                        >
                          {PRACTICE_TYPES.map((pt) => (
                            <option key={pt} value={pt}>
                              {pt}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                        <span className="t-sans-12">Materials (comma-separated)</span>
                        <input
                          type="text"
                          value={practiceMaterials}
                          onChange={(e) => setPracticeMaterials(e.target.value)}
                          className="t-sans-14"
                          style={{
                            padding: "0.5rem",
                            borderRadius: "var(--radius-lg)",
                            border: "1px solid var(--divider)",
                            backgroundColor: "var(--background)",
                            color: "var(--text-default)",
                          }}
                        />
                      </label>
                      <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                        <span className="t-sans-12">Use</span>
                        <input
                          type="text"
                          value={practiceUse}
                          onChange={(e) => setPracticeUse(e.target.value)}
                          className="t-sans-14"
                          style={{
                            padding: "0.5rem",
                            borderRadius: "var(--radius-lg)",
                            border: "1px solid var(--divider)",
                            backgroundColor: "var(--background)",
                            color: "var(--text-default)",
                          }}
                        />
                      </label>
                      <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                        <span className="t-sans-12">Preparation</span>
                        <input
                          type="text"
                          value={practicePrep}
                          onChange={(e) => setPracticePrep(e.target.value)}
                          className="t-sans-14"
                          style={{
                            padding: "0.5rem",
                            borderRadius: "var(--radius-lg)",
                            border: "1px solid var(--divider)",
                            backgroundColor: "var(--background)",
                            color: "var(--text-default)",
                          }}
                        />
                      </label>
                    </div>
                  )}

                {safetyOverrides.length > 0 && (
                  <div className="t-sans-12" style={{ color: "var(--status-warn-text)" }}>
                    Safety notes: {safetyOverrides.join(" · ")}
                  </div>
                )}
              </div>

              {/* Mandatory Consent Block */}
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "1rem",
                  padding: "1.25rem",
                  borderRadius: "var(--radius-xl)",
                  border: "1px solid var(--divider)",
                  backgroundColor: "var(--background)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <ShieldAlert size={18} strokeWidth={1.5} />
                  <h3 className="t-sans-16uc" style={{ margin: 0 }}>
                    Who may see this? (required)
                  </h3>
                </div>

                {/* Title */}
                <label style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
                  <span className="t-sans-12uc">Entry title *</span>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Short descriptive title"
                    className="t-sans-14"
                    style={{
                      padding: "0.625rem 0.75rem",
                      borderRadius: "var(--radius-lg)",
                      border: "1px solid var(--divider)",
                      backgroundColor: "var(--background-foreground)",
                      color: "var(--text-default)",
                    }}
                  />
                </label>

                {/* Consent Tier Selector */}
                <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                  <span className="t-sans-12uc">Who may see this? *</span>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                      gap: "0.5rem",
                    }}
                  >
                    {TIER_OPTIONS.map((opt) => {
                      const selected = tier === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setTier(opt.value)}
                          style={{
                            textAlign: "left",
                            padding: "0.75rem 0.875rem",
                            borderRadius: "var(--radius-lg)",
                            border: selected
                              ? "1.5px solid var(--text-default)"
                              : "1px solid var(--divider)",
                            backgroundColor: selected
                              ? "var(--background-highlight)"
                              : "var(--background-foreground)",
                            color: selected
                              ? "var(--text-static-dark)"
                              : "var(--text-default)",
                            cursor: "pointer",
                            display: "flex",
                            flexDirection: "column",
                            gap: "0.25rem",
                          }}
                        >
                          <span className="t-mono-12uc">{opt.label}</span>
                          <span
                            className="t-sans-12"
                            style={{
                              color: selected
                                ? "var(--text-static-dark)"
                                : "var(--text-muted)",
                            }}
                          >
                            {opt.description}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Required override reason when lowering restricted_cue default */}
                {needsOverrideReason && (
                  <div
                    style={{
                      padding: "0.875rem 1rem",
                      borderRadius: "var(--radius-lg)",
                      backgroundColor: "var(--status-critical-bg)",
                      border: "1px solid var(--status-critical-border)",
                      display: "flex",
                      flexDirection: "column",
                      gap: "0.5rem",
                    }}
                  >
                    <label
                      htmlFor="override-reason"
                      className="t-display-14m"
                      style={{ color: "var(--status-critical-text)" }}
                    >
                      Restricted cue override reason required *
                    </label>
                    <span
                      className="t-sans-12"
                      style={{ color: "var(--status-critical-text)" }}
                    >
                      This entry triggered a restricted-knowledge cue. Lowering the tier from
                      &ldquo;restricted&rdquo; requires a logged reason.
                    </span>
                    <input
                      id="override-reason"
                      type="text"
                      value={overrideReason}
                      onChange={(e) => setOverrideReason(e.target.value)}
                      placeholder="Explain why tier is lowered from restricted (logged)..."
                      className="t-sans-14"
                      style={{
                        padding: "0.625rem 0.75rem",
                        borderRadius: "var(--radius-lg)",
                        border: "1px solid var(--status-critical-border)",
                        backgroundColor: "var(--background)",
                        color: "var(--text-default)",
                      }}
                    />
                  </div>
                )}

                {/* Consent metadata grid */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: "0.875rem",
                  }}
                >
                  <label style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
                    <span className="t-sans-12uc">Who agreed (must start with DEMO) *</span>
                    <input
                      type="text"
                      value={whoAgreed}
                      onChange={(e) => setWhoAgreed(e.target.value)}
                      className="t-sans-14"
                      style={{
                        padding: "0.625rem 0.75rem",
                        borderRadius: "var(--radius-lg)",
                        border: whoAgreedValid
                          ? "1px solid var(--divider)"
                          : "1px solid var(--status-critical-border)",
                        backgroundColor: "var(--background-foreground)",
                        color: "var(--text-default)",
                      }}
                    />
                    {!whoAgreedValid && (
                      <span
                        className="t-sans-12"
                        style={{ color: "var(--status-critical-text)" }}
                      >
                        For the hackathon, this field must start with &ldquo;DEMO&rdquo;.
                      </span>
                    )}
                  </label>

                  <label style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
                    <span className="t-sans-12uc">Source label *</span>
                    <select
                      value={sourceLabel}
                      onChange={(e) => setSourceLabel(e.target.value as SourceLabel)}
                      className="t-sans-14"
                      style={{
                        padding: "0.625rem 0.75rem",
                        borderRadius: "var(--radius-lg)",
                        border: "1px solid var(--divider)",
                        backgroundColor: "var(--background-foreground)",
                        color: "var(--text-default)",
                      }}
                    >
                      {SOURCE_LABEL_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
                    <span className="t-sans-12uc">Purpose</span>
                    <input
                      type="text"
                      value={purpose}
                      onChange={(e) => setPurpose(e.target.value)}
                      className="t-sans-14"
                      style={{
                        padding: "0.625rem 0.75rem",
                        borderRadius: "var(--radius-lg)",
                        border: "1px solid var(--divider)",
                        backgroundColor: "var(--background-foreground)",
                        color: "var(--text-default)",
                      }}
                    />
                  </label>

                  <label style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
                    <span className="t-sans-12uc">Review date</span>
                    <input
                      type="date"
                      value={reviewDate}
                      onChange={(e) => setReviewDate(e.target.value)}
                      className="t-sans-14"
                      style={{
                        padding: "0.625rem 0.75rem",
                        borderRadius: "var(--radius-lg)",
                        border: "1px solid var(--divider)",
                        backgroundColor: "var(--background-foreground)",
                        color: "var(--text-default)",
                      }}
                    />
                  </label>
                </div>

                {/* Checkboxes */}
                <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}>
                  <label
                    className="t-sans-14"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.625rem",
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={benefitSharingNoted}
                      onChange={(e) => setBenefitSharingNoted(e.target.checked)}
                    />
                    <span>
                      Benefit-sharing &amp; CARE governance principles noted for future council
                      deployment
                    </span>
                  </label>

                  <label
                    className="t-display-14m"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.625rem",
                      cursor: "pointer",
                      padding: "0.75rem",
                      borderRadius: "var(--radius-lg)",
                      backgroundColor: "var(--background-foreground)",
                      border: "1px solid var(--divider)",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={demoAckChecked}
                      onChange={(e) => setDemoAckChecked(e.target.checked)}
                    />
                    <span>
                      I understand this is demo data and not a community recording *
                    </span>
                  </label>
                </div>

                {saveError && (
                  <div
                    className="t-sans-14"
                    style={{
                      color: "var(--status-critical-text)",
                      backgroundColor: "var(--status-critical-bg)",
                      border: "1px solid var(--status-critical-border)",
                      borderRadius: "var(--radius-lg)",
                      padding: "0.75rem 1rem",
                    }}
                  >
                    {saveError}
                  </div>
                )}

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "0.75rem",
                    paddingTop: "0.5rem",
                  }}
                >
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setExtractedCard(null)}
                  >
                    Edit note
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={!canSave}
                    onClick={handleSave}
                  >
                    {saving ? "Saving…" : "Save to archive"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Search & Filter Bar */}
      <section
        className="card"
        style={{
          padding: "1rem 1.25rem",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "0.75rem",
        }}
      >
        <div
          style={{
            flex: "1 1 240px",
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
            padding: "0.5rem 0.75rem",
            borderRadius: "var(--radius-lg)",
            backgroundColor: "var(--background)",
            border: "1px solid var(--divider)",
          }}
        >
          <Search size={16} strokeWidth={1.5} style={{ color: "var(--text-muted)" }} />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search title, body, materials, or island (e.g. fever, decoction)..."
            className="t-sans-14"
            aria-label="Search archive entries"
            style={{
              border: 0,
              width: "100%",
              background: "transparent",
              color: "var(--text-default)",
            }}
          />
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
          <Filter size={15} strokeWidth={1.5} style={{ color: "var(--text-muted)" }} />
          <select
            aria-label="Filter by consent tier"
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value as ConsentTier | "all")}
            className="t-sans-14"
            style={{
              height: "2.35rem",
              padding: "0 0.75rem",
              borderRadius: "var(--radius-lg)",
              border: "1px solid var(--divider)",
              backgroundColor: "var(--background)",
              color: "var(--text-default)",
            }}
          >
            <option value="all">Anyone may see</option>
            <option value="public">Everyone</option>
            <option value="community">Our community only</option>
            <option value="restricted">Council only</option>
          </select>

          <select
            aria-label="Filter by domain"
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value as Domain | "all")}
            className="t-sans-14"
            style={{
              height: "2.35rem",
              padding: "0 0.75rem",
              borderRadius: "var(--radius-lg)",
              border: "1px solid var(--divider)",
              backgroundColor: "var(--background)",
              color: "var(--text-default)",
            }}
          >
            <option value="all">All domains</option>
            <option value="knowledge_practice">Knowledge &amp; Practice</option>
            <option value="health">Health</option>
            <option value="hazard">Hazard</option>
            <option value="legal_welfare">Legal / Welfare</option>
            <option value="other">Other</option>
          </select>
        </div>
      </section>

      {/* Saved Entries Master-Detail */}
      {loadingEntries ? (
        <div className="card t-sans-14" style={{ color: "var(--text-muted)" }}>
          Loading local archive…
        </div>
      ) : entries.length === 0 ? (
        <div
          className="card"
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
            gap: "0.75rem",
          }}
        >
          <p className="t-sans-14" style={{ margin: 0, color: "var(--text-muted)" }}>
            Nothing saved yet. Use &ldquo;Add a practice&rdquo; above or send a
            knowledge practice from the Intake screen.
          </p>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleOpenNewComposer}
          >
            <Plus size={16} strokeWidth={1.5} />
            Add an example practice
          </button>
        </div>
      ) : filteredEntries.length === 0 ? (
        <div className="card t-sans-14" style={{ color: "var(--text-muted)" }}>
          Nothing matches your search. Try fewer words or another filter.
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
            gap: "1.25rem",
            alignItems: "start",
          }}
        >
          {/* Entries List */}
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            <div className="t-mono-12uc" style={{ color: "var(--text-muted)" }}>
              {filteredEntries.length}{" "}
              {filteredEntries.length === 1 ? "entry" : "entries"}
            </div>
            {filteredEntries.map((entry) => {
              const isSelected = selectedEntry?.id === entry.id;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setSelectedId(entry.id)}
                  className="card"
                  style={{
                    textAlign: "left",
                    cursor: "pointer",
                    padding: "1rem 1.25rem",
                    backgroundColor: isSelected
                      ? "var(--background)"
                      : "var(--background-foreground)",
                    border: isSelected
                      ? "1.5px solid var(--text-default)"
                      : "1px solid var(--divider)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.5rem",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "0.5rem",
                      flexWrap: "wrap",
                    }}
                  >
                    <span className="t-display-16" style={{ fontWeight: 500 }}>
                      {entry.title}
                    </span>
                    <span className={tierChipClass(entry.consent.tier)}>
                      {entry.consent.tier}
                    </span>
                  </div>
                  <p
                    className="t-sans-12"
                    style={{
                      margin: 0,
                      color: "var(--text-muted)",
                      display: "-webkit-box",
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: "vertical",
                      overflow: "hidden",
                    }}
                  >
                    {entry.body}
                  </p>
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "0.4rem",
                      marginTop: "0.25rem",
                    }}
                  >
                    <span className="chip">{DOMAIN_LABELS[entry.card.domain]}</span>
                    <span className="chip">{entry.sourceLabel.replace(/_/g, " ")}</span>
                    <span className="chip">{ISLAND_LABELS[entry.island]}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Detail View */}
          {selectedEntry && (
            <article
              className="card"
              style={{
                backgroundColor: "var(--background)",
                display: "flex",
                flexDirection: "column",
                gap: "1.25rem",
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.5rem",
                  borderBottom: "1px solid var(--divider)",
                  paddingBottom: "1rem",
                }}
              >
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                  <span className={tierChipClass(selectedEntry.consent.tier)}>
                    Consent: {selectedEntry.consent.tier}
                  </span>
                  <span className="chip">
                    Source: {selectedEntry.sourceLabel.replace(/_/g, " ")}
                  </span>
                  <span className="chip">{ISLAND_LABELS[selectedEntry.island]}</span>
                  {selectedEntry.card.restricted_cue && (
                    <span className="chip chip-critical">Restricted cue</span>
                  )}
                </div>
                <h2 className="t-display-24" style={{ margin: 0 }}>
                  {selectedEntry.title}
                </h2>
                <span className="t-mono-12uc" style={{ color: "var(--text-muted)" }}>
                  Saved {new Date(selectedEntry.createdAt).toLocaleString()}
                </span>
              </div>

              {/* Original Note */}
              <div>
                <h3
                  className="t-mono-12uc"
                  style={{ color: "var(--text-muted)", margin: "0 0 0.4rem" }}
                >
                  Recorded Note
                </h3>
                <p className="t-sans-14" style={{ margin: 0 }}>
                  {selectedEntry.body}
                </p>
              </div>

              {/* Practice Breakdown */}
              {selectedEntry.card.practice && (
                <div
                  style={{
                    padding: "1rem",
                    borderRadius: "var(--radius-xl)",
                    backgroundColor: "var(--background-foreground)",
                    border: "1px solid var(--divider)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.625rem",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                    <FileText size={16} strokeWidth={1.5} />
                    <span className="t-sans-12uc">Practice Breakdown</span>
                  </div>
                  <div className="t-sans-14">
                    <strong>Type:</strong>{" "}
                    <span style={{ textTransform: "capitalize" }}>
                      {selectedEntry.card.practice.type}
                    </span>
                  </div>
                  <div className="t-sans-14">
                    <strong>Use:</strong> {selectedEntry.card.practice.use || "—"}
                  </div>
                  <div className="t-sans-14">
                    <strong>Preparation:</strong>{" "}
                    {selectedEntry.card.practice.preparation || "—"}
                  </div>
                  <div>
                    <span className="t-sans-14">
                      <strong>Materials:</strong>
                    </span>
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: "0.4rem",
                        marginTop: "0.35rem",
                      }}
                    >
                      {selectedEntry.card.practice.materials.length > 0 ? (
                        selectedEntry.card.practice.materials.map((m, idx) => (
                          <span key={`${m}-${idx}`} className="chip">
                            {m}
                          </span>
                        ))
                      ) : (
                        <span className="t-sans-12" style={{ color: "var(--text-muted)" }}>
                          None listed
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Extracted Card Metadata */}
              <div>
                <h3
                  className="t-mono-12uc"
                  style={{ color: "var(--text-muted)", margin: "0 0 0.5rem" }}
                >
                  Extracted Meaning Card
                </h3>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
                  <span className="chip">
                    Domain: {DOMAIN_LABELS[selectedEntry.card.domain]}
                  </span>
                  <span className="chip">
                    Intent: {selectedEntry.card.intent.replace(/_/g, " ")}
                  </span>
                  <span className="chip">Urgency: {selectedEntry.card.urgency}</span>
                  {selectedEntry.card.entities.map((ent, idx) => (
                    <span key={`${ent.type}-${idx}`} className="chip">
                      {ent.type}: {ent.text}
                    </span>
                  ))}
                </div>
              </div>

              {/* Consent Tag Details */}
              <div
                style={{
                  padding: "1rem",
                  borderRadius: "var(--radius-xl)",
                  backgroundColor: "var(--background-foreground)",
                  border: "1px solid var(--divider)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.45rem",
                }}
              >
                <span className="t-sans-12uc">Who may see this</span>
                <div className="t-sans-14">
                  <strong>Tier:</strong> {selectedEntry.consent.tier}
                </div>
                <div className="t-sans-14">
                  <strong>Who agreed:</strong> {selectedEntry.consent.whoAgreed}
                </div>
                <div className="t-sans-14">
                  <strong>Purpose:</strong> {selectedEntry.consent.purpose || "—"}
                </div>
                <div className="t-sans-14">
                  <strong>Review date:</strong> {selectedEntry.consent.reviewDate || "—"}
                </div>
                <div className="t-sans-14">
                  <strong>Benefit-sharing noted:</strong>{" "}
                  {selectedEntry.consent.benefitSharingNoted ? "Yes" : "No"}
                </div>
                {selectedEntry.consent.overrideReason && (
                  <div
                    className="t-sans-14"
                    style={{ color: "var(--status-critical-text)" }}
                  >
                    <strong>Why this is council only:</strong>{" "}
                    {selectedEntry.consent.overrideReason}
                  </div>
                )}
              </div>
            </article>
          )}
        </div>
      )}
    </div>
  );
}

export default ArchivePage;
