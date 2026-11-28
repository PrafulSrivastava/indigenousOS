import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type {
  AppSettings,
  ArchiveEntry,
  BroadcastRecord,
  CustomStudyCard,
  EncounterRecord,
  Island,
  LearningProgressRecord,
  OutboxMessage,
} from "../model/types";

const DB_NAME = "tribal-os";
const DB_VERSION = 3;
const SETTINGS_KEY = "singleton";

interface TribalOSDB extends DBSchema {
  encounters: {
    key: string;
    value: EncounterRecord;
  };
  broadcasts: {
    key: string;
    value: BroadcastRecord;
  };
  archiveEntries: {
    key: string;
    value: ArchiveEntry;
  };
  settings: {
    key: string;
    value: AppSettings;
  };
  learningProgress: {
    key: string;
    value: LearningProgressRecord;
  };
  customStudyCards: {
    key: string;
    value: CustomStudyCard;
  };
  outbox: {
    key: string;
    value: OutboxMessage;
  };
}

export const ISLAND_LABELS: Record<Island, string> = {
  car_nicobar: "Car Nicobar",
  nancowry: "Nancowry",
  katchal: "Katchal",
  teressa: "Teressa",
  great_nicobar: "Great Nicobar",
  unknown: "Unknown / All Islands",
};

export const DEFAULT_SETTINGS: AppSettings = {
  island: "car_nicobar",
  village: "",
  role: "field_worker",
  locale: "en",
};

let dbPromise: Promise<IDBPDatabase<TribalOSDB>> | null = null;

function getDb(): Promise<IDBPDatabase<TribalOSDB>> {
  if (!dbPromise) {
    dbPromise = openDB<TribalOSDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("encounters")) {
          db.createObjectStore("encounters", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("broadcasts")) {
          db.createObjectStore("broadcasts", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("archiveEntries")) {
          db.createObjectStore("archiveEntries", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("settings")) {
          db.createObjectStore("settings");
        }
        if (!db.objectStoreNames.contains("learningProgress")) {
          db.createObjectStore("learningProgress", { keyPath: "phraseId" });
        }
        if (!db.objectStoreNames.contains("customStudyCards")) {
          db.createObjectStore("customStudyCards", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("outbox")) {
          db.createObjectStore("outbox", { keyPath: "id" });
        }
      },
    });
  }
  return dbPromise;
}

function sortNewestFirst<T extends { createdAt: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function saveEncounter(record: EncounterRecord): Promise<void> {
  const db = await getDb();
  await db.put("encounters", record);
}

export async function listEncounters(): Promise<EncounterRecord[]> {
  const db = await getDb();
  const all = await db.getAll("encounters");
  return sortNewestFirst(all);
}

export async function updateEncounter(
  id: string,
  patch: Partial<EncounterRecord>
): Promise<EncounterRecord | null> {
  const db = await getDb();
  const existing = await db.get("encounters", id);
  if (!existing) return null;
  const updated: EncounterRecord = { ...existing, ...patch, id: existing.id };
  await db.put("encounters", updated);
  return updated;
}

export async function saveBroadcast(record: BroadcastRecord): Promise<void> {
  const db = await getDb();
  await db.put("broadcasts", record);
}

export async function listBroadcasts(): Promise<BroadcastRecord[]> {
  const db = await getDb();
  const all = await db.getAll("broadcasts");
  return sortNewestFirst(all);
}

export async function saveArchiveEntry(entry: ArchiveEntry): Promise<void> {
  if (!entry.consent?.tier) {
    throw new Error("Archive entry cannot be saved without a consent tier.");
  }
  if (
    typeof entry.consent.whoAgreed !== "string" ||
    !entry.consent.whoAgreed.startsWith("DEMO")
  ) {
    throw new Error(
      'Hackathon demo archive entries require consent.whoAgreed to start with "DEMO".'
    );
  }
  const db = await getDb();
  await db.put("archiveEntries", entry);
}

export async function listArchiveEntries(): Promise<ArchiveEntry[]> {
  const db = await getDb();
  const all = await db.getAll("archiveEntries");
  return sortNewestFirst(all);
}

export async function getSettings(): Promise<AppSettings> {
  const db = await getDb();
  const stored = await db.get("settings", SETTINGS_KEY);
  return stored ? { ...DEFAULT_SETTINGS, ...stored } : { ...DEFAULT_SETTINGS };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const db = await getDb();
  await db.put("settings", settings, SETTINGS_KEY);
}

export async function listLearningProgress(): Promise<LearningProgressRecord[]> {
  const db = await getDb();
  return await db.getAll("learningProgress");
}

export async function saveLearningProgress(
  record: LearningProgressRecord
): Promise<void> {
  const db = await getDb();
  await db.put("learningProgress", record);
}

export async function listCustomStudyCards(): Promise<CustomStudyCard[]> {
  const db = await getDb();
  const all = await db.getAll("customStudyCards");
  return sortNewestFirst(all);
}

export async function saveCustomStudyCard(
  card: CustomStudyCard
): Promise<void> {
  const db = await getDb();
  await db.put("customStudyCards", card);
}

export async function deleteCustomStudyCard(id: string): Promise<void> {
  const db = await getDb();
  await db.delete("customStudyCards", id);
}

export async function saveOutboxMessage(
  message: OutboxMessage
): Promise<void> {
  const db = await getDb();
  await db.put("outbox", message);
}

export async function listOutboxMessages(): Promise<OutboxMessage[]> {
  const db = await getDb();
  const all = await db.getAll("outbox");
  return sortNewestFirst(all);
}

export async function updateOutboxMessage(
  id: string,
  patch: Partial<OutboxMessage>
): Promise<OutboxMessage | null> {
  const db = await getDb();
  const existing = await db.get("outbox", id);
  if (!existing) return null;
  const updated: OutboxMessage = { ...existing, ...patch, id: existing.id };
  await db.put("outbox", updated);
  return updated;
}

interface ExportPayload {
  version: number;
  exportedAt: string;
  encounters: EncounterRecord[];
  broadcasts: BroadcastRecord[];
  archiveEntries: ArchiveEntry[];
  settings: AppSettings;
  learningProgress?: LearningProgressRecord[];
  customStudyCards?: CustomStudyCard[];
  outbox?: OutboxMessage[];
}

export async function exportAllData(): Promise<string> {
  const [
    encounters,
    broadcasts,
    archiveEntries,
    settings,
    learningProgress,
    customStudyCards,
    outbox,
  ] = await Promise.all([
    listEncounters(),
    listBroadcasts(),
    listArchiveEntries(),
    getSettings(),
    listLearningProgress(),
    listCustomStudyCards(),
    listOutboxMessages(),
  ]);

  const payload: ExportPayload = {
    version: DB_VERSION,
    exportedAt: new Date().toISOString(),
    encounters,
    broadcasts,
    archiveEntries,
    settings,
    learningProgress,
    customStudyCards,
    outbox,
  };

  return JSON.stringify(payload, null, 2);
}

export async function importAllData(json: string): Promise<{
  encounters: number;
  broadcasts: number;
  archiveEntries: number;
  learningProgress?: number;
  customStudyCards?: number;
  outbox?: number;
}> {
  const parsed = JSON.parse(json) as Partial<ExportPayload>;
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Invalid backup JSON format.");
  }

  const db = await getDb();
  let encountersCount = 0;
  let broadcastsCount = 0;
  let archiveCount = 0;
  let learningCount = 0;
  let customCardsCount = 0;
  let outboxCount = 0;

  if (Array.isArray(parsed.encounters)) {
    for (const enc of parsed.encounters) {
      await db.put("encounters", enc);
      encountersCount += 1;
    }
  }

  if (Array.isArray(parsed.broadcasts)) {
    for (const bc of parsed.broadcasts) {
      await db.put("broadcasts", bc);
      broadcastsCount += 1;
    }
  }

  if (Array.isArray(parsed.archiveEntries)) {
    for (const entry of parsed.archiveEntries) {
      await saveArchiveEntry(entry);
      archiveCount += 1;
    }
  }

  if (Array.isArray(parsed.learningProgress)) {
    for (const rec of parsed.learningProgress) {
      await saveLearningProgress(rec);
      learningCount += 1;
    }
  }

  if (Array.isArray(parsed.customStudyCards)) {
    for (const card of parsed.customStudyCards) {
      await saveCustomStudyCard(card);
      customCardsCount += 1;
    }
  }

  if (Array.isArray(parsed.outbox)) {
    for (const msg of parsed.outbox) {
      await db.put("outbox", msg);
      outboxCount += 1;
    }
  }

  if (parsed.settings && typeof parsed.settings === "object") {
    await saveSettings({ ...DEFAULT_SETTINGS, ...parsed.settings });
  }

  return {
    encounters: encountersCount,
    broadcasts: broadcastsCount,
    archiveEntries: archiveCount,
    learningProgress: learningCount,
    customStudyCards: customCardsCount,
    outbox: outboxCount,
  };
}
