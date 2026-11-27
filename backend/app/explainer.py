from typing import Any, Dict, List
from app.risk_engine import RiskInput


def build_template_explanation(inp: RiskInput, risk_result: Dict[str, Any]) -> str:
    """
    Deterministic, template-based plain-language explanation ("Why this zone?").
    No LLM required.
    """
    missing = risk_result["factor_contributions"].get("missing_inputs") or []
    if risk_result["risk_level"] == "Insufficient data":
        missing_str = ", ".join(missing) if missing else "core inputs"
        return (
            f"Insufficient data to compute a provisional risk score for {inp.zone_name}. "
            f"Missing inputs: {missing_str} (never zero-filled)."
        )

    drivers: List[str] = []

    if inp.lst_celsius is not None:
        if inp.lst_celsius >= 45.0:
            drivers.append(f"Very high surface temperature ({inp.lst_celsius:.1f}°C LST)")
        elif inp.lst_celsius >= 42.0:
            drivers.append(f"Elevated surface temperature ({inp.lst_celsius:.1f}°C LST)")

    if inp.air_temp_c is not None and inp.air_temp_c >= 42.0:
        drivers.append(f"hot air temperature ({inp.air_temp_c:.1f}°C)")

    if inp.ndvi_mean is not None:
        if inp.ndvi_mean < 0.15:
            drivers.append(f"very low green cover (NDVI {inp.ndvi_mean:.2f})")
        elif inp.ndvi_mean < 0.25:
            drivers.append(f"limited tree/vegetation cover (NDVI {inp.ndvi_mean:.2f})")

    if inp.total_population is not None and inp.total_population >= 55000:
        drivers.append(f"high exposed population (~{inp.total_population:,} est.)")

    if inp.age_0_5_pct is not None and inp.age_65_plus_pct is not None:
        vuln_pct = inp.age_0_5_pct + inp.age_65_plus_pct
        if vuln_pct >= 23.0:
            drivers.append(f"{vuln_pct:.1f}% children (0-5) & elderly (65+) share")

    dists = risk_result["factor_contributions"].get("nearest_facilities_km") or {}
    water_km = dists.get("drinking_water")
    park_km = dists.get("park")
    if water_km is None:
        drivers.append("no mapped OSM drinking water point inside/near zone")
    elif water_km >= 1.2:
        drivers.append(f"nearest mapped drinking water {water_km:.1f} km away")

    if park_km is None:
        drivers.append("no mapped OSM park/green shelter nearby")
    elif park_km >= 1.5:
        drivers.append(f"nearest mapped park {park_km:.1f} km away")

    if not drivers:
        return (
            f"{inp.zone_name} shows {risk_result['risk_level'].lower()} provisional heat risk "
            f"with moderate vegetation and mapped cooling access."
        )

    joined = " + ".join(drivers[:4])
    return joined[0].upper() + joined[1:] + "."
