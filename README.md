# Tribal OS — Council-Governed Offline Meaning Layer

Tribal OS is an offline-first communication, triage, and community-knowledge web app built for **Nicobar Islands** communities (Big Berlin Hack, 28–29 Nov 2026).

It bridges two directions on a single offline backbone:
- **Mainland → Community:** Official hazard alerts, health guidance, and welfare notices distilled into clear, high-contrast broadcasts and local-language drafts.
- **Community → Mainland & Archive:** Field symptoms, hazard reports, and living remedies/recipes/farming practices translated and structured offline into clinical referrals or consent-tagged archive entries.

---

## Philosophy — Why Tribal OS

1. **Offline is not a fallback; it is the baseline.**
   Submarine cable faults and weekly-ship logistics mean remote islands cannot depend on cloud APIs during a medical emergency or tsunami warning. Tribal OS runs as a precached PWA with IndexedDB storage and local OpenAI-compatible inference (`LM Studio`, `llama.cpp`, or `Ollama`)—zero cloud calls on the hot path.
2. **Council governance over machine invention.**
   Low-resource languages like Nicobarese cannot safely rely on unchecked LLM output in life-critical situations. Verified phrases live in a human-curated phrase bank (`src/data/phrase-bank.json`). Any AI-generated Nicobarese draft is explicitly badged **"AI draft — pending council verification"** and never presented as council-approved. Vocabulary grows only through human verification.
3. **Safety lives in deterministic code, not just model weights.**
   Small local models can make mistakes. Hard-coded clinical safety rules (`src/lib/safety/rules.ts`) run after every model response: child and general danger signs automatically escalate urgency and set `evacuation_flag = true`, and the model can never lower a rule-raised urgency. The app never prescribes or calculates doses; fever cases always display a non-dismissible Malaria RDT test-first reminder.
4. **Community ownership and informed consent (CARE principles).**
   Traditional remedies, recipes, and farming practices belong to the community. No archive entry can be written without an explicit consent tier (`public`, `community`, or `restricted`). Sacred or restricted cues automatically lock the default tier to `restricted` and require a logged reason for any override.
5. **Human-mediated, audit-first design.**
   A local field worker (CHO/ANM/MPHW) or council volunteer operates the device—the patient never has to navigate software during an emergency. Every Nicobarese translation keeps both the original input and the English translation together for clinical and council auditability.

---

## Complete Feature Set

### 1. Bidirectional Offline Translation & Meaning Extraction
- **Nicobarese ↔ English Local Translator (`src/lib/model/translator.ts`):** Translates Nicobarese input to English before meaning extraction (`ncb → en`), and translates English alerts/phrases into Nicobarese AI drafts (`en → ncb`).
- **Structured Meaning Extractor (`src/lib/model/local-client.ts`, `mock-client.ts`):** Produces a strict `TribalOSMeaningCard` JSON object (`domain`, `intent`, `urgency`, `evacuation_flag`, `entities`, `practice`, `phrase_id`, `needs_review`, `restricted_cue`) enforced via JSON Schema (`response_format: json_schema` + pure-TS validator + 1 repair retry).
- **Swappable Modes (`VITE_MODEL_MODE` / `VITE_TRANSLATOR_MODE`):** Run `mock` (in-browser, zero dependencies) or `local` (LM Studio / `llama.cpp` / `Ollama` on LAN or `127.0.0.1`) independently.

### 2. Hard-Coded Clinical, Legal & Governance Safety Layer (`src/lib/safety/rules.ts`, `src/lib/protocols/matcher.ts`)
- **Child Danger-Sign Override:** Child + danger sign (`not drinking`, `unconscious`, `convulsion`, `lethargic`, Hindi equivalents) forces `urgency = critical` and `evacuation_flag = true`.
- **General Danger-Sign Override:** Any-age `unconscious`, `convulsion`, `severe bleeding`, `difficulty breathing`, or `chest pain and breathless` raises urgency to at least `high` and sets `evacuation_flag = true`.
- **Offline Official Protocol Registry (`src/data/protocols.json`):** Deterministically matches every intake against 11 curated Protocol Cards distilled from **19 official Indian legal, clinical, and indigenous-data sources** across three layers:
  - *Contact & Access:* Non-overridable **PVTG hard stops** (*Sentinelese 5 km sea buffer*, *Jarawa Policy 2004*, *Shompen Policy 2015*), permit/no-photography checks (*ANPATR 1956, Rules 1957, Amendment 2012*), and community consent authority (*Tribal Councils Regulation 2009*).
  - *Health:* Mandatory test-before-treat reminders (*Malaria Guidelines 2013, Elimination Strategy 2023–27, MPHW Module 2025*), non-prescribing boundary (*Drugs Rules 1945 Schedule K*), *Telemedicine Practice Guidelines 2020*, and *NHSRC STGs / HWC CPHC* island referral ladder (`BJR Hospital Car Nicobar`, `CHC Nancowry`, `PHC Campbell Bay`).
  - *Knowledge & Data:* *Biological Diversity Act 2002/2023*, *Nagoya Protocol (PIC/MAT)*, *People's Biodiversity Register 2013*, and *CARE Principles*.
- **No Prescribing:** No prescribe/dispense actions; only named public protocol logging (`Log first aid (protocol)`) and printable **Telemedicine-2020-compliant** clinical English referral notes (including original Nicobarese text when translated).

### 3. Seven Offline Screens
- **Screen 1 — Field Worker Intake (`/` & `/intake`):** Direction tabs (`To mainland` | `To tribe` | `Archive`), inline input language selector (`English` | `Hindi` | `Nicobarese (ncb → EN)`), 5 one-click demo chips, best-effort Web Speech API dictation (`en-IN` / `hi-IN`), Translation Bridge card, structured result card, Phrase Panel, cited **Applicable Official Protocols** cards, safety callouts, and one-click actions (Confirm & log, Log first aid protocol, Start referral + **Vonage SMS dispatch**, Open in Announcer, Send to archive).
- **Screen 2 — Council Announcer (`/announcer`):** Alert selector bound to non-retired phrase-bank entries, live English + Hindi preview, on-demand **"Translate to Nicobarese"** local draft generator, mandatory simulated-alert disclaimer, full-screen dark-mode **Broadcast** overlay readable from 2–3 metres, Gradium / `speechSynthesis` audio playback, **Vonage Verified Alert SMS** dispatch, and IndexedDB broadcast logging.
- **Screen 3 — Knowledge Archive (`/archive`):** Accepts handoffs from Intake or extracts new notes in English, Hindi, or Nicobarese (preserving both original Nicobarese and English translation). Mandatory consent form (`tier`, `DEMO`-prefixed operator tag, `purpose`, `reviewDate`, `sourceLabel`, demo checkbox, and required `overrideReason` if lowering `restricted`). Searchable and filterable master-detail viewer.
- **Screen 4 — Learn Nicobarese (`/learn`):** Offline language-learning companion for newly posted field workers, doctors, and volunteers. Includes a deck switcher between **Car Dictionary (27 verified reference words)** (`Car ↔ English`) and **Field Protocol Phrases (8)**, a 4-option **Quick Quiz** with streak & mastery tracking, and a **Phrase Sandbox** to translate everyday English phrases and save personal study cards offline.
- **Screen 5 — Indigenous Marketplace (`/marketplace`):** Ethical cooperative e-commerce connecting **Nicobarese** and **Karen** artisans directly with buyers while strictly enforcing India's **PATR** safeguard. Includes **9 illustrated offline-precached commodities** (Nicobari *Hodi* miniature canoes, *To Chanvi Pati* miniature huts, coconut shell & coir crafts, cane & bamboo basketry, fallen-timber Andaman Padauk woodwork, legally permitted washed-up seashell décor, Karen Musley rice & Nicobari spices, GI-tagged *Chatrai-Hileuoi* Pandanus mats, and *Tavi-i-Ngaich* virgin coconut oil), transparent **80% Direct-to-Artisan / 15% Community Infrastructure Fund / 5% Consolidated Island Hub** splits, provenance storytelling, offline demo ordering, AI-assisted vernacular onboarding (`ncb → EN`), and full **Vonage integration** (Order & Payout SMS, Maritime Hub Consolidation SMS, Cooperative Lead **Verify OTP**, and **Artisan Voice Alerts**).
- **Screen 6 — Island Dashboard (`/dashboard`):** Live IndexedDB encounter counts by island and domain, rule-based **Clusters** detector (3+ health cases in one village or 2+ hazards on one island within 7 days), static **Stock + Ship Supply** panel (`weeksLeft <= shipLeadTimeWeeks + safetyWeeks`), **Awaiting Medical Officer** review queue, **Vonage SMS Outbox** with one-click **Flush Outbox**, and JSON backup export.
- **Screen 7 — Model Eval (`/eval`):** Dynamically renders `src/data/eval-results.json` (currently populated with real `Iteration 2b` Car Nicobarese eval results: `n = 606`, `54.3%` single-word recall, `51.5%` full / `87.1%` any-credit protocol key-word sentences, plus hallucination failure cases).

### 4. Voice (Gradium HD + Offline Audio)
- **Offline Precached Gradium WAVs (`public/audio/en/*.wav`):** All 8 phrase-bank English glosses are pre-rendered via `npm run generate:audio` and precached by `vite-plugin-pwa`, so Gradium HD English voice plays **100% offline in airplane mode** on `/announcer` and `/learn`.
- **Server-Side Gradium Proxy (`/api/gradium/tts`):** Vite dev/preview middleware reads `GRADIUM_API_KEY` from `.env.local` on the Node server only (never bundled into client JS) for live English **Clinical Referral Note read-aloud** on `/intake`, dictionary glosses on `/learn`, and experimental **"Gradium test"** Nicobarese previews — falling back automatically to browser `speechSynthesis` when offline.

### 5. Vonage Store-and-Forward Communications Bridge (`server/vonage-relay.mjs`, `src/lib/vonage/client.ts`, `src/lib/vonage/marketplace.ts`)
- **Offline-first SMS outbox:** Medical referral SMS, verified council alerts, marketplace order/payout SMS, and maritime hub consolidation alerts always write to IndexedDB (`outbox` store) first. When offline or when **Go Offline** is toggled, messages queue safely as `queued_offline` and flush from `/dashboard` once connectivity returns.
- **Zero secrets in the browser:** A zero-dependency local Node relay (`npm run relay` on `127.0.0.1:8787`) reads `VONAGE_API_KEY` / `VONAGE_API_SECRET` from `.env.local` and exposes `/api/vonage/health`, `/api/vonage/sms`, `/api/vonage/verify/start`, `/api/vonage/verify/check`, and `/api/vonage/voice` (supporting live Vonage REST APIs and clearly labelled `dry_run` simulation when live credentials are omitted).
- **Protocol-safe & accessible payloads:** Referral SMS is blocked in code during a PVTG hard stop, capped at 360 chars, and stamped `"No drugs prescribed (Schedule K)"`. Announcer SMS sends only verified English/Hindi glosses. Marketplace supports **Order & Payout SMS**, **Car Nicobar / Port Blair Hub Consolidation SMS**, **Cooperative Lead Verify OTP**, and **Artisan Voice Alerts** (NCCO talk + local speech preview).

### 6. Offline PWA & Persistence
- **Service Worker (`vite-plugin-pwa`):** Precaches the app shell, all JSON data (including `protocols.json`), offline Gradium WAVs, and locally bundled fonts (`Geist` / `Inter Variable` / `IBM Plex Mono`) for full Wi-Fi-off and DevTools Offline reloads.
- **IndexedDB (`tribal-os` v4 via `idb`):** Persists `encounters`, `broadcasts`, `archiveEntries`, `settings`, `learningProgress`, `customStudyCards`, `outbox`, `marketplaceListings`, and `marketplaceOrders` locally on-device with JSON export/import.

---

## When to Use What

### By User Scenario (Which Screen & Direction?)

| Situation | Screen | Settings / Action | What Happens |
| --- | --- | --- | --- |
| **Villager reports a sick child or injury (in Nicobarese)** | `/intake` | Direction: **To mainland**, Language: **Nicobarese (ncb → EN)** | Translates Nicobarese → English, extracts symptoms/urgency, fires danger-sign safety rules, and lets you generate a printable **Clinical Referral Note** containing both languages. |
| **Field worker logs a mild adult fever (in English/Hindi)** | `/intake` | Direction: **To mainland**, Language: **English** or **Hindi** (or Mic) | Extracts card (`medium` urgency, no evac), attaches non-dismissible **Malaria RDT reminder**, and logs offline via **Confirm and log** or **Log first aid (protocol)**. |
| **Official tsunami / cyclone / ration notice arrives** | `/intake` → `/announcer` | Direction: **To tribe** → **Open in Announcer** → **Broadcast** | Extracts deadline/place/phrase ID, translates English → Nicobarese AI draft, and opens the full-screen 2–3m dark **Broadcast** view with Hindi/English audio. |
| **Quickly broadcast a preset emergency alert** | `/announcer` | Select alert → **Translate to Nicobarese** (optional) → **Broadcast** | Skips intake extraction and broadcasts immediately from the phrase bank; logs broadcast offline. |
| **Community member shares a remedy, recipe, or farming practice** | `/intake` (`Archive`) or `/archive` | Direction: **Archive** → **Send to archive** (or **New archive entry**) | Extracts structured `practice` fields, skips acute evacuation overrides, enforces mandatory **consent tier** (`restricted` if sacred/secret cue detected), and saves offline. |
| **New doctor, volunteer, or worker wants to learn Nicobarese** | `/learn` | Tabs: **Flashcards**, **Quick Quiz**, or **Phrase Sandbox** | Practice Car dictionary words & phrase-bank cards with Gradium/`hi-IN` audio, generate on-demand Nicobarese AI study drafts (badged unverified), quiz yourself, and save custom study cards offline. |
| **Artisan onboards a craft or buyer explores ethical island goods** | `/marketplace` | Filter by Community/Category/GI, click **View provenance & order**, or **Onboard Artisan Listing** | Enforces PATR safeguards (Nicobarese & Karen cooperatives only), translates Nicobarese stories (`ncb → EN`), shows GI & sustainable sourcing provenance, and routes 80% to artisan / 15% to Community Infrastructure Fund / 5% to island hub logistics. |
| **Review island load, outbreak clusters, or ship stock** | `/dashboard` | Open `/dashboard` → **Export JSON** for backup | Shows live island/domain counts, 7-day clusters, `REORDER` stock alerts vs. ship lead time, and the **Awaiting Medical Officer** queue. |
| **Compare Base vs. Tuned model accuracy for judging** | `/eval` | Open `/eval` | Displays held-out metrics and failure examples directly from `src/data/eval-results.json`. |

### By Runtime Mode (Mock vs. Local)

| Need | `.env.local` Setting | When to Use |
| --- | --- | --- |
| **Zero-dependency offline demo / DevTools Offline test** | `VITE_MODEL_MODE=mock` and `VITE_TRANSLATOR_MODE=mock` | Rehearsing UI flows, testing PWA hard-reload with Wi-Fi off, or when no GPU/LM Studio server is running. |
| **Live local inference on LM Studio / `llama.cpp` / Ollama** | `VITE_MODEL_MODE=local` and `VITE_TRANSLATOR_MODE=local` | Live demo with a local model server (e.g., `google/gemma-4-12b` or your Distil-tuned model) on `127.0.0.1` or LAN. |
| **Hybrid (real translator + deterministic mock cards)** | `VITE_MODEL_MODE=mock` and `VITE_TRANSLATOR_MODE=local` | When your teammate's fine-tuned model is dedicated strictly to Nicobarese ↔ English translation. |

---

## Quick Start

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173`.

Optional — start the local **Vonage SMS relay** in a second terminal (reads `VONAGE_API_KEY` and optional `VONAGE_API_SECRET` from `.env.local`; runs in `dry_run` mode if `VONAGE_API_SECRET` is omitted):

```bash
npm run relay
```

Optional — regenerate offline **Gradium** English phrase audio clips (requires `GRADIUM_API_KEY` in `.env.local`):

```bash
npm run generate:audio
```

Run typecheck and unit tests:

```bash
npm run typecheck
npm test
```

---

## Offline PWA Demo Path (Wi-Fi Off / DevTools Offline)

```bash
npm run build
npm run preview
```

1. Visit `http://127.0.0.1:4173` once while online so `dist/sw.js` precaches the app shell, fonts, and data files.
2. Turn off OS Wi-Fi (airplane mode) **or** enable Chrome DevTools → Network → **Offline**.
3. Hard reload (`Cmd+Shift+R`).
4. Click any demo chip on `/intake`, extract meaning, log an encounter, and confirm it persists across reloads.

---

## Connecting a Local Model Server

Edit `.env.local`:

```bash
# Meaning extractor (mock or local)
VITE_MODEL_MODE=local
VITE_MODEL_URL=http://192.168.99.79:1234
VITE_MODEL_NAME=google/gemma-4-12b

# Bidirectional Nicobarese <-> English translator (defaults to VITE_MODEL_* if omitted)
VITE_TRANSLATOR_MODE=local
VITE_TRANSLATOR_URL=http://192.168.99.79:1234
VITE_TRANSLATOR_NAME=google/gemma-4-12b

# Server-side only (never exposed to browser): Gradium HD voice proxy & offline audio generator
GRADIUM_API_KEY=your_gradium_api_key
```

Regenerate offline Gradium WAVs for all phrase-bank entries (requires `GRADIUM_API_KEY` in `.env.local`):

```bash
npm run generate:audio
```

- **LM Studio:** Enable CORS in Developer settings (default port `1234`). `LocalClient` sends `reasoning_effort: "none"` and strict `response_format: { type: "json_schema" }`.
- **llama.cpp:** `llama-server -m /path/to/model.gguf --host 127.0.0.1 --port 8080 --alias tribal-os`
- **Ollama:** `OLLAMA_ORIGINS=* ollama serve` (default port `11434`).

Restart `npm run dev` (or re-run `npm run build && npm run preview`) after changing `.env.local`.

---

## Updating Eval Results

Replace `src/data/eval-results.json` with your completed held-out eval JSON (`"status": "complete"`), rebuild (`npm run build`), and open `/eval`.

---

*Demo. Not a medical device. Not official early warning. Synthetic or published stand-in data only.*
