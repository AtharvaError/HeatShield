# HeatShield Nagpur — System Architecture

```mermaid
flowchart LR
  subgraph External["External Data Providers (Backend Worker Only)"]
    IMD["IMD Station & Warnings"]
    OM["Open-Meteo (Fallback)"]
    WP["WorldPop API v3"]
    OSM["OSM Overpass (ODbL)"]
    GEE["Google Earth Engine (scripts/gee_export.py)"]
  end

  subgraph Backend["FastAPI + APScheduler Worker"]
    Adapters["Provider Adapters (LIVE -> CACHED -> SAMPLE)"]
    Risk["Explainable Risk Engine (0.50H + 0.30E + 0.20V)"]
    API["REST API (/api/v1/*) + JWT RBAC"]
  end

  subgraph DB["Supabase (PostgreSQL + PostGIS + Auth + Storage)"]
    Tables["10 Tables + RLS Policies + Private Photo Bucket"]
  end

  subgraph Frontend["React + TypeScript + Vite + Tailwind"]
    Citizen["Citizen Map + Time Slider + EN/HI/MR"]
    Authority["Authority Command Centre + Simulator + Planner"]
    Pitch["90s Guided Pitch Mode (/pitch)"]
  end

  IMD --> Adapters
  OM --> Adapters
  WP --> Adapters
  OSM --> Adapters
  GEE --> Adapters
  Adapters --> Tables
  Tables --> Risk
  Risk --> API
  API --> Citizen
  API --> Authority
  API --> Pitch
```
