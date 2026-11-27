-- HeatShield Nagpur - Migration 003: Data Sources Registry & Demo Users Metadata
-- Demo users (for Supabase Auth local/cloud):
--   citizen@heatshield.nagpur.in  (role: citizen)
--   authority@heatshield.nagpur.in (role: authority)
--   admin@heatshield.nagpur.in     (role: admin)

INSERT INTO data_sources (id, name, category, provider, status, attribution, is_locked)
VALUES
  ('weather_imd', 'IMD Nagpur Weather & Warnings', 'weather', 'India Meteorological Department (IMD)', 'SAMPLE', 'Authoritative official context (verify station/key with IMD docs)', false),
  ('weather_open_meteo', 'Open-Meteo Nagpur Forecast', 'weather', 'Open-Meteo (Non-official fallback)', 'SAMPLE', 'Open-Meteo.com (CC BY 4.0) — Non-official weather fallback', false),
  ('population_worldpop', 'WorldPop v3 Population & Demographics', 'population', 'WorldPop API v3', 'SAMPLE', 'WorldPop (CC BY 4.0) — Modelled population estimate for stated year', false),
  ('satellite_gee', 'GEE Sentinel-2 NDVI & Landsat C2 L2 LST', 'satellite', 'Google Earth Engine (Copernicus / USGS)', 'SAMPLE', 'Copernicus Sentinel-2 & USGS Landsat C2 L2 via GEE', false),
  ('facilities_osm', 'OSM Overpass Cooling & Health Facilities', 'facilities', 'OpenStreetMap Overpass', 'SAMPLE', '© OpenStreetMap contributors (ODbL)', false)
ON CONFLICT (id) DO NOTHING;
