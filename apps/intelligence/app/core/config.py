from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, SecretStr, ValidationError, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from app.core.constants import (
    DEFAULT_MAX_REQUEST_BYTES,
    MIN_SHARED_SECRET_LENGTH,
    PLACEHOLDER_SHARED_SECRET,
    SERVICE_TITLE,
    SERVICE_VERSION,
)

SERVICE_ROOT = Path(__file__).resolve().parents[2]
AppEnvironment = Literal["development", "test", "staging", "production"]


class Settings(BaseSettings):
    """Centralized, validated environment configuration for the Intelligence Service.

    Sensitive values use SecretStr so accidental repr()/str()/model_dump() calls mask them.
    """

    model_config = SettingsConfigDict(env_file=SERVICE_ROOT / ".env", extra="ignore")

    # Application settings
    app_name: str = Field(default=SERVICE_TITLE, min_length=1, max_length=120)
    app_version: str = Field(default=SERVICE_VERSION, min_length=1, max_length=40)
    app_env: AppEnvironment = "development"
    app_debug: bool = False
    host: str = Field(default="127.0.0.1", min_length=1, max_length=255)
    port: int = Field(default=8000, ge=1, le=65535)
    api_docs_enabled: bool | None = None

    # Logging & observability
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR"] = "INFO"
    log_format: Literal["json", "text"] = "json"
    usage_tracking_enabled: bool = True
    usage_in_memory_max_records: int = Field(default=10_000, ge=1, le=1_000_000)
    model_pricing_json: str = "[]"

    # Request protection
    max_request_bytes: int = Field(default=DEFAULT_MAX_REQUEST_BYTES, ge=1_024, le=10_000_000)
    allowed_hosts_raw: str = Field(default="", alias="ALLOWED_HOSTS")

    # Internal NestJS -> FastAPI shared bearer secret (no Supabase credentials belong here).
    ai_engine_shared_secret: SecretStr | None = None

    # Provider abstraction settings (Gemini adapter is a structural placeholder in this phase).
    model_provider: Literal["disabled", "openai", "gemini"] = "disabled"
    openai_api_key: SecretStr | None = None
    openai_model: str | None = None
    gemini_api_key: SecretStr | None = None
    gemini_model: str | None = None
    ai_default_temperature: float = Field(default=0.7, ge=0.0, le=2.0)
    ai_default_max_output_tokens: int | None = Field(default=None, ge=1, le=65_536)
    model_timeout_seconds: float = Field(default=45, ge=1, le=50)

    @property
    def is_deployed_env(self) -> bool:
        return self.app_env in ("staging", "production")

    @property
    def expose_docs(self) -> bool:
        if self.api_docs_enabled is not None:
            return self.api_docs_enabled
        return not self.is_deployed_env

    @property
    def allowed_hosts(self) -> list[str]:
        return [host.strip() for host in self.allowed_hosts_raw.split(",") if host.strip()]

    @model_validator(mode="after")
    def validate_configuration(self) -> "Settings":
        secret = self.ai_engine_shared_secret
        secret_value = secret.get_secret_value().strip() if secret is not None else ""
        if secret is not None and (
            len(secret_value) < MIN_SHARED_SECRET_LENGTH
            or secret_value == PLACEHOLDER_SHARED_SECRET
        ):
            raise ValueError(
                f"AI_ENGINE_SHARED_SECRET must be a unique secret of at least {MIN_SHARED_SECRET_LENGTH} characters"
            )
        if self.is_deployed_env and not secret_value:
            raise ValueError("Internal authentication secret is required in staging and production")
        if self.is_deployed_env and self.app_debug:
            raise ValueError("APP_DEBUG must be false in staging and production")
        if self.is_deployed_env and self.log_format != "json":
            raise ValueError("LOG_FORMAT must be json in staging and production")
        return self

    def safe_summary(self) -> dict[str, object]:
        """Return non-secret operational settings safe for diagnostics."""
        return {
            "app_name": self.app_name,
            "app_version": self.app_version,
            "app_env": self.app_env,
            "app_debug": self.app_debug,
            "host": self.host,
            "port": self.port,
            "expose_docs": self.expose_docs,
            "log_level": self.log_level,
            "log_format": self.log_format,
            "usage_tracking_enabled": self.usage_tracking_enabled,
            "usage_in_memory_max_records": self.usage_in_memory_max_records,
            "model_pricing_configured": bool(
                self.model_pricing_json.strip() and self.model_pricing_json.strip() != "[]"
            ),
            "max_request_bytes": self.max_request_bytes,
            "allowed_hosts_configured": bool(self.allowed_hosts),
            "internal_auth_configured": bool(
                self.ai_engine_shared_secret is not None
                and self.ai_engine_shared_secret.get_secret_value().strip()
            ),
            "model_provider": self.model_provider,
            "ai_default_temperature": self.ai_default_temperature,
            "ai_default_max_output_tokens": self.ai_default_max_output_tokens,
            "model_timeout_seconds": self.model_timeout_seconds,
        }


@lru_cache
def get_settings() -> Settings:
    try:
        return Settings()
    except ValidationError as error:
        fields = sorted(
            {".".join(str(part) for part in issue["loc"]) or "settings" for issue in error.errors()}
        )
        raise RuntimeError(
            "Invalid AI configuration. Check settings: " + ", ".join(fields) + "."
        ) from None
