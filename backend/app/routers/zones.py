from datetime import datetime, timedelta, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import (
    Facility,
    PopulationData,
    RiskAssessment,
    SatelliteObservation,
    WeatherRecord,
    Zone,
)

router = APIRouter(tags=["zones-and-data"])


@router.get("/zones")
def list_zones(db: Session = Depends(get_db)):
    zones = db.query(Zone).order_by(Zone.id).all()
    return {
        "count": len(zones),
        "boundary_disclaimer": "Pilot analysis zones, not official ward boundaries",
        "zones": [
            {
                "id": z.id,
                "zone_code": z.zone_code,
                "name": z.name,
                "boundary_type": z.boundary_type,
                "boundary_disclaimer": z.boundary_disclaimer,
                "centroid_lat": z.centroid_lat,
                "centroid_lon": z.centroid_lon,
                "area_km2": z.area_km2,
                "is_official_ward": z.is_official_ward,
                "geojson": z.geojson,
            }
            for z in zones
        ],
    }


@router.get("/zones/{zone_id}")
def get_zone(zone_id: str, db: Session = Depends(get_db)):
    z = db.query(Zone).filter(Zone.id == zone_id).first()
    if not z:
        raise HTTPException(status_code=404, detail=f"Zone '{zone_id}' not found")
    return {
        "id": z.id,
        "zone_code": z.zone_code,
        "name": z.name,
        "boundary_type": z.boundary_type,
        "boundary_disclaimer": z.boundary_disclaimer,
        "centroid_lat": z.centroid_lat,
        "centroid_lon": z.centroid_lon,
        "area_km2": z.area_km2,
        "is_official_ward": z.is_official_ward,
        "geojson": z.geojson,
    }


@router.get("/weather/{zone_id}")
def get_zone_weather(zone_id: str, db: Session = Depends(get_db)):
    z = db.query(Zone).filter(Zone.id == zone_id).first()
    if not z:
        raise HTTPException(status_code=404, detail=f"Zone '{zone_id}' not found")
    now = datetime.now(timezone.utc)
    records = db.query(WeatherRecord).filter(WeatherRecord.zone_id == zone_id).all()
    if not records:
        raise HTTPException(status_code=404, detail="No weather records available")
    latest = min(
        records,
        key=lambda r: abs((r.observed_at.replace(tzinfo=timezone.utc) - now).total_seconds()),
    )
    return {
        "zone_id": zone_id,
        "air_temp_c": latest.air_temp_c,
        "relative_humidity_pct": latest.relative_humidity_pct,
        "heat_index_c": latest.heat_index_c,
        "wind_speed_kmh": latest.wind_speed_kmh,
        "imd_warning_level": latest.imd_warning_level,
        "imd_warning_text": latest.imd_warning_text,
        "provider": latest.provider,
        "observed_at": latest.observed_at.isoformat(),
        "retrieved_at": latest.retrieved_at.isoformat(),
        "data_year": latest.data_year,
        "status": latest.status,
    }


@router.get("/forecast/{zone_id}")
def get_zone_forecast(
    zone_id: str,
    days_back: int = Query(7, ge=1, le=14),
    hours_ahead: int = Query(72, ge=12, le=120),
    db: Session = Depends(get_db),
):
    z = db.query(Zone).filter(Zone.id == zone_id).first()
    if not z:
        raise HTTPException(status_code=404, detail=f"Zone '{zone_id}' not found")
    now = datetime.now(timezone.utc)
    start = now - timedelta(days=days_back)
    end = now + timedelta(hours=hours_ahead)
    records = (
        db.query(WeatherRecord)
        .filter(WeatherRecord.zone_id == zone_id)
        .order_by(WeatherRecord.observed_at.asc())
        .all()
    )
    series = [
        {
            "observed_at": r.observed_at.isoformat(),
            "is_forecast": r.is_forecast,
            "air_temp_c": r.air_temp_c,
            "relative_humidity_pct": r.relative_humidity_pct,
            "heat_index_c": r.heat_index_c,
            "wind_speed_kmh": r.wind_speed_kmh,
            "provider": r.provider,
            "status": r.status,
        }
        for r in records
        if start <= r.observed_at.replace(tzinfo=timezone.utc) <= end
    ]
    provider = series[0]["provider"] if series else "SAMPLE"
    status = series[0]["status"] if series else "SAMPLE"
    return {
        "zone_id": zone_id,
        "provider": provider,
        "status": status,
        "count": len(series),
        "series": series,
    }


@router.get("/population/{zone_id}")
def get_zone_population(zone_id: str, db: Session = Depends(get_db)):
    pop = (
        db.query(PopulationData)
        .filter(PopulationData.zone_id == zone_id)
        .order_by(PopulationData.data_year.desc())
        .first()
    )
    if not pop:
        raise HTTPException(status_code=404, detail=f"Population data not found for '{zone_id}'")
    return {
        "zone_id": zone_id,
        "total_population": pop.total_population,
        "density_per_km2": pop.density_per_km2,
        "age_0_5_pct": pop.age_0_5_pct,
        "age_65_plus_pct": pop.age_65_plus_pct,
        "vulnerable_population": pop.vulnerable_population,
        "notes": pop.notes or "Modelled population estimate for stated year",
        "provider": pop.provider,
        "observed_at": pop.observed_at.isoformat(),
        "retrieved_at": pop.retrieved_at.isoformat(),
        "data_year": pop.data_year,
        "status": pop.status,
    }


@router.get("/satellite/{zone_id}")
def get_zone_satellite(zone_id: str, db: Session = Depends(get_db)):
    sat = (
        db.query(SatelliteObservation)
        .filter(SatelliteObservation.zone_id == zone_id)
        .order_by(SatelliteObservation.image_date.desc())
        .first()
    )
    if not sat:
        raise HTTPException(status_code=404, detail=f"Satellite data not found for '{zone_id}'")
    return {
        "zone_id": zone_id,
        "lst_celsius": sat.lst_celsius,
        "ndvi_mean": sat.ndvi_mean,
        "valid_pixel_count_lst": sat.valid_pixel_count_lst,
        "valid_pixel_count_ndvi": sat.valid_pixel_count_ndvi,
        "cloud_cover_pct": sat.cloud_cover_pct,
        "image_date": sat.image_date.isoformat(),
        "note": "LST represents land surface temperature, not ambient air temperature.",
        "provider": sat.provider,
        "observed_at": sat.observed_at.isoformat(),
        "retrieved_at": sat.retrieved_at.isoformat(),
        "data_year": sat.data_year,
        "status": sat.status,
    }


@router.get("/facilities/{zone_id}")
def get_zone_facilities(zone_id: str, db: Session = Depends(get_db)):
    facs = db.query(Facility).filter(Facility.zone_id == zone_id).all()
    return {
        "zone_id": zone_id,
        "count": len(facs),
        "attribution": "© OpenStreetMap contributors (ODbL). Absence in OSM does not imply absence on the ground.",
        "facilities": [
            {
                "id": f.id,
                "osm_id": f.osm_id,
                "osm_type": f.osm_type,
                "category": f.category,
                "name": f.name,
                "lat": f.lat,
                "lon": f.lon,
                "provider": f.provider,
                "observed_at": f.observed_at.isoformat(),
                "retrieved_at": f.retrieved_at.isoformat(),
                "data_year": f.data_year,
                "status": f.status,
            }
            for f in facs
        ],
    }
