import json
from pathlib import Path
from typing import Any, Dict, List, Optional
import httpx

from app.adapters.base import AdapterResult, fetch_with_retry, utcnow
from app.config import settings


def _classify_osm_tags(tags: Dict[str, Any]) -> Optional[str]:
    amenity = tags.get("amenity")
    leisure = tags.get("leisure")
    if amenity == "hospital":
        return "hospital"
    if amenity in ("clinic", "doctors", "pharmacy"):
        return "clinic"
    if leisure in ("park", "garden", "recreation_ground"):
        return "park"
    if amenity in ("school", "college"):
        return "school"
    if amenity == "drinking_water":
        return "drinking_water"
    return None


class OverpassFacilitiesAdapter:
    """
    OpenStreetMap Overpass API adapter for Nagpur cooling & health facilities.
    Uses `out center;` and normalizes node/way/relation coordinates.
    """

    provider_name = "OpenStreetMap Overpass (ODbL)"

    async def fetch_nagpur_facilities(self) -> AdapterResult:
        # Nagpur urban bounding box (south, west, north, east)
        bbox = "21.06,78.99,21.22,79.17"
        query = f"""
        [out:json][timeout:25];
        (
          nwr["amenity"~"hospital|clinic|school|drinking_water"]({bbox});
          nwr["leisure"~"park|garden"]({bbox});
        );
        out center;
        """
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await fetch_with_retry(
                client,
                "POST",
                settings.overpass_api_url,
                data={"data": query},
            )
            payload = resp.json()

        now = utcnow()
        facilities: List[Dict[str, Any]] = []
        for el in payload.get("elements", []):
            tags = el.get("tags") or {}
            category = _classify_osm_tags(tags)
            if not category:
                continue
            lat = el.get("lat") or (el.get("center") or {}).get("lat")
            lon = el.get("lon") or (el.get("center") or {}).get("lon")
            if lat is None or lon is None:
                continue
            facilities.append(
                {
                    "osm_id": str(el["id"]),
                    "osm_type": str(el["type"]),
                    "category": category,
                    "name": tags.get("name") or f"OSM {category.replace('_', ' ').title()}",
                    "lat": float(lat),
                    "lon": float(lon),
                    "tags": tags,
                }
            )

        return AdapterResult(
            data=facilities,
            provider=self.provider_name,
            observed_at=now,
            retrieved_at=now,
            data_year=now.year,
            status="LIVE",
        )


def load_facilities_sample() -> AdapterResult:
    path = Path(settings.facilities_sample_path)
    with path.open("r", encoding="utf-8") as f:
        payload = json.load(f)
    now = utcnow()
    return AdapterResult(
        data=payload.get("facilities", []),
        provider=payload.get("provider", "SAMPLE (OpenStreetMap Overpass ODbL schema)"),
        observed_at=now,
        retrieved_at=now,
        data_year=now.year,
        status="SAMPLE",
    )
