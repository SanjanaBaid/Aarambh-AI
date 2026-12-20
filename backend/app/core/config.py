from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT / ".env", extra="ignore")

    groq_api_keys: str = ""
    groq_model: str = "llama-3.3-70b-versatile"
    google_maps_api_key: str = ""
    database_url: str = "postgresql://postgres:postgres@localhost:5432/aarambh"
    jwt_secret: str = "change_me"

    @property
    def groq_key_list(self) -> list[str]:
        return [k.strip() for k in self.groq_api_keys.split(",") if k.strip()]

settings = Settings()