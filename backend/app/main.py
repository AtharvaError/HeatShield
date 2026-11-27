from contextlib import asynccontextmanager
from datetime import datetime, timezone
import time
from collections import defaultdict
from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware

from app.db import SessionLocal, init_db
from app.models import Zone
from app.routers import admin, reports, risk, zones
from app.services.ingestion import seed_all_sample_data

# Simple in-memory sliding-window rate limiter (per IP)
_RATE_BUCKETS: dict[str, list[float]] = defaultdict(list)
RATE_LIMIT_MAX = 180  # requests per minute


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    db = SessionLocal()
    try:
        if db.query(Zone).count() == 0:
            seed_all_sample_data(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="HeatShield Nagpur API",
    description="AI-Powered Urban Heat Risk & Community Protection for Nagpur, India (SDG 3, 11, 13)",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def rate_limit_middleware(request: Request, call_next):
    ip = request.client.host if request.client else "unknown"
    now = time.time()
    bucket = [t for t in _RATE_BUCKETS[ip] if now - t < 60.0]
    if len(bucket) >= RATE_LIMIT_MAX:
        return Response(content='{"detail":"Rate limit exceeded"}', status_code=429, media_type="application/json")
    bucket.append(now)
    _RATE_BUCKETS[ip] = bucket
    return await call_next(request)


@app.get("/api/v1/health")
def health_check():
    return {
        "status": "ok",
        "service": "heatshield-api",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


app.include_router(zones.router, prefix="/api/v1")
app.include_router(risk.router, prefix="/api/v1")
app.include_router(reports.router, prefix="/api/v1")
app.include_router(admin.router, prefix="/api/v1")
