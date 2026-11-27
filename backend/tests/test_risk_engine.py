from app.risk_engine import RiskInput, classify_risk_level, compute_confidence, compute_zone_risk
from app.explainer import build_template_explanation


def _sample_facilities():
    return [
        {"category": "hospital", "lat": 21.145, "lon": 79.088},
        {"category": "park", "lat": 21.148, "lon": 79.090},
        {"category": "drinking_water", "lat": 21.146, "lon": 79.089},
    ]


def test_risk_level_thresholds():
    assert classify_risk_level(None) == "Insufficient data"
    assert classify_risk_level(0.0) == "Low"
    assert classify_risk_level(24.9) == "Low"
    assert classify_risk_level(25.0) == "Moderate"
    assert classify_risk_level(49.9) == "Moderate"
    assert classify_risk_level(50.0) == "High"
    assert classify_risk_level(74.9) == "High"
    assert classify_risk_level(75.0) == "Very High"


def test_provisional_weights_and_bounds():
    inp = RiskInput(
        zone_id="NGP-16",
        zone_name="Itwari Market",
        centroid_lat=21.146,
        centroid_lon=79.089,
        air_temp_c=46.0,
        heat_index_c=48.0,
        relative_humidity_pct=25.0,
        lst_celsius=47.5,
        ndvi_mean=0.07,
        cloud_cover_pct=4.0,
        total_population=82000,
        density_per_km2=13000.0,
        age_0_5_pct=12.1,
        age_65_plus_pct=15.9,
        facilities=[],
    )
    res = compute_zone_risk(inp)
    assert res["risk_score"] is not None
    expected = round(
        0.50 * res["hazard_score"] + 0.30 * res["exposure_score"] + 0.20 * res["vulnerability_score"],
        1,
    )
    assert res["risk_score"] == expected
    assert res["risk_level"] == "Very High"
    assert res["confidence_label"] == "High"
    assert res["provisional_label"] == "Provisional, not validated"

    explanation = build_template_explanation(inp, res)
    assert "47.5°C LST" in explanation
    assert "NDVI 0.07" in explanation


def test_missing_inputs_never_zero_filled():
    inp = RiskInput(
        zone_id="NGP-23",
        zone_name="Pardi East",
        centroid_lat=21.15,
        centroid_lon=79.12,
        air_temp_c=43.0,
        heat_index_c=44.0,
        relative_humidity_pct=22.0,
        lst_celsius=None,
        ndvi_mean=None,
        cloud_cover_pct=78.0,
        total_population=51000,
        density_per_km2=7200.0,
        age_0_5_pct=11.5,
        age_65_plus_pct=11.2,
        facilities=_sample_facilities(),
    )
    res = compute_zone_risk(inp)
    assert res["hazard_score"] is None
    assert res["risk_score"] is None
    assert res["risk_level"] == "Insufficient data"
    assert res["confidence_label"] == "Low"
    assert "lst_celsius" in res["factor_contributions"]["missing_inputs"]

    explanation = build_template_explanation(inp, res)
    assert "Insufficient data" in explanation
    assert "never zero-filled" in explanation


def test_confidence_rule():
    assert compute_confidence(1.0, 2.0, 10.0) == "High"
    assert compute_confidence(1.0, 24.0, 10.0) == "Medium"
    assert compute_confidence(0.75, 1.0, 10.0) == "Low"
