# KavachVoice

**Voice-First Real-Time Scam & UPI Panic Shield for India**

*Built for the **Scaler × Wispr Flow: Build for Bharat** hackathon (Round 2 — Theme: Everyday Access for All).*

[![Zero-Key Docker](https://img.shields.io/badge/Zero--Key_Docker-docker_compose_up-0E8A7D?style=flat&logo=docker&logoColor=white)](#quick-start-zero-keys-required)
[![React 19 + TypeScript](https://img.shields.io/badge/Frontend-React_19_%2B_TypeScript-0D253F?style=flat&logo=react&logoColor=61DAFB)](./frontend/package.json)
[![FastAPI + Python 3.12](https://img.shields.io/badge/Backend-FastAPI_%2B_Python_3.12-0D253F?style=flat&logo=fastapi&logoColor=009688)](./backend/requirements.txt)
[![88 Pytest Tests](https://img.shields.io/badge/Pytest-88_Passed-15803D?style=flat&logo=pytest&logoColor=white)](#testing--verification)
[![Theme: Everyday Access for All](https://img.shields.io/badge/Theme-Everyday_Access_for_All-D97706?style=flat)](#why-kavachvoice-exists)

[**Live Web App (Vercel)**](https://kavach-voice-phi.vercel.app/) · [**Watch Demo Video (YouTube)**](https://youtu.be/2Y2WHvciYcw?si=ZU_JnkjjwWyrH93z) · [**1-Command Quick Start**](#quick-start-zero-keys-required) · [**API Reference**](#api-reference)

> **Live Deployment Note (Render Free Tier):** Try the hosted web app at **[https://kavach-voice-phi.vercel.app/](https://kavach-voice-phi.vercel.app/)**. The backend API runs on Render's free tier (`https://kavachvoice.onrender.com`), so the very first request after 15 minutes of inactivity may take ~45–50 seconds to wake up—wait for the top status pill to switch to `Shield Ready`, or run locally with zero cold start via `docker compose up --build`.

---

## Live Demo Video

[![Watch the KavachVoice Demo Video](https://img.youtube.com/vi/2Y2WHvciYcw/hqdefault.jpg)](https://youtu.be/2Y2WHvciYcw?si=ZU_JnkjjwWyrH93z)

*End-to-end walkthrough: live multilingual voice check, Speakerphone Live auto-interrupt, live Bengali/Hindi re-translation, WhatsApp Safety & Relief Note, hands-free 1930 voice command, and noisy Amber safety hold.*

---

## Why KavachVoice Exists

Elderly parents (55+), retirees, and first-time UPI users across India face weekly fear-mongering scam calls and links—"Digital Arrest" / CBI impersonation, ₹10 electricity-cutoff threats, UPI QR/collect "receive money" traps, KYC/SIM blocks, and OTP or screen-share hijacks. When a caller manufactures panic and threatens arrest or account freeze within minutes, typing English search queries or reading fine print fails—**speaking out loud in a mother tongue is the only interface that works**.

- **Voice-first calm in under 15 seconds:** Listens in plain English, Hindi, Bengali, or code-switched Hinglish/Benglish and speaks back clear instructions to hang up before money is sent.
- **Persistent WhatsApp Safety & Relief Note:** Produces localized written proof explaining *why* the call is fake so users can re-read calmly or alert a trusted family member in one tap.
- **Golden-hour 1930 readiness:** Generates an IST-timestamped **1930** National Cyber Crime Helpline read-back script and 3-item evidence checklist to speed up official reporting.

---

## End-to-End Capabilities (What Works Today)

Every feature below is implemented on `main` and exercised by the backend test suite and frontend TypeScript build:

- **Multilingual Voice Check & Live UI Translation (`en-IN`, `hi-IN`, `bn-IN`):** Understands English, Hindi (Devanagari), Bengali, and Romanized Hinglish / Benglish code-switching while preserving critical terms (`UPI`, `OTP`, `KYC`, `CBI`, `APK`). Switching the top language pill (`Auto`, `हिंदी`, `বাংলা`, `English`) re-translates both the interface chrome and the active verdict live without replaying audio.
- **Dual Voice Modes:**
  - **Describe Call:** Tap once (`Tap & Speak`) and describe what the caller or message is saying (with an expandable manual type/paste fallback).
  - **Speakerphone Live:** Continuous browser microphone listening (`Tap to Listen`) while a suspicious call is on speakerphone, highlighting real-time coercion phrases (`Warning words heard so far`) and interrupting automatically with a full-width **RED `"HANG UP NOW — LIVE SCAM DETECTED"`** banner (`role="alert"`)—plus a built-in **Simulate Live Scam Call** preview that streams a Hinglish Digital Arrest transcript word by word.
- **5 Built-In Offline Indian Scam Shields (Zero Keys Required):** Deterministic weighted classifier (`RED` threshold `>= 60`, coercion boost capped at `+18`) across:
  1. **Digital Arrest / CBI / Parcel** (`digital_arrest`)
  2. **Electricity ₹10 Cutoff Link** (`electricity_cutoff`)
  3. **UPI Collect / QR "Receive Money" Trap** (`upi_collect_qr`)
  4. **Bank KYC / SIM Block** (`kyc_sim_block`)
  5. **OTP / Screen-Share Hijack** (`otp_screenshare`, covering OTP, AnyDesk, TeamViewer, RustDesk, QuickSupport)
  Includes Indian rupee amount extraction (`₹`, `Rs`, `INR`, `rupaye`, `taka`, `lakh`, `crore`, `hazar`) across ASCII, Devanagari (`०-९`), and Bengali (`০-৯`) digits while ignoring phone numbers, OTPs, and timestamps.
- **Anti-False-Reassurance Noise Guard:** Low-confidence (`< 0.65`) or short/garbled audio (`< 4` words) **never** receives a false `GREEN` verdict—KavachVoice defaults to an **AMBER Pause & Verify** hold with a spoken clarification question (unless a strong `>= 60` scam signal is already matched) and reveals **3 large tap-only fallback cards** (`Police / threat call`, `Payment / link / bill`, `OTP / KYC / bank`) after 2 failed voice attempts or when browser speech recognition is unavailable/blocked.
- **Hands-Free Post-Verdict Voice Commands:** Tap **Speak Next Step** and say `"1930 report"`, `"Alert family"`, `"WhatsApp"`, `"Replay"`, or `"Check another"` (with English, Hindi, and Bengali aliases) to trigger follow-up actions hands-free.
- **WhatsApp Safety & Relief Note + Trusted Family Contact:** Generates a localized reassurance card with 1-tap `https://wa.me` links for self and a device-local trusted family contact (`localStorage`), keeps the last 3 relief notes on-device, and includes an optional env-gated WhatsApp Cloud API auto-push endpoint (`POST /api/whatsapp/send`).
- **1930 National Cyber Crime Helpline Script:** Generates a structured incident summary via `POST /api/report-1930` with an IST timestamp (`Asia/Kolkata`), extracted amount, spoken read-back script, 3-item evidence checklist, and `tel:1930` / `https://cybercrime.gov.in` links. *(Text-only preparation helper—never auto-dials or submits a government complaint.)*
- **Mic-Less Evaluator Mode:** Collapsible **Demo Scenarios** drawer with 5 realistic Indian test inputs (`Digital Arrest Call (Hinglish)`, `Electricity ₹10 Link (English)`, `UPI QR / PIN Trap (বাংলা)`, `Noisy / Unclear Audio`, `Safe Everyday Call`) sent directly to the real `POST /api/analyze` engine for instant evaluation without a microphone.
- **Optional Safety-Positive Gemini Deep-Check:** When `GEMINI_API_KEY` is set, Gemini (`gemini-3.5-flash-lite` by default) is consulted *only* for ambiguous `AMBER` cases and can only strengthen to `RED`—it never runs on deterministic `RED`, never outputs `GREEN`, and never invents amounts or matched phrases.

---

## Quick Start (Zero Keys Required)

No `.env` file and no API keys are required.

```bash
git clone https://github.com/Biley7/KavachVoice.git
cd KavachVoice
docker compose up --build
```

Once both containers pass health checks:

- **Web App:** <http://localhost:3000>
- **Health Endpoint (via Nginx):** <http://localhost:3000/api/health>
- **Stop Services:** `docker compose down`

`docker-compose.yml` has no `env_file:` directive and passes every optional environment variable with safe defaults (`${VAR:-}`), so the full stack boots offline with zero credentials.

### Local Development (Without Docker)

- **Backend (Python 3.12):**
  ```bash
  cd backend
  python3.12 -m venv .venv
  source .venv/bin/activate
  pip install -r requirements.txt
  uvicorn app.main:app --reload --port 8000
  ```
  API health runs at <http://localhost:8000/api/health> and interactive OpenAPI docs at <http://localhost:8000/docs>.

- **Frontend (Node.js 24):**
  ```bash
  cd frontend
  npm install
  npm run dev
  ```
  The Vite dev server runs at <http://localhost:5173> and proxies `/api` to `http://localhost:8000` (configured in `frontend/vite.config.ts`).

---

## Architecture

```text
  Browser (React 19 + TypeScript + Web Speech API)
     │  http://localhost:3000
     ▼
┌────────────────────────────────────────┐
│ frontend (nginx:alpine)                │
│  • Serves built Vite / Tailwind v4 SPA │
│  • SPA fallback & immutable /assets/   │
│  • Reverse-proxies /api/ ────────────┐ │
└──────────────────────────────────────┼─┘
                                       │ http://backend:8000/api/
                                       ▼
                     ┌─────────────────────────────────────────┐
                     │ backend (python:3.12-slim, FastAPI)     │
                     │  • GET  /api/health                     │
                     │  • POST /api/analyze                    │
                     │  • POST /api/whatsapp/send              │
                     │  • POST /api/report-1930                │
                     │  • Core: deterministic offline shield   │
                     │  • Optional: Gemini · WhatsApp Cloud    │
                     └─────────────────────────────────────────┘
```

- **Same-origin API routing:** In Docker and Vite dev mode, the frontend calls `/api/...` on the same origin through Nginx or Vite proxy.
- **Health-gated startup:** The `frontend` container waits for `backend` to pass its `/api/health` check (`condition: service_healthy`).
- **Split cloud hosting support:** Setting `VITE_API_BASE_URL` at build time routes API requests to an external backend URL (such as Render) while keeping zero secrets in the client bundle.

---

## Privacy & Honest Boundaries

KavachVoice is a **panic-breaking safety aid, not a guarantee**:

- **Deterministic rule-based classifier:** The offline core (`backend/app/services/scam_engine.py`) matches known Indian scam patterns and coercion cues rather than running an opaque ML model. A `GREEN` result means no known scam indicator was matched—not that a call is guaranteed safe.
- **Browser-handled speech capture & synthesis:** Audio capture relies on the browser Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) and playback uses `speechSynthesis` with graceful regional voice fallback. The FastAPI backend only receives transcribed text—it never records or stores audio.
- **Zero server-side accounts or database:** Nothing is persisted on the server. Trusted family contact details (`kavachvoice_family_contact`) and the last 3 relief notes (`kavachvoice_recent_relief`) live strictly in browser `localStorage`.
- **1930 reporting is text-only:** `POST /api/report-1930` prepares a summary, read-back script, and checklist; it never contacts `1930`, files a complaint, or represents any government agency.

---

## Optional Environment Configuration

Every variable below is optional. Copy `.env.example` to `.env` only if you want to enable optional cloud integrations:

```bash
cp .env.example .env
```

| Variable | Required | Default | Effect when unset / behavior |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | No | `""` | `llm_deep_check` reports `"key not set"`; the deterministic offline shield runs alone with zero outbound LLM calls. |
| `GEMINI_MODEL` | No | `gemini-3.5-flash-lite` | Overrides the Gemini model used when `GEMINI_API_KEY` is set (AMBER-to-RED safety escalation only). |
| `WHATSAPP_API_TOKEN` | No | `""` | Meta WhatsApp Cloud API bearer token; when unset, `POST /api/whatsapp/send` returns a 1-tap `https://wa.me` fallback link. |
| `WHATSAPP_PHONE_ID` | No | `""` | WhatsApp Cloud API phone number ID (both `WHATSAPP_API_TOKEN` and `WHATSAPP_PHONE_ID` must be set together). |
| `WHATSAPP_GRAPH_VERSION` | No | `v21.0` | Optional Graph API version setting in `backend/app/core/config.py`. |
| `VITE_API_BASE_URL` | No | `""` | Leave blank for same-origin `/api` requests via Nginx; set only for split frontend/backend hosting. Never place secrets in `VITE_*` variables. |

---

## API Reference

All endpoints are served under `/api` (FastAPI OpenAPI docs available locally at `/docs`).

### `GET /api/health`

Deterministic readiness check exposing coarse integration status without ever leaking credential values.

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

Classify a transcript (or `fallback_card`) and compose localized verdict copy plus a WhatsApp Relief payload.

```bash
curl -s -X POST http://localhost:3000/api/analyze \
  -H "Content-Type: application/json" \
  -d '{
    "transcript": "Phone pe CBI police bol rahe hain mera FedEx parcel pakda gaya hai aur 50,000 rupaye transfer karna hoga warna digital arrest ho jayega, call mat katna.",
    "language": "auto",
    "confidence": 0.94,
    "input_mode": "speakerphone_live",
    "family_name": "Aarav",
    "family_phone": "9876543210"
  }'
```

- **Request fields (`AnalyzeRequest`):** `transcript` (max 3000 chars), `language` (`"auto" | "en-IN" | "hi-IN" | "bn-IN"`), `confidence` (`0.0–1.0`), `input_mode` (`"voice_describe" | "speakerphone_live" | "fallback_card" | "demo"`), `failed_attempts` (`0–10`), `fallback_card` (`"police_threat" | "payment_link" | "otp_kyc" | null`), `family_name`, `family_phone`.
- **Response fields (`AnalyzeResponse`):** `risk_level` (`RED` / `AMBER` / `GREEN`), `risk_score` (`0–100`), `scam_category`, `scam_label`, `detected_language`, `headline`, `explanation`, `action_steps` (2 steps), `spoken_reply`, `matched_signals`, `extracted_amount`, `needs_clarification`, `clarification_question`, `show_fallback_cards`, `engine_mode`, `llm_status`, and `whatsapp_relief` (including `wa_self_url` and `wa_family_url`).

### `POST /api/whatsapp/send`

Dispatch a relief message via the Meta WhatsApp Cloud API when both credentials and a valid recipient are present; otherwise safely return a 1-tap `https://wa.me` share link.

```json
{
  "recipient_phone": "9876543210",
  "message": "KavachVoice — Safety & Relief Note...",
  "recipient_role": "family"
}
```

Returns `status` of `"sent"`, `"key_not_set_fallback"`, or `"provider_error_fallback"` along with `detail` and a valid `wa_url`.

### `POST /api/report-1930`

Generate an IST-timestamped **1930** National Cyber Crime Helpline incident summary, spoken read-back script, and 3-item evidence checklist. **Does not contact the helpline or submit any report.**

```json
{
  "transcript": "They said my parcel had drugs and demanded ₹50,000.",
  "scam_category": "digital_arrest",
  "scam_label": "Digital Arrest Scam",
  "language": "en-IN",
  "demanded_amount": "₹50,000"
}
```

Returns `helpline_number` (`"1930"`), `portal_url` (`"https://cybercrime.gov.in"`), `incident_timestamp_ist`, `scam_category_label`, `demanded_amount`, `incident_summary`, `spoken_readback_script`, and `checklist`.

---

## Testing & Verification

### Backend (`88` Pytest Tests)

Run inside the pinned Docker container (no local Python setup needed):

```bash
docker compose run --rm backend pytest -q
```

Or locally with Python 3.12 (`cd backend && pytest -v`):

| Test File | Tests | Verified Coverage |
| --- | --- | --- |
| `backend/tests/test_health.py` | 6 | `/api/health` contract, zero-key boot, partial WhatsApp credentials, secret non-exposure |
| `backend/tests/test_integrations.py` | 17 | Gemini zero-key/AMBER-only/no-GREEN/no-invented-evidence/fallback & WhatsApp Cloud dispatch/fallbacks |
| `backend/tests/test_routes.py` | 27 | `/api/analyze`, `/api/whatsapp/send`, `/api/report-1930`, fallback cards validation, multilingual `why_fake` & GREEN labels |
| `backend/tests/test_scam_engine.py` | 38 | Language resolution (`en-IN`/`hi-IN`/`bn-IN`/Hinglish/Benglish), INR extraction, all 5 scam vectors, noise/confidence guards, isolated urgency AMBER hold |

### Frontend (`TypeScript + Vite`)

```bash
cd frontend
npm run typecheck   # tsc --noEmit
npm run build       # tsc --noEmit && vite build
```

---

## Repository Structure

```text
.
├── .env.example
├── .gitignore
├── README.md
├── docker-compose.yml
├── backend/
│   ├── .dockerignore
│   ├── Dockerfile
│   ├── pytest.ini
│   ├── requirements.txt
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py                      # FastAPI app factory
│   │   ├── api/
│   │   │   ├── __init__.py
│   │   │   └── routes.py                # /api/health, /api/analyze, /api/whatsapp/send, /api/report-1930
│   │   ├── core/
│   │   │   ├── __init__.py
│   │   │   └── config.py                # Typed, optional-only Pydantic settings
│   │   ├── schemas/
│   │   │   ├── __init__.py
│   │   │   └── shield.py                # Pydantic v2 request/response contracts
│   │   └── services/
│   │       ├── __init__.py
│   │       ├── scam_engine.py           # Deterministic multilingual classifier & INR extractor
│   │       ├── relief_builder.py        # Localized verdict, WhatsApp relief & 1930 copy
│   │       ├── wa_links.py              # Indian mobile normalization & wa.me URL builder
│   │       ├── whatsapp_optional.py     # Optional WhatsApp Cloud API dispatch + fallback
│   │       └── llm_optional.py          # Optional Gemini AMBER-to-RED enhancement
│   └── tests/
│       ├── __init__.py
│       ├── test_health.py
│       ├── test_integrations.py
│       ├── test_routes.py
│       └── test_scam_engine.py
└── frontend/
    ├── .dockerignore
    ├── Dockerfile
    ├── index.html
    ├── nginx.conf
    ├── package.json
    ├── package-lock.json
    ├── tsconfig.json
    ├── vite.config.ts
    ├── public/
    │   └── favicon.svg
    └── src/
        ├── App.tsx
        ├── index.css                    # Tailwind v4 design tokens & reduced-motion rules
        ├── main.tsx
        ├── components/
        │   ├── AppShell.tsx             # Main orchestrator, live loop, voice commands & layout
        │   ├── DemoScenariosDrawer.tsx  # 5 mic-less evaluation inputs
        │   ├── FallbackCards.tsx        # 3 tap-only emergency fallback cards
        │   ├── FamilyContactDrawer.tsx  # Device-local trusted family contact drawer
        │   ├── KavachLogo.tsx           # Inline SVG shield logo
        │   ├── LanguagePill.tsx         # Auto / हिंदी / বাংলা / English segmented pill
        │   ├── MicStage.tsx             # Describe Call & Speakerphone Live mic interface
        │   ├── RecentReliefNotes.tsx    # Last 3 saved relief notes (localStorage)
        │   ├── Report1930Modal.tsx      # 1930 script & evidence checklist modal
        │   ├── VerdictCard.tsx          # RED / AMBER / GREEN verdict + voice command bar
        │   └── WhatsAppReliefCard.tsx   # 1-tap wa.me links, copy & optional Cloud push
        ├── data/
        │   └── demoScenarios.ts         # 5 test scenario definitions
        ├── hooks/
        │   ├── useAudioMeter.ts         # Web Audio API mic level meter
        │   ├── useFamilyContact.ts      # localStorage persistence for contact & recent notes
        │   └── useVoice.ts              # Web Speech API STT + Speech Synthesis TTS
        ├── i18n/
        │   └── uiStrings.ts             # Localized UI strings (en-IN, hi-IN, bn-IN)
        ├── services/
        │   └── api.ts                   # Typed fetch client (/api/* or VITE_API_BASE_URL)
        └── types/
            ├── shield.ts                # Mirrors backend Pydantic contracts
            └── speech.d.ts              # Web Speech API TypeScript declarations
```
