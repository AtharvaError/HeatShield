#!/usr/bin/env python3
"""
HeatShield Nagpur — Google Earth Engine (GEE) Satellite Export Script
Computes per-zone:
  1. Sentinel-2 Surface Reflectance NDVI with SCL cloud/shadow mask
  2. Landsat 8/9 Collection 2 Level 2 ST_B10 Land Surface Temperature (LST in °C):
       LST_C = ST_B10 * 0.00341802 + 149.0 - 273.15
  3. Valid-pixel counts, image acquisition date, and cloud cover percentage.

Outputs JSON loadable by the HeatShield backend (SATELLITE_JSON_PATH).
Missing data is always serialized as `null` (never zero-filled).

Usage (with GEE authenticated via `earthengine authenticate`):
  python scripts/gee_export.py \
    --zones data/sample/nagpur_pilot_zones.geojson \
    --out data/sample/satellite_live.json \
    --start 2025-04-01 --end 2025-05-31
"""

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path


def mask_s2_scl(image):
    """Mask clouds, cloud shadows, cirrus, and snow/ice using Sentinel-2 SCL band."""
    scl = image.select("SCL")
    # Keep vegetation (4), bare soil (5), water (6), unclassified (7)
    mask = (
        scl.neq(3)   # cloud shadows
        .And(scl.neq(8))   # cloud medium probability
        .And(scl.neq(9))   # cloud high probability
        .And(scl.neq(10))  # thin cirrus
        .And(scl.neq(11))  # snow / ice
    )
    return image.updateMask(mask)


def mask_landsat_qa_and_convert_lst(image):
    """Apply QA_PIXEL cloud/shadow mask and convert ST_B10 to Celsius."""
    qa = image.select("QA_PIXEL")
    # Bits 1 (Dilated Cloud), 3 (Cloud), 4 (Cloud Shadow)
    cloud_mask = (
        qa.bitwiseAnd(1 << 1).eq(0)
        .And(qa.bitwiseAnd(1 << 3).eq(0))
        .And(qa.bitwiseAnd(1 << 4).eq(0))
    )
    lst_c = (
        image.select("ST_B10")
        .multiply(0.00341802)
        .add(149.0)
        .subtract(273.15)
        .rename("LST_C")
    )
    return lst_c.updateMask(cloud_mask)


def run_gee_export(zones_path: Path, out_path: Path, start_date: str, end_date: str) -> None:
    try:
        import ee  # type: ignore
    except ImportError as exc:
        raise SystemExit(
            "earthengine-api is not installed. Install with `pip install earthengine-api` "
            "and authenticate via `earthengine authenticate`."
        ) from exc

    ee.Initialize()

    with zones_path.open("r", encoding="utf-8") as f:
        geojson = json.load(f)

    features = geojson.get("features", [])
    results = []

    for feat in features:
        props = feat.get("properties", {})
        zone_id = props.get("id") or props.get("zone_code")
        geom = ee.Geometry(feat["geometry"])

        # Sentinel-2 NDVI
        s2_col = (
            ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
            .filterBounds(geom)
            .filterDate(start_date, end_date)
            .filter(ee.Filter.lt("CLOUDY_PIXEL_PERCENTAGE", 40))
            .map(mask_s2_scl)
        )

        s2_count = s2_col.size().getInfo()
        ndvi_mean = None
        valid_ndvi_pixels = 0
        s2_date = None
        s2_cloud = None

        if s2_count > 0:
            s2_best = s2_col.sort("CLOUDY_PIXEL_PERCENTAGE").first()
            ndvi_img = s2_best.normalizedDifference(["B8", "B4"]).rename("NDVI")
            stats_ndvi = ndvi_img.reduceRegion(
                reducer=ee.Reducer.mean().combine(ee.Reducer.count(), sharedInputs=True),
                geometry=geom,
                scale=10,
                maxPixels=1e8,
            ).getInfo()
            ndvi_mean = stats_ndvi.get("NDVI_mean")
            valid_ndvi_pixels = int(stats_ndvi.get("NDVI_count") or 0)
            s2_date = ee.Date(s2_best.get("system:time_start")).format("YYYY-MM-dd").getInfo()
            s2_cloud = s2_best.get("CLOUDY_PIXEL_PERCENTAGE").getInfo()

        # Landsat 8/9 C2 L2 ST_B10 LST
        l8_col = ee.ImageCollection("LANDSAT/LC08/C02/T1_L2")
        l9_col = ee.ImageCollection("LANDSAT/LC09/C02/T1_L2")
        ls_col = (
            l8_col.merge(l9_col)
            .filterBounds(geom)
            .filterDate(start_date, end_date)
            .filter(ee.Filter.lt("CLOUD_COVER", 40))
        )

        ls_count = ls_col.size().getInfo()
        lst_mean = None
        valid_lst_pixels = 0
        ls_date = None
        ls_cloud = None

        if ls_count > 0:
            ls_best = ls_col.sort("CLOUD_COVER").first()
            lst_img = mask_landsat_qa_and_convert_lst(ls_best)
            stats_lst = lst_img.reduceRegion(
                reducer=ee.Reducer.mean().combine(ee.Reducer.count(), sharedInputs=True),
                geometry=geom,
                scale=30,
                maxPixels=1e8,
            ).getInfo()
            lst_mean = stats_lst.get("LST_C_mean")
            valid_lst_pixels = int(stats_lst.get("LST_C_count") or 0)
            ls_date = ee.Date(ls_best.get("system:time_start")).format("YYYY-MM-dd").getInfo()
            ls_cloud = ls_best.get("CLOUD_COVER").getInfo()

        image_date = ls_date or s2_date or end_date
        cloud_pct = ls_cloud if ls_cloud is not None else s2_cloud

        results.append(
            {
                "zone_id": zone_id,
                "lst_celsius": round(lst_mean, 2) if lst_mean is not None else None,
                "ndvi_mean": round(ndvi_mean, 4) if ndvi_mean is not None else None,
                "valid_pixel_count_lst": valid_lst_pixels if valid_lst_pixels > 0 else None,
                "valid_pixel_count_ndvi": valid_ndvi_pixels if valid_ndvi_pixels > 0 else None,
                "cloud_cover_pct": round(cloud_pct, 2) if cloud_pct is not None else None,
                "image_date": image_date,
                "observed_at": f"{image_date}T10:30:00+05:30",
                "retrieved_at": datetime.now(timezone.utc).isoformat(),
                "data_year": int(image_date[:4]),
                "provider": "Google Earth Engine (Landsat C2 L2 ST_B10 + Sentinel-2 SR)",
                "status": "LIVE",
            }
        )

    payload = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "provider": "Google Earth Engine (Landsat C2 L2 + Sentinel-2)",
        "status": "LIVE",
        "observations": results,
    }
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with out_path.open("w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2)
    print(f"Exported {len(results)} zone satellite records to {out_path}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Export Nagpur NDVI & LST from Google Earth Engine")
    parser.add_argument("--zones", type=Path, required=True, help="Path to zones GeoJSON")
    parser.add_argument("--out", type=Path, required=True, help="Output JSON path")
    parser.add_argument("--start", type=str, default="2025-04-01", help="Start date YYYY-MM-DD")
    parser.add_argument("--end", type=str, default="2025-05-31", help="End date YYYY-MM-DD")
    args = parser.parse_args()
    run_gee_export(args.zones, args.out, args.start, args.end)
