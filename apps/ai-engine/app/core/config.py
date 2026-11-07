from functools import lru_cache
from typing import Literal

from pydantic import Field, SecretStr, ValidationError, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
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
        if secret and len(secret.get_secret_value()) < 32:
            raise ValueError("AI_ENGINE_SHARED_SECRET must contain at least 32 characters")
        if self.app_env == "production" and not secret:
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
