-- HeatShield Nagpur - Migration 001: PostGIS Schema & Core Tables
-- Requires PostgreSQL 15+ with PostGIS extension

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Zones (Nagpur pilot analysis zones or official ward boundaries)
CREATE TABLE IF NOT EXISTS zones (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    zone_code TEXT NOT NULL UNIQUE,
    boundary_type TEXT NOT NULL DEFAULT 'pilot_analysis_zone',
    boundary_disclaimer TEXT NOT NULL DEFAULT 'Pilot analysis zones, not official ward boundaries',
    geom GEOMETRY(MultiPolygon, 4326) NOT NULL,
    geojson JSONB NOT NULL,
    centroid_lat DOUBLE PRECISION NOT NULL,
    centroid_lon DOUBLE PRECISION NOT NULL,
    area_km2 DOUBLE PRECISION NOT NULL,
    is_official_ward BOOLEAN NOT NULL DEFAULT FALSE,
    data_year INTEGER NOT NULL DEFAULT 2024,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_zones_geom ON zones USING GIST (geom);

-- 2. Weather Records (IMD / Open-Meteo / SAMPLE)
CREATE TABLE IF NOT EXISTS weather_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    zone_id TEXT NOT NULL REFERENCES zones(id) ON DELETE CASCADE,
    observed_at TIMESTAMPTZ NOT NULL,
    retrieved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    data_year INTEGER NOT NULL,
    provider TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('LIVE', 'CACHED', 'SAMPLE')),
    is_forecast BOOLEAN NOT NULL DEFAULT FALSE,
    air_temp_c DOUBLE PRECISION,
    relative_humidity_pct DOUBLE PRECISION,
    heat_index_c DOUBLE PRECISION,
    wind_speed_kmh DOUBLE PRECISION,
    imd_warning_level TEXT,
    imd_warning_text TEXT,
    raw_payload JSONB,
    CONSTRAINT uq_weather_zone_time_provider UNIQUE (zone_id, observed_at, provider, is_forecast)
);

CREATE INDEX IF NOT EXISTS idx_weather_zone_observed ON weather_records (zone_id, observed_at DESC);

-- 3. Population Data (WorldPop v3 / SAMPLE)
CREATE TABLE IF NOT EXISTS population_data (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    zone_id TEXT NOT NULL REFERENCES zones(id) ON DELETE CASCADE,
    total_population INTEGER,
    density_per_km2 DOUBLE PRECISION,
    age_0_5_pct DOUBLE PRECISION,
    age_65_plus_pct DOUBLE PRECISION,
    vulnerable_population INTEGER,
    observed_at TIMESTAMPTZ NOT NULL,
    retrieved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    data_year INTEGER NOT NULL,
    provider TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('LIVE', 'CACHED', 'SAMPLE')),
    job_id TEXT,
    notes TEXT DEFAULT 'Modelled population estimate for stated year',
    CONSTRAINT uq_population_zone_year_provider UNIQUE (zone_id, data_year, provider)
);

-- 4. Satellite Observations (GEE Sentinel-2 NDVI + Landsat C2 L2 LST)
CREATE TABLE IF NOT EXISTS satellite_observations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    zone_id TEXT NOT NULL REFERENCES zones(id) ON DELETE CASCADE,
    lst_celsius DOUBLE PRECISION,
    ndvi_mean DOUBLE PRECISION,
    valid_pixel_count_lst INTEGER,
    valid_pixel_count_ndvi INTEGER,
    cloud_cover_pct DOUBLE PRECISION,
    image_date DATE NOT NULL,
    observed_at TIMESTAMPTZ NOT NULL,
    retrieved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    data_year INTEGER NOT NULL,
    provider TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('LIVE', 'CACHED', 'SAMPLE')),
    CONSTRAINT uq_satellite_zone_date_provider UNIQUE (zone_id, image_date, provider)
);

-- 5. Facilities (OSM Overpass: hospitals, clinics, parks, schools, drinking_water)
CREATE TABLE IF NOT EXISTS facilities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    osm_id TEXT NOT NULL,
    osm_type TEXT NOT NULL CHECK (osm_type IN ('node', 'way', 'relation')),
    zone_id TEXT REFERENCES zones(id) ON DELETE SET NULL,
    category TEXT NOT NULL CHECK (category IN ('hospital', 'clinic', 'park', 'school', 'drinking_water', 'cooling_center')),
    name TEXT,
    lat DOUBLE PRECISION NOT NULL,
    lon DOUBLE PRECISION NOT NULL,
    geom GEOMETRY(Point, 4326),
    tags JSONB DEFAULT '{}'::jsonb,
    observed_at TIMESTAMPTZ NOT NULL,
    retrieved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    data_year INTEGER NOT NULL,
    provider TEXT NOT NULL DEFAULT 'OpenStreetMap Overpass (ODbL)',
    status TEXT NOT NULL CHECK (status IN ('LIVE', 'CACHED', 'SAMPLE')),
    CONSTRAINT uq_facility_osm UNIQUE (osm_type, osm_id)
);

CREATE INDEX IF NOT EXISTS idx_facilities_geom ON facilities USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_facilities_zone ON facilities (zone_id, category);

-- 6. Risk Assessments (Provisional Explainable Risk Engine)
CREATE TABLE IF NOT EXISTS risk_assessments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    zone_id TEXT NOT NULL REFERENCES zones(id) ON DELETE CASCADE,
    assessed_at TIMESTAMPTZ NOT NULL,
    hazard_score DOUBLE PRECISION,
    exposure_score DOUBLE PRECISION,
    vulnerability_score DOUBLE PRECISION,
    risk_score DOUBLE PRECISION,
    risk_level TEXT NOT NULL CHECK (risk_level IN ('Low', 'Moderate', 'High', 'Very High', 'Insufficient data')),
    factor_contributions JSONB NOT NULL DEFAULT '{}'::jsonb,
    data_completeness DOUBLE PRECISION NOT NULL,
    confidence_label TEXT NOT NULL CHECK (confidence_label IN ('High', 'Medium', 'Low')),
    explanation_summary TEXT NOT NULL,
    is_provisional BOOLEAN NOT NULL DEFAULT TRUE,
    provisional_label TEXT NOT NULL DEFAULT 'Provisional, not validated',
    provider TEXT NOT NULL,
    observed_at TIMESTAMPTZ NOT NULL,
    retrieved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    data_year INTEGER NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('LIVE', 'CACHED', 'SAMPLE')),
    CONSTRAINT uq_risk_zone_time UNIQUE (zone_id, assessed_at)
);

-- 7. Community Reports (Citizen heat observations, private photo bucket)
CREATE TABLE IF NOT EXISTS community_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID,
    zone_id TEXT NOT NULL REFERENCES zones(id) ON DELETE CASCADE,
    report_type TEXT NOT NULL CHECK (report_type IN ('broken_water_point', 'extreme_indoor_heat', 'no_shade_transit', 'heat_exhaustion_observed', 'transformer_outage', 'other')),
    description TEXT NOT NULL,
    photo_path TEXT,
    lat DOUBLE PRECISION,
    lon DOUBLE PRECISION,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected', 'resolved')),
    moderator_note TEXT,
    moderated_by UUID,
    moderated_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reports_zone_status ON community_reports (zone_id, status);

-- 8. Interventions (Authority Priority Action Planner)
CREATE TABLE IF NOT EXISTS interventions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    zone_id TEXT NOT NULL REFERENCES zones(id) ON DELETE CASCADE,
    action_type TEXT NOT NULL CHECK (action_type IN ('open_cooling_centre', 'water_distribution', 'outdoor_work_advisory', 'school_timing_advisory', 'shade_structure', 'tree_plantation')),
    title TEXT NOT NULL,
    description TEXT,
    priority_rank INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'in_progress', 'done')),
    assigned_to TEXT,
    created_by UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Data Sources Health Registry
CREATE TABLE IF NOT EXISTS data_sources (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    provider TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('LIVE', 'CACHED', 'SAMPLE', 'ERROR')),
    last_sync_at TIMESTAMPTZ,
    last_success_at TIMESTAMPTZ,
    freshness_hours DOUBLE PRECISION,
    retry_count INTEGER NOT NULL DEFAULT 0,
    last_error TEXT,
    attribution TEXT,
    is_locked BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Audit Logs (Moderation, ingestion, planner changes)
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id UUID,
    actor_role TEXT NOT NULL,
    action TEXT NOT NULL,
    target_table TEXT NOT NULL,
    target_id TEXT NOT NULL,
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_created_at ON audit_logs (created_at DESC);
