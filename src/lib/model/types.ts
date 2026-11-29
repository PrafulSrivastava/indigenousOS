export type Direction = "to_tribe" | "to_mainland" | "archive";
export type Locale = "en" | "hi" | "ncb";
export type TranslationDirection = "ncb_to_en" | "en_to_ncb";

export interface TranslationResult {
  sourceText: string;
  translatedText: string;
  direction: TranslationDirection;
  mode: "mock" | "local";
  modelName: string;
  unverified: true;
}

export interface TranslatorClient {
  translate(
    text: string,
    direction: TranslationDirection
  ): Promise<TranslationResult>;
}
export type Island =
  | "car_nicobar"
  | "nancowry"
  | "katchal"
  | "teressa"
  | "great_nicobar"
  | "unknown";

export type UserRole =
  | "field_worker"
  | "council_volunteer"
  | "medical_officer"
  | "other";

export interface ModelInput {
  utterance: string;
  direction: Direction;
  locale: Locale;
  context: {
    island: Island;
    village: string;
    role: UserRole;
  };
}

export type EntityType =
  | "symptom"
  | "place"
  | "deadline"
  | "plant"
  | "ingredient"
  | "duration"
  | "people_count";

export interface Entity {
  type: EntityType;
  text: string;
}

export type PracticeType =
  | "medicine"
  | "recipe"
  | "farming"
  | "craft"
  | "cultural";

export interface Practice {
  type: PracticeType;
  materials: string[];
  use: string;
  preparation: string;
}

export type Domain =
  | "health"
  | "hazard"
  | "legal_welfare"
  | "knowledge_practice"
  | "other";

export type Intent =
  | "symptom_report"
  | "evacuate"
  | "deadline_notice"
  | "ask_help"
  | "share_remedy"
  | "share_recipe"
  | "share_farming"
  | "other";

export type Urgency = "low" | "medium" | "high" | "critical";

export interface MeaningCard {
  domain: Domain;
  intent: Intent;
  urgency: Urgency;
  evacuation_flag: boolean;
  entities: Entity[];
  practice: Practice | null;
  phrase_id: string | null;
  needs_review: boolean;
  restricted_cue: boolean;
}

export interface ModelClient {
  extract(input: ModelInput): Promise<MeaningCard>;
}

export type VerificationStatus =
  | "unverified"
  | "pending_council"
  | "verified"
  | "retired";

export type Dialect = "car" | "nancowry" | "other" | "unspecified";

export type CarDictionaryCategory =
  | "health_body"
  | "clinic_actions"
  | "village_everyday";

export interface CarDictionaryEntry {
  id: string;
  english: string;
  car: string;
  category: CarDictionaryCategory;
  note?: string;
  dialect: "car";
  verification_status: "unverified";
  source: string;
}

export interface PhraseEntry {
  id: string;
  domain: Domain;
  intent: Intent;
  english_gloss: string;
  hindi: string;
  nicobarese: "PENDING_VERIFICATION" | string;
  source: string;
  verification_status: VerificationStatus;
  dialect: Dialect;
}

export type ProtocolLayer = "contact_access" | "health" | "knowledge_data";

export type ProtocolSeverity = "hard_stop" | "mandatory" | "advisory" | "info";

export interface ProtocolSource {
  title: string;
  url: string;
}

export interface ProtocolCard {
  id: string;
  layer: ProtocolLayer;
  severity: ProtocolSeverity;
  title: string;
  shortCitation: string;
  jurisdiction: string;
  summary: string;
  mustDo: string[];
  mustNotDo: string[];
  escalateTo: string;
  sources: ProtocolSource[];
}

export interface ProtocolBlock {
  protocolId: string;
  severity: "hard_stop" | "mandatory";
  reason: string;
}

export interface SafetyResult {
  card: MeaningCard;
  safetyOverrides: string[];
  reminders: string[];
  protocolMatches: ProtocolCard[];
  protocolBlocks: ProtocolBlock[];
  hardStop: boolean;
}

export type EncounterStatus = "draft" | "logged" | "referred" | "broadcast";

export interface EncounterRecord {
  id: string;
  createdAt: string;
  input: ModelInput;
  rawCard: MeaningCard;
  card: MeaningCard;
  safetyOverrides: string[];
  island: Island;
  village: string;
  status: EncounterStatus;
  referralNote?: string;
  translation?: TranslationResult;
}

export interface BroadcastRecord {
  id: string;
  createdAt: string;
  phraseId: string;
  alertType: string;
  island: Island;
  hindi: string;
  nicobareseDraft?: string;
  nicobareseStatus: "PENDING_VERIFICATION";
  verification_status: "unverified" | "pending_council" | "verified";
}

export type ConsentTier = "public" | "community" | "restricted";
export type SourceLabel = "synthetic" | "published_standin" | "demo";

export interface ArchiveEntry {
  id: string;
  createdAt: string;
  encounterId: string | null;
  card: MeaningCard;
  title: string;
  body: string;
  consent: {
    tier: ConsentTier;
    whoAgreed: string;
    purpose: string;
    reviewDate: string;
    benefitSharingNoted: boolean;
    overrideReason?: string;
  };
  sourceLabel: SourceLabel;
  island: Island;
}

export interface AppSettings {
  island: Island;
  village: string;
  role: UserRole;
  locale: Locale;
}

export interface EvalMetric {
  id: string;
  label: string;
  base: number | null;
  tuned: number | null;
  cloud?: number | null;
}

export interface EvalFailure {
  id: string;
  utterance: string;
  expected: Record<string, unknown>;
  predicted: Record<string, unknown>;
  model: string;
}

export interface EvalResults {
  status: "pending" | "complete";
  generatedAt: string | null;
  n: number;
  split: string;
  notes: string;
  models: {
    base: { name: string };
    tuned: { name: string };
    cloud?: { name: string };
  };
  metrics: EvalMetric[];
  failures: EvalFailure[];
}

export interface StockDemoItem {
  id: string;
  name: string;
  weeksLeft: number;
}

export interface StockDemoData {
  shipLeadTimeWeeks: number;
  safetyWeeks: number;
  island: Island;
  note: string;
  items: StockDemoItem[];
}

export type LearningStatus = "new" | "learning" | "mastered";

export interface LearningProgressRecord {
  phraseId: string;
  status: LearningStatus;
  correctCount: number;
  attempts: number;
  lastReviewedAt: string;
  aiDraft?: string;
}

export interface CustomStudyCard {
  id: string;
  createdAt: string;
  english: string;
  nicobareseDraft: string;
  mode: "mock" | "local";
  notes: string;
}

export type OutboxStatus = "queued_offline" | "sent" | "failed";
export type OutboxKind =
  | "referral"
  | "broadcast"
  | "marketplace_order"
  | "hub_logistics";

export interface OutboxMessage {
  id: string;
  createdAt: string;
  to: string;
  text: string;
  kind: OutboxKind;
  status: OutboxStatus;
  sentAt?: string;
  messageId?: string;
  mode?: "live" | "dry_run";
  error?: string;
}

export type MarketplaceCommunity = "nicobarese" | "karen";

export type MarketplaceCategory =
  | "textiles_mats"
  | "food_oils"
  | "woodcraft_boats";

export type InfrastructurePillar =
  | "solar_microgrids"
  | "cold_storage"
  | "healthcare_clinics"
  | "digital_education";

export interface MarketplaceListing {
  id: string;
  createdAt: string;
  title: string;
  localName?: string;
  community: MarketplaceCommunity;
  island: Island;
  hub: "Car Nicobar Hub" | "Port Blair Hub";
  category: MarketplaceCategory;
  priceInr: number;
  giVerified: boolean;
  giTag?: string;
  imageUrl?: string;
  artisanName: string;
  cooperativeName: string;
  sustainableMaterials: string;
  craftingTechnique: string;
  storyEnglish: string;
  storyVernacular?: string;
  vernacularLocale?: Locale;
  infrastructurePillar: InfrastructurePillar;
  verifiedByPhone?: string;
  isDemo: true;
}

export interface MarketplaceOrder {
  id: string;
  createdAt: string;
  listingId: string;
  listingTitle: string;
  quantity: number;
  totalInr: number;
  artisanPayoutInr: number;
  infraFundInr: number;
  hubLogisticsInr: number;
  infrastructurePillar: InfrastructurePillar;
  hub: string;
  buyerNote: string;
}



