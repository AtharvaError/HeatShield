import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from app.db import Base


def utcnow():
    return datetime.now(timezone.utc)


def new_uuid():
    return str(uuid.uuid4())


class Zone(Base):
    __tablename__ = "zones"

    id = Column(String, primary_key=True)
    name = Column(String, nullable=False)
    zone_code = Column(String, nullable=False, unique=True)
    boundary_type = Column(String, nullable=False, default="pilot_analysis_zone")
    boundary_disclaimer = Column(
        String, nullable=False, default="Pilot analysis zones, not official ward boundaries"
    )
    geojson = Column(JSON, nullable=False)
    centroid_lat = Column(Float, nullable=False)
    centroid_lon = Column(Float, nullable=False)
    area_km2 = Column(Float, nullable=False)
    is_official_ward = Column(Boolean, nullable=False, default=False)
    data_year = Column(Integer, nullable=False, default=2024)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)


class WeatherRecord(Base):
    __tablename__ = "weather_records"
    __table_args__ = (
        UniqueConstraint("zone_id", "observed_at", "provider", "is_forecast", name="uq_weather_zone_time_provider"),
    )

    id = Column(String, primary_key=True, default=new_uuid)
    zone_id = Column(String, ForeignKey("zones.id", ondelete="CASCADE"), nullable=False, index=True)
    observed_at = Column(DateTime(timezone=True), nullable=False, index=True)
    retrieved_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    data_year = Column(Integer, nullable=False)
    provider = Column(String, nullable=False)
    status = Column(String, nullable=False)  # LIVE | CACHED | SAMPLE
    is_forecast = Column(Boolean, nullable=False, default=False)
    air_temp_c = Column(Float, nullable=True)
    relative_humidity_pct = Column(Float, nullable=True)
    heat_index_c = Column(Float, nullable=True)
    wind_speed_kmh = Column(Float, nullable=True)
    imd_warning_level = Column(String, nullable=True)
    imd_warning_text = Column(Text, nullable=True)
    raw_payload = Column(JSON, nullable=True)


class PopulationData(Base):
    __tablename__ = "population_data"
    __table_args__ = (
        UniqueConstraint("zone_id", "data_year", "provider", name="uq_population_zone_year_provider"),
    )

    id = Column(String, primary_key=True, default=new_uuid)
    zone_id = Column(String, ForeignKey("zones.id", ondelete="CASCADE"), nullable=False, index=True)
    total_population = Column(Integer, nullable=True)
    density_per_km2 = Column(Float, nullable=True)
    age_0_5_pct = Column(Float, nullable=True)
    age_65_plus_pct = Column(Float, nullable=True)
    vulnerable_population = Column(Integer, nullable=True)
    observed_at = Column(DateTime(timezone=True), nullable=False)
    retrieved_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    data_year = Column(Integer, nullable=False)
    provider = Column(String, nullable=False)
    status = Column(String, nullable=False)
    job_id = Column(String, nullable=True)
    notes = Column(Text, default="Modelled population estimate for stated year")


class SatelliteObservation(Base):
    __tablename__ = "satellite_observations"
    __table_args__ = (
        UniqueConstraint("zone_id", "image_date", "provider", name="uq_satellite_zone_date_provider"),
    )

    id = Column(String, primary_key=True, default=new_uuid)
    zone_id = Column(String, ForeignKey("zones.id", ondelete="CASCADE"), nullable=False, index=True)
    lst_celsius = Column(Float, nullable=True)
    ndvi_mean = Column(Float, nullable=True)
    valid_pixel_count_lst = Column(Integer, nullable=True)
    valid_pixel_count_ndvi = Column(Integer, nullable=True)
    cloud_cover_pct = Column(Float, nullable=True)
    image_date = Column(Date, nullable=False)
    observed_at = Column(DateTime(timezone=True), nullable=False)
    retrieved_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    data_year = Column(Integer, nullable=False)
    provider = Column(String, nullable=False)
    status = Column(String, nullable=False)


class Facility(Base):
    __tablename__ = "facilities"
    __table_args__ = (
        UniqueConstraint("osm_type", "osm_id", name="uq_facility_osm"),
    )

    id = Column(String, primary_key=True, default=new_uuid)
    osm_id = Column(String, nullable=False)
    osm_type = Column(String, nullable=False)
    zone_id = Column(String, ForeignKey("zones.id", ondelete="SET NULL"), nullable=True, index=True)
    category = Column(String, nullable=False)
    name = Column(String, nullable=True)
    lat = Column(Float, nullable=False)
    lon = Column(Float, nullable=False)
    tags = Column(JSON, default=dict)
    observed_at = Column(DateTime(timezone=True), nullable=False)
    retrieved_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    data_year = Column(Integer, nullable=False)
    provider = Column(String, nullable=False, default="OpenStreetMap Overpass (ODbL)")
    status = Column(String, nullable=False)


class RiskAssessment(Base):
    __tablename__ = "risk_assessments"
    __table_args__ = (
        UniqueConstraint("zone_id", "assessed_at", name="uq_risk_zone_time"),
    )

    id = Column(String, primary_key=True, default=new_uuid)
    zone_id = Column(String, ForeignKey("zones.id", ondelete="CASCADE"), nullable=False, index=True)
    assessed_at = Column(DateTime(timezone=True), nullable=False)
    hazard_score = Column(Float, nullable=True)
    exposure_score = Column(Float, nullable=True)
    vulnerability_score = Column(Float, nullable=True)
    risk_score = Column(Float, nullable=True)
    risk_level = Column(String, nullable=False)
    factor_contributions = Column(JSON, nullable=False, default=dict)
    data_completeness = Column(Float, nullable=False)
    confidence_label = Column(String, nullable=False)
    explanation_summary = Column(Text, nullable=False)
    is_provisional = Column(Boolean, nullable=False, default=True)
    provisional_label = Column(String, nullable=False, default="Provisional, not validated")
    provider = Column(String, nullable=False)
    observed_at = Column(DateTime(timezone=True), nullable=False)
    retrieved_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    data_year = Column(Integer, nullable=False)
    status = Column(String, nullable=False)


class CommunityReport(Base):
    __tablename__ = "community_reports"

    id = Column(String, primary_key=True, default=new_uuid)
    user_id = Column(String, nullable=True)
    zone_id = Column(String, ForeignKey("zones.id", ondelete="CASCADE"), nullable=False, index=True)
    report_type = Column(String, nullable=False)
    description = Column(Text, nullable=False)
    photo_path = Column(String, nullable=True)
    lat = Column(Float, nullable=True)
    lon = Column(Float, nullable=True)
    status = Column(String, nullable=False, default="pending")
    moderator_note = Column(Text, nullable=True)
    moderated_by = Column(String, nullable=True)
    moderated_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)


class Intervention(Base):
    __tablename__ = "interventions"

    id = Column(String, primary_key=True, default=new_uuid)
    zone_id = Column(String, ForeignKey("zones.id", ondelete="CASCADE"), nullable=False, index=True)
    action_type = Column(String, nullable=False)
    title = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    priority_rank = Column(Integer, nullable=False, default=1)
    status = Column(String, nullable=False, default="planned")
    assigned_to = Column(String, nullable=True)
    created_by = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)


class DataSource(Base):
    __tablename__ = "data_sources"

    id = Column(String, primary_key=True)
    name = Column(String, nullable=False)
    category = Column(String, nullable=False)
    provider = Column(String, nullable=False)
    status = Column(String, nullable=False)  # LIVE | CACHED | SAMPLE | ERROR
    last_sync_at = Column(DateTime(timezone=True), nullable=True)
    last_success_at = Column(DateTime(timezone=True), nullable=True)
    freshness_hours = Column(Float, nullable=True)
    retry_count = Column(Integer, nullable=False, default=0)
    last_error = Column(Text, nullable=True)
    attribution = Column(Text, nullable=True)
    is_locked = Column(Boolean, nullable=False, default=False)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(String, primary_key=True, default=new_uuid)
    actor_id = Column(String, nullable=True)
    actor_role = Column(String, nullable=False)
    action = Column(String, nullable=False)
    target_table = Column(String, nullable=False)
    target_id = Column(String, nullable=False)
    details = Column(JSON, nullable=False, default=dict)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
