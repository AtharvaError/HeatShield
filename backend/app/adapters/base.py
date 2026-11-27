import asyncio
import logging
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Optional
import httpx

logger = logging.getLogger(__name__)


@dataclass
class AdapterResult:
    data: Any
    provider: str
    observed_at: datetime
    retrieved_at: datetime
    data_year: int
    status: str  # LIVE | CACHED | SAMPLE
    error: Optional[str] = None


async def fetch_with_retry(
    client: httpx.AsyncClient,
    method: str,
    url: str,
    *,
    max_retries: int = 3,
    base_delay: float = 1.0,
    **kwargs,
) -> httpx.Response:
    """HTTP request with exponential backoff and HTTP 429 Retry-After handling."""
    last_exc: Optional[Exception] = None
    for attempt in range(max_retries):
        try:
            resp = await client.request(method, url, **kwargs)
            if resp.status_code == 429:
                retry_after = float(resp.headers.get("Retry-After", base_delay * (2 ** attempt)))
                logger.warning("HTTP 429 from %s, backing off %.1fs", url, retry_after)
                await asyncio.sleep(min(retry_after, 10.0))
                continue
            resp.raise_for_status()
            return resp
        except (httpx.HTTPError, httpx.TimeoutException) as exc:
            last_exc = exc
            if attempt < max_retries - 1:
                delay = base_delay * (2 ** attempt)
                logger.warning("Request to %s failed (%s), retrying in %.1fs", url, exc, delay)
                await asyncio.sleep(delay)
    raise RuntimeError(f"Failed after {max_retries} attempts to {url}: {last_exc}")


def utcnow() -> datetime:
    return datetime.now(timezone.utc)
