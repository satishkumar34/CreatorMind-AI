from functools import lru_cache
from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[3]
DEV_SECRET = "dev-only-secret-change-me-before-deploying-0000"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT / ".env", extra="ignore", env_ignore_empty=True)

    app_env: str = "development"  # "production" enforces a real SECRET_KEY and secure cookies
    secret_key: str = DEV_SECRET
    database_url: str = f"sqlite:///{ROOT / 'creatormind.db'}"
    cors_origins: str = "http://localhost:5173"
    access_token_minutes: int = 60 * 24

    ollama_base_url: str = "http://127.0.0.1:11434"
    ollama_model: str = "qwen2.5:1.5b"
    ollama_temperature: float = 0.7
    ollama_timeout_seconds: float = 180
    enable_web_search: bool = False
    enable_code_interpreter: bool = False

    ai_rate_limit_per_minute: int = 15
    ai_rate_limit_per_day: int = 200
    auth_rate_limit_per_minute: int = 10
    max_request_bytes: int = 256 * 1024
    max_upload_bytes: int = 2 * 1024 * 1024

    @field_validator("database_url")
    @classmethod
    def postgres_driver(cls, v: str) -> str:
        if v.startswith("postgres://"):
            v = "postgresql://" + v.removeprefix("postgres://")
        if v.startswith("postgresql://"):
            v = "postgresql+psycopg://" + v.removeprefix("postgresql://")
        return v

    @property
    def is_production(self) -> bool:
        return self.app_env.lower() == "production"

    @property
    def cors_list(self) -> list[str]:
        return [o.strip().rstrip("/") for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    s = Settings()
    if s.is_production and (s.secret_key == DEV_SECRET or len(s.secret_key) < 32):
        raise RuntimeError("Set SECRET_KEY to a random string of at least 32 characters.")
    return s
