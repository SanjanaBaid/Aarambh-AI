from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[3]
class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT / ".env", extra="ignore")

    groq_api_keys: str = ""
    groq_model: str = "openai/gpt-oss-120b"
    google_maps_api_key: str = ""
    osrm_url: str = "https://router.project-osrm.org"
    database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5433/aarambh"
    jwt_secret: str = "change_me"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24 * 7

    @property
    def groq_key_list(self) -> list[str]:
        return [k.strip() for k in self.groq_api_keys.split(",") if k.strip()]

settings = Settings()