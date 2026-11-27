#!/usr/bin/env python3
"""
Generate deterministic, geographically grounded SAMPLE datasets for Nagpur's
24 pilot analysis zones (EPSG:4326, lon/lat order).
Includes 2 zones with missing satellite/population inputs to exercise
'Insufficient data' handling without zero-filling.
"""

import json
import math
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "data" / "sample"

# 24 Nagpur Pilot Analysis Zones (6 cols x 4 rows grid clipped to Nagpur urban extent)
# Lon: 79.01 to 79.15, Lat: 21.08 to 21.20
ZONES_META = [
    ("NGP-01", "Hingna Industrial Belt", 0, 0, 44.8, 0.14, 34000, 9.2, 11.5),
    ("NGP-02", "Trimurti Nagar", 1, 0, 42.1, 0.24, 41000, 8.1, 13.2),
    ("NGP-03", "Pratap Nagar", 2, 0, 41.5, 0.28, 38500, 7.6, 14.0),
    ("NGP-04", "Manish Nagar", 3, 0, 42.9, 0.21, 46000, 9.5, 11.0),
    ("NGP-05", "Besa-Beltarodi", 4, 0, 43.2, 0.19, 39000, 10.1, 9.8),
    ("NGP-06", "Ajni Railway Colony", 5, 0, 44.1, 0.17, 52000, 9.8, 13.5),
    ("NGP-07", "Dharampeth", 0, 1, 40.8, 0.34, 36000, 6.8, 16.4),
    ("NGP-08", "Ramdaspeth", 1, 1, 41.2, 0.31, 33000, 6.5, 17.2),
    ("NGP-09", "Dhantoli", 2, 1, 42.4, 0.25, 44000, 7.4, 15.8),
    ("NGP-10", "Sitabuldi Core", 3, 1, 46.2, 0.11, 68000, 10.4, 14.6),
    ("NGP-11", "Mahal Old City", 4, 1, 46.9, 0.09, 74000, 11.2, 16.1),
    ("NGP-12", "Sakkardara", 5, 1, 45.4, 0.15, 59000, 10.6, 13.8),
    ("NGP-13", "Civil Lines", 0, 2, 38.4, 0.46, 22000, 5.9, 14.5),
    ("NGP-14", "Sadar Bazaar", 1, 2, 41.9, 0.26, 43000, 8.2, 13.9),
    ("NGP-15", "Gandhibagh", 2, 2, 47.1, 0.08, 79000, 11.8, 15.4),
    ("NGP-16", "Itwari Market", 3, 2, 47.5, 0.07, 82000, 12.1, 15.9),
    ("NGP-17", "Lakadganj", 4, 2, 45.8, 0.12, 61000, 10.9, 12.7),
    ("NGP-18", "Nandanvan", 5, 2, 44.9, 0.16, 56000, 10.2, 12.4),
    ("NGP-19", "Seminary Hills", 0, 3, 37.2, 0.52, 18000, 5.4, 12.1),
    ("NGP-20", "Mankapur", 1, 3, 42.6, 0.22, 47000, 9.1, 11.8),
    ("NGP-21", "Jaripatka", 2, 3, 45.6, 0.13, 64000, 11.0, 14.2),
    ("NGP-22", "Kamptee Road", 3, 3, 45.9, 0.14, 58000, 10.7, 13.1),
    ("NGP-23", "Pardi East", 4, 3, None, None, 51000, 11.5, 11.2),  # Missing satellite -> Insufficient data
    ("NGP-24", "Koradi Buffer", 5, 3, 43.0, 0.20, None, None, None),  # Missing population -> Insufficient data
]


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    now = datetime.now(timezone.utc)
    lon_min, lon_step = 79.015, 0.023
    lat_min, lat_step = 21.085, 0.028

    features = []
    satellite_obs = []
    population_obs = []
    weather_obs = []
    facilities = []

    for idx, (code, name, col, row, lst, ndvi, pop, age_0_5, age_65) in enumerate(ZONES_META):
        x0 = round(lon_min + col * lon_step, 6)
        x1 = round(x0 + lon_step, 6)
        y0 = round(lat_min + row * lat_step, 6)
        y1 = round(y0 + lat_step, 6)
        cx = round((x0 + x1) / 2, 6)
        cy = round((y0 + y1) / 2, 6)
        # Approx area at 21.14°N: 1 deg lat ~ 110.7 km, 1 deg lon ~ 103.8 km
        area_km2 = round((lon_step * 103.8) * (lat_step * 110.7), 2)

        coords = [[[
            [x0, y0],
            [x1, y0],
            [x1, y1],
            [x0, y1],
            [x0, y0],
        ]]]

        features.append({
            "type": "Feature",
            "properties": {
                "id": code,
                "zone_code": code,
                "name": name,
                "boundary_type": "pilot_analysis_zone",
                "boundary_disclaimer": "Pilot analysis zones, not official ward boundaries",
                "centroid_lat": cy,
                "centroid_lon": cx,
                "area_km2": area_km2,
                "is_official_ward": False,
                "data_year": 2024,
            },
            "geometry": {
                "type": "MultiPolygon",
                "coordinates": coords,
            },
        })

        # Satellite observation
        satellite_obs.append({
            "zone_id": code,
            "lst_celsius": lst,
            "ndvi_mean": ndvi,
            "valid_pixel_count_lst": 1850 + idx * 17 if lst is not None else None,
            "valid_pixel_count_ndvi": 16200 + idx * 95 if ndvi is not None else None,
            "cloud_cover_pct": round(3.2 + (idx % 5) * 1.4, 1) if lst is not None else 78.4,
            "image_date": "2025-05-14",
            "observed_at": "2025-05-14T05:00:00+00:00",
            "retrieved_at": now.isoformat(),
            "data_year": 2025,
            "provider": "SAMPLE (Pre-generated GEE Landsat C2 L2 + Sentinel-2)",
            "status": "SAMPLE",
        })

        # Population observation
        if pop is not None:
            density = round(pop / area_km2, 1)
            vuln_pop = int(round(pop * ((age_0_5 + age_65) / 100.0)))
        else:
            density = None
            vuln_pop = None

        population_obs.append({
            "zone_id": code,
            "total_population": pop,
            "density_per_km2": density,
            "age_0_5_pct": age_0_5,
            "age_65_plus_pct": age_65,
            "vulnerable_population": vuln_pop,
            "observed_at": "2020-07-01T00:00:00+00:00",
            "retrieved_at": now.isoformat(),
            "data_year": 2020,
            "provider": "SAMPLE (Modelled WorldPop v3 estimate)",
            "status": "SAMPLE",
            "notes": "Modelled population estimate for stated year (2020)",
        })

        # Weather: 7 days past + current + 72h forecast (hourly/3-hourly points)
        base_temp = 41.5 + ((lst or 43.0) - 42.0) * 0.35
        base_rh = 24.0 + (idx % 4) * 3.0
        for h_offset in range(-168, 73, 3):
            ts = (now + timedelta(hours=h_offset)).replace(minute=0, second=0, microsecond=0)
            # Diurnal cycle peaking at 14:30 IST (~09:00 UTC)
            hour_ist = (ts.hour + 5.5) % 24
            diurnal = math.sin(((hour_ist - 8.5) / 24.0) * 2 * math.pi) * 5.2
            temp = round(base_temp + diurnal - (1.2 if h_offset < -48 else 0.0), 1)
            rh = round(max(14.0, min(68.0, base_rh - diurnal * 1.8)), 1)
            # Steadman-style simplified heat index for display
            hi = round(temp + max(0.0, (rh - 25.0) * 0.12), 1)
            weather_obs.append({
                "zone_id": code,
                "observed_at": ts.isoformat(),
                "retrieved_at": now.isoformat(),
                "data_year": ts.year,
                "provider": "SAMPLE (Baseline Nagpur summer profile)",
                "status": "SAMPLE",
                "is_forecast": h_offset > 0,
                "air_temp_c": temp,
                "relative_humidity_pct": rh,
                "heat_index_c": hi,
                "wind_speed_kmh": round(9.5 + (idx % 5) * 1.8, 1),
                "imd_warning_level": "Orange" if temp >= 44.0 else ("Yellow" if temp >= 41.0 else "None"),
                "imd_warning_text": (
                    "Official IMD context: Heatwave to severe heatwave conditions likely in Vidarbha."
                    if temp >= 44.0
                    else "Official IMD context: Hot & dry weather advisory."
                ),
            })

        # Facilities: place deterministic sample hospitals, parks, water points, schools
        # Hotter core zones have fewer parks/water points to reflect real vulnerability
        fac_specs = [
            ("hospital", f"{name} Urban Health Centre", 0.003, 0.002),
            ("school", f"{name} Municipal School", -0.004, 0.003),
        ]
        if (ndvi or 0.2) >= 0.20:
            fac_specs.append(("park", f"{name} Neighbourhood Park", 0.002, -0.004))
        if idx % 2 == 0 or (lst or 45.0) < 44.0:
            fac_specs.append(("drinking_water", f"{name} Public Piao", -0.002, -0.002))
        if idx in (6, 7, 12, 18):
            fac_specs.append(("cooling_center", f"{name} Community Cooling Shelter", 0.001, 0.001))

        for f_idx, (cat, fname, dx, dy) in enumerate(fac_specs):
            facilities.append({
                "osm_id": f"sample-{code}-{f_idx}",
                "osm_type": "node",
                "zone_id": code,
                "category": cat,
                "name": fname,
                "lat": round(cy + dy, 6),
                "lon": round(cx + dx, 6),
                "tags": {"name": fname, "amenity": cat, "source": "sample"},
                "observed_at": now.isoformat(),
                "retrieved_at": now.isoformat(),
                "data_year": 2025,
                "provider": "SAMPLE (OpenStreetMap Overpass ODbL schema)",
                "status": "SAMPLE",
            })

    with (OUT_DIR / "nagpur_pilot_zones.geojson").open("w", encoding="utf-8") as f:
        json.dump({
            "type": "FeatureCollection",
            "name": "Nagpur Pilot Analysis Zones (EPSG:4326)",
            "crs": {"type": "name", "properties": {"name": "urn:ogc:def:crs:OGC:1.3:CRS84"}},
            "disclaimer": "Pilot analysis zones, not official ward boundaries",
            "features": features,
        }, f, indent=2)

    with (OUT_DIR / "satellite_sample.json").open("w", encoding="utf-8") as f:
        json.dump({
            "generated_at": now.isoformat(),
            "provider": "SAMPLE (Pre-generated GEE Landsat C2 L2 + Sentinel-2)",
            "status": "SAMPLE",
            "observations": satellite_obs,
        }, f, indent=2)

    with (OUT_DIR / "population_sample.json").open("w", encoding="utf-8") as f:
        json.dump({
            "generated_at": now.isoformat(),
            "provider": "SAMPLE (Modelled WorldPop v3 estimate)",
            "status": "SAMPLE",
            "observations": population_obs,
        }, f, indent=2)

    with (OUT_DIR / "weather_sample.json").open("w", encoding="utf-8") as f:
        json.dump({
            "generated_at": now.isoformat(),
            "provider": "SAMPLE (Baseline Nagpur summer profile)",
            "status": "SAMPLE",
            "observations": weather_obs,
        }, f, indent=2)

    with (OUT_DIR / "facilities_sample.json").open("w", encoding="utf-8") as f:
        json.dump({
            "generated_at": now.isoformat(),
            "provider": "SAMPLE (OpenStreetMap Overpass ODbL schema)",
            "status": "SAMPLE",
            "facilities": facilities,
        }, f, indent=2)

    print(f"Generated sample data in {OUT_DIR}: {len(features)} zones, {len(weather_obs)} weather rows, {len(facilities)} facilities")


if __name__ == "__main__":
    main()
