# HeatShield Nagpur

> **An explainable urban heat-risk decision platform for Nagpur, India.**
>
> HeatShield combines weather, land-surface temperature, vegetation, population, and cooling-resource data to help residents and municipal teams see where heat risk is concentrated, why it is high, and which interventions may reduce it.

**SDG focus:** SDG 3 — Good Health & Well-being · SDG 11 — Sustainable Cities & Communities · SDG 13 — Climate Action

> [!IMPORTANT]
> This is a pilot decision-support prototype, not an official weather-warning service or medical tool. Risk scores are **provisional and unvalidated**. The bundled boundaries are **24 pilot analysis zones**, not official Nagpur Municipal Corporation ward boundaries.

## Contents

- [What it does](#what-it-does)
- [Key features](#key-features)
- [Screens and user journeys](#screens-and-user-journeys)
- [Architecture](#architecture)
- [Data sources and provenance](#data-sources-and-provenance)
- [Risk model](#risk-model)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [API reference](#api-reference)
- [Testing and quality checks](#testing-and-quality-checks)
- [Deployment](#deployment)
- [Project structure](#project-structure)
- [Limitations and responsible use](#limitations-and-responsible-use)
- [Contributing](#contributing)

## What it does

Heat stress is uneven across a city. A neighbourhood with dense built surfaces, limited vegetation, fewer water points, and a higher share of vulnerable residents may need attention before a city-wide temperature average makes the problem obvious.

HeatShield turns that question into a map and an action workflow:

1. Collect weather, satellite, population, and facility inputs.
2. Calculate explainable **Hazard**, **Exposure**, and **Vulnerability** components per pilot zone.
3. Present the result to citizens, municipal authorities, and demo audiences in an accessible interface.
4. Support scenario planning, multilingual advisories, and moderated community reports.

## Key features

| Area | Capability |
| --- | --- |
| Citizen experience | Interactive heat-risk map, time slider, risk-layer switching, zone profiles, plain-language explanations, EN/HI/MR interface, and alert previews. |
| Authority centre | Ranked hotspot list, intervention planner, what-if simulator, community-report moderation, data-health view, and audit log. |
| Zone comparison | Side-by-side comparison of any two pilot zones with component scores, radar view, and bar chart. |
| Data resilience | `LIVE → CACHED → SAMPLE` fallback model, visible source/status labels, timestamps, and data-year metadata. |
| Safety by design | Missing core inputs produce **Insufficient data**, never a misleading zero-risk score. |
| Demo support | Guided 90-second pitch mode and a simulated heatwave toggle. |

## Screens and user journeys

| Route | Audience | Purpose |
| --- | --- | --- |
| `/` | Citizens | Explore the heat-risk map, time slider, zone cards, map layers, and high-level impact summary. |
| `/zone/:id` | Citizens / authorities | Inspect a zone’s risk breakdown, forecast, satellite indicators, facilities, and explanation. |
| `/authority` | Municipal authorities | Prioritise zones, model interventions, create or update intervention plans, and review community reports. |
| `/compare` | Municipal authorities | Compare two pilot zones’ hazard, exposure, vulnerability, and total risk. |
| `/sources` | Everyone | Check data source health, freshness, fallback status, and methodology. |
| `/pitch` | Demo audiences | Run a guided 90-second product walkthrough. |

### Suggested demo flow

1. Open the citizen map at `/` and show the impact summary.
2. Switch between Risk, LST Surface, Heat Island, and NDVI Green layers.
3. Open **NGP-16 Itwari Market** or **NGP-15 Gandhibagh** and explain the H/E/V drivers.
4. Open `/authority`, add tree cover or cooling centres in the simulator, and compare the provisional scenario.
5. Preview an advisory in English, Hindi, or Marathi.
6. Open `/sources` to show source status, and `/pitch` for the guided story.

For presenter wording and timing, see [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md).

## Architecture

```mermaid
flowchart LR
  subgraph Sources[Data providers]
    IMD[IMD station and warnings]
    OM[Open-Meteo fallback]
    WP[WorldPop]
    OSM[OpenStreetMap Overpass]
    GEE[Google Earth Engine export]
  end

  subgraph Platform[HeatShield platform]
    AD[Provider adapters: LIVE → CACHED → SAMPLE]
    RE[Explainable risk engine: H + E + V]
    API[FastAPI REST API and JWT role checks]
    WEB[React and TypeScript frontend]
  end

  subgraph Storage[Data storage]
    DB[(PostgreSQL + PostGIS or SQLite locally)]
  end

  Sources --> AD --> DB --> RE --> API --> WEB
```

### Technology stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Leaflet, Recharts, Framer Motion, i18next.
- **Backend:** FastAPI, SQLAlchemy, Pydantic Settings, APScheduler, HTTPX, PyJWT.
- **Database:** PostgreSQL + PostGIS in Docker/production; SQLite fallback for local development.
- **Infrastructure:** Docker Compose, Render backend blueprint, Vercel SPA deployment configuration.
- **Geospatial workflow:** GeoJSON pilot zones; Sentinel-2 NDVI and Landsat Collection 2 Level 2 LST export script.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the original architecture diagram.

## Data sources and provenance

Every user-facing data response is intended to carry `provider`, `observed_at`, `retrieved_at`, `data_year`, and status (`LIVE`, `CACHED`, or `SAMPLE`) where applicable.

| Dataset | Intended source | Use in HeatShield | Included fallback / note |
| --- | --- | --- | --- |
| Weather and warnings | India Meteorological Department (IMD) | Air temperature, humidity, heat index, warning context | Open-Meteo is the non-official fallback; bundled sample weather lets the demo run without keys. |
| Land surface temperature | Landsat Collection 2 Level 2 | Surface heat component | LST is **not** ambient air temperature. Pre-generated sample values are included. |
| Vegetation | Sentinel-2 NDVI | Green-cover proxy | Cloud/shadow masking is applied in the export workflow. |
| Population | WorldPop API v3 | Population, density, age-related vulnerability estimates | Treat as a modelled estimate for the stated year. |
| Facilities | OpenStreetMap Overpass | Parks, hospitals, clinics, schools, water and cooling resources | © OpenStreetMap contributors, ODbL. Missing OSM data does not prove a facility is absent on the ground. |
| Boundaries | Bundled GeoJSON | 24 pilot-zone map areas | Illustrative pilot analysis zones; not official wards. |

### Fallback policy

The application is designed not to break when a provider is unavailable:

```text
LIVE provider response → cached response → bundled sample dataset
```

The interface labels the resulting status. A `SAMPLE` label means the value is suitable for demonstrating the application, not for live operational action.

## Risk model

The provisional overall score is:

```text
R = 0.50 × Hazard + 0.30 × Exposure + 0.20 × Vulnerability
```

| Component | Examples of inputs |
| --- | --- |
| Hazard | Air temperature, heat index, land-surface temperature (LST). |
| Exposure | Population and population density. |
| Vulnerability | Age-related population indicators, vegetation deficit, and proximity/availability of cooling and water resources. |

### Risk levels

| Score | Level |
| ---: | --- |
| `< 25` | Low |
| `25–49` | Moderate |
| `50–74` | High |
| `≥ 75` | Very High |
| Missing core input | Insufficient data |

When required core data is missing, `risk_score` is `null` and the zone is labelled **Insufficient data**. This avoids presenting missing data as safe conditions.

## Quick start

### Prerequisites

Choose one setup path:

- **Docker path:** Docker Desktop with Docker Compose.
- **Local path:** Python 3.11+ and Node.js 20+ with npm.

No external API key is required to run the bundled sample-data demo.

### Option A — full stack with Docker

From the repository root:

```bash
cp .env.example .env
make demo
```

Open:

| Service | URL |
| --- | --- |
| Web application | http://localhost:5173 |
| Authority centre | http://localhost:5173/authority |
| Zone comparison | http://localhost:5173/compare |
| Pitch mode | http://localhost:5173/pitch |
| FastAPI interactive docs | http://localhost:8000/docs |
| API health check | http://localhost:8000/api/v1/health |

The `make demo` target builds the services, starts PostgreSQL/PostGIS, runs the backend and worker, and seeds the sample data.

To stop the stack:

```bash
docker compose down
```

### Option B — local development without Docker

1. Create an environment file and select SQLite for a simple local setup:

   ```bash
   cp .env.example .env
   # Set DATABASE_URL=sqlite:///./heatshield_local.db in .env
   ```

2. Install backend dependencies and seed data:

   ```bash
   cd backend
   python -m venv .venv
   # Windows PowerShell
   .venv\Scripts\Activate.ps1
   # macOS/Linux: source .venv/bin/activate
   pip install -r requirements.txt
   cd ..
   python scripts/seed_db.py
   ```

3. Start the API in one terminal:

   ```bash
   cd backend
   uvicorn app.main:app --reload --port 8000
   ```

4. Start the frontend in a second terminal:

   ```bash
   cd frontend
   npm install
   npm run dev
   ```

5. Visit http://localhost:5173.

### Common commands

```bash
make setup           # Install local Python and Node dependencies
make seed            # Seed sample zones, observations, and demo users
make demo            # Start the Docker demo stack
make test            # Run backend tests
make build-frontend  # Type-check and build the frontend
```

## Configuration

Copy `.env.example` to `.env`; it documents every supported setting.

| Variable | Required locally? | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | No | PostgreSQL/PostGIS connection, or SQLite fallback. |
| `VITE_API_BASE_URL` | No | Browser-accessible API base URL; defaults to local API configuration. |
| `IMD_API_BASE_URL`, `IMD_API_KEY` | No | Optional official weather-provider integration. |
| `OPEN_METEO_ENABLED` | No | Enables Open-Meteo fallback. |
| `WORLDPOP_API_BASE_URL` | No | Population ingestion endpoint. |
| `OVERPASS_API_URL` | No | OpenStreetMap facility query endpoint. |
| `BOUNDARIES_GEOJSON_PATH`, `SATELLITE_JSON_PATH` | No | Local sample input paths. |
| `SUPABASE_*` | Production only | Supabase URL, keys, JWT secret, and storage bucket. |
| `ENABLE_LLM_EXPLAINER`, `LLM_API_KEY` | No | Optional explanation enhancement; template explanations are the default. |

> [!CAUTION]
> Never commit real API keys, JWT secrets, database URLs, or service-role keys. Use your deployment provider’s encrypted environment-variable settings and rotate any key that has been exposed.

## API reference

The running API provides interactive OpenAPI documentation at `/docs`. All endpoints below are relative to `/api/v1`.

### Public data and risk endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/health` | Service health and timestamp. |
| `GET` | `/zones` | List all pilot zones. |
| `GET` | `/zones/{zone_id}` | Zone metadata and boundary details. |
| `GET` | `/risk-map?hours_offset=0` | Map-ready zones, facilities, risk scores, and impact summary. Offset range: `-168` to `72` hours. |
| `GET` | `/risk/{zone_id}` | Latest stored assessment for one zone. |
| `GET` | `/weather/{zone_id}` | Latest weather observation. |
| `GET` | `/forecast/{zone_id}` | Weather history and forecast series. |
| `GET` | `/population/{zone_id}` | Population and vulnerability inputs. |
| `GET` | `/satellite/{zone_id}` | Latest LST/NDVI observation. |
| `GET` | `/facilities/{zone_id}` | Mapped facilities in a zone. |
| `GET` | `/alerts/preview?zone_id=NGP-16&language=en` | Simulated advisory in `en`, `hi`, or `mr`. |
| `GET` | `/reports` | Publicly visible verified/resolved community reports. |

### Simulation

`POST /simulate` calculates a scenario without replacing the stored baseline. Example:

```bash
curl -X POST http://localhost:8000/api/v1/simulate \
  -H "Content-Type: application/json" \
  -d '{
    "zone_id": "NGP-16",
    "add_tree_cover_pct": 15,
    "add_cooling_centers": 1,
    "add_water_points": 2,
    "add_shade_structures": 2
  }'
```

The request is validated to keep inputs within the prototype’s supported bounds:

- Tree cover: `0–30` percentage points
- Cooling centres: `0–5`
- Water points: `0–10`
- Shade structures: `0–10`

The response includes baseline and simulated component scores plus `delta_risk_score`. It is a scenario estimate, not a validated prediction of real-world outcomes.

### Authentication and authority actions

The project offers demo JWTs for local role testing:

```bash
curl -X POST http://localhost:8000/api/v1/auth/demo-token \
  -H "Content-Type: application/json" \
  -d '{"role":"authority"}'
```

Send the returned token as `Authorization: Bearer <token>` for protected routes.

| Method | Endpoint | Role required | Description |
| --- | --- | --- | --- |
| `POST` | `/reports` | Authenticated user | Submit a community report; optional image must be JPEG, PNG, or WebP and no larger than 5 MB. |
| `PATCH` | `/admin/reports/{report_id}/status` | Authority/Admin | Moderate a report. |
| `POST` | `/admin/ingest/{provider_type}` | Authority/Admin | Trigger weather, population, satellite, or facilities ingestion. |
| `GET` | `/interventions` | Public | List planned/intervention records. |
| `POST` | `/interventions` | Authority/Admin | Create an intervention. |
| `PATCH` | `/interventions/{intervention_id}` | Authority/Admin | Update intervention status or assignee. |
| `GET` | `/admin/audit-logs` | Authority/Admin | Read recent audit activity. |
| `GET` | `/sources/health` | Public | View source health and freshness. |
| `POST` | `/demo/heatwave?enable=true` | Public demo endpoint | Apply the pitch-mode heatwave sample boost. |
| `POST` | `/demo/reset` | Public demo endpoint | Restore baseline sample weather. |

The API applies a simple in-memory per-IP rate limit of 180 requests per minute. Replace this with shared infrastructure-backed rate limiting before multi-instance production use.

## Testing and quality checks

Run backend tests:

```bash
cd backend
pytest -v
```

Build and type-check the frontend:

```bash
cd frontend
npm run build
```

The included tests cover key risk-engine behaviour, including the weighted-score calculation, missing-data behaviour, API responses, and intervention simulation.

## Deployment

The repository includes:

- `render.yaml` for a Render-hosted FastAPI service.
- `vercel.json` and `frontend/vercel.json` for Vercel SPA routing and frontend builds.
- Dockerfiles for backend and frontend plus `docker-compose.yml` for local full-stack execution.
- Supabase/PostGIS schema and RLS migrations under `supabase/migrations/`.

### Production checklist

1. Provision PostgreSQL with PostGIS, or a Supabase project.
2. Apply the migrations in `supabase/migrations/` in numeric order.
3. Configure the production `DATABASE_URL`, JWT secret, API keys, frontend API URL, and storage bucket as encrypted environment variables.
4. Set a restricted CORS allow-list in `backend/app/main.py`; the current wildcard setting is intended for development/demo convenience.
5. Deploy the backend and set `VITE_API_BASE_URL` to its public `/api/v1` URL before building the frontend.
6. Confirm `/api/v1/health`, `/docs`, map loading, an authority workflow, and source-status labels after deployment.
7. Use a shared rate-limit store and production monitoring before scaling beyond a demo.

## Project structure

```text
.
├── backend/
│   ├── app/
│   │   ├── adapters/          # Weather, satellite, population, facilities, boundaries
│   │   ├── routers/           # Risk, zones, reports, admin endpoints
│   │   ├── services/          # Ingestion, alerts, intervention simulator
│   │   ├── risk_engine.py     # H/E/V scoring and classifications
│   │   └── main.py            # FastAPI app, startup, CORS, rate limit
│   └── tests/                 # Risk-engine and API tests
├── frontend/
│   └── src/
│       ├── components/        # Map, navigation, reports, explanations
│       ├── pages/             # Citizen, authority, sources, pitch, comparison
│       ├── context/           # UI and demo state
│       └── i18n/              # English, Hindi, Marathi strings
├── data/sample/               # Bundled demo datasets and pilot-zone GeoJSON
├── scripts/                   # Seeding, sample generation, Earth Engine export
├── supabase/migrations/       # PostGIS schema, RLS, and seed data
├── docs/                      # Architecture, demo script, pitch outline
├── docker-compose.yml
└── Makefile
```

## Limitations and responsible use

- This system does not issue official alerts and must not replace IMD guidance, public-health advice, or emergency management processes.
- The risk weights, thresholds, and simulated intervention effects are provisional. They require local calibration, expert review, and retrospective validation before operational use.
- Pilot boundaries are illustrative and should be replaced with authorised NMC ward geometries when approval and licensing permit.
- Satellite observations can be affected by cloud cover and acquisition timing; LST and air temperature are different measures.
- Population estimates and OpenStreetMap facilities may be incomplete or stale.
- The in-memory rate limiter and permissive CORS configuration are demo-oriented; production needs shared rate limiting, restricted origins, observability, backups, and security review.
- Community reports require moderation. Do not treat unverified reports as confirmed incidents.

## Contributing

1. Create a branch with the `codex/` prefix, for example `codex/improve-risk-copy`.
2. Keep changes focused and document any change to risk inputs, weights, data provenance, or user-facing safety language.
3. Run `pytest -v` in `backend/` and `npm run build` in `frontend/`.
4. Do not commit `.env` files, credentials, production data, or personally identifying community-report data.
5. Open a pull request explaining the user impact, validation performed, and any known limitations.

## Further documentation

- [System architecture](docs/ARCHITECTURE.md)
- [90-second demo script](docs/DEMO_SCRIPT.md)
- [Pitch outline](docs/PITCH_DECK.md)

---

HeatShield is built to make heat-risk information easier to understand and act on — while clearly communicating its uncertainty, source status, and limits.
