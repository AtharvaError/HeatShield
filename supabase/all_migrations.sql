-- ==============================================================================
-- HeatShield Nagpur: Full Supabase Schema, PostGIS, RLS Policies, and Initial Data
-- Run this script in the Supabase SQL Editor:
-- https://supabase.com/dashboard/project/wayeovirctzqtzgownzd/sql
-- ==============================================================================

-- 1. Enable required extensions
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 2. Zones (Nagpur pilot analysis zones or official ward boundaries)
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

-- 3. Weather Records (IMD / Open-Meteo / SAMPLE)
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

-- 4. Population Data (WorldPop v3 / SAMPLE)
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
    raw_payload JSONB,
    CONSTRAINT uq_population_zone_year UNIQUE (zone_id, data_year)
);

CREATE INDEX IF NOT EXISTS idx_population_zone ON population_data (zone_id);

-- 5. Satellite Observations (Sentinel-2 NDVI & Landsat ST_B10 LST via GEE / SAMPLE)
CREATE TABLE IF NOT EXISTS satellite_observations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    zone_id TEXT NOT NULL REFERENCES zones(id) ON DELETE CASCADE,
    observed_at TIMESTAMPTZ NOT NULL,
    retrieved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    data_year INTEGER NOT NULL,
    provider TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('LIVE', 'CACHED', 'SAMPLE')),
    lst_celsius DOUBLE PRECISION,
    lst_sensor TEXT,
    lst_valid_pixels INTEGER,
    lst_cloud_coverage_pct DOUBLE PRECISION,
    ndvi_mean DOUBLE PRECISION,
    ndvi_sensor TEXT,
    ndvi_valid_pixels INTEGER,
    ndvi_cloud_coverage_pct DOUBLE PRECISION,
    raw_payload JSONB,
    CONSTRAINT uq_satellite_zone_observed UNIQUE (zone_id, observed_at, provider)
);

CREATE INDEX IF NOT EXISTS idx_satellite_zone ON satellite_observations (zone_id);

-- 6. Facilities (OSM Overpass / SAMPLE)
CREATE TABLE IF NOT EXISTS facilities (
    id TEXT PRIMARY KEY,
    zone_id TEXT REFERENCES zones(id) ON DELETE SET NULL,
    osm_id BIGINT,
    osm_type TEXT,
    category TEXT NOT NULL CHECK (category IN ('hospital', 'clinic', 'park', 'school', 'drinking_water', 'cooling_center')),
    name TEXT NOT NULL,
    lat DOUBLE PRECISION NOT NULL,
    lon DOUBLE PRECISION NOT NULL,
    geom GEOMETRY(Point, 4326) NOT NULL,
    address TEXT,
    tags JSONB,
    provider TEXT NOT NULL DEFAULT 'OpenStreetMap',
    status TEXT NOT NULL DEFAULT 'SAMPLE' CHECK (status IN ('LIVE', 'CACHED', 'SAMPLE')),
    retrieved_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_facilities_geom ON facilities USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_facilities_zone ON facilities (zone_id);
CREATE INDEX IF NOT EXISTS idx_facilities_category ON facilities (category);

-- 7. Risk Assessments (Provisional composite risk score)
CREATE TABLE IF NOT EXISTS risk_assessments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    zone_id TEXT NOT NULL REFERENCES zones(id) ON DELETE CASCADE,
    assessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    hours_offset INTEGER NOT NULL DEFAULT 0,
    risk_score DOUBLE PRECISION,
    risk_level TEXT NOT NULL CHECK (risk_level IN ('Low', 'Moderate', 'High', 'Very High', 'Insufficient data')),
    hazard_score DOUBLE PRECISION,
    exposure_score DOUBLE PRECISION,
    vulnerability_score DOUBLE PRECISION,
    data_completeness DOUBLE PRECISION NOT NULL,
    confidence_label TEXT NOT NULL CHECK (confidence_label IN ('High', 'Medium', 'Low')),
    explanation_summary TEXT NOT NULL,
    factor_contributions JSONB NOT NULL DEFAULT '{}'::jsonb,
    provisional_label TEXT NOT NULL DEFAULT 'Provisional, not validated',
    status TEXT NOT NULL CHECK (status IN ('LIVE', 'CACHED', 'SAMPLE')),
    CONSTRAINT uq_risk_zone_offset UNIQUE (zone_id, hours_offset)
);

CREATE INDEX IF NOT EXISTS idx_risk_zone_offset ON risk_assessments (zone_id, hours_offset);

-- 8. Community Reports
CREATE TABLE IF NOT EXISTS community_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID,
    zone_id TEXT REFERENCES zones(id) ON DELETE SET NULL,
    report_type TEXT NOT NULL CHECK (report_type IN (
        'heat_exhaustion_incident',
        'no_drinking_water',
        'cooling_shelter_needed',
        'broken_water_facility',
        'power_outage_fans',
        'other'
    )),
    description TEXT NOT NULL,
    lat DOUBLE PRECISION NOT NULL,
    lon DOUBLE PRECISION NOT NULL,
    geom GEOMETRY(Point, 4326) NOT NULL,
    photo_url TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected', 'resolved')),
    moderator_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reports_geom ON community_reports USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_reports_zone ON community_reports (zone_id);

-- 9. Municipal Interventions
CREATE TABLE IF NOT EXISTS interventions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    zone_id TEXT NOT NULL REFERENCES zones(id) ON DELETE CASCADE,
    action_type TEXT NOT NULL CHECK (action_type IN (
        'open_cooling_centre',
        'water_distribution',
        'outdoor_work_advisory',
        'school_timing_advisory',
        'shade_structure',
        'tree_plantation',
        'other'
    )),
    title TEXT NOT NULL,
    description TEXT,
    status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'in_progress', 'done')),
    priority_rank INTEGER NOT NULL DEFAULT 1,
    assigned_to TEXT,
    planned_date DATE,
    completed_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_interventions_zone ON interventions (zone_id);

-- 10. Data Sources Registry
CREATE TABLE IF NOT EXISTS data_sources (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    provider TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'SAMPLE' CHECK (status IN ('LIVE', 'CACHED', 'SAMPLE', 'ERROR')),
    last_synced_at TIMESTAMPTZ,
    error_message TEXT,
    attribution TEXT NOT NULL,
    is_locked BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Audit Logs
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id TEXT,
    actor_role TEXT NOT NULL DEFAULT 'system',
    action TEXT NOT NULL,
    resource_type TEXT NOT NULL,
    resource_id TEXT,
    details JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs (created_at DESC);

-- ==============================================================================
-- Row-Level Security (RLS)
-- ==============================================================================
ALTER TABLE zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE weather_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE population_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE satellite_observations ENABLE ROW LEVEL SECURITY;
ALTER TABLE facilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE risk_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE interventions ENABLE ROW LEVEL SECURITY;
ALTER TABLE data_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read zones" ON zones FOR SELECT USING (true);
CREATE POLICY "Public read weather" ON weather_records FOR SELECT USING (true);
CREATE POLICY "Public read population" ON population_data FOR SELECT USING (true);
CREATE POLICY "Public read satellite" ON satellite_observations FOR SELECT USING (true);
CREATE POLICY "Public read facilities" ON facilities FOR SELECT USING (true);
CREATE POLICY "Public read risk" ON risk_assessments FOR SELECT USING (true);
CREATE POLICY "Public read data_sources" ON data_sources FOR SELECT USING (true);
CREATE POLICY "Public read interventions" ON interventions FOR SELECT USING (true);

CREATE POLICY "Public read verified reports" ON community_reports
    FOR SELECT USING (status IN ('verified', 'resolved'));

CREATE POLICY "Users read own reports" ON community_reports
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Authority read all reports" ON community_reports
    FOR SELECT USING (
        (auth.jwt() -> 'app_metadata' ->> 'role') IN ('authority', 'admin')
    );

CREATE POLICY "Authenticated users create reports" ON community_reports
    FOR INSERT WITH CHECK (
        auth.role() = 'authenticated' AND auth.uid() = user_id
    );

CREATE POLICY "Authority update reports" ON community_reports
    FOR UPDATE USING (
        (auth.jwt() -> 'app_metadata' ->> 'role') IN ('authority', 'admin')
    );

CREATE POLICY "Authority manage interventions" ON interventions
    FOR ALL USING (
        (auth.jwt() -> 'app_metadata' ->> 'role') IN ('authority', 'admin')
    );

CREATE POLICY "Authority read audit_logs" ON audit_logs
    FOR SELECT USING (
        (auth.jwt() -> 'app_metadata' ->> 'role') IN ('authority', 'admin')
    );

-- Storage bucket for community reports photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('community-reports', 'community-reports', false)
ON CONFLICT (id) DO NOTHING;

-- Initial data sources
INSERT INTO data_sources (id, name, category, provider, status, attribution, is_locked)
VALUES
  ('weather_imd', 'IMD Nagpur Weather & Warnings', 'weather', 'India Meteorological Department (IMD)', 'SAMPLE', 'Authoritative official context (verify station/key with IMD docs)', false),
  ('weather_open_meteo', 'Open-Meteo Nagpur Forecast', 'weather', 'Open-Meteo (Non-official fallback)', 'LIVE', 'Open-Meteo.com (CC BY 4.0) — Non-official weather fallback', false),
  ('population_worldpop', 'WorldPop v3 Population & Demographics', 'population', 'WorldPop API v3', 'SAMPLE', 'WorldPop (CC BY 4.0) — Modelled population estimate for stated year', false),
  ('satellite_gee', 'GEE Sentinel-2 NDVI & Landsat C2 L2 LST', 'satellite', 'Google Earth Engine (Copernicus / USGS)', 'SAMPLE', 'Copernicus Sentinel-2 & USGS Landsat C2 L2 via GEE', false),
  ('facilities_osm', 'OSM Overpass Cooling & Health Facilities', 'facilities', 'OpenStreetMap Overpass', 'LIVE', '© OpenStreetMap contributors (ODbL)', false)
ON CONFLICT (id) DO NOTHING;
