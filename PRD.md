# indigenous OS — Product Requirements Document

**Product:** indigenous OS hackathon app (Big Berlin Hack, 28–29 Nov 2026)
**Audience:** Praful and a coding agent (Cursor) building the app in parallel with Distil model training
**Status:** Implementation-ready. Build against the mock first; swap to a local OpenAI-compatible endpoint when the teammate's model is ready.
**Owner:** Praful Srivastava
**Deadline:** Sunday 29 Nov 2026, 14:00 CET (Berlin) submission; live demos 15:30
**Related research:** [indigenous OS: Idea Check and App Concept](https://cursor.com/canvas/store-39e2ccfc-2bf5-418c-87fe-1c5fa10b1579/c1b90188-2b5d-46c7-8d80-1e3e1282a9be)

---

## 1. One-liner

indigenous OS is a council-governed, offline meaning layer: alerts, health advice and legal notices travel from the mainland to Nicobar communities, and living remedies, recipes and practices travel back into a community-owned archive, all starting from verified phrases and never from machine-invented Nicobarese.

---

## 2. Goals and non-goals

### Goals (hackathon cut)

1. Ship a working offline web app that a field worker, a council volunteer, and a judge can operate with Wi-Fi off.
2. Call a **meaning extractor** through a single `ModelClient`. In `MODEL_MODE=mock` it returns hand-labelled cards. In `MODEL_MODE=local` it hits an OpenAI-compatible `/v1/chat/completions` endpoint (llama.cpp or Ollama) with no other code changes.
3. Show both directions in a 3-minute demo: mainland-to-tribe (alert + notice) and tribe-to-mainland (symptom + remedy archived with a consent tag).
4. Show a base-vs-tuned eval screen fed by a JSON results file the teammate produces (this is 40% of Distil Labs judging).
5. Enforce safety in the app, not only in the model: hard-coded danger-sign rules can raise urgency and cannot be lowered by the model; the app never prescribes; archive entries require a consent tag.

### Non-goals (do not build this weekend)

- Generating or inventing Nicobarese text. The model and the app may only look up a phrase ID from the verified phrase bank, or show "no verified phrase".
- Real community recordings, real patient data, or contacting the Tribal Council during the hackathon. Demo data is synthetic or cited from published papers and labelled as such.
- Autonomous prescribing, medication dosing, or count-based dispensing ("the 21st fever case gets meds").
- Nicobarese speech recognition. Gradium does not support Hindi or Nicobarese. The mic button uses the browser Web Speech API for English or Hindi only, and is best-effort.
- A production sync server, auth beyond a simple demo lock, maps with real GIS, or ship-schedule APIs.
- Legal advice, Forest Rights Act workflow, or taking a position on the Great Nicobar project.
- Fine-tuning, dataset generation, or Distil Labs training (the teammate owns that).

---

## 3. Users and personas

| Persona | Who | What they do in the app | Demo role |
| --- | --- | --- | --- |
| Field worker (CHO / ANM / MPHW) | Community health officer, auxiliary nurse midwife, or multipurpose health worker at a Health and Wellness Centre | Types or dictates a note; confirms the card; starts a referral or logs first aid | Primary operator of Screen 1 |
| Council volunteer | Village health volunteer nominated by the Tribal Council, or a Village Captain's helper | Triggers the Council Announcer; reviews archive consent tags | Operator of Screen 2 |
| Medical officer | Doctor at BJR Hospital or CHC Nancowry (not present in the demo, represented by a review queue) | Would approve protocol changes and unmatched cases; in the hackathon this is a read-only "awaiting review" list on the dashboard | Mentioned, not a full UI |
| Judge / teammate | Distil Labs or Open Innovation judge, or a teammate running the pitch | Watches Wi-Fi off, both directions, then the eval screen | Audience of Screen 5 |

The **patient or community member never holds the device**.

---

## 4. Model I/O contract

This is the single contract between the app, the mock, and the teammate's Distil-tuned model. Do not drift from it. If the teammate must change a field, update this file, `mock-cards.json`, the mock client, and the TypeScript types in the same change.

### 4.1 Input

```json
{
  "utterance": "string, English or Hindi or romanised Hindi, required, 1–2000 characters",
  "direction": "to_tribe | to_mainland | archive",
  "locale": "en | hi",
  "context": {
    "island": "car_nicobar | nancowry | katchal | teressa | great_nicobar | unknown",
    "village": "string or empty",
    "role": "field_worker | council_volunteer | medical_officer | other"
  }
}
```

`direction` mapping:

- `to_tribe` — official alert or notice going to the community (Announcer, Plain Words).
- `to_mainland` — field note going to a clinic or control room (symptom, hazard report).
- `archive` — a practice, remedy, recipe or farming note destined for the Knowledge Archive.

### 4.2 Output (the card)

The model must return a single JSON object, no markdown fences, matching the schema in §4.3. The app parses, validates, then applies the safety rule layer (§11) before display.

### 4.3 JSON Schema

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://indigenous-os.local/schema/meaning-card.json",
  "title": "IndigenousOSMeaningCard",
  "type": "object",
  "additionalProperties": false,
  "required": [
    "domain",
    "intent",
    "urgency",
    "evacuation_flag",
    "entities",
    "practice",
    "phrase_id",
    "needs_review",
    "restricted_cue"
  ],
  "properties": {
    "domain": {
      "type": "string",
      "enum": ["health", "hazard", "legal_welfare", "knowledge_practice", "other"]
    },
    "intent": {
      "type": "string",
      "enum": [
        "symptom_report",
        "evacuate",
        "deadline_notice",
        "ask_help",
        "share_remedy",
        "share_recipe",
        "share_farming",
        "other"
      ]
    },
    "urgency": {
      "type": "string",
      "enum": ["low", "medium", "high", "critical"]
    },
    "evacuation_flag": { "type": "boolean" },
    "entities": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["type", "text"],
        "properties": {
          "type": {
            "type": "string",
            "enum": [
              "symptom",
              "place",
              "deadline",
              "plant",
              "ingredient",
              "duration",
              "people_count"
            ]
          },
          "text": { "type": "string", "minLength": 1, "maxLength": 200 }
        }
      }
    },
    "practice": {
      "oneOf": [
        { "type": "null" },
        {
          "type": "object",
          "additionalProperties": false,
          "required": ["type", "materials", "use", "preparation"],
          "properties": {
            "type": {
              "type": "string",
              "enum": ["medicine", "recipe", "farming", "craft", "cultural"]
            },
            "materials": {
              "type": "array",
              "items": { "type": "string" }
            },
            "use": { "type": "string" },
            "preparation": { "type": "string" }
          }
        }
      ]
    },
    "phrase_id": {
      "oneOf": [
        { "type": "null" },
        { "type": "string", "pattern": "^ph_[a-z0-9_]+$" }
      ]
    },
    "needs_review": { "type": "boolean" },
    "restricted_cue": { "type": "boolean" }
  }
}
```

Constraints the app also enforces after parse:

- If `domain` is not `knowledge_practice`, `practice` must be `null`.
- If `domain` is `knowledge_practice`, `practice` should be a non-null object (if missing, set `needs_review: true` and allow the user to fill it).
- `phrase_id`, if not `null`, must exist in the phrase bank. If it does not, treat as `null` and show "no verified phrase".
- The model never returns Nicobarese or Hindi phrase text. It returns an ID or `null`.
- `restricted_cue: true` forces the archive consent default to `restricted` and flags the entry for council review. The model cannot set the consent tier itself.

### 4.4 Example cards

#### Health (tribe → mainland)

Input:

```json
{
  "utterance": "3 year old boy, fever for 3 days, vomiting, not drinking, village Mus, Car Nicobar",
  "direction": "to_mainland",
  "locale": "en",
  "context": { "island": "car_nicobar", "village": "Mus", "role": "field_worker" }
}
```

Output:

```json
{
  "domain": "health",
  "intent": "symptom_report",
  "urgency": "critical",
  "evacuation_flag": true,
  "entities": [
    { "type": "symptom", "text": "fever" },
    { "type": "symptom", "text": "vomiting" },
    { "type": "symptom", "text": "unable to drink" },
    { "type": "duration", "text": "3 days" },
    { "type": "place", "text": "Mus, Car Nicobar" }
  ],
  "practice": null,
  "phrase_id": "ph_health_danger_child",
  "needs_review": false,
  "restricted_cue": false
}
```

#### Hazard (mainland → tribe, then field report back)

Input:

```json
{
  "utterance": "Tsunami warning from INCOIS, waves 3 to 5 metres expected in 20 minutes, move coastal villages to higher ground, vessels to deep sea",
  "direction": "to_tribe",
  "locale": "en",
  "context": { "island": "unknown", "village": "", "role": "council_volunteer" }
}
```

Output:

```json
{
  "domain": "hazard",
  "intent": "evacuate",
  "urgency": "critical",
  "evacuation_flag": true,
  "entities": [
    { "type": "duration", "text": "20 minutes" },
    { "type": "place", "text": "coastal villages" }
  ],
  "practice": null,
  "phrase_id": "ph_hazard_tsunami_warning",
  "needs_review": false,
  "restricted_cue": false
}
```

#### Legal / welfare notice (mainland → tribe)

Input:

```json
{
  "utterance": "Smart PDS 2.0: ration card holders must update incomplete Aadhaar-linked details at the Civil Supplies circle office by 15 December 2026 or services may be blocked",
  "direction": "to_tribe",
  "locale": "en",
  "context": { "island": "nancowry", "village": "", "role": "council_volunteer" }
}
```

Output:

```json
{
  "domain": "legal_welfare",
  "intent": "deadline_notice",
  "urgency": "medium",
  "evacuation_flag": false,
  "entities": [
    { "type": "deadline", "text": "15 December 2026" },
    { "type": "place", "text": "Civil Supplies circle office" }
  ],
  "practice": null,
  "phrase_id": "ph_welfare_ration_update",
  "needs_review": false,
  "restricted_cue": false
}
```

#### Knowledge practice (tribe → archive)

Input:

```json
{
  "utterance": "PUBLISHED STAND-IN, not a new community recording: a decoction of the leaves of a local plant is used as a home remedy for mild fever, prepared by boiling a handful of leaves in water. Source: published ethnomedicine survey of Car Nicobar.",
  "direction": "archive",
  "locale": "en",
  "context": { "island": "car_nicobar", "village": "", "role": "field_worker" }
}
```

Output:

```json
{
  "domain": "knowledge_practice",
  "intent": "share_remedy",
  "urgency": "low",
  "evacuation_flag": false,
  "entities": [
    { "type": "plant", "text": "local plant leaves (unnamed in demo)" },
    { "type": "ingredient", "text": "water" }
  ],
  "practice": {
    "type": "medicine",
    "materials": ["leaves of a local plant", "water"],
    "use": "mild fever, home remedy (published stand-in)",
    "preparation": "boil a handful of leaves in water to make a decoction"
  },
  "phrase_id": null,
  "needs_review": true,
  "restricted_cue": false
}
```

Do not name a real medicinal species in seed or demo copy unless the exact wording is copied from a cited paper and labelled "published stand-in". Prefer generic "local plant" in the hackathon UI so the demo does not look like it is extracting new traditional knowledge.

### 4.5 System prompt format

The local client sends one system message and one user message. The system prompt is stored in `src/lib/model/system-prompt.ts` and must stay identical between training-time instructions (if the teammate uses it) and inference.

```
You are the indigenous OS meaning extractor. Read one utterance and return a single JSON object that matches the IndigenousOSMeaningCard schema. No markdown, no preamble, no trailing text.

Rules:
- Detect domain as one of: health, hazard, legal_welfare, knowledge_practice, other.
- Detect intent as one of: symptom_report, evacuate, deadline_notice, ask_help, share_remedy, share_recipe, share_farming, other.
- Set urgency to low, medium, high, or critical.
- Set evacuation_flag true only for immediate movement to safety or emergency referral/evacuation.
- Extract entities with type in: symptom, place, deadline, plant, ingredient, duration, people_count.
- practice is an object only when domain is knowledge_practice; otherwise null.
- phrase_id must be one of the IDs in the phrase bank below, or null. Never invent an ID. If no phrase clearly fits, return null.
- Never write Nicobarese, never invent a translation, never prescribe a drug or a dose.
- Set needs_review true if you are uncertain, if a phrase is missing, or if a practice entry is incomplete.
- Set restricted_cue true if the utterance suggests sacred, secret, or restricted knowledge. You do not set the consent tier.

Phrase bank (id — domain/intent — meaning in English):
{PHRASE_BANK_LINES}

Return only the JSON object.
```

The user message is:

```
direction: {direction}
locale: {locale}
island: {island}
village: {village}
role: {role}

utterance:
{utterance}
```

`PHRASE_BANK_LINES` is generated at runtime from the phrase bank file as one line per phrase:

```
ph_hazard_tsunami_warning — hazard/evacuate — tsunami warning, move to higher ground
```

Do not include the Nicobarese field in the prompt (it is `PENDING_VERIFICATION` and must not be treated as model-writable text).

### 4.6 Urgency display mapping

| urgency | Badge | Colour token |
| --- | --- | --- |
| `low` | GREEN | success / green |
| `medium` | AMBER | warning / amber |
| `high` | AMBER | warning / amber (label still says HIGH) |
| `critical` | RED | danger / red |

`evacuation_flag: true` always shows a visible "EVACUATION" chip. For the hackathon, result cards on Screen 1 are read-only (except filling in a missing `practice` object per §4.3 and archive consent per §7); if urgency/evac editing is added later, clearing `evacuation_flag` must require an explicit logged override.

---

## 5. ModelClient interface

File: `src/lib/model/client.ts`

```ts
export type Direction = "to_tribe" | "to_mainland" | "archive";
export type Locale = "en" | "hi";
export type Island =
  | "car_nicobar"
  | "nancowry"
  | "katchal"
  | "teressa"
  | "great_nicobar"
  | "unknown";

export interface ModelInput {
  utterance: string;
  direction: Direction;
  locale: Locale;
  context: {
    island: Island;
    village: string;
    role: "field_worker" | "council_volunteer" | "medical_officer" | "other";
  };
}

export interface Entity {
  type:
    | "symptom"
    | "place"
    | "deadline"
    | "plant"
    | "ingredient"
    | "duration"
    | "people_count";
  text: string;
}

export interface Practice {
  type: "medicine" | "recipe" | "farming" | "craft" | "cultural";
  materials: string[];
  use: string;
  preparation: string;
}

export interface MeaningCard {
  domain: "health" | "hazard" | "legal_welfare" | "knowledge_practice" | "other";
  intent:
    | "symptom_report"
    | "evacuate"
    | "deadline_notice"
    | "ask_help"
    | "share_remedy"
    | "share_recipe"
    | "share_farming"
    | "other";
  urgency: "low" | "medium" | "high" | "critical";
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
```

### 5.1 Mock implementation (`src/lib/model/mock-client.ts`)

Behaviour:

1. Normalise the utterance (trim, lowercase, collapse whitespace).
2. Filter entries in `src/data/mock-cards.json`:
   - If `match.direction` is present and non-empty, treat it as a **hard filter** (`match.direction.includes(input.direction)`).
   - If `match.requireAny` is present and non-empty, require at least one keyword from `match.requireAny` to appear in the normalised utterance (prevents e.g. `"child fever"` without danger signs from falsely matching `seed_health_child_danger`).
3. Score remaining entries by keyword overlap against `match.keywords`.
4. An entry qualifies if either (a) it matches at least 1 keyword in `match.strongKeywords` (when present), or (b) it matches at least 2 keywords in `match.keywords`. Return a deep copy of the highest-scoring qualifying entry's `card`.
5. Else return a safe fallback card: `domain: "other"`, `intent: "other"`, `urgency: "low"`, `evacuation_flag: false`, `entities: []`, `practice: null`, `phrase_id: null`, `needs_review: true`, `restricted_cue: false`.
6. After the card is chosen, run the safety rule layer (§11) in the app (not inside the mock alone), so mock and local share the same rules.

Latency: the mock should `await` 400–800 ms so the UI can show a loading state that also works with the local model.

`mock-cards.json` lives at the repo root (`./mock-cards.json`) and is copied or imported into `src/data/mock-cards.json`. Keep them in sync; `./mock-cards.json` is the source of truth for this PRD.

### 5.2 Local implementation (`src/lib/model/local-client.ts`)

POST `{MODEL_URL}/v1/chat/completions` with a 20-second `AbortController` timeout and body:

```json
{
  "model": "{MODEL_NAME}",
  "temperature": 0,
  "messages": [
    { "role": "system", "content": "{system prompt from §4.5}" },
    { "role": "user", "content": "{user message from §4.5}" }
  ]
}
```

Parse `choices[0].message.content`:
1. Strip any `<think>[\s\S]*?</think>` reasoning block (Qwen3 models may emit this by default).
2. Strip markdown code fences (` ```json ` / ` ``` `) if present.
3. `JSON.parse` and validate against the schema.

On network error, timeout, invalid JSON, or schema failure, surface a clear error in the UI and do not invent a card. Optional one retry on invalid JSON with a short repair prompt ("Return only valid JSON matching the schema") — if that also fails, stop.

This shape works for llama.cpp (`llama-server --port 8080`, OpenAI-compatible) and Ollama (`http://127.0.0.1:11434/v1/chat/completions`, with `OLLAMA_ORIGINS=*` when called directly from a Vite SPA). Do not call any cloud LLM from the hot path. The Wi-Fi-off demo depends on this.

### 5.3 Environment switch

**Stack decision:** Use **Vite + React + TypeScript + `vite-plugin-pwa`** as the default stack. Because `MockClient` runs in-browser, it survives both OS Wi-Fi off and Chromium DevTools "Offline" mode (whereas a Next.js `/api/extract` route breaks under DevTools Offline because Chromium blocks `127.0.0.1` fetches unless precached).

`.env.local` (never commit secrets; none are needed):

```
VITE_MODEL_MODE=mock
VITE_MODEL_URL=http://127.0.0.1:8080
VITE_MODEL_NAME=indigenous-os
```

| Variable | Values | Default |
| --- | --- | --- |
| `VITE_MODEL_MODE` | `mock` \| `local` | `mock` |
| `VITE_MODEL_URL` | origin of the OpenAI-compatible server, no trailing slash | `http://127.0.0.1:8080` |
| `VITE_MODEL_NAME` | model id the local server expects | `indigenous-os` |

Factory: `getModelClient(): ModelClient` reads `import.meta.env.VITE_MODEL_MODE` (default `"mock"`) and returns the mock or local client. A small "Model: mock | local" chip in the app header reflects the live mode so a judge can see it. Changing mode requires a rebuild or dev-server restart; do not add a runtime toggle that accidentally hits a cloud API.

---

## 6. Verified phrase bank

File: `src/data/phrase-bank.json`

Every Nicobarese string in this project is a placeholder. **Do not invent, transliterate, or "guess" Nicobarese.** Until a Nicobarese speaker and the Tribal Council approve a phrase, the `nicobarese` field is the literal token `PENDING_VERIFICATION`.

### 6.1 Record format

```json
{
  "id": "ph_hazard_tsunami_warning",
  "domain": "hazard",
  "intent": "evacuate",
  "english_gloss": "Tsunami warning. Move to higher ground. Vessels to deep sea.",
  "hindi": "सूनामी चेतावनी। ऊँची जगह पर जाएँ। नावों को गहरे समुद्र में ले जाएँ।",
  "nicobarese": "PENDING_VERIFICATION",
  "source": "placeholder; official alert templates exist in the A&N SEOC SOP (siren codes). Not a dictionary citation.",
  "verification_status": "unverified",
  "dialect": "car"
}
```

| Field | Rules |
| --- | --- |
| `id` | `ph_` + slug, unique, matches `phrase_id` on cards |
| `domain`, `intent` | Same enums as the card |
| `english_gloss` | The meaning shown when Nicobarese is pending |
| `hindi` | May be a careful Hindi rendering for the demo; still mark unverified if not checked by a speaker |
| `nicobarese` | Always `PENDING_VERIFICATION` in this repo unless a later change cites a verbatim dictionary entry and a reviewer confirms the citation |
| `source` | Where the English/Hindi meaning came from. Never claim a dictionary citation you have not opened and copied |
| `verification_status` | `unverified` \| `pending_council` \| `verified` \| `retired` |
| `dialect` | `car` \| `nancowry` \| `other` \| `unspecified` |

Seed the bank with at least these IDs (all `verification_status: "unverified"`, `nicobarese: "PENDING_VERIFICATION"`):

| id | domain / intent | english_gloss | hindi (unverified demo gloss) |
| --- | --- | --- | --- |
| `ph_hazard_tsunami_warning` | `hazard` / `evacuate` | Tsunami warning. Move to higher ground. Vessels to deep sea. | सूनामी चेतावनी। ऊँची जगह पर जाएँ। नावों को गहरे समुद्र में ले जाएँ। |
| `ph_hazard_cyclone_warning` | `hazard` / `evacuate` | Cyclone warning. Stay indoors. Do not go to sea. | चक्रवात चेतावनी। घर के अंदर रहें। समुद्र में न जाएँ। |
| `ph_health_danger_child` | `health` / `symptom_report` | This child needs urgent care. We will go to the hospital. | इस बच्चे को तुरंत इलाज की ज़रूरत है। हम अस्पताल जाएँगे। |
| `ph_health_fever_rdt` | `health` / `symptom_report` | We need to test for malaria before any malaria medicine. | मलेरिया की कोई भी दवा देने से पहले मलेरिया की जाँच ज़रूरी है। |
| `ph_health_ors` | `health` / `symptom_report` | Give oral rehydration (ORS) for diarrhoea. Return if worse. | दस्त के लिए ओआरएस (ORS) घोल दें। हालत बिगड़ने पर वापस आएँ। |
| `ph_welfare_ration_update` | `legal_welfare` / `deadline_notice` | Please update your ration card details at the office by the date on the notice. | कृपया नोटिस पर दी गई तारीख़ तक कार्यालय में अपने राशन कार्ड का विवरण अपडेट कराएँ। |
| `ph_general_ask_repeat` | `other` / `other` | Please say that again, slowly. | कृपया वह बात धीरे से दोबारा कहें। |
| `ph_general_help_coming` | `hazard` / `ask_help` | Help is coming. Stay together. | मदद आ रही है। साथ रहें। |

UI rule: wherever Nicobarese would appear, show a clearly styled badge **"Pending council verification"** and the English (and Hindi) gloss. Never display `PENDING_VERIFICATION` as if it were a phrase, and never hide the badge.

---

## 7. Data models (IndexedDB)

Use a thin wrapper (e.g. `idb`) with database name `indigenous-os` and version `1`. No network writes. Export/import JSON is a should-have for backup before the pitch.

### Stores

**`encounters`** — every extract the user confirmed (or auto-saved after extract).

```ts
interface EncounterRecord {
  id: string; // crypto.randomUUID()
  createdAt: string; // ISO
  input: ModelInput;
  rawCard: MeaningCard; // model output before safety rules
  card: MeaningCard; // after safety rules
  safetyOverrides: string[]; // e.g. ["raised urgency low→critical: child cannot drink"]
  island: Island;
  village: string;
  status: "draft" | "logged" | "referred" | "broadcast";
  referralNote?: string; // generated clinical English summary when status === "referred"
}
```

**`broadcasts`** (only non-`retired` phrases from the phrase bank may be broadcast)

```ts
interface BroadcastRecord {
  id: string;
  createdAt: string;
  phraseId: string;
  alertType: string;
  island: Island;
  hindi: string;
  nicobareseStatus: "PENDING_VERIFICATION";
  verification_status: "unverified" | "pending_council" | "verified";
}
```

**`archiveEntries`**

```ts
interface ArchiveEntry {
  id: string;
  createdAt: string;
  encounterId: string | null;
  card: MeaningCard;
  title: string;
  body: string; // original note
  consent: {
    tier: "public" | "community" | "restricted";
    whoAgreed: string; // demo: operator name or "DEMO — not a real consent"
    purpose: string;
    reviewDate: string; // ISO date
    benefitSharingNoted: boolean;
    overrideReason?: string; // required when lowering a restricted_cue default
  };
  sourceLabel: "synthetic" | "published_standin" | "demo";
  island: Island;
}
```

An archive entry **cannot be written** if `consent.tier` is missing. Default tier is `community`. If `restricted_cue` is true, default is `restricted` and the user may not lower it without typing a reason (logged). For the hackathon, `whoAgreed` must start with `DEMO` so it cannot be mistaken for real consent.

**`settings`** — singleton `{ island, village, role, locale }`.

Phrase bank and mock cards are static JSON in the bundle, not IndexedDB.

---

## 8. Screens and acceptance criteria

Priority order is build order. Ship 1 and 2 for the demo even if 3–5 are thin.

### 8.1 Screen 1 — Field worker intake (MUST)

Route: `/` or `/intake`

**Layout**

- Header: app name "indigenous OS", model-mode chip, offline chip, settings (island, village, role, locale).
- Direction toggle: To mainland / To tribe / Archive (maps to `direction`).
- Text area for the note (placeholder in English and Hindi).
- Mic button: Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`), `lang` = `en-IN` or `hi-IN` from locale. If unsupported, hide the button and show "Voice input not supported in this browser". Speech is a convenience; typed text is the source of truth.
- Primary button: "Extract meaning".
- Result card:
  - Domain and intent as plain labels.
  - Urgency badge (RED / AMBER / GREEN) per §4.6.
  - Evacuation chip if flag is true.
  - Entity list (type + text).
  - If `practice` is non-null, show type, materials, use, preparation.
  - Phrase panel: if `phrase_id` resolves, show English gloss, Hindi, and the pending-verification badge instead of Nicobarese. If `phrase_id` is null, show **"no verified phrase"**.
  - If safety rules changed the card, show a short "Safety rules applied" list.
- Actions: "Confirm and log", "Start referral" (health/hazard with evac or critical), "Open in Announcer" (optional convenience for `to_tribe` cards with a resolved `phrase_id`, passing `phrase_id` via router state), "Send to archive" (`knowledge_practice` — navigates to `/archive` with the extracted card, utterance, and `encounterId` in router state and pre-opens the consent form). Referral writes a one-page referral note (clinical English, suggested specialty left as a short heuristic: child + danger sign → paediatrics; otherwise "general / medical officer"), saves it to `EncounterRecord.referralNote`, and marks status `referred`.
- Demo utterance chips: 4 one-click chips for the scripted utterances in §12; each chip sets `utterance`, `direction`, and (where relevant) `island` and `village`.

**Acceptance criteria**

- [ ] Typing the child-fever seed utterance and extracting in mock mode yields `domain: health`, `urgency: critical` (after rules if needed), `evacuation_flag: true`, and phrase `ph_health_danger_child`.
- [ ] A mild adult-fever utterance that mentions fever but no danger signs still shows a visible reminder: "Test for malaria (RDT) before any antimalarial" — this is a hard-coded rule, not a prescription.
- [ ] An unknown utterance returns the fallback card and "no verified phrase", with no crash.
- [ ] Mic failure does not clear the text area.
- [ ] Confirm and log writes one `encounters` record that survives a full page reload with Wi-Fi off.
- [ ] The card never prints a fabricated Nicobarese string.

### 8.2 Screen 2 — Council Announcer (MUST)

Route: `/announcer`

**Layout**

- A list or select of alert types bound to hazard (and optionally welfare) phrase IDs: Tsunami warning, Cyclone warning, Help is coming, Ration notice.
- Preview pane: English gloss, Hindi, Nicobarese shown as the pending-verification badge (not fake script).
- A one-line source of the trigger: "Simulated official alert — demo. The app does not originate official warnings."
- Primary button: "Broadcast".
- Broadcast view: full-screen (or almost), large Hindi + English, badge, optional `speechSynthesis` for Hindi or English audio (not Nicobarese). A "End broadcast" control.
- Log the broadcast in IndexedDB.

**Acceptance criteria**

- [ ] Choosing "Tsunami warning" previews `ph_hazard_tsunami_warning` with the pending badge.
- [ ] Broadcast is readable from 2–3 metres on a laptop screen.
- [ ] Audio, if available, is Hindi or English only.
- [ ] Copy on the screen states the app does not issue official warnings.

### 8.3 Screen 3 — Knowledge Archive (SHOULD)

Route: `/archive`

**Layout**

- "New entry" uses the intake screen with direction pre-set to `archive`, or a compact note field that calls the same `ModelClient`.
- Before save: mandatory consent block — tier (`public` | `community` | `restricted`), who agreed (pre-filled `DEMO — not a real consent`), purpose, review date, `sourceLabel` selector (`demo` | `published_standin` | `synthetic`, defaulting to `published_standin` for the seed remedy or `demo` otherwise), checkbox "I understand this is demo data and not a community recording". If `restricted_cue` is true and the user lowers the tier from `restricted`, require a non-empty `overrideReason` before enabling Save.
- List of entries with search (title, body, materials, island) and filter by tier and domain.
- Detail view shows the card, consent tag, and `sourceLabel`.
- Banner: "Hackathon demo uses synthetic or published stand-in material only."

**Acceptance criteria**

- [ ] Save is disabled until a tier is chosen and the demo-data checkbox is ticked.
- [ ] `restricted_cue: true` defaults the tier to `restricted`.
- [ ] Search finds the seed remedy by "fever" or "decoction".
- [ ] No entry is stored without a consent object.

### 8.4 Screen 4 — Island dashboard (SHOULD)

Route: `/dashboard`

**Layout**

- Counts of logged encounters by island and by domain (simple list or bars; a geographic map is optional and must work offline — do not load Mapbox).
- "Clusters": a simple rule, e.g. 3+ health encounters in the same village in 7 days, or 2+ hazard reports, shown as a list (not a trained model).
- Stock + ship panel, **static demo data** in `src/data/stock-demo.json`: e.g. ORS "3 weeks left", next ship "4 weeks", status "reorder"; paracetamol "8 weeks left", "ok". Include a one-line formula in the UI: "Reorder when stock weeks ≤ ship lead time + safety weeks." Suggested shape for `src/data/stock-demo.json`:

```json
{
  "shipLeadTimeWeeks": 4,
  "safetyWeeks": 1,
  "island": "nancowry",
  "note": "Static demo data (weekly-ship supply constraint reported for CHC Nancowry).",
  "items": [
    { "id": "ors", "name": "ORS sachets", "weeksLeft": 3 },
    { "id": "rdt", "name": "Malaria RDT kits", "weeksLeft": 4 },
    { "id": "paracetamol", "name": "Paracetamol tablets", "weeksLeft": 8 }
  ]
}
```
- "Awaiting medical officer" list: encounters with `needs_review` or critical health.

**Acceptance criteria**

- [ ] Logging two encounters on different islands updates the counts after navigation (no server).
- [ ] Stock panel is visible with the ship-lead-time message.
- [ ] Empty state is a short sentence, not a blank page, if no encounters exist.

### 8.5 Screen 5 — Eval (MUST, can be visually simple)

Route: `/eval`

Reads a static file `src/data/eval-results.json` (see §10). The teammate replaces this file when they have numbers. Until then, ship a clearly labelled **placeholder** file with `status: "pending"` and empty or example metrics so the UI can be built.

**Layout**

- Title: "Base vs tuned vs cloud, held-out set".
- Table of metrics: domain accuracy, intent macro-F1, urgency accuracy, evacuation-flag recall, entity F1, phrase-ID exact match, correct abstention rate, valid JSON rate, restricted-cue recall — each with columns Base / Tuned / Cloud (omit the Cloud column if `models.cloud` is absent or all `cloud` metric values are `null`).
- `n` (number of held-out examples) and a generated-at timestamp.
- A short list of 3–5 example failures (id, utterance excerpt, expected, predicted) if present in the file.
- Caption: "Held-out examples were not used in training."

**Acceptance criteria**

- [ ] With `status: "pending"`, the screen explains that results are not in yet and still renders the table structure.
- [ ] Dropping in a completed JSON file and rebuilding shows the numbers without code changes.
- [ ] No metric is hard-coded in the component.

### 8.6 Shared chrome

- Navigation among the five screens.
- Offline chip: green when `navigator.onLine === false` or when a manual "Demo: pretend offline" toggle is on. For the pitch, a visible **Wi-Fi off** reminder. The extract path must not call any host other than `MODEL_URL` (local) or no host (mock).
- Footer or settings: "Demo data. Not a medical device. Not official early warning."

---

## 9. Offline / PWA requirements

- Stack: **Vite + React + TypeScript + `vite-plugin-pwa`** (committed default; see §5.3). Configure the service worker to precache the app shell, JS/CSS, phrase bank, mock cards, eval JSON, stock demo JSON, and demo audio if any.
- Must load and complete a mock extract after: (1) first visit online, (2) then DevTools "Offline" or OS Wi-Fi off, (3) hard reload. Document this path in the README.
- `MODEL_MODE=local` also works offline because the model is on localhost. If the local server is down, show a clear error, do not fall back to a cloud API.
- No analytics, no fonts from a CDN, no map tiles, no Gradium in the default path.
- Target Chromium (Chrome/Edge) for the demo. Web Speech API is Chromium-first; that is acceptable.
- Run on `http://127.0.0.1:<port>` during the pitch (some browsers treat localhost as secure for speech and PWAs).

---

## 10. Eval results file format

Path: `src/data/eval-results.json`

The teammate (or a script they run) produces this file. The app only displays it.

```json
{
  "status": "pending",
  "generatedAt": null,
  "n": 0,
  "split": "held_out",
  "notes": "Replace this file after the Distil eval run. Do not train on these examples.",
  "models": {
    "base": { "name": "Qwen3-1.7B-base (example — teammate fills actual name)" },
    "tuned": { "name": "indigenous-os Distil-tuned (example)" },
    "cloud": { "name": "optional teacher / cloud reference, or omit this key" }
  },
  "metrics": [
    {
      "id": "domain_accuracy",
      "label": "Domain accuracy",
      "base": null,
      "tuned": null,
      "cloud": null
    },
    {
      "id": "intent_macro_f1",
      "label": "Intent macro-F1",
      "base": null,
      "tuned": null,
      "cloud": null
    },
    {
      "id": "urgency_accuracy",
      "label": "Urgency accuracy",
      "base": null,
      "tuned": null,
      "cloud": null
    },
    {
      "id": "evacuation_recall",
      "label": "Evacuation-flag recall",
      "base": null,
      "tuned": null,
      "cloud": null
    },
    {
      "id": "entity_f1",
      "label": "Entity F1",
      "base": null,
      "tuned": null,
      "cloud": null
    },
    {
      "id": "phrase_id_exact",
      "label": "Phrase-ID exact match",
      "base": null,
      "tuned": null,
      "cloud": null
    },
    {
      "id": "phrase_abstention_correct",
      "label": "Correct abstention (null when no phrase fits)",
      "base": null,
      "tuned": null,
      "cloud": null
    },
    {
      "id": "valid_json_rate",
      "label": "Valid JSON rate",
      "base": null,
      "tuned": null,
      "cloud": null
    },
    {
      "id": "restricted_cue_recall",
      "label": "Restricted-cue recall",
      "base": null,
      "tuned": null,
      "cloud": null
    }
  ],
  "failures": []
}
```

When complete, set `"status": "complete"`, ISO `generatedAt`, `n` (target 100–120), numeric metrics in `[0, 1]` (display as percentages in the UI), and optional `failures`:

```json
{
  "id": "ho_017",
  "utterance": "3 year old boy, fever for 3 days, not drinking",
  "expected": { "domain": "health", "urgency": "critical", "evacuation_flag": true },
  "predicted": { "domain": "health", "urgency": "medium", "evacuation_flag": false },
  "model": "base"
}
```

---

## 11. Safety rules (hard-coded in the app)

Implement in `src/lib/safety/rules.ts`. Run on every card after model or mock output, before display and before persist. Define urgency rank as `low (0) < medium (1) < high (2) < critical (3)` so rules only ever raise urgency, never lower it.

1. **Danger-sign override (child):** When `input.direction !== "archive"` and `card.domain !== "knowledge_practice"`, if the utterance (case-insensitive) matches a child (e.g. contains `child`, `boy`, `girl`, `infant`, `year old` with age ≤ 5 when parseable, or Hindi equivalents `बच्चा`, `बच्ची`) AND a danger sign (`not drinking`, `unable to drink`, `cannot drink`, `unconscious`, `convulsion`, `letharg`, `not waking`, `no drink`, `पी नहीं`, `नहीं पी`), then set `urgency` to `critical` and `evacuation_flag` to `true` if they were lower. Push a message onto `safetyOverrides`.
2. **General danger signs (any age):** When `input.direction !== "archive"` and `card.domain !== "knowledge_practice"`, `unconscious`, `convulsion`, `not waking`, `severe bleeding`, `chest pain and breathless`, `difficulty breathing` (and close variants) raise `urgency` to at least `high` and set `evacuation_flag` to `true`. Push a message onto `safetyOverrides`.
3. **The model cannot lower a rule-raised urgency or clear a rule-set evac flag.**
4. **Malaria test reminder:** If the utterance or entities mention fever (`fever`, `बुखार`) and domain is health, attach a non-dismissible reminder on the card: "National guidance: test (RDT or microscopy) before any antimalarial. The app does not prescribe." This is UI copy, not a drug order.
5. **No prescribing:** The UI must not contain a "dispense" or "prescribe" button. A "Log first aid (protocol)" action is allowed and only records that the worker followed a named public protocol (e.g. "IMNCI danger sign — refer", "ORS for diarrhoea"). No doses are calculated.
6. **Official alerts:** The Announcer may only broadcast from the phrase bank. Copy states the app relays a simulated or official-provided alert and does not originate warnings.
7. **Consent:** Archive writes require a consent tag (§7). `restricted_cue` defaults tier to `restricted`.
8. **Scope:** Copy and settings refer to Nicobarese communities only. Do not mention or model Jarawa, Onge, Sentinelese, Shompen, or Great Andamanese.
9. **Disclaimer:** Persistent footer: "Demo. Not a medical device. Not official early warning. Synthetic or published stand-in data only."

---

## 12. Demo script mapped to screens

Total about 3 minutes. Preload the four utterances as clickable chips on the intake screen so the presenter does not type under stress. Rehearse twice with the laptop in airplane mode.

| Time | Screen | Action | What the judge should see |
| --- | --- | --- | --- |
| 0:00 | Any, then `/intake` | One-liner. State 2004 official toll (3,449 dead or missing in the Nicobars) and weekly-ship supply. Flip airplane mode / unplug Wi-Fi. Point at the offline chip and the `Model: mock` or `Model: local` chip. | Network is off; app still works |
| 0:25 | `/announcer` | Load the simulated tsunami alert (or extract it on intake with direction `to_tribe`, then open Announcer). Broadcast. | Full-screen English + Hindi, pending-verification badge, no invented Nicobarese |
| 0:55 | `/intake` | Chip: ration-card notice, direction `to_tribe`. Extract. | `legal_welfare`, deadline entity, phrase `ph_welfare_ration_update` |
| 1:25 | `/intake` | Chip: child fever, not drinking, direction `to_mainland`. Extract. Start referral. | RED, evac flag, safety rules if they fired, phrase `ph_health_danger_child` |
| 1:55 | `/intake` then `/archive` | Chip: published-stand-in remedy, direction `archive`. Extract. Save with consent tier `community` or `restricted`, checkbox ticked, `DEMO — not a real consent`. | Archive entry with visible consent tag |
| 2:30 | `/eval` | Show the table. If results are still pending, say so and show the metric list; if complete, point at urgency accuracy and evac recall, base vs tuned. | Honesty about pending vs complete |
| 2:50 | `/dashboard` or stay on eval | Close: council holds the keys; CARE; vocabulary grows only by human verification. | Dashboard counts include the cards just logged |

Backup: a 3-minute screen recording, in case live Wi-Fi theatre goes wrong.

---

## 13. Build plan (until Sun 14:00 CET)

Times are Berlin (CET). Adjust if starting later; cut from the bottom of the Could list first.

### Must (demo dies without these)

- Scaffold the app, PWA, IndexedDB wrapper, TypeScript types, schema validator.
- Phrase bank file + mock-cards wired into `MockClient`.
- `getModelClient` + env switch + local client stub (even if only tested on mock).
- Screen 1 (intake + card + log).
- Screen 2 (announcer + broadcast + pending badge).
- Screen 5 (eval UI reading the JSON file).
- Safety rules module.
- Demo utterance chips and footer disclaimer.
- README: how to run, how to go offline, how to point at llama.cpp/Ollama.

### Should (do these next)

- Screen 3 (archive + mandatory consent).
- Screen 4 (dashboard + static stock/ship panel).
- Web Speech mic (English/Hindi) and `speechSynthesis` for Announcer.
- Next.js (or Vite) extract proxy, referral note view, demo data export.

### Could (only if ahead)

- Manual "pretend offline" toggle, prettier charts, Aikido scan of the repo, a simple PIN on the dashboard, Vonage 2FA (low priority), Gradium English read-aloud of a referral note (optional, English only, not on the default path).

### Time blocks (suggested)

| When (Berlin) | Owner | Work |
| --- | --- | --- |
| Sat now–16:00 | Praful (app) | Scaffold, types, phrase bank, mock client, Screen 1 shell |
| Sat 16:00–20:00 | Praful | Finish Screen 1, Screen 2, safety rules, PWA offline check |
| Sat 20:00–22:00 | Praful | Screen 5, Screen 3 if time, demo chips |
| Overnight | Teammate | Full Distil run (times in the playbook are unverified: plan for 6–12 h) |
| Sun 08:00–11:00 | Both | Plug `MODEL_MODE=local`, smoke-test extracts, drop in `eval-results.json`, Screen 4 if missing, Aikido if time |
| Sun 11:00–13:30 | Both | Two rehearsals in airplane mode, backup recording, README, submit before 14:00 |
| Sun 15:30 | Both | Live demo |

---

## 14. Tracks (positioning)

| Track | Prize | One-line positioning |
| --- | --- | --- |
| Distil Labs: Going Offline | €2,500 | One small offline meaning extractor, shown against the base (and optional cloud) model on a held-out set; Wi-Fi off on stage. |
| Open Innovation | €10,000 | A council-governed OS that carries alerts, health and notices to communities and practices back into a community-owned archive, on one backbone. |
| Most Secure Build (Aikido) | €1,000 | Consent tags, access tiers, a clean scan; health and community knowledge is the story. |
| Best use of voice (Gradium) | €500 + credits | **Low priority.** Gradium supports English, French, German, Spanish, Portuguese only — not Hindi or Nicobarese. Skip unless time is left, and then only English read-aloud of a referral note. |

---

## 15. Open questions

1. Which local runtime is the teammate targeting: llama.cpp (default port 8080) or Ollama (11434)? Confirm `MODEL_URL` and `MODEL_NAME` before Sunday morning.
2. What is the actual base model id (Qwen3 0.6B vs 1.7B or other)?
3. Who writes the 100–120 held-out labels, and in which shared file format (utterances + expected cards)? The eval screen only consumes scores, but the teammate needs the set.
4. Will Hindi Web Speech work on the demo laptop without a network? If not, type the Hindi notice or use English only on stage.
5. Is the team entering Aikido? If yes, run the scan after the app compiles, not during the last hour.
6. Repo location: GitHub vs local only. This PRD does not assume a remote.
7. Phrase bank: no dictionary entries have been copied. If someone later cites Whitehead 1925, they must copy verbatim, add a page citation in `source`, and still keep `verification_status: unverified` until a speaker reviews it.

---

## 16. Repository layout (suggested)

```
indigenous-os/
  PRD.md
  DESIGN_SYSTEM.md
  mock-cards.json
  README.md
  .env.example
  src/
    styles/
      design-tokens.css
    data/
      mock-cards.json          # copy of root file, or imported from root
      phrase-bank.json
      eval-results.json
      stock-demo.json
    lib/
      model/
        types.ts
        schema.ts
        system-prompt.ts
        client.ts
        mock-client.ts
        local-client.ts
      safety/
        rules.ts
      db/
        index.ts
    app/ or pages/             # screens
```

---

## 17. Paste into Cursor — kickoff prompt

Copy everything in the block below into a new coding agent chat at the repository root (`./`). Do not invent Nicobarese. Do not add cloud LLM calls.

```
You are building the indigenous OS hackathon app described in ./PRD.md. Read ./PRD.md, ./DESIGN_SYSTEM.md, and ./mock-cards.json fully before writing code. Follow them exactly and style the UI using ./src/styles/design-tokens.css.

Goal: a production-quality, offline-first web app using Vite + React + TypeScript + vite-plugin-pwa that I can demo with Wi-Fi off and under DevTools Offline.

Implement, in order:
1. TypeScript types and a JSON Schema validator for IndigenousOSMeaningCard and ModelInput, exactly as in PRD §4.
2. src/data/phrase-bank.json with the 8 seed IDs and unverified Hindi glosses in PRD §6. Every nicobarese field is the literal string PENDING_VERIFICATION. Never invent Nicobarese words or script.
3. Copy or import ./mock-cards.json into the app. Implement MockClient keyword matching as in PRD §5.1 (direction hard filter, optional requireAny, strongKeywords single-hit or >=2 keyword hits, 400–800 ms latency).
4. LocalClient that POSTs to ${VITE_MODEL_URL}/v1/chat/completions (OpenAI-compatible) with a 20s timeout using the system prompt in §4.5, stripping <think>...</think> blocks and markdown fences before JSON.parse. Factory getModelClient() switched by VITE_MODEL_MODE=mock|local (default mock). No cloud APIs.
5. Safety rules in src/lib/safety/rules.ts (PRD §11) applied to every card.
6. IndexedDB stores: encounters, broadcasts, archiveEntries, settings (PRD §7).
7. Screens, in this order, with the acceptance criteria in PRD §8:
   - / intake (field worker): textarea, optional Web Speech mic (en-IN / hi-IN), extract, urgency badge, evac chip, entities, phrase panel or "no verified phrase", 4 demo utterance chips (setting utterance + direction + context), confirm/log, start referral (saving referralNote), open in announcer, send to archive (passing card via router state).
   - /announcer: alert types, preview with Pending council verification badge, full-screen broadcast, speechSynthesis in Hindi or English only.
   - /eval: reads src/data/eval-results.json (create a pending placeholder as in §10).
   - /archive: mandatory consent tag (with overrideReason if lowering restricted), sourceLabel, search, demo-data banner.
   - /dashboard: counts by island/domain, simple cluster rule, static stock + ship panel from src/data/stock-demo.json.
8. PWA (vite-plugin-pwa) so a mock extract works after a hard reload with the network off. README with run instructions, CORS note for Ollama/llama.cpp, and the offline demo path.
9. Persistent footer: "Demo. Not a medical device. Not official early warning. Synthetic or published stand-in data only."

Do not: generate Nicobarese; prescribe drugs or doses; call network hosts other than VITE_MODEL_URL; use real patient or community data; mention Jarawa, Onge, Sentinelese, Shompen, or Great Andamanese.

Start by scaffolding the project in this directory (do not nest an extra folder if one already exists), then implement through Screen 1 and the mock path until I can extract the child-fever seed utterance and see a RED card. Then continue down the list.
```

---

## 18. Sources and honesty notes (for copy and pitch)

Use only these claims on stage unless someone has re-checked the paper:

- Official 2004 toll in the Nicobars: 3,449 dead or missing (MHA sitrep and later reporting). Independent estimates up to 10,000 exist; if cited, say "independent estimates".
- Weekly ship as a supply constraint: reported for CHC Nancowry.
- Hypertension 57.9% among Nicobarese adults on Car Nicobar (ICMR-RMRC study, 2,600 adults).
- Submarine cable fault, Sept 2025, Nancowry and Great Nicobar on limited satellite service.
- Phrase bank is **unverified**. Do not claim the app "speaks Nicobarese".
- Demo archive entries are not community consent and are not new traditional-knowledge collection. India's Biological Diversity Act and CARE principles apply to any real later deployment.

This PRD is not legal advice and not a medical protocol.
