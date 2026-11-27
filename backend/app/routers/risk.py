from datetime import datetime, timedelta, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.db import get_db
from app.explainer import build_template_explanation
from app.models import (
    Facility,
    PopulationData,
    RiskAssessment,
    SatelliteObservation,
    WeatherRecord,
    Zone,
)
from app.risk_engine import RiskInput, compute_zone_risk
from app.services.alerts import render_alert_preview
from app.services.simulator import simulate_intervention

router = APIRouter(tags=["risk-and-simulation"])


class SimulateRequest(BaseModel):
    zone_id: str
    add_tree_cover_pct: float = Field(0.0, ge=0.0, le=30.0)
    add_cooling_centers: int = Field(0, ge=0, le=5)
    add_water_points: int = Field(0, ge=0, le=10)
    add_shade_structures: int = Field(0, ge=0, le=10)


def _build_risk_input(db: Session, zone: Zone, ref_time: datetime, all_facilities: list) -> tuple[RiskInput, Optional[WeatherRecord], Optional[SatelliteObservation], Optional[PopulationData]]:
    w_list = db.query(WeatherRecord).filter(WeatherRecord.zone_id == zone.id).all()
    weather = (
        min(w_list, key=lambda w: abs((w.observed_at.replace(tzinfo=timezone.utc) - ref_time).total_seconds()))
        if w_list
        else None
    )
    sat = (
        db.query(SatelliteObservation)
        .filter(SatelliteObservation.zone_id == zone.id)
        .order_by(SatelliteObservation.image_date.desc())
        .first()
    )
    pop = (
        db.query(PopulationData)
        .filter(PopulationData.zone_id == zone.id)
        .order_by(PopulationData.data_year.desc())
        .first()
    )
    inp = RiskInput(
        zone_id=zone.id,
        zone_name=zone.name,
        centroid_lat=zone.centroid_lat,
        centroid_lon=zone.centroid_lon,
        air_temp_c=weather.air_temp_c if weather else None,
        heat_index_c=weather.heat_index_c if weather else None,
        relative_humidity_pct=weather.relative_humidity_pct if weather else None,
        lst_celsius=sat.lst_celsius if sat else None,
        ndvi_mean=sat.ndvi_mean if sat else None,
        cloud_cover_pct=sat.cloud_cover_pct if sat else None,
        total_population=pop.total_population if pop else None,
        density_per_km2=pop.density_per_km2 if pop else None,
        age_0_5_pct=pop.age_0_5_pct if pop else None,
        age_65_plus_pct=pop.age_65_plus_pct if pop else None,
        facilities=all_facilities,
        weather_freshness_hours=1.0 if weather else 999.0,
    )
    return inp, weather, sat, pop


@router.get("/risk/{zone_id}")
def get_zone_risk(zone_id: str, db: Session = Depends(get_db)):
    z = db.query(Zone).filter(Zone.id == zone_id).first()
    if not z:
        raise HTTPException(status_code=404, detail=f"Zone '{zone_id}' not found")
    ra = (
        db.query(RiskAssessment)
        .filter(RiskAssessment.zone_id == zone_id)
        .order_by(RiskAssessment.assessed_at.desc())
        .first()
    )
    if not ra:
        raise HTTPException(status_code=404, detail="No risk assessment computed yet")
    return {
        "zone_id": ra.zone_id,
        "zone_name": z.name,
        "assessed_at": ra.assessed_at.isoformat(),
        "hazard_score": ra.hazard_score,
        "exposure_score": ra.exposure_score,
        "vulnerability_score": ra.vulnerability_score,
        "risk_score": ra.risk_score,
        "risk_level": ra.risk_level,
        "factor_contributions": ra.factor_contributions,
        "data_completeness": ra.data_completeness,
        "confidence_label": ra.confidence_label,
        "explanation_summary": ra.explanation_summary,
        "is_provisional": ra.is_provisional,
        "provisional_label": ra.provisional_label,
        "provider": ra.provider,
        "observed_at": ra.observed_at.isoformat(),
        "retrieved_at": ra.retrieved_at.isoformat(),
        "data_year": ra.data_year,
        "status": ra.status,
    }


@router.get("/risk-map")
def get_risk_map(
    hours_offset: int = Query(0, ge=-168, le=72),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    ref_time = now + timedelta(hours=hours_offset)
    zones = db.query(Zone).order_by(Zone.id).all()
    facilities_db = db.query(Facility).all()
    all_facilities = [
        {"id": f.id, "category": f.category, "name": f.name, "lat": f.lat, "lon": f.lon, "zone_id": f.zone_id}
        for f in facilities_db
    ]

    features = []
    exposed_high_very_high = 0
    vulnerable_in_high_very_high = 0
    insufficient_data_zones = 0

    for z in zones:
        inp, weather, sat, pop = _build_risk_input(db, z, ref_time, all_facilities)
        risk = compute_zone_risk(inp)
        explanation = build_template_explanation(inp, risk)

        if risk["risk_level"] == "Insufficient data":
            insufficient_data_zones += 1
        elif risk["risk_level"] in ("High", "Very High") and pop and pop.total_population:
            exposed_high_very_high += pop.total_population
            vulnerable_in_high_very_high += pop.vulnerable_population or 0

        statuses = {
            s for s in (weather.status if weather else None, sat.status if sat else None, pop.status if pop else None) if s
        }
        overall_status = "LIVE" if statuses == {"LIVE"} else ("CACHED" if "CACHED" in statuses else "SAMPLE")

        features.append({
            "id": z.id,
            "zone_code": z.zone_code,
            "name": z.name,
            "centroid_lat": z.centroid_lat,
            "centroid_lon": z.centroid_lon,
            "area_km2": z.area_km2,
            "boundary_disclaimer": z.boundary_disclaimer,
            "geojson": z.geojson,
            "risk_score": risk["risk_score"],
            "risk_level": risk["risk_level"],
            "hazard_score": risk["hazard_score"],
            "exposure_score": risk["exposure_score"],
            "vulnerability_score": risk["vulnerability_score"],
            "data_completeness": risk["data_completeness"],
            "confidence_label": risk["confidence_label"],
            "explanation_summary": explanation,
            "factor_contributions": risk["factor_contributions"],
            "provisional_label": risk["provisional_label"],
            "air_temp_c": weather.air_temp_c if weather else None,
            "heat_index_c": weather.heat_index_c if weather else None,
            "relative_humidity_pct": weather.relative_humidity_pct if weather else None,
            "imd_warning_level": weather.imd_warning_level if weather else None,
            "imd_warning_text": weather.imd_warning_text if weather else None,
            "lst_celsius": sat.lst_celsius if sat else None,
            "ndvi_mean": sat.ndvi_mean if sat else None,
            "total_population": pop.total_population if pop else None,
            "vulnerable_population": pop.vulnerable_population if pop else None,
            "status": overall_status,
            "provider": weather.provider if weather else "SAMPLE",
            "observed_at": weather.observed_at.isoformat() if weather else ref_time.isoformat(),
            "retrieved_at": weather.retrieved_at.isoformat() if weather else now.isoformat(),
            "data_year": weather.data_year if weather else now.year,
        })

    cooling_water_count = sum(1 for f in all_facilities if f["category"] in ("cooling_center", "drinking_water", "park"))

    return {
        "timestamp": ref_time.isoformat(),
        "hours_offset": hours_offset,
        "boundary_disclaimer": "Pilot analysis zones, not official ward boundaries",
        "provisional_label": "Provisional, not validated",
        "impact_summary": {
            "exposed_population_high_risk": exposed_high_very_high,
            "vulnerable_groups_count": vulnerable_in_high_very_high,
            "mapped_cooling_water_points": cooling_water_count,
            "insufficient_data_zones": insufficient_data_zones,
            "total_zones": len(zones),
        },
        "facilities": all_facilities,
        "zones": features,
    }


@router.post("/simulate")
def run_simulation(req: SimulateRequest, db: Session = Depends(get_db)):
    z = db.query(Zone).filter(Zone.id == req.zone_id).first()
    if not z:
        raise HTTPException(status_code=404, detail=f"Zone '{req.zone_id}' not found")
    all_facilities = [
        {"category": f.category, "lat": f.lat, "lon": f.lon, "zone_id": f.zone_id}
        for f in db.query(Facility).all()
    ]
    inp, _, _, _ = _build_risk_input(db, z, datetime.now(timezone.utc), all_facilities)
    return simulate_intervention(
        base_input=inp,
        add_tree_cover_pct=req.add_tree_cover_pct,
        add_cooling_centers=req.add_cooling_centers,
        add_water_points=req.add_water_points,
        add_shade_structures=req.add_shade_structures,
    )


@router.get("/alerts/preview")
def preview_alert(
    zone_id: str = Query("NGP-16"),
    language: str = Query("en"),
    db: Session = Depends(get_db),
):
    z = db.query(Zone).filter(Zone.id == zone_id).first()
    if not z:
        raise HTTPException(status_code=404, detail=f"Zone '{zone_id}' not found")
    ra = (
        db.query(RiskAssessment)
        .filter(RiskAssessment.zone_id == zone_id)
        .order_by(RiskAssessment.assessed_at.desc())
        .first()
    )
    now = datetime.now(timezone.utc)
    w_list = db.query(WeatherRecord).filter(WeatherRecord.zone_id == zone_id).all()
    weather = min(w_list, key=lambda w: abs((w.observed_at.replace(tzinfo=timezone.utc) - now).total_seconds())) if w_list else None
    fac = (
        db.query(Facility)
        .filter(Facility.zone_id == zone_id, Facility.category.in_(["drinking_water", "cooling_center", "park"]))
        .first()
    )
    return render_alert_preview(
        zone_id=z.id,
        zone_name=z.name,
        risk_level=ra.risk_level if ra else "High",
        air_temp_c=weather.air_temp_c if weather else None,
        nearest_water_name=fac.name if fac and fac.name else "NMC Community Cooling Point",
        language=language,
    )
