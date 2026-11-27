import json
from pathlib import Path
from app.adapters.base import AdapterResult, utcnow
from app.config import settings


def load_satellite_observations() -> AdapterResult:
    """
    Loads satellite NDVI + LST JSON exported by `scripts/gee_export.py`
    (or the pre-generated SAMPLE file when GEE credentials are absent).
    Preserves `null` for missing measurements; never zero-fills.
    """
    path = Path(settings.satellite_json_path)
    if not path.exists():
        raise FileNotFoundError(f"Satellite JSON not found at {path}")

    with path.open("r", encoding="utf-8") as f:
        payload = json.load(f)

    now = utcnow()
    status = payload.get("status", "SAMPLE")
    if status not in ("LIVE", "CACHED", "SAMPLE"):
        status = "SAMPLE"

    return AdapterResult(
        data=payload.get("observations", []),
        provider=payload.get("provider", "SAMPLE (Pre-generated GEE Landsat C2 L2 + Sentinel-2)"),
        observed_at=now,
        retrieved_at=now,
        data_year=2025,
        status=status,
    )
