import math
from dataclasses import dataclass
from typing import Any, Dict, List, Optional


PROVISIONAL_LABEL = "Provisional, not validated"


def clamp(val: float, lo: float = 0.0, hi: float = 100.0) -> float:
    return max(lo, min(hi, val))


def normalize_linear(val: float, min_val: float, max_val: float) -> float:
    if max_val <= min_val:
        return 0.0
    return clamp(((val - min_val) / (max_val - min_val)) * 100.0)


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def nearest_facility_distances_km(
    centroid_lat: float,
    centroid_lon: float,
    facilities: List[Dict[str, Any]],
) -> Dict[str, Optional[float]]:
    targets = {
        "hospital": ("hospital", "clinic"),
        "park": ("park",),
        "drinking_water": ("drinking_water", "cooling_center"),
    }
    out: Dict[str, Optional[float]] = {}
    for key, cats in targets.items():
        dists = [
            haversine_km(centroid_lat, centroid_lon, f["lat"], f["lon"])
            for f in facilities
            if f.get("category") in cats and f.get("lat") is not None and f.get("lon") is not None
        ]
        out[key] = round(min(dists), 2) if dists else None
    return out


@dataclass
class RiskInput:
    zone_id: str
    zone_name: str
    centroid_lat: float
    centroid_lon: float
    air_temp_c: Optional[float]
    heat_index_c: Optional[float]
    relative_humidity_pct: Optional[float]
    lst_celsius: Optional[float]
    ndvi_mean: Optional[float]
    cloud_cover_pct: Optional[float]
    total_population: Optional[int]
    density_per_km2: Optional[float]
    age_0_5_pct: Optional[float]
    age_65_plus_pct: Optional[float]
    facilities: List[Dict[str, Any]]
    weather_freshness_hours: float = 1.0
    satellite_age_days: float = 10.0


def classify_risk_level(score: Optional[float]) -> str:
    if score is None:
        return "Insufficient data"
    if score < 25.0:
        return "Low"
    if score < 50.0:
        return "Moderate"
    if score < 75.0:
        return "High"
    return "Very High"


def compute_confidence(
    completeness: float,
    weather_freshness_hours: float,
    cloud_cover_pct: Optional[float],
) -> str:
    """
    Reproducible confidence rule combining:
      - coverage (data_completeness)
      - freshness (weather_freshness_hours)
      - quality (cloud_cover_pct)
    """
    if completeness < 0.85:
        return "Low"
    quality_ok = cloud_cover_pct is None or cloud_cover_pct <= 30.0
    if completeness == 1.0 and weather_freshness_hours <= 6.0 and quality_ok:
        return "High"
    if weather_freshness_hours <= 48.0 and (cloud_cover_pct is None or cloud_cover_pct <= 50.0):
        return "Medium"
    return "Low"


def compute_zone_risk(inp: RiskInput) -> Dict[str, Any]:
    """
    Explainable Provisional Heat Risk Engine:
      R = 0.50 * H + 0.30 * E + 0.20 * V
    Missing core inputs -> 'Insufficient data' (never zero-filled).
    """
    core_fields = [
        inp.air_temp_c,
        inp.heat_index_c,
        inp.lst_celsius,
        inp.ndvi_mean,
        inp.total_population,
        inp.density_per_km2,
        inp.age_0_5_pct,
        inp.age_65_plus_pct,
    ]
    present_count = sum(1 for v in core_fields if v is not None)
    data_completeness = round(present_count / len(core_fields), 2)

    dists = nearest_facility_distances_km(inp.centroid_lat, inp.centroid_lon, inp.facilities)

    # Check required inputs per pillar (no zero-filling)
    hazard_ready = inp.air_temp_c is not None and inp.lst_celsius is not None
    exposure_ready = inp.total_population is not None and inp.density_per_km2 is not None
    vulnerability_ready = inp.age_0_5_pct is not None and inp.age_65_plus_pct is not None

    factor_contributions: Dict[str, Any] = {
        "hazard_factors": {},
        "exposure_factors": {},
        "vulnerability_factors": {},
        "nearest_facilities_km": dists,
        "missing_inputs": [
            name
            for name, val in [
                ("air_temp_c", inp.air_temp_c),
                ("heat_index_c", inp.heat_index_c),
                ("lst_celsius", inp.lst_celsius),
                ("ndvi_mean", inp.ndvi_mean),
                ("total_population", inp.total_population),
                ("density_per_km2", inp.density_per_km2),
                ("age_0_5_pct", inp.age_0_5_pct),
                ("age_65_plus_pct", inp.age_65_plus_pct),
            ]
            if val is None
        ],
    }

    hazard_score: Optional[float] = None
    if hazard_ready:
        temp_norm = normalize_linear(inp.air_temp_c, 33.0, 47.0)  # type: ignore[arg-type]
        hi_val = inp.heat_index_c if inp.heat_index_c is not None else inp.air_temp_c
        hi_norm = normalize_linear(hi_val, 34.0, 52.0)  # type: ignore[arg-type]
        lst_norm = normalize_linear(inp.lst_celsius, 34.0, 50.0)  # type: ignore[arg-type]
        hazard_score = round(0.35 * temp_norm + 0.25 * hi_norm + 0.40 * lst_norm, 1)
        factor_contributions["hazard_factors"] = {
            "air_temp_norm": round(temp_norm, 1),
            "heat_index_norm": round(hi_norm, 1),
            "lst_norm": round(lst_norm, 1),
        }

    exposure_score: Optional[float] = None
    if exposure_ready:
        pop_norm = normalize_linear(float(inp.total_population), 12000.0, 85000.0)  # type: ignore[arg-type]
        dens_norm = normalize_linear(float(inp.density_per_km2), 2000.0, 14000.0)  # type: ignore[arg-type]
        exposure_score = round(0.50 * pop_norm + 0.50 * dens_norm, 1)
        factor_contributions["exposure_factors"] = {
            "population_norm": round(pop_norm, 1),
            "density_norm": round(dens_norm, 1),
        }

    vulnerability_score: Optional[float] = None
    if vulnerability_ready:
        vuln_age_pct = (inp.age_0_5_pct or 0.0) + (inp.age_65_plus_pct or 0.0)
        age_norm = normalize_linear(vuln_age_pct, 14.0, 30.0)

        # Vegetation deficit: lower NDVI -> higher vulnerability
        ndvi_deficit_norm = (
            normalize_linear(0.50 - inp.ndvi_mean, 0.0, 0.45)
            if inp.ndvi_mean is not None
            else 50.0
        )

        # Distance to nearest facilities (if none mapped in dataset, treat as 3.0 km gap)
        d_hosp = dists["hospital"] if dists["hospital"] is not None else 3.0
        d_park = dists["park"] if dists["park"] is not None else 3.0
        d_water = dists["drinking_water"] if dists["drinking_water"] is not None else 3.0
        avg_dist = (d_hosp + d_park + d_water) / 3.0
        access_gap_norm = normalize_linear(avg_dist, 0.2, 2.5)

        vulnerability_score = round(
            0.40 * age_norm + 0.30 * ndvi_deficit_norm + 0.30 * access_gap_norm, 1
        )
        factor_contributions["vulnerability_factors"] = {
            "vulnerable_age_share_pct": round(vuln_age_pct, 1),
            "age_norm": round(age_norm, 1),
            "ndvi_deficit_norm": round(ndvi_deficit_norm, 1),
            "facility_access_gap_norm": round(access_gap_norm, 1),
        }

    if hazard_score is not None and exposure_score is not None and vulnerability_score is not None:
        risk_score: Optional[float] = round(
            0.50 * hazard_score + 0.30 * exposure_score + 0.20 * vulnerability_score, 1
        )
    else:
        risk_score = None

    risk_level = classify_risk_level(risk_score)
    confidence_label = compute_confidence(
        data_completeness, inp.weather_freshness_hours, inp.cloud_cover_pct
    )

    return {
        "zone_id": inp.zone_id,
        "hazard_score": hazard_score,
        "exposure_score": exposure_score,
        "vulnerability_score": vulnerability_score,
        "risk_score": risk_score,
        "risk_level": risk_level,
        "factor_contributions": factor_contributions,
        "data_completeness": data_completeness,
        "confidence_label": confidence_label,
        "is_provisional": True,
        "provisional_label": PROVISIONAL_LABEL,
    }
