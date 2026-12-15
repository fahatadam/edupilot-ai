from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, SecretStr, ValidationError, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ENGINE_ROOT = Path(__file__).resolve().parents[2]
PLACEHOLDER_SHARED_SECRET = "replace-with-a-random-secret-at-least-32-characters"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ENGINE_ROOT / ".env", extra="ignore")
    app_env: Literal["development", "test", "production"] = "development"
    port: int = Field(default=8000, ge=1, le=65535)
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR"] = "INFO"
    ai_engine_shared_secret: SecretStr | None = None
    model_provider: Literal["disabled", "openai"] = "disabled"
    openai_api_key: SecretStr | None = None
    openai_model: str | None = None
    model_timeout_seconds: float = Field(default=45, ge=1, le=50)

    @model_validator(mode="after")
    def validate_configuration(self) -> "Settings":
        secret = self.ai_engine_shared_secret
        secret_value = secret.get_secret_value().strip() if secret is not None else ""
        if secret is not None and (
            len(secret_value) < 32 or secret_value == PLACEHOLDER_SHARED_SECRET
        ):
            raise ValueError(
                "AI_ENGINE_SHARED_SECRET must be a unique secret of at least 32 characters"
            )
        if self.app_env == "production" and not secret_value:
            raise ValueError("Production internal authentication is required")
        return self


@lru_cache
def get_settings() -> Settings:
    try:
        return Settings()
    except ValidationError:
        raise RuntimeError(
            "Invalid AI configuration. Check environment variable settings."
        ) from None
