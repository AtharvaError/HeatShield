#!/usr/bin/env python3
"""
Seed the HeatShield database with Nagpur's 24 pilot analysis zones,
SAMPLE satellite/population/weather/facilities datasets, and computed risk assessments.
"""

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from app.db import SessionLocal, init_db
from app.services.ingestion import seed_all_sample_data


def main():
    init_db()
    db = SessionLocal()
    try:
        summary = seed_all_sample_data(db)
        print("Seeded HeatShield database:", summary)
    finally:
        db.close()


if __name__ == "__main__":
    main()
