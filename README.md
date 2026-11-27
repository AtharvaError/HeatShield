# HeatShield Nagpur — AI-Powered Urban Heat Risk & Community Protection

> **SDGs:** SDG 3 (Good Health & Well-being) • SDG 11 (Sustainable Cities & Communities) • SDG 13 (Climate Action)

HeatShield helps Nagpur citizens and municipal authorities answer within 10 seconds:
**"Which Nagpur zones are most at risk from heat right now, why, who is exposed, and what should authorities do?"**

## Quickstart (One-Command Demo)

### Option A: Docker Compose (PostgreSQL + PostGIS + FastAPI + Worker + React)
```bash
cp .env.example .env
make demo
```
- **Citizen Map:** http://localhost:5173
- **Pitch Mode (90s Tour):** http://localhost:5173/pitch (or press `P` anywhere)
- **Authority Command Centre:** http://localhost:5173/authority
- **Data Health & Methodology:** http://localhost:5173/sources
- **FastAPI Docs:** http://localhost:8000/docs

### Option B: Local Dev (No Docker Required)
```bash
# 1. Seed local database with 24 Nagpur pilot zones & SAMPLE datasets
python scripts/seed_db.py

# 2. Start Backend
cd backend
.venv\Scripts\uvicorn app.main:app --reload --port 8000

# 3. Start Frontend (in another terminal)
cd frontend
npm run dev
```

## Architecture & Data Strategy

Every API response and UI metric carries `provider`, `observed_at`, `retrieved_at`, `data_year`, and an explicit status badge (`LIVE` / `CACHED` / `SAMPLE`).

- **Fallback Chain:** `LIVE -> CACHED -> SAMPLE`. A single provider outage never crashes the map.
- **Weather:** IMD Adapter (`IMD_API_BASE_URL`, `IMD_API_KEY`, `IMD_NAGPUR_STATION_ID=42867` — *verify with IMD account docs*) with automatic non-official fallback to **Open-Meteo** (`past_days=7&forecast_days=3`).
- **Population:** **WorldPop API v3** zonal stats with async task polling + `SAMPLE` fallback. Labelled *"Modelled population estimate for stated year"*.
- **Facilities:** **OpenStreetMap Overpass** (`out center;`) for hospitals, clinics, parks, schools, and drinking water (`© OpenStreetMap contributors, ODbL`).
- **Satellite:** `scripts/gee_export.py` computes Sentinel-2 NDVI (with SCL cloud/shadow mask) and Landsat C2 L2 `ST_B10` LST (`* 0.00341802 + 149.0 - 273.15`). Includes pre-generated `data/sample/satellite_sample.json`.
- **Boundaries:** 24 Nagpur pilot analysis zones (`EPSG:4326`, lon/lat) clearly labelled *"Pilot analysis zones, not official ward boundaries"*.

## Provisional Risk Engine

`R = 0.50 * Hazard + 0.30 * Exposure + 0.20 * Vulnerability` *(Provisional, not validated)*
- Levels: `Low` (<25), `Moderate` (25–49), `High` (50–74), `Very High` (≥75).
- Missing core inputs (e.g., `NGP-23`, `NGP-24`) return **`Insufficient data`** — never zero-filled.

## Assumptions Made
1. Official Nagpur Municipal Corporation (NMC) ward polygons are not bundled; 24 grid-based pilot analysis zones clipped to Nagpur's urban extent are shipped and explicitly labelled as pilot zones.
2. Demo JWTs (`/api/v1/auth/demo-token`) use `SUPABASE_JWT_SECRET` locally so RBAC (`citizen`, `authority`, `admin`) and report moderation work without external Supabase credentials.
3. No real WhatsApp/SMS messages are sent; `/api/v1/alerts/preview` renders simulated multilingual advisories (`EN` / `HI` / `MR`).

## Documentation
- [Architecture Diagram & Data Flow](docs/ARCHITECTURE.md)
- [90-Second Demo Script](docs/DEMO_SCRIPT.md)
- [5-Slide Pitch Outline](docs/PITCH_DECK.md)

---
*HeatShield provides an experimental, data-informed view of neighborhood heat conditions and population exposure to support awareness and preventive planning. It does not replace official weather alerts or medical advice.*
