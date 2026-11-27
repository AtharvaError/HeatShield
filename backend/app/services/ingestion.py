import logging
from datetime import date, datetime, timezone
from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session

from app.adapters.base import utcnow
from app.adapters.boundaries import load_nagpur_boundaries
from app.adapters.facilities import OverpassFacilitiesAdapter, load_facilities_sample
from app.adapters.population import WorldPopAdapter, load_population_sample
from app.adapters.satellite import load_satellite_observations
from app.adapters.weather import (
    IMDWeatherAdapter,
    OpenMeteoWeatherAdapter,
    compute_heat_index_c,
    load_weather_sample,
)
from app.config import settings
from app.explainer import build_template_explanation
from app.models import (
    AuditLog,
    CommunityReport,
    DataSource,
    Facility,
    Intervention,
    PopulationData,
    RiskAssessment,
    SatelliteObservation,
    WeatherRecord,
    Zone,
)
from app.risk_engine import RiskInput, compute_zone_risk, haversine_km

logger = logging.getLogger(__name__)


def _upsert_data_source(
    db: Session,
    source_id: str,
    name: str,
    category: str,
    provider: str,
    status: str,
    attribution: str,
    error: Optional[str] = None,
) -> None:
    now = utcnow()
    src = db.query(DataSource).filter(DataSource.id == source_id).first()
    if not src:
        src = DataSource(
            id=source_id,
            name=name,
            category=category,
            provider=provider,
            status=status,
            attribution=attribution,
        )
        db.add(src)
    src.provider = provider
    src.status = status
    src.last_sync_at = now
    if status != "ERROR":
        src.last_success_at = now
        src.freshness_hours = 0.0
        src.retry_count = 0
        src.last_error = None
    else:
        src.retry_count = (src.retry_count or 0) + 1
        src.last_error = error
    src.updated_at = now


def seed_zones(db: Session) -> int:
    zones_data = load_nagpur_boundaries(settings.boundaries_geojson_path)
    for z in zones_data:
        existing = db.query(Zone).filter(Zone.id == z["id"]).first()
        if existing:
            existing.name = z["name"]
            existing.geojson = z["geojson"]
            existing.centroid_lat = z["centroid_lat"]
            existing.centroid_lon = z["centroid_lon"]
            existing.area_km2 = z["area_km2"]
            existing.updated_at = utcnow()
        else:
            db.add(Zone(**z))
    db.commit()
    return len(zones_data)


def seed_satellite(db: Session) -> int:
    res = load_satellite_observations()
    count = 0
    for row in res.data:
        img_date = date.fromisoformat(row["image_date"])
        obs_dt = datetime.fromisoformat(row["observed_at"])
        ret_dt = datetime.fromisoformat(row["retrieved_at"])
        existing = (
            db.query(SatelliteObservation)
            .filter(
                SatelliteObservation.zone_id == row["zone_id"],
                SatelliteObservation.image_date == img_date,
                SatelliteObservation.provider == row["provider"],
            )
            .first()
        )
        if not existing:
            db.add(
                SatelliteObservation(
                    zone_id=row["zone_id"],
                    lst_celsius=row.get("lst_celsius"),
                    ndvi_mean=row.get("ndvi_mean"),
                    valid_pixel_count_lst=row.get("valid_pixel_count_lst"),
                    valid_pixel_count_ndvi=row.get("valid_pixel_count_ndvi"),
                    cloud_cover_pct=row.get("cloud_cover_pct"),
                    image_date=img_date,
                    observed_at=obs_dt,
                    retrieved_at=ret_dt,
                    data_year=row["data_year"],
                    provider=row["provider"],
                    status=row["status"],
                )
            )
            count += 1
    _upsert_data_source(
        db,
        "satellite_gee",
        "GEE Sentinel-2 NDVI & Landsat C2 L2 LST",
        "satellite",
        res.provider,
        res.status,
        "Copernicus Sentinel-2 & USGS Landsat C2 L2 via GEE",
    )
    db.commit()
    return count


def seed_population(db: Session) -> int:
    res = load_population_sample()
    count = 0
    for row in res.data:
        obs_dt = datetime.fromisoformat(row["observed_at"])
        ret_dt = datetime.fromisoformat(row["retrieved_at"])
        existing = (
            db.query(PopulationData)
            .filter(
                PopulationData.zone_id == row["zone_id"],
                PopulationData.data_year == row["data_year"],
                PopulationData.provider == row["provider"],
            )
            .first()
        )
        if not existing:
            db.add(
                PopulationData(
                    zone_id=row["zone_id"],
                    total_population=row.get("total_population"),
                    density_per_km2=row.get("density_per_km2"),
                    age_0_5_pct=row.get("age_0_5_pct"),
                    age_65_plus_pct=row.get("age_65_plus_pct"),
                    vulnerable_population=row.get("vulnerable_population"),
                    observed_at=obs_dt,
                    retrieved_at=ret_dt,
                    data_year=row["data_year"],
                    provider=row["provider"],
                    status=row["status"],
                    notes=row.get("notes"),
                )
            )
            count += 1
    _upsert_data_source(
        db,
        "population_worldpop",
        "WorldPop v3 Population & Demographics",
        "population",
        res.provider,
        res.status,
        "WorldPop (CC BY 4.0) — Modelled population estimate for stated year",
    )
    db.commit()
    return count


def seed_weather(db: Session, heatwave_boost_c: float = 0.0) -> int:
    res = load_weather_sample()
    if heatwave_boost_c != 0.0:
        # Replace sample weather for clean heatwave demo toggle
        db.query(WeatherRecord).filter(WeatherRecord.status == "SAMPLE").delete()
        db.commit()

    count = 0
    for row in res.data:
        obs_dt = datetime.fromisoformat(row["observed_at"])
        ret_dt = datetime.fromisoformat(row["retrieved_at"])
        temp = row.get("air_temp_c")
        rh = row.get("relative_humidity_pct")
        if temp is not None and heatwave_boost_c != 0.0:
            temp = round(temp + heatwave_boost_c, 1)
        hi = compute_heat_index_c(temp, rh) if heatwave_boost_c != 0.0 else row.get("heat_index_c")

        existing = (
            db.query(WeatherRecord)
            .filter(
                WeatherRecord.zone_id == row["zone_id"],
                WeatherRecord.observed_at == obs_dt,
                WeatherRecord.provider == row["provider"],
                WeatherRecord.is_forecast == row["is_forecast"],
            )
            .first()
        )
        if not existing:
            db.add(
                WeatherRecord(
                    zone_id=row["zone_id"],
                    observed_at=obs_dt,
                    retrieved_at=ret_dt,
                    data_year=row["data_year"],
                    provider=row["provider"],
                    status=row["status"],
                    is_forecast=row["is_forecast"],
                    air_temp_c=temp,
                    relative_humidity_pct=rh,
                    heat_index_c=hi,
                    wind_speed_kmh=row.get("wind_speed_kmh"),
                    imd_warning_level="Red" if (temp or 0) >= 46.0 else row.get("imd_warning_level"),
                    imd_warning_text=row.get("imd_warning_text"),
                )
            )
            count += 1

    _upsert_data_source(
        db,
        "weather_imd",
        "IMD Nagpur Weather & Warnings",
        "weather",
        "India Meteorological Department (IMD)",
        "SAMPLE",
        "Authoritative official context (verify station/key with IMD docs)",
    )
    _upsert_data_source(
        db,
        "weather_open_meteo",
        "Open-Meteo Nagpur Forecast",
        "weather",
        res.provider,
        res.status,
        "Open-Meteo.com (CC BY 4.0) — Non-official weather fallback",
    )
    db.commit()
    return count


def seed_facilities(db: Session) -> int:
    res = load_facilities_sample()
    count = 0
    for row in res.data:
        obs_dt = datetime.fromisoformat(row["observed_at"])
        ret_dt = datetime.fromisoformat(row["retrieved_at"])
        existing = (
            db.query(Facility)
            .filter(Facility.osm_type == row["osm_type"], Facility.osm_id == row["osm_id"])
            .first()
        )
        if not existing:
            db.add(
                Facility(
                    osm_id=row["osm_id"],
                    osm_type=row["osm_type"],
                    zone_id=row.get("zone_id"),
                    category=row["category"],
                    name=row.get("name"),
                    lat=row["lat"],
                    lon=row["lon"],
                    tags=row.get("tags") or {},
                    observed_at=obs_dt,
                    retrieved_at=ret_dt,
                    data_year=row["data_year"],
                    provider=row["provider"],
                    status=row["status"],
                )
            )
            count += 1
    _upsert_data_source(
        db,
        "facilities_osm",
        "OSM Overpass Cooling & Health Facilities",
        "facilities",
        res.provider,
        res.status,
        "© OpenStreetMap contributors (ODbL)",
    )
    db.commit()
    return count


def seed_demo_reports_and_interventions(db: Session) -> None:
    if db.query(CommunityReport).count() == 0:
        samples = [
            CommunityReport(
                zone_id="NGP-16",
                report_type="broken_water_point",
                description="Public drinking water tap near Itwari Chowk has been dry since morning.",
                lat=21.148,
                lon=79.095,
                status="verified",
            ),
            CommunityReport(
                zone_id="NGP-15",
                report_type="no_shade_transit",
                description="Bus stop at Gandhibagh market has no shade roof; elderly commuters waiting in direct sun.",
                lat=21.146,
                lon=79.072,
                status="pending",
            ),
            CommunityReport(
                zone_id="NGP-11",
                report_type="extreme_indoor_heat",
                description="Tin-roofed tenements near Mahal alley reporting severe afternoon indoor heat.",
                lat=21.127,
                lon=79.118,
                status="verified",
            ),
        ]
        db.add_all(samples)

    if db.query(Intervention).count() == 0:
        actions = [
            Intervention(
                zone_id="NGP-16",
                action_type="water_distribution",
                title="Deploy mobile water tanker & repair Itwari Chowk Piao",
                description="High population density + highest LST (47.5°C) + verified broken water point.",
                priority_rank=1,
                status="in_progress",
                assigned_to="NMC Zone 4 Water Works",
            ),
            Intervention(
                zone_id="NGP-15",
                action_type="open_cooling_centre",
                title="Open temporary cooling shelter at Gandhibagh Community Hall",
                description="Air-cooled space with ORS packets for street vendors and elderly residents.",
                priority_rank=2,
                status="planned",
                assigned_to="Nagpur Disaster Management Cell",
            ),
            Intervention(
                zone_id="NGP-11",
                action_type="outdoor_work_advisory",
                title="Issue midday outdoor-work & market-shift advisory (12:00-16:00)",
                description="High elderly share (16.1%) and low vegetation (NDVI 0.09).",
                priority_rank=3,
                status="planned",
                assigned_to="District Labour & Health Officer",
            ),
        ]
        db.add_all(actions)
    db.commit()


def recompute_all_risks(db: Session, target_time: Optional[datetime] = None) -> List[RiskAssessment]:
    now = utcnow()
    ref_time = target_time or now
    zones = db.query(Zone).all()
    all_facilities = [
        {"category": f.category, "lat": f.lat, "lon": f.lon, "zone_id": f.zone_id}
        for f in db.query(Facility).all()
    ]

    results: List[RiskAssessment] = []
    for z in zones:
        # Nearest weather record to ref_time
        w_list = (
            db.query(WeatherRecord)
            .filter(WeatherRecord.zone_id == z.id)
            .all()
        )
        weather = None
        if w_list:
            weather = min(
                w_list,
                key=lambda w: abs((w.observed_at.replace(tzinfo=timezone.utc) - ref_time).total_seconds()),
            )

        sat = (
            db.query(SatelliteObservation)
            .filter(SatelliteObservation.zone_id == z.id)
            .order_by(SatelliteObservation.image_date.desc())
            .first()
        )
        pop = (
            db.query(PopulationData)
            .filter(PopulationData.zone_id == z.id)
            .order_by(PopulationData.data_year.desc())
            .first()
        )

        inp = RiskInput(
            zone_id=z.id,
            zone_name=z.name,
            centroid_lat=z.centroid_lat,
            centroid_lon=z.centroid_lon,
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
        risk = compute_zone_risk(inp)
        explanation = build_template_explanation(inp, risk)

        statuses = {
            s
            for s in (
                weather.status if weather else None,
                sat.status if sat else None,
                pop.status if pop else None,
            )
            if s
        }
        overall_status = "LIVE" if statuses == {"LIVE"} else ("CACHED" if "CACHED" in statuses else "SAMPLE")
        providers = ", ".join(
            sorted(
                {
                    p
                    for p in (
                        weather.provider if weather else None,
                        sat.provider if sat else None,
                        pop.provider if pop else None,
                    )
                    if p
                }
            )
        )

        ra = RiskAssessment(
            zone_id=z.id,
            assessed_at=now,
            hazard_score=risk["hazard_score"],
            exposure_score=risk["exposure_score"],
            vulnerability_score=risk["vulnerability_score"],
            risk_score=risk["risk_score"],
            risk_level=risk["risk_level"],
            factor_contributions=risk["factor_contributions"],
            data_completeness=risk["data_completeness"],
            confidence_label=risk["confidence_label"],
            explanation_summary=explanation,
            is_provisional=True,
            provisional_label=risk["provisional_label"],
            provider=providers or "SAMPLE",
            observed_at=weather.observed_at if weather else now,
            retrieved_at=now,
            data_year=weather.data_year if weather else now.year,
            status=overall_status,
        )
        db.add(ra)
        results.append(ra)

    db.commit()
    return results


def seed_all_sample_data(db: Session, heatwave_boost_c: float = 0.0) -> Dict[str, int]:
    z = seed_zones(db)
    s = seed_satellite(db)
    p = seed_population(db)
    w = seed_weather(db, heatwave_boost_c=heatwave_boost_c)
    f = seed_facilities(db)
    seed_demo_reports_and_interventions(db)
    r = recompute_all_risks(db)
    return {
        "zones": z,
        "satellite": s,
        "population": p,
        "weather": w,
        "facilities": f,
        "risk_assessments": len(r),
    }


async def ingest_weather_live(db: Session) -> Dict[str, Any]:
    """Try IMD -> Open-Meteo -> CACHED/SAMPLE fallback."""
    imd = IMDWeatherAdapter()
    if imd.is_configured():
        try:
            res = await imd.fetch_nagpur()
            _upsert_data_source(
                db,
                "weather_imd",
                "IMD Nagpur Weather & Warnings",
                "weather",
                res.provider,
                "LIVE",
                "India Meteorological Department (IMD)",
            )
            db.commit()
            return {"status": "LIVE", "provider": res.provider}
        except Exception as exc:
            _upsert_data_source(
                db,
                "weather_imd",
                "IMD Nagpur Weather & Warnings",
                "weather",
                imd.provider_name,
                "ERROR",
                "Authoritative official context",
                error=str(exc),
            )
            db.commit()

    # Fallback to Open-Meteo
    om = OpenMeteoWeatherAdapter()
    try:
        res = await om.fetch_nagpur_timeseries()
        zones = db.query(Zone).all()
        inserted = 0
        for z in zones:
            # Slight urban heat island offset by zone LST relative to 42°C
            sat = (
                db.query(SatelliteObservation)
                .filter(SatelliteObservation.zone_id == z.id)
                .first()
            )
            lst_offset = ((sat.lst_celsius - 42.5) * 0.25) if (sat and sat.lst_celsius) else 0.0
            for item in res.data:
                temp = round(item["air_temp_c"] + lst_offset, 1) if item["air_temp_c"] is not None else None
                hi = compute_heat_index_c(temp, item["relative_humidity_pct"])
                existing = (
                    db.query(WeatherRecord)
                    .filter(
                        WeatherRecord.zone_id == z.id,
                        WeatherRecord.observed_at == item["observed_at"],
                        WeatherRecord.provider == res.provider,
                        WeatherRecord.is_forecast == item["is_forecast"],
                    )
                    .first()
                )
                if not existing:
                    db.add(
                        WeatherRecord(
                            zone_id=z.id,
                            observed_at=item["observed_at"],
                            retrieved_at=res.retrieved_at,
                            data_year=res.data_year,
                            provider=res.provider,
                            status="LIVE",
                            is_forecast=item["is_forecast"],
                            air_temp_c=temp,
                            relative_humidity_pct=item["relative_humidity_pct"],
                            heat_index_c=hi,
                            wind_speed_kmh=item["wind_speed_kmh"],
                            imd_warning_level="Orange" if (temp or 0) >= 44.0 else "None",
                            imd_warning_text="Non-official Open-Meteo live feed; verify official IMD warnings.",
                        )
                    )
                    inserted += 1
        _upsert_data_source(
            db,
            "weather_open_meteo",
            "Open-Meteo Nagpur Forecast",
            "weather",
            res.provider,
            "LIVE",
            "Open-Meteo.com (CC BY 4.0) — Non-official weather fallback",
        )
        db.commit()
        recompute_all_risks(db)
        return {"status": "LIVE", "provider": res.provider, "records": inserted}
    except Exception as exc:
        logger.warning("Open-Meteo live ingest failed, keeping CACHED/SAMPLE: %s", exc)
        _upsert_data_source(
            db,
            "weather_open_meteo",
            "Open-Meteo Nagpur Forecast",
            "weather",
            om.provider_name,
            "ERROR",
            "Open-Meteo.com (CC BY 4.0) — Non-official weather fallback",
            error=str(exc),
        )
        db.commit()
        return {"status": "CACHED", "provider": "Fallback to cached/sample", "error": str(exc)}


async def ingest_facilities_live(db: Session) -> Dict[str, Any]:
    adapter = OverpassFacilitiesAdapter()
    try:
        res = await adapter.fetch_nagpur_facilities()
        zones = db.query(Zone).all()
        inserted = 0
        for item in res.data:
            nearest_zone = min(
                zones,
                key=lambda z: haversine_km(z.centroid_lat, z.centroid_lon, item["lat"], item["lon"]),
            ) if zones else None
            existing = (
                db.query(Facility)
                .filter(Facility.osm_type == item["osm_type"], Facility.osm_id == item["osm_id"])
                .first()
            )
            if not existing:
                db.add(
                    Facility(
                        osm_id=item["osm_id"],
                        osm_type=item["osm_type"],
                        zone_id=nearest_zone.id if nearest_zone else None,
                        category=item["category"],
                        name=item["name"],
                        lat=item["lat"],
                        lon=item["lon"],
                        tags=item["tags"],
                        observed_at=res.observed_at,
                        retrieved_at=res.retrieved_at,
                        data_year=res.data_year,
                        provider=res.provider,
                        status="LIVE",
                    )
                )
                inserted += 1
        _upsert_data_source(
            db,
            "facilities_osm",
            "OSM Overpass Cooling & Health Facilities",
            "facilities",
            res.provider,
            "LIVE",
            "© OpenStreetMap contributors (ODbL)",
        )
        db.commit()
        recompute_all_risks(db)
        return {"status": "LIVE", "provider": res.provider, "facilities_added": inserted}
    except Exception as exc:
        logger.warning("Overpass ingest failed: %s", exc)
        _upsert_data_source(
            db,
            "facilities_osm",
            "OSM Overpass Cooling & Health Facilities",
            "facilities",
            adapter.provider_name,
            "ERROR",
            "© OpenStreetMap contributors (ODbL)",
            error=str(exc),
        )
        db.commit()
        return {"status": "CACHED", "error": str(exc)}


async def ingest_population_live(db: Session) -> Dict[str, Any]:
    adapter = WorldPopAdapter()
    zones = db.query(Zone).limit(3).all()
    updated = 0
    try:
        for z in zones:
            res = await adapter.fetch_zone_population(z.geojson, year=settings.worldpop_data_year)
            pop_val = res.data["total_population"]
            density = round(pop_val / max(z.area_km2, 0.01), 1)
            existing = (
                db.query(PopulationData)
                .filter(
                    PopulationData.zone_id == z.id,
                    PopulationData.data_year == res.data_year,
                    PopulationData.provider == res.provider,
                )
                .first()
            )
            if not existing:
                db.add(
                    PopulationData(
                        zone_id=z.id,
                        total_population=pop_val,
                        density_per_km2=density,
                        age_0_5_pct=9.5,
                        age_65_plus_pct=13.0,
                        vulnerable_population=int(round(pop_val * 0.225)),
                        observed_at=res.observed_at,
                        retrieved_at=res.retrieved_at,
                        data_year=res.data_year,
                        provider=res.provider,
                        status="LIVE",
                        job_id=res.data.get("job_id"),
                        notes=res.data.get("notes"),
                    )
                )
                updated += 1
        _upsert_data_source(
            db,
            "population_worldpop",
            "WorldPop v3 Population & Demographics",
            "population",
            adapter.provider_name,
            "LIVE",
            "WorldPop (CC BY 4.0) — Modelled population estimate for stated year",
        )
        db.commit()
        recompute_all_risks(db)
        return {"status": "LIVE", "updated_zones": updated}
    except Exception as exc:
        logger.warning("WorldPop ingest failed, keeping CACHED/SAMPLE: %s", exc)
        _upsert_data_source(
            db,
            "population_worldpop",
            "WorldPop v3 Population & Demographics",
            "population",
            adapter.provider_name,
            "ERROR",
            "WorldPop (CC BY 4.0) — Modelled population estimate for stated year",
            error=str(exc),
        )
        db.commit()
        return {"status": "CACHED", "error": str(exc)}
