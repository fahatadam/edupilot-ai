"""Provider-independent error categories for LLM adapter translation.

Adapters must translate vendor-specific exceptions (e.g., Google GenAI APIError
or OpenAI APIError) into these categories without leaking API keys, raw HTTP
headers, or private student prompts.
"""

from enum import StrEnum


class ProviderErrorCategory(StrEnum):
    """Normalized error categories independent of any specific LLM vendor."""

    INVALID_REQUEST = "invalid_request"
    UNSUPPORTED_CAPABILITY = "unsupported_capability"
    INVALID_CONFIGURATION = "invalid_configuration"
    AUTHENTICATION_FAILED = "authentication_failed"
    RATE_LIMITED = "rate_limited"
    TIMEOUT = "timeout"
    PROVIDER_FAILURE = "provider_failure"
    INVALID_RESPONSE = "invalid_response"


class ProviderError(Exception):
    """Base exception for sanitized provider-independent LLM errors."""

    def __init__(
        self,
        message: str,
        *,
        category: ProviderErrorCategory,
        provider_id: str | None = None,
        retryable: bool = False,
        status_code: int | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.category = category
        self.provider_id = provider_id
        self.retryable = retryable
        self.status_code = status_code


class InvalidGenerationRequestError(ProviderError):
    """Raised when a standardized request violates provider or model constraints."""

    def __init__(self, message: str, *, provider_id: str | None = None) -> None:
        super().__init__(
            message,
            category=ProviderErrorCategory.INVALID_REQUEST,
            provider_id=provider_id,
            retryable=False,
            status_code=400,
        )


class UnsupportedCapabilityError(ProviderError):
    """Raised when a caller requests a capability the provider/model does not support."""

    def __init__(self, message: str, *, provider_id: str | None = None) -> None:
        super().__init__(
            message,
            category=ProviderErrorCategory.UNSUPPORTED_CAPABILITY,
            provider_id=provider_id,
            retryable=False,
            status_code=400,
        )


class InvalidModelConfigurationError(ProviderError):
    """Raised when provider credentials, model ID, or generation settings are invalid."""

    def __init__(self, message: str, *, provider_id: str | None = None) -> None:
        super().__init__(
            message,
            category=ProviderErrorCategory.INVALID_CONFIGURATION,
            provider_id=provider_id,
            retryable=False,
            status_code=503,
        )


class ProviderAuthenticationError(ProviderError):
    """Raised when upstream provider credentials are rejected (never echoes the key)."""

    def __init__(self, message: str, *, provider_id: str | None = None) -> None:
        super().__init__(
            message,
            category=ProviderErrorCategory.AUTHENTICATION_FAILED,
            provider_id=provider_id,
            retryable=False,
            status_code=502,
        )


class ProviderRateLimitError(ProviderError):
    """Raised when an upstream provider enforces rate or quota limits."""

    def __init__(self, message: str, *, provider_id: str | None = None) -> None:
        super().__init__(
            message,
            category=ProviderErrorCategory.RATE_LIMITED,
            provider_id=provider_id,
            retryable=True,
            status_code=502,
        )


class ProviderTimeoutError(ProviderError):
    """Raised when an upstream provider call exceeds the configured timeout."""

    def __init__(self, message: str, *, provider_id: str | None = None) -> None:
        super().__init__(
            message,
            category=ProviderErrorCategory.TIMEOUT,
            provider_id=provider_id,
            retryable=True,
            status_code=504,
        )


class ProviderExecutionError(ProviderError):
    """Raised for sanitized upstream provider runtime or transport failures."""

    def __init__(
        self,
        message: str,
        *,
        provider_id: str | None = None,
        retryable: bool = True,
    ) -> None:
        super().__init__(
            message,
            category=ProviderErrorCategory.PROVIDER_FAILURE,
            provider_id=provider_id,
            retryable=retryable,
            status_code=502,
        )


class InvalidProviderResponseError(ProviderError):
    """Raised when an adapter receives an empty, malformed, or schema-invalid response."""

    def __init__(self, message: str, *, provider_id: str | None = None) -> None:
        super().__init__(
            message,
            category=ProviderErrorCategory.INVALID_RESPONSE,
            provider_id=provider_id,
            retryable=False,
            status_code=502,
        )
