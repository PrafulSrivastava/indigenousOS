# Tribal OS — Offline Meaning Layer

Council-governed, offline-first meaning layer for Nicobar communities (Big Berlin Hack, 28–29 Nov 2026).

- **No invented Nicobarese:** All phrases resolve from `src/data/phrase-bank.json` by `phrase_id`. Every `nicobarese` field is `PENDING_VERIFICATION` and displays a **"Pending council verification"** badge alongside English and Hindi glosses.
- **Safety enforced in code:** Hard-coded danger-sign rules (`src/lib/safety/rules.ts`) can raise urgency and set `evacuation_flag: true`, and cannot be lowered by the model. The app never prescribes or dispenses medication.
- **Zero cloud APIs on the hot path:** Runs in `mock` mode (in-browser) or `local` mode against an OpenAI-compatible server on `127.0.0.1` (`llama.cpp` or `Ollama`).

---

## Quick start

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173`.

Run unit tests and typecheck:

```bash
npm test
npm run typecheck
```

---

## Offline PWA demo path (Wi-Fi off / DevTools Offline)

To verify true offline operation with a hard reload:

```bash
npm run build
npm run preview
```

1. Visit `http://127.0.0.1:4173` once while online so the service worker (`vite-plugin-pwa`) precaches the app shell, fonts, phrase bank, mock cards, stock demo JSON, and eval JSON.
2. Turn off OS Wi-Fi (airplane mode) **or** enable Chrome DevTools → Network → **Offline**.
3. Hard reload (`Cmd+Shift+R`).
4. Click any of the 4 demo utterance chips on `/intake`, click **Extract meaning**, log an encounter, and verify it persists in IndexedDB across reloads.

---

## Switching to a local model (`VITE_MODEL_MODE=local` / `VITE_TRANSLATOR_MODE=local`)

Edit `.env.local`:

```bash
# Meaning extractor (mock or local)
VITE_MODEL_MODE=mock
VITE_MODEL_URL=http://127.0.0.1:8080
VITE_MODEL_NAME=tribal-os

# Bidirectional Nicobarese <-> English translator (defaults to VITE_MODEL_* if omitted)
VITE_TRANSLATOR_MODE=local
VITE_TRANSLATOR_URL=http://127.0.0.1:11434
VITE_TRANSLATOR_NAME=tribal-os-translator
```

You can run the **Nicobarese ↔ English translator** locally (`VITE_TRANSLATOR_MODE=local`) while keeping the meaning extractor in `mock` mode (`VITE_MODEL_MODE=mock`), or point both at local servers. Restart `npm run dev` (or rebuild with `npm run build && npm run preview`) after changing `.env.local`.

### llama.cpp (`llama-server`)

```bash
llama-server -m /path/to/tribal-os.gguf --host 127.0.0.1 --port 8080 --alias tribal-os
```

### Ollama

Because the Vite PWA calls `VITE_MODEL_URL` directly from the browser, allow localhost CORS:

```bash
OLLAMA_ORIGINS=* ollama serve
```

Then set `VITE_MODEL_URL=http://127.0.0.1:11434` and `VITE_MODEL_NAME=<your-model-name>`.

---

## Updating eval results

Replace `src/data/eval-results.json` with your completed held-out eval JSON (`"status": "complete"`), rebuild (`npm run build`), and open `/eval`.

---

*Demo. Not a medical device. Not official early warning. Synthetic or published stand-in data only.*
