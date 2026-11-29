# indigenous OS: Council-Governed Offline Meaning Layer

- **Why:** Communities in the Nicobar Islands are cut off from mainland help by language and by unreliable internet. The large AI models we tested got under 2% of Car Nicobarese dictionary words right.
- **What it is:** A web app that carries messages both ways. Official alerts and health guidance go to the community in clear, local-language form. Symptoms, hazard reports and traditional knowledge go from the community to mainland services and a community archive.
- **Who it is for:** Field health workers, council volunteers and newly posted staff working with Nicobarese communities.
- **It runs without internet:** The app, its dictionary and its AI model all run on the local device or network.

Built at Big Berlin Hack, 28–29 Nov 2026.

## Results at a glance

![Results one-pager: our fine-tuned Car Nicobarese model scores 57.0% against 1.4% for the untuned base model and under 2% for Claude Opus 5.5, GPT-6.2 Sol and GLM 5.3](docs/images/results-one-pager.png)

**[Watch the 30-second video](docs/video/tribeos_car_nicobarese_30s_v2.mp4)** (MP4, 1080p, 1.5 MB). It opens in GitHub's video player.

Video editing: Google Antigravity, using the Neon model.

Model details and how to run the adapter: [Hosting the Car Nicobarese LoRA Adapter](#hosting-the-car-nicobarese-lora-adapter-vllm). The image is rendered from [`docs/one-pager/results-one-pager.html`](docs/one-pager/results-one-pager.html); regenerate it with `node docs/one-pager/render.mjs`.

## Constraints

What we work within today:

- Vocabulary is limited to the 533-entry Rajasingh (2019) dictionary.
- The model gives key words only; it does not write full sentences or handle grammar.
- No Car Nicobarese sentence data exists yet.
- No Car Nicobarese speaker has reviewed the references or the answers.
- Test words are also in the training data, so scores measure recall of the dictionary.

## Next steps

- Speakers add new words through the app, and the model is retrained on the same pipeline.
- Review of the dictionary answers by Car Nicobarese speakers.
- Training data aimed at everyday wording and synonyms, the current weak spot.
- Make it run on a phone.

---

## Index

0. [Results at a glance](#results-at-a-glance)
1. [Constraints](#constraints)
2. [Next steps](#next-steps)
3. [Philosophy: Why indigenous OS](#philosophy-why-indigenous-os)
4. [Complete Feature Set](#complete-feature-set)
5. [Technology Stack](#technology-stack)
6. [Security Analysis Report (Aikido Security)](#security-analysis-report-aikido-security)
7. [Literature & Research Foundation](#literature--research-foundation)
   - [Official Protocol & Legal Sources](#official-protocol--legal-sources)
   - [Field Evidence: Video & Audio References](#field-evidence-video--audio-references)
8. [When to Use What](#when-to-use-what)
9. [Quick Start](#quick-start)
10. [Offline PWA Path (Wi-Fi Off / DevTools Offline)](#offline-pwa-path-wi-fi-off--devtools-offline)
11. [Connecting a Local Model Server](#connecting-a-local-model-server)
12. [Hosting the Car Nicobarese LoRA Adapter (vLLM)](#hosting-the-car-nicobarese-lora-adapter-vllm)
13. [Updating Eval Results](#updating-eval-results)

---

## Philosophy: Why indigenous OS

1. **Offline is not a fallback; it is the baseline.**
   Submarine cable faults and weekly-ship logistics mean remote islands cannot depend on cloud APIs during a medical emergency or tsunami warning. indigenous OS runs as a precached PWA with IndexedDB storage and local OpenAI-compatible inference (`LM Studio`, `llama.cpp`, or `Ollama`), with zero cloud calls on the hot path.
2. **Council governance over machine invention.**
   Low-resource languages like Nicobarese cannot safely rely on unchecked LLM output in life-critical situations. Verified phrases live in a human-curated phrase bank (`src/data/phrase-bank.json`). Any AI-generated Nicobarese draft is explicitly badged **"AI draft (pending council verification)"** and never presented as council-approved. Vocabulary grows only through human verification.
3. **Safety lives in deterministic code, not just model weights.**
   Small local models can make mistakes. Hard-coded clinical safety rules (`src/lib/safety/rules.ts`) run after every model response: child and general danger signs automatically escalate urgency and set `evacuation_flag = true`, and the model can never lower a rule-raised urgency. The app never prescribes or calculates doses; fever cases always display a non-dismissible Malaria RDT test-first reminder.
4. **Community ownership and informed consent (CARE principles).**
   Traditional remedies, recipes, and farming practices belong to the community. No archive entry can be written without an explicit consent tier (`public`, `community`, or `restricted`). Sacred or restricted cues automatically lock the default tier to `restricted` and require a logged reason for any override.
5. **Human-mediated, audit-first design.**
   A local field worker (CHO/ANM/MPHW) or council volunteer operates the device so the patient never has to navigate software during an emergency. Every Nicobarese translation keeps both the original input and the English translation together for clinical and council auditability.

---

## Complete Feature Set

### 1. Bidirectional Offline Translation & Meaning Extraction
- **Two-Way Offline Dictionary & Conversation Engine (`src/lib/dictionary/reverse.ts`, `src/lib/translator/conversation.ts`):** Deterministic offline Car Nicobarese (Pū) ↔ English lookup merging the Rajasingh (2019) dictionary (`529` entries) and study deck. Supports multi-word phrases (up to 4 tokens), exact-diacritic matching with diacritic-folded fallback (e.g., `nyio kuvav` → `nyīö ku-vāv`), live autocomplete suggestions, negation safety warnings ("no word for 'not'"), and optional dictionary-gated local model enrichment.
- **Nicobarese ↔ English Local Translator (`src/lib/model/translator.ts`):** Translates Nicobarese input to English before meaning extraction (`ncb → en`), and translates English alerts/phrases into Nicobarese AI drafts (`en → ncb`).
- **Structured Meaning Extractor (`src/lib/model/local-client.ts`, `mock-client.ts`):** Produces a strict `IndigenousOSMeaningCard` JSON object (`domain`, `intent`, `urgency`, `evacuation_flag`, `entities`, `practice`, `phrase_id`, `needs_review`, `restricted_cue`) enforced via JSON Schema (`response_format: json_schema` + pure-TS validator + 1 repair retry).
- **Swappable Modes (`VITE_MODEL_MODE` / `VITE_TRANSLATOR_MODE`):** Run `mock` (in-browser, zero dependencies) or `local` (LM Studio / `llama.cpp` / `Ollama` on LAN or `127.0.0.1`) independently.

### 2. Hard-Coded Clinical, Legal & Governance Safety Layer (`src/lib/safety/rules.ts`, `src/lib/protocols/matcher.ts`)
- **Child Danger-Sign Override:** Child + danger sign (`not drinking`, `unconscious`, `convulsion`, `lethargic`, Hindi equivalents) forces `urgency = critical` and `evacuation_flag = true`.
- **General Danger-Sign Override:** Any-age `unconscious`, `convulsion`, `severe bleeding`, `difficulty breathing`, or `chest pain and breathless` raises urgency to at least `high` and sets `evacuation_flag = true`.
- **Offline Official Protocol Registry (`src/data/protocols.json`):** Deterministically matches every intake against 11 curated Protocol Cards distilled from **19 official Indian legal, clinical, and indigenous-data sources** across three layers:
  - *Contact & Access:* Non-overridable **PVTG hard stops** (*Sentinelese 5 km sea buffer*, *Jarawa Policy 2004*, *Shompen Policy 2015*), permit/no-photography checks (*ANPATR 1956, Rules 1957, Amendment 2012*), and community consent authority (*Tribal Councils Regulation 2009*).
  - *Health:* Mandatory test-before-treat reminders (*Malaria Guidelines 2013, Elimination Strategy 2023–27, MPHW Module 2025*), non-prescribing boundary (*Drugs Rules 1945 Schedule K*), *Telemedicine Practice Guidelines 2020*, and *NHSRC STGs / HWC CPHC* island referral ladder (`BJR Hospital Car Nicobar`, `CHC Nancowry`, `PHC Campbell Bay`).
  - *Knowledge & Data:* *Biological Diversity Act 2002/2023*, *Nagoya Protocol (PIC/MAT)*, *People's Biodiversity Register 2013*, and *CARE Principles*.
- **No Prescribing:** No prescribe/dispense actions; only named public protocol logging (`Log first aid (protocol)`) and printable **Telemedicine-2020-compliant** clinical English referral notes (including original Nicobarese text when translated).

### 3. Offline Screens
- **Field Worker Intake (`/report`, `/notice`, & `/intake`):** Direction tabs (`To mainland` | `To tribe` | `Archive`), inline input language selector (`English` | `Hindi` | `Nicobarese (ncb → EN)`), 5 one-click sample chips, best-effort Web Speech API dictation (`en-IN` / `hi-IN`), Translation Bridge card, structured result card, Phrase Panel, cited **Applicable Official Protocols** cards, safety callouts, and one-click actions (Confirm & log, Log first aid protocol, Start referral + **Vonage SMS dispatch**, Open in Announcer, Send to archive).
- **Two-Way Translator (`/translate` & `/translator`):** Dedicated back-and-forth ("to and fro") English ↔ Car Nicobarese conversation app. Features a direction switcher and quick swap, persistent session conversation thread, word-by-word dictionary breakdown, Car Nicobarese diacritic quick-insert bar and live autocomplete suggestions, quick conversation starters, optional English voice dictation and TTS/experimental audio preview, one-tap **"Reply in other language"**, and a full-screen **"Show large"** display card with a **180° flip** toggle for face-to-face tabletop reading.
- **Council Announcer (`/alert` & `/announcer`):** Alert selector bound to non-retired phrase-bank entries, live English + Hindi preview, on-demand **"Translate to Nicobarese"** local draft generator, mandatory simulated-alert disclaimer, full-screen dark-mode **Broadcast** overlay readable from 2–3 metres, Gradium / `speechSynthesis` audio playback, **Vonage Verified Alert SMS** dispatch, and IndexedDB broadcast logging.
- **Screen 3: Knowledge Archive (`/archive`):** Accepts handoffs from Intake or extracts new notes in English, Hindi, or Nicobarese (preserving both original Nicobarese and English translation). Mandatory consent form (`tier`, `DEMO`-prefixed operator tag, `purpose`, `reviewDate`, `sourceLabel`, sample-data checkbox, and required `overrideReason` if lowering `restricted`). Searchable and filterable master-detail viewer.
- **Screen 4: Learn Nicobarese (`/learn`):** Offline language-learning companion for newly posted field workers, doctors, and volunteers. Includes a deck switcher between **Car Dictionary (27 verified reference words)** (`Car ↔ English`) and **Field Protocol Phrases (8)**, a 4-option **Quick Quiz** with streak & mastery tracking, and a **Phrase Sandbox** to translate everyday English phrases and save personal study cards offline.
- **Screen 5: Indigenous Marketplace (`/marketplace`):** Ethical cooperative e-commerce connecting **Nicobarese** and **Karen** artisans directly with buyers while strictly enforcing India's **PATR** safeguard. Includes **9 illustrated offline-precached commodities** (Nicobari *Hodi* miniature canoes, *To Chanvi Pati* miniature huts, coconut shell & coir crafts, cane & bamboo basketry, fallen-timber Andaman Padauk woodwork, legally permitted washed-up seashell décor, Karen Musley rice & Nicobari spices, GI-tagged *Chatrai-Hileuoi* Pandanus mats, and *Tavi-i-Ngaich* virgin coconut oil), transparent **80% Direct-to-Artisan / 15% Community Infrastructure Fund / 5% Consolidated Island Hub** splits, provenance storytelling, offline ordering, AI-assisted vernacular onboarding (`ncb → EN`), and full **Vonage integration** (Order & Payout SMS, Maritime Hub Consolidation SMS, Cooperative Lead **Verify OTP**, and **Artisan Voice Alerts**).
- **Screen 6: Island Dashboard (`/dashboard`):** Live IndexedDB encounter counts by island and domain, rule-based **Clusters** detector (3+ health cases in one village or 2+ hazards on one island within 7 days), static **Stock + Ship Supply** panel (`weeksLeft <= shipLeadTimeWeeks + safetyWeeks`), **Awaiting Medical Officer** review queue, **Vonage SMS Outbox** with one-click **Flush Outbox**, and JSON backup export.
- **Screen 7: Model Eval (`/eval`):** Dynamically renders `src/data/eval-results.json` (currently populated with real `Iteration 2b` Car Nicobarese eval results: `n = 606`, `54.3%` single-word recall, `51.5%` full / `87.1%` any-credit protocol key-word sentences, plus hallucination failure cases).

### 4. Voice (Gradium HD + Offline Audio)
- **Offline Precached Gradium WAVs (`public/audio/en/*.wav`):** All 8 phrase-bank English glosses are pre-rendered via `npm run generate:audio` and precached by `vite-plugin-pwa`, so Gradium HD English voice plays **100% offline in airplane mode** on `/announcer` and `/learn`.
- **Server-Side Gradium Proxy (`/api/gradium/tts`):** Vite dev/preview middleware reads `GRADIUM_API_KEY` from `.env.local` on the Node server only (never bundled into client JS) for live English **Clinical Referral Note read-aloud** on `/intake`, dictionary glosses on `/learn`, and experimental **"Gradium test"** Nicobarese previews, falling back automatically to browser `speechSynthesis` when offline.

### 5. Vonage Store-and-Forward Communications Bridge (`server/vonage-relay.mjs`, `src/lib/vonage/client.ts`, `src/lib/vonage/marketplace.ts`)
- **Offline-first SMS outbox:** Medical referral SMS, verified council alerts, marketplace order/payout SMS, and maritime hub consolidation alerts always write to IndexedDB (`outbox` store) first. When offline or when **Go Offline** is toggled, messages queue safely as `queued_offline` and flush from `/dashboard` once connectivity returns.
- **Zero secrets in the browser:** A zero-dependency local Node relay (`npm run relay` on `127.0.0.1:8787`) reads `VONAGE_API_KEY` / `VONAGE_API_SECRET` from `.env.local` and exposes `/api/vonage/health`, `/api/vonage/sms`, `/api/vonage/verify/start`, `/api/vonage/verify/check`, and `/api/vonage/voice` (supporting live Vonage REST APIs and clearly labelled `dry_run` simulation when live credentials are omitted).
- **Protocol-safe & accessible payloads:** Referral SMS is blocked in code during a PVTG hard stop, capped at 360 chars, and stamped `"No drugs prescribed (Schedule K)"`. Announcer SMS sends only verified English/Hindi glosses. Marketplace supports **Order & Payout SMS**, **Car Nicobar / Port Blair Hub Consolidation SMS**, **Cooperative Lead Verify OTP**, and **Artisan Voice Alerts** (NCCO talk + local speech preview).

### 6. Offline PWA & Persistence
- **Service Worker (`vite-plugin-pwa`):** Precaches the app shell, all JSON data (including `protocols.json`), offline Gradium WAVs, and locally bundled fonts (`Geist` / `Inter Variable` / `IBM Plex Mono`) for full Wi-Fi-off and DevTools Offline reloads.
- **IndexedDB (`indigenous-os` v4 via `idb`):** Persists `encounters`, `broadcasts`, `archiveEntries`, `settings`, `learningProgress`, `customStudyCards`, `outbox`, `marketplaceListings`, and `marketplaceOrders` locally on-device with JSON export/import.

---

## Technology Stack

Every technology in indigenous OS is chosen to support **offline-first island resilience**, **deterministic clinical/legal safety**, and **zero-cloud hot paths**.

### Core Frontend & UI
| Technology | Where | Why |
| --- | --- | --- |
| **React 19** (`react`, `react-dom`) | `package.json`, `src/App.tsx` | Component-based UI for the 7 field screens (Intake, Announcer, Archive, Learn, Marketplace, Dashboard, Eval). |
| **TypeScript 5.7** | `tsconfig.json`, `tsconfig.app.json` | Strict compile-time safety across clinical schemas (`IndigenousOSMeaningCard`), consent records, IndexedDB stores, and protocol rules. |
| **React Router v8** (`react-router`) | `src/App.tsx` | Client-side routing across screens so navigation works seamlessly offline without server round-trips (upgraded from `react-router-dom` v7 to `react-router` `^8.5.3` following Aikido Security review). |
| **Custom CSS & Design Tokens** | `design-system/tokens.css`, `src/styles/field-theme.css` | Zero-runtime-overhead styling with high-contrast themes (including a 2–3m readable dark broadcast mode) and print styles (`window.print()`) for clinical referral notes. |
| **Lucide React** (`lucide-react`) | `package.json` | Lightweight, tree-shakable SVG icons bundled directly into the app so no external icon CDN is needed offline. |
| **Self-Hosted Fontsource Fonts** (`Geist`, `Geist Mono`, `Inter Variable`, `IBM Plex Mono`) | `src/main.tsx` | Local `.woff2` font bundles precached by the service worker to ensure legible typography and monospace clinical/eval data with zero external font network calls. |

### Offline-First Architecture & Persistence
| Technology | Where | Why |
| --- | --- | --- |
| **Vite 6** & `@vitejs/plugin-react` | `vite.config.ts` | Fast dev server, production bundling, and custom Connect middleware (used to proxy Gradium TTS server-side without exposing API keys). |
| **PWA / Service Worker** (`vite-plugin-pwa` + Workbox) | `vite.config.ts`, `src/main.tsx` | Precaches the entire app shell, JSON datasets (`protocols.json`, dictionaries), fonts, marketplace images, and offline Gradium `.wav` files so the app reloads and runs in airplane mode. |
| **IndexedDB** via **`idb`** (`indigenous-os` v4) | `src/lib/db/index.ts` | Structured, durable on-device storage across 9 object stores (`encounters`, `broadcasts`, `archiveEntries`, `settings`, `learningProgress`, `customStudyCards`, `outbox`, `marketplaceListings`, `marketplaceOrders`) with JSON backup export/import. |
| **Browser `localStorage` & `navigator.onLine`** | `src/lib/usecases.ts`, `src/components/SettingsContext.tsx` | Tracks last active flow and detects/simulates offline state for store-and-forward queuing and audio fallbacks. |

### Local AI, Translation & Deterministic Safety Layer
| Technology | Where | Why |
| --- | --- | --- |
| **OpenAI-Compatible Local LLM Inference** (`LM Studio`, `llama.cpp`, `Ollama`) | `src/lib/model/local-client.ts`, `src/lib/model/translator.ts` | Runs meaning extraction (`google/gemma-4-12b` or Distil-tuned Car Nicobarese models) and bidirectional `ncb ↔ en` translation on `127.0.0.1` or LAN with zero cloud dependency. |
| **JSON Schema Structured Outputs + Pure-TS Validator + Repair Retry** | `src/lib/model/local-client.ts`, `src/lib/model/schema.ts` | Enforces strict `IndigenousOSMeaningCard` output (`response_format: json_schema`, `reasoning_effort: "none"`) and auto-repairs malformed small-model outputs so UI and safety logic never crash on free-form text. |
| **Swappable Built-in Inference Engine** | `src/lib/model/mock-client.ts`, `src/lib/model/translator.ts` | Enables zero-dependency offline runs, CI, and Playwright E2E tests without needing a GPU or local LLM running. |
| **Dictionary Coverage Gate & Reverse Lookup** (Unicode NFC/NFD + Rajasingh Car Dictionary) | `src/lib/dictionary/gate.ts`, `src/lib/dictionary/reverse.ts`, `src/data/car-dictionary-rajasingh.json` | Blocks translation calls containing out-of-vocabulary words or negations before hitting the LLM, and powers deterministic offline Car Nicobarese → English reverse lookup with diacritic-folded fallback and autocomplete suggestions. |
| **Deterministic Clinical & Legal Rule Engine** | `src/lib/safety/rules.ts`, `src/lib/protocols/matcher.ts`, `src/data/protocols.json` | Safety lives in deterministic code, not model weights: overrides child/general danger signs to `critical`/`evacuation_flag`, enforces PVTG hard stops (Sentinelese/Jarawa/Shompen), non-prescribing Schedule K boundaries, Malaria RDT reminders, and CARE consent tiers. |

### Voice & Audio Stack
| Technology | Where | Why |
| --- | --- | --- |
| **Gradium HD TTS API** (Pre-rendered WAVs + Server-Side Vite Proxy) | `scripts/generate-gradium-audio.mjs`, `vite.config.ts`, `src/lib/voice/gradium.ts` | Pre-renders all 8 verified phrase-bank English alerts into offline precached `.wav` files (`public/audio/en/`), and proxies live TTS (`/api/gradium/tts`) server-side so `GRADIUM_API_KEY` is never exposed in browser JS. |
| **HTML5 `Audio` API + Blob URL Caching** | `src/lib/voice/gradium.ts` | Plays precached `.wav` clips and caches live Gradium responses in memory during a session. |
| **Web Speech API (`speechSynthesis`)** | `src/lib/voice/gradium.ts`, `src/components/MarketplaceVonageOrderActions.tsx` | Zero-dependency offline fallback for English (`en-IN`), primary voice engine for Hindi (`hi-IN`), and local voice script previews. |
| **Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`)** | `src/pages/IntakePage.tsx`, `src/pages/TranslatePage.tsx` | Hands-free field dictation in `en-IN` and `hi-IN` for workers logging symptoms, notices, or two-way translator turns. |

### Telecom & Store-and-Forward Relay
| Technology | Where | Why |
| --- | --- | --- |
| **Node.js Native `http` Server** (Zero external dependencies) | `server/vonage-relay.mjs` | Lightweight local relay (`127.0.0.1:8787`) that keeps `VONAGE_API_KEY` / `VONAGE_API_SECRET` out of the browser, validates phone numbers/payloads, and supports a safe `dry_run` mode when live credentials aren't configured. |
| **Vonage / Nexmo REST APIs** (SMS, Verify OTP, Voice NCCO) | `server/vonage-relay.mjs`, `src/lib/vonage/client.ts`, `src/lib/vonage/marketplace.ts` | Bridges remote island devices to mainland hospitals, councils, and cooperative buyers via low-bandwidth SMS (referrals, verified alerts, order/payout & hub consolidation), Verify OTP (cooperative lead authentication), and Voice NCCO alerts, backed by an IndexedDB store-and-forward outbox. |

### Testing, Evaluation & Agentic Engineering
| Technology | Where | Why |
| --- | --- | --- |
| **Vitest 3** | `vite.config.ts`, `src/lib/__tests__/` | Fast unit tests covering clinical safety rules, dictionary gating, schema validation, learning helpers, and marketplace/Vonage logic. |
| **Playwright** (`@playwright/test`) | `playwright.config.ts`, `e2e/flows.spec.ts` | End-to-end browser verification across both desktop (`1440×900`) and mobile (`Pixel 7`) viewports against dev and production preview builds. |
| **Held-Out Model Eval Harness Data** | `src/data/eval-results.json`, `src/pages/EvalPage.tsx` | Surfaces transparent model accuracy (`n = 606`) and real hallucination failure cases directly inside the app to justify the council-governed phrase bank and dictionary gate. |
| **Google Antigravity** | End-to-end engineering workflow | Agentic AI development platform used to design, scaffold, implement, and verify the full multi-screen offline PWA, spanning local LLM integration, deterministic clinical/legal guardrails, Gradium audio, Vonage telecom relay, design tokens, and Vitest/Playwright test suites. |
| **Google Antigravity (Neon model)** | Video editing | Video editing: Google Antigravity, using the Neon model. Used to edit the [30-second demo video](docs/video/tribeos_car_nicobarese_30s_v2.mp4). |
| **[Aikido Security](https://app.aikido.dev/)** | GitHub repository (`main`) | Automated SAST, secret scanning, and dependency vulnerability (SCA) analysis used to audit the codebase, triage findings, and verify remediation across releases. |

---

## Security Analysis Report (Aikido Security)

We connected this repository (`main`) to **[Aikido Security](https://app.aikido.dev/)** to continuously scan code (SAST), secrets, and open-source dependencies (SCA) as part of our security-by-design workflow for sensitive community health and cultural-knowledge data.

### How We Used [app.aikido.dev](https://app.aikido.dev/) to Audit & Remediate

1. **Automated baseline scan on `indigenousOS` (`main`):** Running Aikido Security against the repository confirmed **0 Critical, 0 High, and 0 Medium** issues across source code, secrets, and dependencies — verifying that our server-side secret isolation (`GRADIUM_API_KEY`, `VONAGE_API_KEY`, and `VONAGE_API_SECRET` kept strictly in `.env.local` behind Vite middleware and `server/vonage-relay.mjs`), deterministic safety/PVTG rules, and CARE consent architecture introduced no code-level or secret-exposure vulnerabilities.
2. **Triaging the single flagged dependency issue:** Aikido pinpointed **1 Low-severity** JS dependency finding on `react-router` (*"Attacker can abuse an uncaught exception"*, estimated fix time `1 hr`) against our initial `react-router-dom` `^7.1.5` (`react-router@7.18.7`) setup.
3. **Guided dependency remediation:** Using Aikido's issue breakdown, we migrated off `react-router-dom` v7 to `react-router` `^8.5.3` and updated router imports across `src/App.tsx`, `src/components/Layout.tsx`, and page components (commit `287ebac`).
4. **Post-remediation verification (`0 issues`):** Re-scanning `indigenousOS` (`main`) in [Aikido Security](https://app.aikido.dev/) confirmed the finding was resolved (**`1 issue solved today`**) with **`0 issues`** (**`No Issues found.`**) across SAST, secrets, and dependencies.

### Summary Comparison

| Scan Stage | Repository (`main`) | Critical | High | Medium | Low | Total Issues | Action Taken via [app.aikido.dev](https://app.aikido.dev/) |
| --- | --- | :---: | :---: | :---: | :---: | :---: | --- |
| **Before** | `indigenousOS` | 0 | 0 | 0 | 1 (`react-router`) | **1** | Audited baseline SAST, secrets & SCA; isolated the single `Low` `react-router` dependency finding (`react-router-dom@^7.1.5` / `7.18.7`). |
| **After** | `indigenousOS` | 0 | 0 | 0 | 0 | **0** | Migrated to `react-router@^8.5.3` (commit `287ebac`) and re-scanned in Aikido: **`1 issue solved today`**, **`No Issues found.`** |

### Before: Initial Aikido Security Scan (`1 issue`)

![Aikido Security baseline scan on indigenousOS (main) showing 1 Low react-router dependency finding](docs/images/aikido-security-before.png)

### After: Post-Remediation Aikido Security Scan (`0 issues`)

![Aikido Security post-remediation scan on indigenousOS (main) showing 0 issues, 1 issue solved today, and No Issues found](docs/images/aikido-security-after.png)

---

## Literature & Research Foundation

indigenous OS's legal boundaries, clinical triage rules, and product focus are grounded in **19 official statutory/clinical documents** and **documented field media evidence** from the Andaman & Nicobar Islands. (Also archived in the concept notes: [indigenous OS: Idea Check and App Concept](https://cursor.com/canvas/store-39e2ccfc-2bf5-418c-87fe-1c5fa10b1579/c1b90188-2b5d-46c7-8d80-1e3e1282a9be).)

### Official Protocol & Legal Sources

> **Start here for governance:** The **Tribal Councils Regulation 2009** is the foundational document for Nicobar District; it defines the legally recognized community consent authority.

#### Contact & Access
- [ANPATR 1956](https://andamannicobar.gov.in/admin-pannel/pressupload/1774441311_THE%20A&N%20ISLANDS%20\(PROTECTION%20OF%20ABORIGINAL%20TRIBES\)%20REGULATION,%201956.pdf): A&N Administration gazette PDF.
- [ANPATR Rules 1957](https://andamannicobar.gov.in/admin-pannel/pressupload/1774441311_THE%20A%26N%20ISLANDS%20%5BPROTECTION%20OF%20ABORGINAL%20TRIBES%5D%20RULES%2C%201957.pdf): Permit and entry rules for tribal reserve areas.
- [ANPATR Amendment 2012](https://andamannicobar.gov.in/admin-pannel/pressupload/1793879453_The%20Andaman%20%26%20Nicobar%20Islands%5BProtection%20of%20Aborginal%20Tribes%29%20Amendment%20Regulation-2012.pdf): Scanned amendment gazette PDF (penalties, buffer zones, anti-photography protections).
- [Jarawa Policy 2004](https://pib.gov.in/PressReleaseIframePage.aspx?PRID=1515002): Official PIB summary (full gazette text unavailable online).
- [Shompen Policy 2015](https://tribal.nic.in/downloads/PVTG/The%20Andaman%20and%20Nicobar%20Gazette%20dated%2022-05-2015%20-%20Policy%20on%20Shompen%20Tribes%20of%20Great%20Nicobar%20Island.pdf): Ministry of Tribal Affairs gazette copy for Great Nicobar Island.
- [Sentinelese "eyes-on, hands-off" policy](https://www.pib.gov.in/PressReleaseIframePage.aspx?PRID=1562728): PIB note including the 5 km sea buffer.
- [Tribal Councils Regulation 2009](https://andamannicobar.gov.in/admin-pannel/pressupload/1-120-Andaman%20and%20Nicobar%20Islands%20Tribal%20Councils%20Regulation%202009.pdf): Confirmed statutory framework covering Nicobar District and defining local council consent authority.

#### Health
- [Malaria Diagnosis and Treatment Guidelines 2013](https://ncvbdc.mohfw.gov.in/Doc/Diagnosis-Treatment-Malaria-2013.pdf): Clinical protocol.
- [Malaria Elimination Strategy 2023–27](https://ncvbdc.mohfw.gov.in/Doc/National-Strategic-Plan-Malaria-2023-27.pdf): Current national test-before-treat policy.
- [Malaria Module for Frontline Workers 2025](https://ncvbdc.mohfw.gov.in/Doc/Malaria-Training-Module-MPHW-2025.pdf): Health worker (MPHW) field playbook.
- [Drugs Rules 1945](https://cdsco.gov.in/opencms/resources/UploadCDSCOWeb/2022/drug_rules/Drugs%20Rules%2C%201945%20%281%29.pdf): Consolidated PDF including Schedule K (non-prescribing boundaries).
- [Telemedicine Practice Guidelines 2020](https://web.archive.org/web/20200326120000/https://www.mohfw.gov.in/pdf/Telemedicine.pdf): Archived copy of the original MoHFW PDF (see also the [live eSanjeevani copy](https://esanjeevani.mohfw.gov.in/assets/guidelines/Telemedicine_Practice_Guidelines.pdf), which may be geo/network-restricted on some networks).
- [NHSRC Standard Treatment Guidelines](https://qps.nhsrcindia.org/standard-treatment-guidelines/stg-guideline): 13 condition-specific primary-care protocols.
- [Health and Wellness Centre Operational Guidelines](https://nhm.gov.in/New_Updates_2018/NHM_Components/Health_System_Stregthening/Comprehensive_primary_health_care/letter/Operational_Guidelines_For_CPHC.pdf): Comprehensive Primary Health Care (CPHC) centre operations.

#### Knowledge & Data
- [Biological Diversity Act 2002](https://www.nbaindia.nic.in/sites/default/files/2026-11/BD%20Act%202002%20-%20Gazette.pdf): Gazette PDF.
- [Biological Diversity Amendment 2023](https://nbaindia.nic.in/sites/default/files/2026-11/BDAct_2023.pdf): Gazette PDF.
- [Nagoya Protocol](https://www.cbd.int/abs/doc/protocol/nagoya-protocol-en.pdf): Official CBD text (Prior Informed Consent / Mutually Agreed Terms).
- [People's Biodiversity Register Guidelines 2013](https://www.nbaindia.nic.in/sites/default/files/2026-09/PBR%20Format%202013.pdf): National Biodiversity Authority format.
- [CARE Principles](https://www.gida-global.org/careprinciples): Global Indigenous Data Alliance framework for indigenous data governance.

### Field Evidence: Video & Audio References

Publicly documented media from the Andaman & Nicobar Islands reinforces why indigenous OS is designed first as a **triage, referral, and evacuation tool** rather than a generic translator. The clearest problem captured on camera is outer-island communities being cut off during serious medical emergencies: no specialist doctors, no reliable basic diagnostics (such as blood testing), and evacuation dependent on aircraft. While language barriers are well documented in writing and linguistic archives, public video footage primarily highlights the acute access and evacuation bottleneck.

**Key video & audio references (*A&N access struggles: video & audio evidence*):**
- [The Great Nicobar Project: Development at What Cost?](https://www.youtube.com/watch?v=mQKhEQ9NDT0) (*The News Minute*, Jan 2026): Around `48:19`, settlers describe being cut off in emergencies with no specialist doctors and no way to properly test blood (summary based on auto-captions).
- [Andaman Nicobar Command exclusive](https://www.youtube.com/watch?v=FXPwGHmudyo) (*StratNewsGlobal*, May 2025): The commander states that medical aid is insufficient, worst on Great Nicobar, and casualties have to be flown out day and night.
- [So what is going on in Great Nicobar?](https://www.youtube.com/watch?v=rA0teTB0msU) (*From The Marginlands*, Sep 2025): Documents how Nicobarese displaced after the 2004 tsunami have been asking to return home for 20 years.
- **Additional documented cases & audio archives:** Ferry access footage, audio recordings regarding the last speaker of the Bo language, linguistic archive recordings, and documented medical evacuation cases including a **48-hour evacuation wait from Car Nicobar** and a **night airlift from Campbell Bay in July 2026**.

> **Media & Ethics Safeguard:** Do **not** include close-up footage or photographs of the Jarawa or other protected tribes (PVTGs) in presentations or pitch materials, as filming protected tribes is legally restricted under ANPATR and A&N policies.

---

## When to Use What

### By User Scenario (Which Screen & Direction?)

| Situation | Screen | Settings / Action | What Happens |
| --- | --- | --- | --- |
| **Two-way conversation between English and Car Nicobarese** | `/translate` | Switch **English ↔ Nicobarese**, use diacritics/suggestions, or click **Reply** / **Show large** | Runs offline dictionary lookup (with diacritic-folded fallback and optional local model enrichment), logs back-and-forth turns, flags missing words and negations, and supports a full-screen 180°-flippable display card. |
| **Villager reports a sick child or injury (in Nicobarese)** | `/intake` | Direction: **To mainland**, Language: **Nicobarese (ncb → EN)** | Translates Nicobarese → English, extracts symptoms/urgency, fires danger-sign safety rules, and lets you generate a printable **Clinical Referral Note** containing both languages. |
| **Field worker logs a mild adult fever (in English/Hindi)** | `/intake` | Direction: **To mainland**, Language: **English** or **Hindi** (or Mic) | Extracts card (`medium` urgency, no evac), attaches non-dismissible **Malaria RDT reminder**, and logs offline via **Confirm and log** or **Log first aid (protocol)**. |
| **Official tsunami / cyclone / ration notice arrives** | `/intake` → `/announcer` | Direction: **To tribe** → **Open in Announcer** → **Broadcast** | Extracts deadline/place/phrase ID, translates English → Nicobarese AI draft, and opens the full-screen 2–3m dark **Broadcast** view with Hindi/English audio. |
| **Quickly broadcast a preset emergency alert** | `/announcer` | Select alert → **Translate to Nicobarese** (optional) → **Broadcast** | Skips intake extraction and broadcasts immediately from the phrase bank; logs broadcast offline. |
| **Community member shares a remedy, recipe, or farming practice** | `/intake` (`Archive`) or `/archive` | Direction: **Archive** → **Send to archive** (or **New archive entry**) | Extracts structured `practice` fields, skips acute evacuation overrides, enforces mandatory **consent tier** (`restricted` if sacred/secret cue detected), and saves offline. |
| **New doctor, volunteer, or worker wants to learn Nicobarese** | `/learn` | Tabs: **Flashcards**, **Quick Quiz**, or **Phrase Sandbox** | Practice Car dictionary words & phrase-bank cards with Gradium/`hi-IN` audio, generate on-demand Nicobarese AI study drafts (badged unverified), quiz yourself, and save custom study cards offline. |
| **Artisan onboards a craft or buyer explores ethical island goods** | `/marketplace` | Filter by Community/Category/GI, click **View provenance & order**, or **Onboard Artisan Listing** | Enforces PATR safeguards (Nicobarese & Karen cooperatives only), translates Nicobarese stories (`ncb → EN`), shows GI & sustainable sourcing provenance, and routes 80% to artisan / 15% to Community Infrastructure Fund / 5% to island hub logistics. |
| **Review island load, outbreak clusters, or ship stock** | `/dashboard` | Open `/dashboard` → **Export JSON** for backup | Shows live island/domain counts, 7-day clusters, `REORDER` stock alerts vs. ship lead time, and the **Awaiting Medical Officer** queue. |
| **Compare Base vs. Tuned model accuracy for judging** | `/eval` | Open `/eval` | Displays held-out metrics and failure examples directly from `src/data/eval-results.json`. |

### By Runtime Mode (Built-in vs. Local)

| Need | `.env.local` Setting | When to Use |
| --- | --- | --- |
| **Zero-dependency offline run / DevTools Offline test** | `VITE_MODEL_MODE=mock` and `VITE_TRANSLATOR_MODE=mock` | Rehearsing UI flows, testing PWA hard-reload with Wi-Fi off, or when no GPU/LM Studio server is running. |
| **Live local inference on LM Studio / `llama.cpp` / Ollama** | `VITE_MODEL_MODE=local` and `VITE_TRANSLATOR_MODE=local` | Live run with a local model server (e.g., `google/gemma-4-12b` or your Distil-tuned model) on `127.0.0.1` or LAN. |
| **Hybrid (real translator + deterministic built-in cards)** | `VITE_MODEL_MODE=mock` and `VITE_TRANSLATOR_MODE=local` | When your teammate's fine-tuned model is dedicated strictly to Nicobarese ↔ English translation. |

---

## Quick Start

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173`.

Optional: start the local **Vonage SMS relay** in a second terminal (reads `VONAGE_API_KEY` and optional `VONAGE_API_SECRET` from `.env.local`; runs in `dry_run` mode if `VONAGE_API_SECRET` is omitted):

```bash
npm run relay
```

Optional: regenerate offline **Gradium** English phrase audio clips (requires `GRADIUM_API_KEY` in `.env.local`):

```bash
npm run generate:audio
```

Run typecheck and unit tests:

```bash
npm run typecheck
npm test
```

---

## Offline PWA Path (Wi-Fi Off / DevTools Offline)

```bash
npm run build
npm run preview
```

1. Visit `http://127.0.0.1:4173` once while online so `dist/sw.js` precaches the app shell, fonts, and data files.
2. Turn off OS Wi-Fi (airplane mode) **or** enable Chrome DevTools → Network → **Offline**.
3. Hard reload (`Cmd+Shift+R`).
4. Click any sample chip on `/intake`, extract meaning, log an encounter, and confirm it persists across reloads.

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
- **llama.cpp:** `llama-server -m /path/to/model.gguf --host 127.0.0.1 --port 8080 --alias indigenous-os`
- **Ollama:** `OLLAMA_ORIGINS=* ollama serve` (default port `11434`).

Restart `npm run dev` (or re-run `npm run build && npm run preview`) after changing `.env.local`.

---

## Hosting the Car Nicobarese LoRA Adapter (vLLM)

The trained Car Nicobarese (`Pū`) dictionary-assistant LoRA adapter (run 2b, PEFT LoRA `r=64`, `lora_alpha=64` on `google/gemma-4-E4B-it`) is checked into `models/car-nicobarese-lora/`:

- `models/car-nicobarese-lora/model-adapter/` — adapter weights (`adapter_model.safetensors`, tracked with Git LFS), `adapter_config.json`, tokenizer, and `chat_template.jinja`.
- `models/car-nicobarese-lora/model_client.py` — reference OpenAI-compatible client encoding the exact system prompt and sampling settings used during training.
- `models/car-nicobarese-lora/README.md` — upstream serving notes.

> **Git LFS note:** Make sure `git-lfs` is installed and run `git lfs pull` after cloning so `models/car-nicobarese-lora/model-adapter/adapter_model.safetensors` (~69 MB) is downloaded rather than a pointer file.

### 1. Install `vllm`

- **Apple Silicon (macOS):** Install the Metal backend via Homebrew:
  ```bash
  brew tap vllm-project/vllm-metal https://github.com/vllm-project/vllm-metal
  brew install vllm-project/vllm-metal/vllm-metal
  ```
- **Linux / NVIDIA GPU:**
  ```bash
  python -m venv serve && source serve/bin/activate
  pip install vllm openai
  ```

### 2. Start the vLLM server

Point `vllm serve` at your local `google/gemma-4-E4B-it` weights directory (recommended for offline use so it does not re-download the ~16 GB base model from Hugging Face):

```bash
vllm serve /path/to/gemma-4-E4B-it \
  --served-model-name base \
  --enable-lora \
  --lora-modules model=models/car-nicobarese-lora/model-adapter \
  --max-lora-rank 64 \
  --dtype bfloat16 \
  --trust-remote-code \
  --enable-auto-tool-choice \
  --tool-call-parser gemma4 \
  --reasoning-parser gemma4 \
  --host 127.0.0.1 \
  --port 8000
```

*(If online, you can pass `google/gemma-4-E4B-it` directly instead of `/path/to/gemma-4-E4B-it`.)*

- This exposes an OpenAI-compatible API at `http://127.0.0.1:8000/v1` serving `base` (untuned) and `model` (Car Nicobarese LoRA).
- On unified-memory Macs (e.g., 48 GB Apple Silicon), add `--max-model-len 4096 --gpu-memory-utilization 0.8` if you want tighter memory bounds.
- **Fallback:** If a backend rejects dynamic LoRA on `Gemma4ForConditionalGeneration`, merge `model-adapter` into `gemma-4-E4B-it` offline once with `peft` (`merge_and_unload()`) and serve the merged directory without `--enable-lora`.

### 3. Verify with the bundled client

In a second terminal (with `openai` installed in Python):

```bash
python models/car-nicobarese-lora/model_client.py
```

By default this queries `http://127.0.0.1:8000/v1` with `model="model"`, `temperature=1.0`, `top_p=0.95`, `top_k=64`, `chat_template_kwargs={"enable_thinking": False}`, and the trained dictionary-assistant system prompt supporting three instructions:
- `Translate to English: <Car Nicobarese word or phrase>`
- `Translate to Car Nicobarese: <English gloss>`
- `Key words: <English sentence>`

You can also pass a custom conversation JSON via `--conversation`:

```bash
python models/car-nicobarese-lora/model_client.py \
  --conversation '[{"role": "system", "content": "<SYSTEM PROMPT>"}, {"role": "user", "content": "Translate to Car Nicobarese: fish"}]'
```

### 4. Wire into indigenous OS

Point the app's translator at the local vLLM server in `.env.local`:

```bash
VITE_TRANSLATOR_MODE=local
VITE_TRANSLATOR_URL=http://127.0.0.1:8000
VITE_TRANSLATOR_NAME=model
```

> **Prompt format note:** `LocalTranslatorClient` in `src/lib/model/translator.ts` sends a generic translation system prompt (`temperature: 0`, `reasoning_effort: "none"`), whereas this LoRA adapter was fine-tuned on the exact dictionary-assistant system prompt (`Translate to English:`, `Translate to Car Nicobarese:`, `Key words:`) with `enable_thinking: false` shown in `models/car-nicobarese-lora/model_client.py`. For best in-distribution results, keep requests aligned with `model_client.py`.

---

## Updating Eval Results

Replace `src/data/eval-results.json` with your completed held-out eval JSON (`"status": "complete"`), rebuild (`npm run build`), and open `/eval`.

---

*Hackathon prototype. Not a medical device. Not official early warning. Synthetic or published stand-in data only.*
