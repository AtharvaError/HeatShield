import asyncio
import json
import logging
from pathlib import Path
from typing import Any, Dict, Optional
import httpx

from app.adapters.base import AdapterResult, fetch_with_retry, utcnow
from app.config import settings

logger = logging.getLogger(__name__)


class WorldPopAdapter:
    """
    Adapter for WorldPop API v3 zonal statistics.
    Handles async task submission + polling, falling back to CACHED -> SAMPLE.
    """

    provider_name = "WorldPop API v3"

    async def fetch_zone_population(self, zone_geojson: Dict[str, Any], year: int = 2020) -> AdapterResult:
        url = f"{settings.worldpop_api_base_url.rstrip('/')}/services/stats"
        params = {
            "dataset": "wpgppop",
            "year": year,
            "geojson": json.dumps(zone_geojson.get("geometry") or zone_geojson),
        }
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await fetch_with_retry(client, "GET", url, params=params)
            data = resp.json()

            task_id = data.get("taskid")
            if task_id:
                status_url = f"{settings.worldpop_api_base_url.rstrip('/')}/tasks/{task_id}"
                for _ in range(8):
                    await asyncio.sleep(1.5)
                    s_resp = await fetch_with_retry(client, "GET", status_url)
                    s_data = s_resp.json()
                    if s_data.get("status") == "finished":
                        data = s_data.get("data") or s_data
                        break
                    if s_data.get("status") == "error":
                        raise RuntimeError(f"WorldPop task failed: {s_data}")

        total_pop = data.get("total_population")
        if total_pop is None and isinstance(data.get("data"), dict):
            total_pop = data["data"].get("total_population")

        if total_pop is None:
            raise RuntimeError("WorldPop response did not include total_population")

        now = utcnow()
        return AdapterResult(
            data={
                "total_population": int(round(float(total_pop))),
                "job_id": task_id,
                "notes": f"Modelled population estimate for stated year ({year})",
            },
            provider=self.provider_name,
            observed_at=now,
            retrieved_at=now,
            data_year=year,
            status="LIVE",
        )


def load_population_sample() -> AdapterResult:
    path = Path(settings.population_sample_path)
    with path.open("r", encoding="utf-8") as f:
        payload = json.load(f)
    now = utcnow()
    return AdapterResult(
        data=payload.get("observations", []),
        provider=payload.get("provider", "SAMPLE (Modelled WorldPop v3 estimate)"),
        observed_at=now,
        retrieved_at=now,
        data_year=settings.worldpop_data_year,
        status="SAMPLE",
    )
