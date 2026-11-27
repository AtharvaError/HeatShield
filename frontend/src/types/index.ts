export type DataStatus = 'LIVE' | 'CACHED' | 'SAMPLE' | 'ERROR'
export type RiskLevel = 'Low' | 'Moderate' | 'High' | 'Very High' | 'Insufficient data'
export type MapLayer = 'risk' | 'hazard' | 'ndvi' | 'population' | 'facilities' | 'heatmap'

export interface ZoneGeoJSON {
  type: 'Feature'
  properties: Record<string, unknown>
  geometry: {
    type: 'MultiPolygon'
    coordinates: number[][][][]
  }
}

export interface ZoneRisk {
  id: string
  zone_code: string
  name: string
  centroid_lat: number
  centroid_lon: number
  area_km2: number
  boundary_disclaimer: string
  geojson: ZoneGeoJSON
  risk_score: number | null
  risk_level: RiskLevel
  hazard_score: number | null
  exposure_score: number | null
  vulnerability_score: number | null
  data_completeness: number
  confidence_label: 'High' | 'Medium' | 'Low'
  explanation_summary: string
  factor_contributions: {
    hazard_factors?: Record<string, number>
    exposure_factors?: Record<string, number>
    vulnerability_factors?: Record<string, number>
    nearest_facilities_km?: Record<string, number | null>
    missing_inputs?: string[]
  }
  provisional_label: string
  air_temp_c: number | null
  heat_index_c: number | null
  relative_humidity_pct: number | null
  imd_warning_level: string | null
  imd_warning_text: string | null
  lst_celsius: number | null
  ndvi_mean: number | null
  total_population: number | null
  vulnerable_population: number | null
  status: DataStatus
  provider: string
  observed_at: string
  retrieved_at: string
  data_year: number
}

export interface Facility {
  id: string
  category: 'hospital' | 'clinic' | 'park' | 'school' | 'drinking_water' | 'cooling_center'
  name: string
  lat: number
  lon: number
  zone_id: string | null
}

export interface RiskMapResponse {
  timestamp: string
  hours_offset: number
  boundary_disclaimer: string
  provisional_label: string
  impact_summary: {
    exposed_population_high_risk: number
    vulnerable_groups_count: number
    mapped_cooling_water_points: number
    insufficient_data_zones: number
    total_zones: number
  }
  facilities: Facility[]
  zones: ZoneRisk[]
}

export interface ForecastPoint {
  observed_at: string
  is_forecast: boolean
  air_temp_c: number | null
  relative_humidity_pct: number | null
  heat_index_c: number | null
  wind_speed_kmh: number | null
  provider: string
  status: DataStatus
}

export interface SimulationResult {
  zone_id: string
  zone_name: string
  baseline: {
    hazard_score: number | null
    exposure_score: number | null
    vulnerability_score: number | null
    risk_score: number | null
    risk_level: RiskLevel
  }
  simulated: {
    hazard_score: number | null
    exposure_score: number | null
    vulnerability_score: number | null
    risk_score: number | null
    risk_level: RiskLevel
  }
  delta_risk_score: number | null
  disclaimer: string
}

export interface AlertPreview {
  zone_id: string
  zone_name: string
  language: 'en' | 'hi' | 'mr'
  risk_level: RiskLevel
  triggered: string
  message: string
  disclaimer: string
}

export interface CommunityReport {
  id: string
  zone_id: string
  report_type: string
  description: string
  has_photo: boolean
  lat: number | null
  lon: number | null
  status: 'pending' | 'verified' | 'rejected' | 'resolved'
  created_at: string
  moderator_note?: string | null
  moderated_at?: string | null
}

export interface Intervention {
  id: string
  zone_id: string
  action_type: string
  title: string
  description: string | null
  priority_rank: number
  status: 'planned' | 'in_progress' | 'done'
  assigned_to: string | null
  created_at: string
  updated_at: string
}

export interface DataSourceHealth {
  id: string
  name: string
  category: string
  provider: string
  status: DataStatus
  last_sync_at: string | null
  last_success_at: string | null
  freshness_hours: number | null
  retry_count: number
  last_error: string | null
  attribution: string | null
}

export interface AuditLogItem {
  id: string
  actor_id: string | null
  actor_role: string
  action: string
  target_table: string
  target_id: string
  details: Record<string, unknown>
  created_at: string
}
