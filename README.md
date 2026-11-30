# KavachVoice

**A voice-first, real-time scam and UPI panic shield for India — Everyday Access for All.**

KavachVoice listens (through the browser's speech recognition) for the words
Indian scam callers actually use — "digital arrest", fake electricity cut-offs,
UPI/QR "receive money" traps, KYC/SIM-block threats, and OTP / screen-share
requests — and answers back in plain, calm language in English, Hindi, or Bengali.

It is designed for elderly and first-time smartphone users: when someone is
already panicking mid-call, KavachVoice tells them to hang up, explains why the
call is fake, prepares a 1-tap WhatsApp relief note for family, and drafts a
ready-to-read **1930** cybercrime reporting script.

> **Status: Phases 0–3 complete and verified.** The full
> voice → analysis → relief → reporting flow boots from a single
> `docker compose up --build` with **zero API keys**. Every external integration
> is optional. See [What works today](#what-works-today) and
> [Honest limitations](#honest-limitations).

---

## Table of contents

- [Quick start (zero keys required)](#quick-start-zero-keys-required)
- [What KavachVoice does](#what-kavachvoice-does)
- [What works today](#what-works-today)
- [Honest limitations](#honest-limitations)
- [Architecture](#architecture)
- [Repository structure](#repository-structure)
- [Required software](#required-software)
- [Optional environment configuration](#optional-environment-configuration)
- [Local development](#local-development)
- [API reference](#api-reference)
- [Health endpoint verification](#health-endpoint-verification)
- [Testing](#testing)

---

## Quick start (zero keys required)

No `.env` file and no API keys are needed.

```bash
git clone https://github.com/Biley7/KavachVoice.git
cd KavachVoice
docker compose up --build
# Open http://localhost:3000
```

Then open:

- App: <http://localhost:3000>
- Health (through Nginx): <http://localhost:3000/api/health>

To stop:

```bash
docker compose down
```

`docker-compose.yml` never references `env_file`, so Compose succeeds even when
no `.env` file exists. Every optional variable is passed through `environment:`
with an empty default (`${VAR:-}`).

## What KavachVoice does

KavachVoice is a three-step safety companion that a person can use *while a
suspicious call is happening*:

1. **Listen** — capture what the caller is saying (live on speakerphone, or by
   describing the call in your own words).
2. **Explain** — classify the scam, explain in plain language *why* it is fake,
   and surface the exact phrases that triggered the warning.
3. **Act** — give one-tap relief: a WhatsApp safety note for family, and a
   ready-to-read script for the **1930** national cybercrime helpline.

## What works today

Everything below is implemented in this repository and exercised by the test
suites. Nothing here is aspirational.

### Backend (FastAPI, Python 3.12)

- **`GET /api/health`** — deterministic readiness contract; reports whether the
  optional LLM and WhatsApp integrations are configured. Never exposes secrets.
- **`POST /api/analyze`** — the offline intelligence core:
  - Rule-based, deterministic classification across five Indian scam vectors:
    Digital Arrest, Electricity Disconnection, UPI / QR Payment, KYC / SIM Block,
    and OTP / Screen-Share.
  - Language resolution for English, Hindi (Devanagari), Bengali, and Romanized
    Hinglish / Benglish (including natural code-switching).
  - Indian currency extraction and normalization (₹, Rs, INR, lakh, crore,
    हज़ार, টাকা, …).
  - Transparent `matched_signals` — every warning cites the exact phrase found.
  - Coercion/urgency boosters and a noise guard that refuses to reassure on
    unclear or low-confidence input.
  - A localized **WhatsApp Relief** payload (title, plain-language explanation,
    exactly two action steps, a formatted message, and `wa.me` share links).
- **`POST /api/whatsapp/send`** — dispatch a relief message through the WhatsApp
  Cloud API when credentials are set; otherwise return a valid 1-tap `wa.me`
  link. Always returns a usable URL; never crashes on provider failure.
- **`POST /api/report-1930`** — build a read-aloud 1930 script with an IST
  timestamp, the scam category, the demanded amount, and a 3-item evidence
  checklist. **This generates text only — it never contacts the helpline or
  submits a government complaint.**
- **Optional Gemini deep-check** — only runs when a key is configured, only on
  ambiguous (AMBER) results, and can only *strengthen* to RED. It never downgrades
  a verdict, never outputs GREEN, and never invents amounts or evidence.

### Frontend (React 19 + TypeScript + Vite + Tailwind CSS v4)

- **Voice capture** via the browser Web Speech API, in two modes:
  - **Describe Call / Message** — speak a short description; one turn.
  - **Speakerphone Live** — continuous listening that checks the transcript
    every few seconds and interrupts the moment a live scam is confirmed.
- **Spoken guidance** via the browser Speech Synthesis API, with a graceful
  fallback: if a specific regional OS voice (e.g. a Bengali voice) is not
  installed, the closest available voice is used so guidance is never silently
  dropped. Mute toggle included.
- **Live RED interruption** — a full-width, screen-reader (`role="alert"`)
  banner: **"HANG UP NOW — LIVE SCAM DETECTED"**.
- **WhatsApp Relief card** — copy the note, message yourself, or alert a saved
  family contact in one tap.
- **Trusted family contact** — saved **only in this browser** (localStorage);
  never uploaded to any server.
- **1930 cybercrime script modal** — read the script aloud, copy it, and tap
  through `tel:1930` / `cybercrime.gov.in` links. Clearly labelled as text-only.
- **Mic-less demo scenarios** — five built-in transcripts (including a Hinglish
  digital-arrest call and a Bengali UPI trap) sent to the *real* engine, so
  evaluators can see genuine verdicts with no microphone.
- **Simulated live call** — streams a sample scam transcript word by word to
  demonstrate the live interruption.
- **Recent relief notes** — the last three verdicts, kept on-device.
- **Accessibility** — large tap targets, calm high-contrast palette, `aria-live`
  status, and `prefers-reduced-motion` support.

## Honest limitations

KavachVoice is a **safety aid, not a guarantee.** Read this before relying on it:

- **The classifier is deterministic and rule-based, not a trained ML model.**
  It matches known Indian scam patterns and can miss novel or unusual wording.
  A GREEN result means "no known signal was found", not "this call is safe".
- **Speech recognition is the browser's, not ours.** It uses the Web Speech API
  (in Chrome this streams audio to Google's servers), so quality depends on
  browser, OS, network, and accent. The backend receives *text* — it does not
  capture or store audio itself.
- **Speech synthesis uses OS/browser voices.** If a regional voice is missing, a
  fallback voice is used; pronunciation may be imperfect.
- **WhatsApp Cloud auto-push is optional.** With no credentials, the app only
  produces 1-tap `wa.me` links — opening WhatsApp is a user action; nothing is
  sent from the server.
- **1930 reporting is text only.** The app never calls the helpline, never files
  a complaint, and is not affiliated with any government body. Always report
  through official channels.
- **Gemini deep-check is optional and secondary.** Without a key the built-in
  shield runs alone; with a key it can only *upgrade* ambiguous results to RED.
- **No accounts, no database, no auth.** Nothing is stored server-side. The
  family contact and recent notes live in your browser's localStorage.
- **Not legal, medical, or financial advice.** For real emergencies, contact the
  authorities directly.

## Architecture

```text
  Browser (React 19 SPA + Web Speech API)
     │  http://localhost:3000
     ▼
┌────────────────────────────────────┐
│ frontend (nginx:alpine)            │
│  • serves the built React app      │
│  • SPA fallback (try_files)        │
│  • proxies /api/ ────────────────┐ │
└──────────────────────────────────┼─┘
                                   │ http://backend:8000/api/
                                   ▼
                     ┌─────────────────────────────────────┐
                     │ backend (python:3.12-slim, FastAPI) │
                     │  • GET  /api/health                 │
                     │  • POST /api/analyze                │
                     │  • POST /api/whatsapp/send          │
                     │  • POST /api/report-1930            │
                     │  • optional: Gemini · WhatsApp Cloud│
                     └─────────────────────────────────────┘
```

- **Same-origin API:** the frontend always calls `/api/...` through Nginx, so no
  CORS configuration is needed.
- **Zero-key boot:** both services start with no credentials configured.
- **Health-gated startup:** the frontend waits for the backend to report healthy
  (`condition: service_healthy`) before it starts.

## Repository structure

```text
.
├── docker-compose.yml
├── .env.example
├── .gitignore
├── README.md
│
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── pytest.ini
│   ├── app/
│   │   ├── main.py                 # FastAPI app factory
│   │   ├── core/config.py          # typed, optional-only settings
│   │   ├── schemas/shield.py       # Pydantic v2 request/response contracts
│   │   ├── api/routes.py           # the four HTTP endpoints
│   │   └── services/
│   │       ├── scam_engine.py          # deterministic multilingual classifier
│   │       ├── relief_builder.py       # localized verdict / WhatsApp / 1930 copy
│   │       ├── wa_links.py             # wa.me URL construction
│   │       ├── whatsapp_optional.py    # Cloud API dispatch + fallback
│   │       └── llm_optional.py         # optional Gemini enhancement
│   └── tests/
│       ├── test_health.py
│       ├── test_scam_engine.py
│       ├── test_routes.py
│       └── test_integrations.py
│
└── frontend/
    ├── Dockerfile
    ├── nginx.conf
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    ├── index.html
    └── src/
        ├── main.tsx
        ├── App.tsx
        ├── index.css               # design tokens (Tailwind v4 @theme)
        ├── types/shield.ts         # mirrors the backend contract
        ├── types/speech.d.ts       # Web Speech API types
        ├── services/api.ts         # same-origin API client
        ├── data/demoScenarios.ts   # mic-less evaluation inputs
        ├── hooks/
        │   ├── useVoice.ts         # STT + TTS
        │   ├── useAudioMeter.ts    # microphone level meter
        │   └── useFamilyContact.ts # on-device family contact + recent notes
        └── components/
            ├── AppShell.tsx
            ├── MicStage.tsx
            ├── VerdictCard.tsx
            ├── WhatsAppReliefCard.tsx
            ├── Report1930Modal.tsx
            ├── FamilyContactDrawer.tsx
            ├── DemoScenariosDrawer.tsx
            ├── RecentReliefNotes.tsx
            ├── FallbackCards.tsx
            └── LanguagePill.tsx
```

## Required software

- **Docker Desktop** (with Docker Compose v2) — for the zero-key boot.
- **Node.js 24** and npm — only for local frontend development.
- **Python 3.12** — only for local backend development (the version pinned in
  Docker).

## Optional environment configuration

Every variable is optional. Copy the example file only if you want to enable an
integration:

```bash
cp .env.example .env
```

| Variable | Required | Effect when unset |
| --- | --- | --- |
| `GEMINI_API_KEY` | No | `llm_deep_check` reports `key not set`; the built-in offline shield is used alone. |
| `GEMINI_MODEL` | No | Defaults to `gemini-3.5-flash-lite`; only used when `GEMINI_API_KEY` is set. |
| `WHATSAPP_API_TOKEN` | No | `whatsapp_auto_push` reports `key not set`; 1-tap `wa.me` links are used. |
| `WHATSAPP_PHONE_ID` | No | `whatsapp_auto_push` reports `key not set` (both WhatsApp vars are required together). |
| `VITE_API_BASE_URL` | No | Blank keeps same-origin `/api` requests through Nginx (Docker). Set it only for split cloud hosting. |

Notes:

- Docker Compose reads a repo-root `.env` for `${VAR:-}` interpolation and
  injects the values into the container environment. The backend application
  itself never reads a `.env` file, so its behavior stays deterministic.
- `.env` and other environment-specific files are git-ignored; only
  `.env.example` is committed.
- Never put a private backend credential in a `VITE_*` variable — those are
  embedded in the public frontend bundle.

## Local development

### Backend (Python 3.12)

```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

The API is then at <http://localhost:8000/api/health> and the interactive docs at
<http://localhost:8000/docs>.

### Frontend (Node 24)

```bash
cd frontend
npm install
npm run dev
```

The dev server runs at <http://localhost:5173> and proxies `/api` to
`http://localhost:8000` (see `vite.config.ts`), so the app uses same-origin
requests during development too.

## API reference

All endpoints are served under `/api` and proxied through Nginx.

### `GET /api/health`

```json
{
  "status": "ok",
  "service": "KavachVoice API",
  "offline_shield_ready": true,
  "llm_deep_check": "key not set",
  "whatsapp_auto_push": "key not set"
}
```

### `POST /api/analyze`

Classify a transcript and build a localized relief verdict.

```bash
curl -s -X POST http://localhost:3000/api/analyze \
  -H 'Content-Type: application/json' \
  -d '{
    "transcript": "Phone pe CBI police bol rahe hain, mera parcel pakda gaya hai, 50,000 rupaye transfer karo warna digital arrest ho jayega.",
    "language": "auto",
    "confidence": 0.94,
    "input_mode": "speakerphone_live",
    "family_name": "Aarav",
    "family_phone": "9876543210"
  }'
```

Selects among five categories plus `unclear_audio` / `suspicious_pressure` /
`likely_safe`, and returns `risk_level` (`RED`/`AMBER`/`GREEN`), `risk_score`
(0–100), `matched_signals`, `extracted_amount`, localized copy, and a
`whatsapp_relief` payload with `wa_self_url` and `wa_family_url`.

### `POST /api/whatsapp/send`

Send via the WhatsApp Cloud API when configured; otherwise return a share link.

```json
{
  "recipient_phone": "9876543210",
  "message": "KavachVoice relief note…",
  "recipient_role": "family"
}
```

Returns `status` of `sent`, `key_not_set_fallback`, or `provider_error_fallback`,
always with a valid `wa_url`.

### `POST /api/report-1930`

Build a read-aloud 1930 script. **Does not contact the helpline.**

```json
{
  "transcript": "They said my parcel had drugs and demanded money.",
  "scam_category": "digital_arrest",
  "scam_label": "Digital Arrest Scam",
  "language": "en-IN",
  "demanded_amount": "₹50,000"
}
```

Returns `helpline_number` (`1930`), `portal_url` (`https://cybercrime.gov.in`),
`incident_timestamp_ist`, `incident_summary`, `spoken_readback_script`, and a
`checklist`.

## Health endpoint verification

With the stack running:

```bash
curl -i http://localhost:3000/api/health
```

Expected with zero keys:

```json
{
  "status": "ok",
  "service": "KavachVoice API",
  "offline_shield_ready": true,
  "llm_deep_check": "key not set",
  "whatsapp_auto_push": "key not set"
}
```

## Testing

### Backend

If you have Python 3.12 locally:

```bash
cd backend
pytest -v
```

On hosts without Python 3.12, run the suite in the pinned container:

```bash
docker compose run --rm backend pytest -v
```

The suite covers the health contract, the full scam engine (language resolution,
amount extraction, each scam vector, coercion boosters, noise/confidence guards),
the localized relief and 1930 composition, route wiring, and the optional
integration fallbacks (no key, provider error, and that credential values are
never exposed).

### Frontend

```bash
cd frontend
npm run typecheck   # TypeScript strict compilation
npm run build       # strict type-check + production Vite build
```
