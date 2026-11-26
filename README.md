# HazeLine — Civic Winter Smog & Household Clean-Air Observatory

HazeLine is a full-stack GenAI and building-science web application that helps families and communities navigate severe winter smog and urban air pollution. Rather than offering vague tips, it merges **live atmospheric boundary-layer telemetry** (Open-Meteo Air Quality & Weather Forecast APIs) with **deterministic indoor filtration physics** and **Google Gemini 2.5 Flash structured synthesis** (`@google/genai`).

---

## Core Capabilities

- **Live Atmospheric & Thermal Inversion Observatory:** Fetches hourly $\text{PM}_{2.5}$, $\text{PM}_{10}$, $\text{NO}_2$, $\text{O}_3$, $\text{CO}$, US EPA 2024 AQI, wind speed, and **planetary boundary layer height (`boundary_layer_height`)** to flag trapped thermal inversions and identify safe afternoon ventilation windows.
- **Indoor Air Quality Lab & Corsi-Rosenthal Sizer:** Calculates room-specific CADR targets ($4.5\text{ ACH}$), indoor/outdoor ($I/O$) infiltration ratios, cooking combustion spikes, and **Berkeley Earth cigarette-equivalents** ($22\ \mu\text{g/m}^3 \approx 1\text{ cig/day}$). Includes a step-by-step DIY MERV-13 Corsi-Rosenthal cube build guide.
- **Tailored Low-Emission Routines & Sustainable Swaps:** Scores 13 household and civic interventions (trip chaining, transit/carpool shifts, induction tea/boiling offload, solid-fuel/wood-heater retirement, leaf-burning compost pledges, diesel-generator battery swaps) against the family's profile and budget.
- **Direct Choice Impact Ledger:** Quantifies personal indoor $\mu\text{g/m}^3$ saved, neighborhood grams of primary $\text{PM}_{2.5}$ prevented per week, $\text{kg CO}_2\text{e}$/month avoided, and monthly fuel/energy savings.
- **Grounded GenAI Synthesis & Q&A:** Uses Gemini 2.5 Flash (`responseSchema` JSON mode) strictly grounded in verified measurements—with automatic deterministic physics fallback when offline or without an API key, plus optional in-session key entry via `x-gemini-api-key`.
- **Printable Community Clean-Air Bulletin:** Print-optimized neighborhood action sheet (`window.print()`).

---

## Architecture & Research

- [RESEARCH.md](./RESEARCH.md) — Empirical equations, WHO 2021 / US EPA 2024 thresholds, Berkeley Earth cigarette equivalence, CADR/I/O math, and emission factors.
- [BLUEPRINT.md](./BLUEPRINT.md) — System architecture, REST API contracts, and phased build plan.

```text
shared/   -> Pure TypeScript EPA AQI, inversion detection, indoor CADR/I/O physics & impact engine
server/   -> Express API, Open-Meteo telemetry merger + TTL cache, @google/genai service
client/   -> React + Vite editorial UI (observatory, SVG inversion chart, indoor lab, Q&A, print bulletin)
tests/    -> Vitest unit & Supertest API integration tests
```

---

## Quick Start (Windows One-Click or CLI)

### One-Click Windows Launcher (`start.exe`)
Double-click **`start.exe`** in the project root (built from [launcher/StartHazeLine.cs](./launcher/StartHazeLine.cs)). It automatically verifies Node.js, builds `dist/` if needed, starts the production server on port `3000` (or `PORT` in `.env`), and opens **http://localhost:3000** in your browser.

### Manual CLI Setup
```bash
# 1. Install dependencies
npm install

# 2. Configure optional environment variables
cp .env.example .env
# Optional: Add GEMINI_API_KEY=... for Gemini 2.5 Flash synthesis
# Optional: Add SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY (after running supabase/migrations/001_hazeline_telemetry.sql)

# 3. Run development servers (Express API on :3000 + Vite HMR on :5173)
npm run dev
```

---

## Testing & Verification

```bash
npm run typecheck
npm test
npm run build
npm start
```

---

## Production Deployment

### Option 1: Docker / Docker Compose
```bash
docker compose up --build -d
# Health check: http://localhost:3000/api/health
```

### Option 2: Render (`render.yaml` included)
Connect your GitHub repository in Render Blueprints; it uses `render.yaml` (`npm ci && npm run build`, `npm start`, health check `/api/health`).

### Option 3: Railway / Fly.io / Cloud Run
Build with the included multi-stage `Dockerfile` and set `PORT=3000` plus optional `GEMINI_API_KEY`.

