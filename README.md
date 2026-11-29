# KavachVoice

A voice-first, real-time scam and UPI panic shield for India.

KavachVoice is designed primarily for elderly users and first-time smartphone
users: it listens for scam patterns during a call and helps a person who has
already been panicked into a fraudulent UPI transfer act quickly.

> **Current status: Phase 0 — Production Foundation.** This repository currently
> contains the verified foundation only (architecture, contracts, configuration,
> Dockerization, security fundamentals, and health verification). The scam
> classifier, voice processing, and integrations are intentionally **not**
> implemented yet. See [Phase 0 vs. future phases](#phase-0-vs-future-phases).

---

## Table of contents

- [Project overview](#project-overview)
- [Phase 0 scope](#phase-0-scope)
- [Architecture](#architecture)
- [Repository structure](#repository-structure)
- [Required software](#required-software)
- [Zero-key Docker startup (recommended)](#zero-key-docker-startup-recommended)
- [Optional environment configuration](#optional-environment-configuration)
- [Local development](#local-development)
- [Testing](#testing)
- [Health endpoint verification](#health-endpoint-verification)
- [Phase 0 vs. future phases](#phase-0-vs-future-phases)

---

## Project overview

KavachVoice is a multilingual, offline-first safety companion. The long-term
product helps a user:

1. Detect likely scam calls in real time (multilingual).
2. Understand what is happening in plain, calm language.
3. Stop a panicked UPI transfer before it lands.
4. Reach relief channels (WhatsApp help, 1930 cyber-fraud reporting) in one tap.

Phase 0 builds the foundation that all of that will sit on — without adding any
of the functionality prematurely.

## Phase 0 scope

Phase 0 delivers a rock-solid, production-grade monorepo foundation where:

```bash
docker compose up --build
```

boots successfully on the first try with **zero `.env` files and zero API keys**,
serving a verified **Frontend → Nginx → FastAPI `/api/health`** request-response
loop.

Included:

- A Dockerized React 19 + Vite + Tailwind CSS v4 frontend.
- A Dockerized FastAPI backend with typed Pydantic v2 contracts.
- A centralized, typed configuration layer where every credential is optional.
- Nginx as the static host, same-origin API reverse proxy, and SPA fallback.
- A deterministic health contract that reports integration readiness.
- Backend unit tests and frontend strict type-checking + production build.

Explicitly **out of scope** for Phase 0: the scam classifier, speech recognition,
speech synthesis, live audio listening, WhatsApp dispatch, Gemini integration,
1930 reporting workflows, and complete UI flows.

## Architecture

```text
  Browser
     │  http://localhost:3000
     ▼
┌───────────────────────────────┐
│ frontend (nginx:alpine)       │
│  • serves the React app       │
│  • SPA fallback (try_files)   │
│  • proxies /api/ ───────────┐ │
└─────────────────────────────┼─┘
                              │ http://backend:8000/api/
                              ▼
                    ┌───────────────────────────┐
                    │ backend (python:3.12-slim)│
                    │  • FastAPI + Uvicorn      │
                    │  • GET /api/health        │
                    └───────────────────────────┘
```

- **Same-origin API:** the frontend always calls `/api/...` through Nginx, so no
  CORS configuration is needed.
- **Zero-key boot:** both services start with no credentials configured.
- **Health-gated startup:** the frontend waits for the backend to report healthy
  before it starts, using Docker Compose health-based dependencies.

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
│   │   ├── main.py            # FastAPI app factory
│   │   ├── core/config.py     # typed, optional-only settings
│   │   ├── schemas/shield.py  # HealthResponse contract
│   │   ├── api/routes.py      # GET /api/health
│   │   └── services/          # reserved for future phases
│   └── tests/test_health.py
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
        ├── index.css           # design tokens (Tailwind v4 @theme)
        ├── types/shield.ts     # mirrors the backend contract
        ├── services/api.ts     # same-origin API abstraction
        └── components/AppShell.tsx
```

## Required software

- Docker Desktop (with Docker Compose v2) — for the zero-key boot.
- Node.js 24 and npm — for local frontend development.
- Python 3.12 — for local backend development (the runtime pinned in Docker).

## Zero-key Docker startup (recommended)

No `.env` file and no API keys are required.

```bash
docker compose up --build
```

Then open:

- Frontend: <http://localhost:3000>
- Health (through Nginx): <http://localhost:3000/api/health>

To stop:

```bash
docker compose down
```

`docker-compose.yml` never references `env_file`, so Compose will not fail when a
`.env` file is absent. Optional variables are passed through `environment:` with
empty defaults (`${VAR:-}`).

## Optional environment configuration

Every variable is optional. Copy the example file only if you want to enable an
integration:

```bash
cp .env.example .env
```

| Variable | Required | Effect when unset |
| --- | --- | --- |
| `GEMINI_API_KEY` | No | `llm_deep_check` reports `key not set`; the built-in shield is used. |
| `WHATSAPP_API_TOKEN` | No | `whatsapp_auto_push` reports `key not set`; 1-tap `wa.me` links are used. |
| `WHATSAPP_PHONE_ID` | No | `whatsapp_auto_push` reports `key not set` (both WhatsApp vars are required). |
| `VITE_API_BASE_URL` | No | Blank keeps same-origin `/api` requests through Nginx. |

Notes:

- Docker Compose reads a repo-root `.env` for `${VAR:-}` interpolation and
  injects the values into the container environment. The backend application
  itself never reads a `.env` file, so its behavior stays deterministic.
- `.env` and other environment-specific files are git-ignored; only
  `.env.example` is committed.
- Never place private backend credentials in a `VITE_*` variable — those are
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

The API is then available at <http://localhost:8000/api/health> and the
interactive docs at <http://localhost:8000/docs>.

### Frontend (Node 24)

```bash
cd frontend
npm install
npm run dev
```

The dev server runs at <http://localhost:5173> and proxies `/api` to
`http://localhost:8000` (see `vite.config.ts`), so the app can use same-origin
requests during development too.

## Testing

### Backend

From `backend/`:

```bash
pytest -v
```

Covers: HTTP 200, the exact health contract, startup with no keys, configured vs.
missing integration status, and that credential values are never exposed.

If you do not have Python 3.12 locally, run the suite in the pinned container:

```bash
docker compose build backend
docker compose run --rm backend pytest -v
```

### Frontend

From `frontend/`:

```bash
npm run typecheck   # TypeScript strict compilation
npm run build       # strict type-check + production Vite build
```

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

`offline_shield_ready` reports foundation/offline-mode configuration readiness in
Phase 0. It does **not** mean the future scam classifier already exists.

## Phase 0 vs. future phases

| Area | Phase 0 | Future phases |
| --- | --- | --- |
| Health & config | Implemented and verified | — |
| Scam classification | Not implemented | Multilingual offline-first engine |
| Voice capture / STT / TTS | Not implemented | Real-time audio pipeline |
| WhatsApp relief | Status flag only | Cloud API auto-dispatch + `wa.me` |
| LLM deep-check | Status flag only | Gemini-assisted analysis |
| 1930 reporting | Not implemented | Guided reporting workflow |
| Auth / database | Not introduced | Only if the master context requires it |

Phase 0 is complete only when the foundation is verified, the zero-key Docker
boot works, and the frontend-to-backend health loop is operational.
