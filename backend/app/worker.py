import asyncio
import logging
from apscheduler.schedulers.asyncio import AsyncIOScheduler

from app.db import SessionLocal, init_db
from app.services.ingestion import (
    ingest_facilities_live,
    ingest_weather_live,
    seed_all_sample_data,
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("heatshield.worker")


async def run_weather_job():
    db = SessionLocal()
    try:
        res = await ingest_weather_live(db)
        logger.info("Weather sync completed: %s", res)
    finally:
        db.close()


async def run_facilities_job():
    db = SessionLocal()
    try:
        res = await ingest_facilities_live(db)
        logger.info("Facilities sync completed: %s", res)
    finally:
        db.close()


async def main():
    init_db()
    db = SessionLocal()
    try:
        seed_all_sample_data(db)
    finally:
        db.close()

    scheduler = AsyncIOScheduler()
    scheduler.add_job(run_weather_job, "interval", minutes=30, id="weather_sync")
    scheduler.add_job(run_facilities_job, "interval", days=7, id="facilities_sync")
    scheduler.start()
    logger.info("HeatShield ingestion worker started")
    try:
        while True:
            await asyncio.sleep(60)
    except (KeyboardInterrupt, SystemExit):
        scheduler.shutdown()


if __name__ == "__main__":
    asyncio.run(main())
