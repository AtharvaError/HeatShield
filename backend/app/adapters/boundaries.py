import json
from pathlib import Path
from typing import Any, Dict, List, Tuple


def _validate_ring(ring: List[List[float]]) -> None:
    if len(ring) < 4:
        raise ValueError("Polygon ring must have at least 4 coordinate pairs")
    for pt in ring:
        if not isinstance(pt, (list, tuple)) or len(pt) < 2:
            raise ValueError("Invalid coordinate pair")
        lon, lat = float(pt[0]), float(pt[1])
        # Verify lon/lat order (EPSG:4326) and sanity check for Nagpur region
        if not (-180.0 <= lon <= 180.0 and -90.0 <= lat <= 90.0):
            raise ValueError(f"Coordinates out of EPSG:4326 range: ({lon}, {lat})")
        if not (78.5 <= lon <= 79.6 and 20.5 <= lat <= 21.8):
            raise ValueError(
                f"Coordinates ({lon}, {lat}) outside Nagpur bounding box; check lon/lat order"
            )


def _normalize_geometry(geom: Dict[str, Any]) -> Dict[str, Any]:
    gtype = geom.get("type")
    coords = geom.get("coordinates")
    if gtype == "Polygon":
        for ring in coords:
            _validate_ring(ring)
        return {"type": "MultiPolygon", "coordinates": [coords]}
    if gtype == "MultiPolygon":
        for poly in coords:
            for ring in poly:
                _validate_ring(ring)
        return geom
    raise ValueError(f"Unsupported geometry type: {gtype}")


def _compute_centroid_and_area(geom: Dict[str, Any]) -> Tuple[float, float, float]:
    ring = geom["coordinates"][0][0]
    lons = [pt[0] for pt in ring[:-1]]
    lats = [pt[1] for pt in ring[:-1]]
    cx = sum(lons) / len(lons)
    cy = sum(lats) / len(lats)
    # Shoelace area in deg^2 -> approximate km^2 at ~21.14 deg N
    area_deg2 = 0.0
    for i in range(len(ring) - 1):
        x1, y1 = ring[i][0], ring[i][1]
        x2, y2 = ring[i + 1][0], ring[i + 1][1]
        area_deg2 += x1 * y2 - x2 * y1
    area_deg2 = abs(area_deg2) / 2.0
    area_km2 = round(area_deg2 * 103.8 * 110.7, 2)
    return round(cy, 6), round(cx, 6), max(area_km2, 0.01)


def load_nagpur_boundaries(geojson_path: str) -> List[Dict[str, Any]]:
    path = Path(geojson_path)
    if not path.exists():
        raise FileNotFoundError(f"Boundaries GeoJSON not found at {path}")

    with path.open("r", encoding="utf-8") as f:
        data = json.load(f)

    if data.get("type") != "FeatureCollection":
        raise ValueError("Boundaries file must be a GeoJSON FeatureCollection")

    zones = []
    for idx, feat in enumerate(data.get("features", [])):
        props = feat.get("properties") or {}
        geom = _normalize_geometry(feat.get("geometry") or {})
        cy, cx, area_km2 = _compute_centroid_and_area(geom)
        zone_id = str(props.get("id") or props.get("zone_code") or f"NGP-{idx + 1:02d}")
        zones.append(
            {
                "id": zone_id,
                "zone_code": str(props.get("zone_code") or zone_id),
                "name": str(props.get("name") or f"Zone {zone_id}"),
                "boundary_type": str(props.get("boundary_type") or "pilot_analysis_zone"),
                "boundary_disclaimer": str(
                    props.get("boundary_disclaimer")
                    or "Pilot analysis zones, not official ward boundaries"
                ),
                "geojson": {"type": "Feature", "properties": props, "geometry": geom},
                "centroid_lat": float(props.get("centroid_lat") or cy),
                "centroid_lon": float(props.get("centroid_lon") or cx),
                "area_km2": float(props.get("area_km2") or area_km2),
                "is_official_ward": bool(props.get("is_official_ward", False)),
                "data_year": int(props.get("data_year") or 2024),
            }
        )
    return zones
