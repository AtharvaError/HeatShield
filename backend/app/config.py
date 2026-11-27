from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


ROOT_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(ROOT_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    log_level: str = "INFO"
    database_url: str = f"sqlite:///{(ROOT_DIR / 'heatshield_local.db').as_posix()}"

    # Supabase
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""
    supabase_jwt_secret: str = "dev-local-jwt-secret-change-in-production"
    supabase_storage_bucket: str = "community-reports"

    # Weather
    imd_api_base_url: str = ""
    imd_api_key: str = ""
    imd_nagpur_station_id: str = "42867"
    open_meteo_base_url: str = "https://api.open-meteo.com/v1"
    open_meteo_enabled: bool = True

    # Population
    worldpop_api_base_url: str = "https://api.worldpop.org/v1"
    worldpop_data_year: int = 2020

    # Facilities
    overpass_api_url: str = "https://overpass-api.de/api/interpreter"

    # Data paths
    boundaries_geojson_path: str = str(ROOT_DIR / "data" / "sample" / "nagpur_pilot_zones.geojson")
    satellite_json_path: str = str(ROOT_DIR / "data" / "sample" / "satellite_sample.json")
    population_sample_path: str = str(ROOT_DIR / "data" / "sample" / "population_sample.json")
    weather_sample_path: str = str(ROOT_DIR / "data" / "sample" / "weather_sample.json")
    facilities_sample_path: str = str(ROOT_DIR / "data" / "sample" / "facilities_sample.json")

    # Optional LLM explainer
    enable_llm_explainer: bool = False
    llm_api_key: str = ""


settings = Settings()
