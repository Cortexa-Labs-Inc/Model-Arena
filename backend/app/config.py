from __future__ import annotations

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+asyncpg://arena:arena@localhost:5432/model_arena"
    sync_database_url: str = "postgresql+psycopg2://arena:arena@localhost:5432/model_arena"
    redis_url: str = "redis://localhost:6379/0"

    secret_key: str = "dev-secret-key-change-in-production"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 1440

    storage_path: str = "./storage"
    max_model_file_size_mb: int = 500
    max_attack_file_size_mb: int = 5

    evaluation_timeout_seconds: int = 300
    evaluation_memory_limit_mb: int = 512

    cors_origins: list[str] = ["http://localhost:3000"]


settings = Settings()
