# HazeLine — Architecture & Implementation Blueprint

## 1. Product Vision & Anti-Slop Design Principles
**HazeLine** is a civic-grade winter smog intelligence assistant built for families, households, and neighborhood organizers. Unlike generic chatbot wrappers, HazeLine pairs **live meteorological boundary-layer physics** with **transparent indoor air modeling** and **grounded GenAI synthesis**.

### Design Principles
1. **Physics First, GenAI Second:** Every $\mu\text{g/m}^3$, ACH, CADR, cigarette-equivalent, and $\text{g CO}_2\text{e}$ calculation is computed deterministically in shared TypeScript modules (`shared/`) and unit-tested. The GenAI layer (`@google/genai`, `gemini-2.5-flash`) strictly explains, schedules, and personalizes those verified numbers—never inventing pollutant readings.
2. **Editorial Civic Aesthetic:** Warm archival paper palette (`#F7F5F0`), high-contrast ink (`#17191C`), tabular monospace readouts (`JetBrains Mono`), and US EPA semantic AQI color bands. No dark-mode neon gradients, no generic AI sparkle clutter.
3. **Graceful Resilience:** Live Open-Meteo telemetry includes an in-memory TTL cache plus curated offline fallback snapshots for major winter-smog cities. If `GEMINI_API_KEY` is absent, the structured synthesis engine seamlessly delivers a rich deterministic action schedule and lets users optionally paste their own session key in Settings.
4. **Deployment Ready:** Single Node/Express server serving both `/api/*` and the compiled Vite React bundle, complete with `Dockerfile`, `docker-compose.yml`, `/api/health`, strict Zod validation, and Helmet security headers.

---

## 2. System Architecture

```text
+-------------------------------------------------------------------+
|                        Browser Client (React + Vite)               |
|  - Atmospheric Observatory (Live AQI, PM2.5, Inversion Windows)   |
|  - Household Profile & Indoor Air Lab (CADR / Corsi-Rosenthal)    |
|  - GenAI Routine Planner & Impact Ledger (CO2e, PM2.5, Cost)      |
|  - Community Clean-Air Bulletin (Print-ready Export)              |
+---------------------------------+---------------------------------+
                                  | HTTPS / JSON
                                  v
+-------------------------------------------------------------------+
|                      Express API Server (Node 24)                  |
|  - GET  /api/health              (Liveness + GenAI capability)    |
|  - GET  /api/locations/search    (Open-Meteo Geocoding proxy)     |
|  - GET  /api/air-quality         (Merged AQ + Weather + PBL)      |
|  - POST /api/plan                (Profile Audit + Gemini Plan)    |
|  - POST /api/assistant/chat      (Context-grounded Q&A)           |
+----------------+--------------------------------+-----------------+
                 |                                |
                 v                                v
+--------------------------------+   +------------------------------+
|  Open-Meteo APIs (Cached)      |   |  Google GenAI (@google/genai) |
|  - air-quality-api.open-meteo  |   |  - gemini-2.5-flash          |
|  - api.open-meteo (forecast)   |   |  - Structured JSON schema    |
|  - geocoding-api.open-meteo    |   |  - Deterministic fallback    |
+--------------------------------+   +------------------------------+
```

---

## 3. Repository Structure

```text
hazeline/
├── RESEARCH.md               # Domain research, equations & citations
├── BLUEPRINT.md              # Architecture & milestone plan
├── package.json              # Unified scripts (dev, build, start, test)
├── tsconfig.json             # Base TypeScript config
├── vitest.config.ts          # Test runner config
├── Dockerfile                # Multi-stage production container
├── docker-compose.yml        # Local/self-hosted container orchestration
├── .env.example              # Environment template
├── shared/                   # Pure TypeScript science & domain modules
│   ├── types.ts              # Shared API, telemetry & household types
│   ├── aqi.ts                # US EPA AQI interpolation & inversion analyzer
│   ├── indoorModel.ts        # I/O infiltration, CADR/ACH & cooking spike math
│   ├── actionsCatalog.ts     # Routines, IAQ hacks, swaps & community actions
│   └── impactEngine.ts       # Household audit, scoring & cumulative ledger
├── server/                   # Express backend & external integrations
│   ├── index.ts              # Express app bootstrap & static SPA serving
│   ├── config.ts             # Env parsing & runtime defaults
│   ├── cache.ts              # TTL cache for Open-Meteo requests
│   ├── openMeteo.ts          # Geocoding + AQ + PBL weather merger + fallback
│   ├── genaiService.ts       # @google/genai structured plan & chat + fallback
│   └── routes.ts             # Zod-validated REST endpoints
├── client/                   # React + TypeScript frontend (Vite)
│   ├── index.html            # Editorial fonts & metadata
│   └── src/
│       ├── styles/tokens.css # Civic archival paper design tokens + print CSS
│       ├── api/client.ts     # Typed API client
│       ├── components/       # Observatory, InversionChart, IndoorLab, etc.
│       ├── App.tsx           # Main workspace state & navigation
│       └── main.tsx          # Entry point
└── tests/                    # Vitest unit & API integration tests
    ├── aqi.test.ts
    ├── indoorModel.test.ts
    ├── impactEngine.test.ts
    └── api.test.ts
```

---

## 4. API Contracts

### `GET /api/air-quality?lat=<num>&lon=<num>&name=<str>&country=<str>`
Merges hourly Air Quality (`pm2_5`, `pm10`, `nitrogen_dioxide`, `ozone`, `carbon_monoxide`, `us_aqi`) with Weather (`temperature_2m`, `relative_humidity_2m`, `wind_speed_10m`, `boundary_layer_height`) for the next 48 hours and computes:
- `current`: Latest hour snapshot + EPA category + thermal inversion state (`trapped` | `moderate` | `dispersing`)
- `ventilationWindows`: Ranked contiguous daytime windows where `boundary_layer_height >= 350m` and `pm2_5` dips relative to daily peak
- `hourly`: Merged 24h/48h series

### `POST /api/plan`
Accepts `{ location, profile, adoptedActionIds }`, runs `auditHouseholdExposure(...)`, ranks tailored interventions across `routine`, `indoor`, `alternative`, and `community`, and invokes `synthesizeFamilyPlan(...)` (Gemini 2.5 Flash structured JSON or deterministic fallback) to produce:
- `summary`: Plain-language diagnosis of today's smog + indoor risk
- `schedule`: Morning / Midday / Evening / Night concrete actions synced to today's inversion windows
- `impactNarrative`: Clear explanation of *why* the family's chosen actions alter their $\mu\text{g/m}^3$ exposure and neighborhood emissions
- `recommendations`: Scored action cards with exact personal, neighborhood, carbon, and financial deltas

### `POST /api/assistant/chat`
Accepts `{ question, location, profile, adoptedActionIds, history }` and returns `{ answer, keyTakeaways, quantifiedImpact, mode, model }`.

---

## 5. Phased Commit Plan
1. **Part 1:** Research, Blueprint & Repo Foundation
2. **Part 2:** Domain Science & Impact Calculation Engine (`shared/`)
3. **Part 3:** Express Backend, Open-Meteo Telemetry Merger & GenAI Service (`server/`)
4. **Part 4:** Editorial UI Shell, Observatory & 24h Thermal Inversion Chart
5. **Part 5:** Household Profile Builder & Interactive Indoor Air Quality Lab
6. **Part 6:** GenAI Routine Planner, Sustainable Alternatives Matrix, Impact Ledger & Print Bulletin
7. **Part 7:** Comprehensive Test Suite, Bug Fixes, Dockerization & Deployment Verification

