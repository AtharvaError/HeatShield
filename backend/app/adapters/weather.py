import json
import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional
import httpx

from app.adapters.base import AdapterResult, fetch_with_retry, utcnow
from app.config import settings

logger = logging.getLogger(__name__)


def compute_heat_index_c(temp_c: Optional[float], rh_pct: Optional[float]) -> Optional[float]:
    if temp_c is None or rh_pct is None:
        return None
    # Simplified Steadman/Rothfusz heat index in Celsius
    if temp_c < 27.0:
        return round(temp_c, 1)
    t_f = temp_c * 9.0 / 5.0 + 32.0
    r = rh_pct
    hi_f = (
        -42.379
        + 2.04901523 * t_f
        + 10.14333127 * r
        - 0.22475541 * t_f * r
        - 0.00683783 * t_f * t_f
        - 0.05481717 * r * r
        + 0.00122874 * t_f * t_f * r
        + 0.00085282 * t_f * r * r
        - 0.00000199 * t_f * t_f * r * r
    )
    return round((hi_f - 32.0) * 5.0 / 9.0, 1)


class IMDWeatherAdapter:
    """
    Adapter for India Meteorological Department (IMD) station & warning feeds.
    Exact endpoint, auth header, and Nagpur station ID must be verified with IMD account docs.
    """

    provider_name = "India Meteorological Department (IMD)"

    def is_configured(self) -> bool:
        return bool(settings.imd_api_base_url and settings.imd_api_key)

    async def fetch_nagpur(self) -> AdapterResult:
        if not self.is_configured():
            raise RuntimeError("IMD API credentials/endpoint not configured (verify with IMD account docs)")

        url = f"{settings.imd_api_base_url.rstrip('/')}/station/{settings.imd_nagpur_station_id}"
        headers = {"Authorization": f"Bearer {settings.imd_api_key}"}
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await fetch_with_retry(client, "GET", url, headers=headers)
            payload = resp.json()

        now = utcnow()
        return AdapterResult(
            data=payload,
            provider=self.provider_name,
            observed_at=now,
            retrieved_at=now,
            data_year=now.year,
            status="LIVE",
        )


class OpenMeteoWeatherAdapter:
    """
    Non-official weather fallback using Open-Meteo (no API key required).
    Fetches 7 days past + 72h forecast for Nagpur.
    """

    provider_name = "Open-Meteo (Non-official fallback)"

    async def fetch_nagpur_timeseries(self, lat: float = 21.1458, lon: float = 79.0882) -> AdapterResult:
        if not settings.open_meteo_enabled:
            raise RuntimeError("Open-Meteo fallback disabled")

        url = f"{settings.open_meteo_base_url.rstrip('/')}/forecast"
        params = {
            "latitude": lat,
            "longitude": lon,
            "hourly": "temperature_2m,relative_humidity_2m,wind_speed_10m",
            "past_days": 7,
            "forecast_days": 3,
            "timezone": "UTC",
        }
        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await fetch_with_retry(client, "GET", url, params=params)
            payload = resp.json()

        hourly = payload.get("hourly") or {}
        times = hourly.get("time") or []
        temps = hourly.get("temperature_2m") or []
        rhs = hourly.get("relative_humidity_2m") or []
        winds = hourly.get("wind_speed_10m") or []

        now = utcnow()
        records: List[Dict[str, Any]] = []
        for idx, t_str in enumerate(times):
            # Sample every 3 hours to keep storage compact and responsive
            if idx % 3 != 0:
                continue
            obs_dt = datetime.fromisoformat(t_str).replace(tzinfo=timezone.utc)
            temp = temps[idx] if idx < len(temps) else None
            rh = rhs[idx] if idx < len(rhs) else None
            wind = winds[idx] if idx < len(winds) else None
            hi = compute_heat_index_c(temp, rh)
            records.append(
                {
                    "observed_at": obs_dt,
                    "air_temp_c": temp,
                    "relative_humidity_pct": rh,
                    "heat_index_c": hi,
                    "wind_speed_kmh": wind,
                    "is_forecast": obs_dt > now,
                }
            )

        return AdapterResult(
            data=records,
            provider=self.provider_name,
            observed_at=now,
            retrieved_at=now,
            data_year=now.year,
            status="LIVE",
        )


def load_weather_sample() -> AdapterResult:
    path = Path(settings.weather_sample_path)
    with path.open("r", encoding="utf-8") as f:
        payload = json.load(f)
    now = utcnow()
    return AdapterResult(
        data=payload.get("observations", []),
        provider=payload.get("provider", "SAMPLE (Baseline Nagpur summer profile)"),
        observed_at=now,
        retrieved_at=now,
        data_year=now.year,
        status="SAMPLE",
    )
