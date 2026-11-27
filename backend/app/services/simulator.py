from typing import Any, Dict, List
from app.risk_engine import RiskInput, compute_zone_risk


def simulate_intervention(
    *,
    base_input: RiskInput,
    add_tree_cover_pct: float = 0.0,
    add_cooling_centers: int = 0,
    add_water_points: int = 0,
    add_shade_structures: int = 0,
) -> Dict[str, Any]:
    """
    What-If Intervention Simulator for Nagpur authorities.
    Estimates change in PROVISIONAL prioritisation score.
    Explicitly marked: 'Scenario estimate, not a validated outcome'.
    """
    baseline = compute_zone_risk(base_input)

    # Empirical scenario deltas (bounded, transparent)
    ndvi_delta = min(0.25, add_tree_cover_pct * 0.004)
    lst_delta = -(add_tree_cover_pct * 0.08 + add_shade_structures * 0.15)
    air_delta = -(add_tree_cover_pct * 0.03 + add_shade_structures * 0.05)

    new_facilities: List[Dict[str, Any]] = list(base_input.facilities)
    if add_cooling_centers > 0:
        new_facilities.append(
            {
                "category": "cooling_center",
                "lat": base_input.centroid_lat + 0.001,
                "lon": base_input.centroid_lon + 0.001,
            }
        )
    if add_water_points > 0:
        new_facilities.append(
            {
                "category": "drinking_water",
                "lat": base_input.centroid_lat + 0.0008,
                "lon": base_input.centroid_lon - 0.0008,
            }
        )
    if add_tree_cover_pct >= 10.0:
        new_facilities.append(
            {
                "category": "park",
                "lat": base_input.centroid_lat - 0.001,
                "lon": base_input.centroid_lon + 0.001,
            }
        )

    sim_input = RiskInput(
        zone_id=base_input.zone_id,
        zone_name=base_input.zone_name,
        centroid_lat=base_input.centroid_lat,
        centroid_lon=base_input.centroid_lon,
        air_temp_c=round(base_input.air_temp_c + air_delta, 2) if base_input.air_temp_c is not None else None,
        heat_index_c=round(base_input.heat_index_c + air_delta, 2) if base_input.heat_index_c is not None else None,
        relative_humidity_pct=base_input.relative_humidity_pct,
        lst_celsius=round(base_input.lst_celsius + lst_delta, 2) if base_input.lst_celsius is not None else None,
        ndvi_mean=round(min(0.85, base_input.ndvi_mean + ndvi_delta), 3) if base_input.ndvi_mean is not None else None,
        cloud_cover_pct=base_input.cloud_cover_pct,
        total_population=base_input.total_population,
        density_per_km2=base_input.density_per_km2,
        age_0_5_pct=base_input.age_0_5_pct,
        age_65_plus_pct=base_input.age_65_plus_pct,
        facilities=new_facilities,
        weather_freshness_hours=base_input.weather_freshness_hours,
    )
    simulated = compute_zone_risk(sim_input)

    delta_score = None
    if baseline["risk_score"] is not None and simulated["risk_score"] is not None:
        delta_score = round(simulated["risk_score"] - baseline["risk_score"], 1)

    return {
        "zone_id": base_input.zone_id,
        "zone_name": base_input.zone_name,
        "baseline": baseline,
        "simulated": simulated,
        "delta_risk_score": delta_score,
        "inputs": {
            "add_tree_cover_pct": add_tree_cover_pct,
            "add_cooling_centers": add_cooling_centers,
            "add_water_points": add_water_points,
            "add_shade_structures": add_shade_structures,
        },
        "disclaimer": "Scenario estimate, not a validated outcome. Provisional prioritisation score only.",
    }
