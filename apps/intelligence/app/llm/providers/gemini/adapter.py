"""Asynchronous Google Gemini adapter implementing the Task 02 LLMProvider Protocol."""

from __future__ import annotations

from collections.abc import AsyncIterator, Awaitable, Callable
from typing import Any

from app.core.config import Settings
from app.llm.capabilities import ProviderCapabilities
from app.llm.contracts import (
    FinishReason,
    GenerationRequest,
    GenerationResponse,
    ModelMetadata,
    StreamEvent,
    StreamEventType,
    StructuredOutputResponse,
    StructuredOutputSpec,
    TokenUsage,
    merge_cumulative_usage,
)
from app.llm.exceptions import InvalidGenerationRequestError, ProviderError
from app.llm.providers.gemini.capabilities import (
    GEMINI_PROVIDER_CAPABILITIES,
    GEMINI_PROVIDER_ID,
    get_gemini_model_metadata,
)
from app.llm.providers.gemini.client import (
    GeminiClientConfig,
    close_gemini_async_client,
    create_gemini_client,
    validate_gemini_settings,
)
from app.llm.providers.gemini.mapping import (
    _extract_first_finish_reason,
    build_contents,
    build_generation_config,
    chunk_to_stream_events,
    map_usage_metadata,
    normalize_generation_response,
    normalize_structured_response,
    translate_gemini_error,
)


class GeminiProvider:
    """Google Gemini implementation of the vendor-independent LLMProvider interface.

    Supports both injected SDK clients (for testing or lifespan-managed pooling in Task 04)
    and per-call client lifecycle when no shared client is supplied.
    """

    def __init__(
        self,
        config: GeminiClientConfig,
        *,
        client: Any | None = None,
    ) -> None:
        self._config = config
        self._injected_client = client

    @classmethod
    def from_settings(
        cls,
        settings: Settings,
        *,
        client: Any | None = None,
    ) -> GeminiProvider:
        """Construct a validated GeminiProvider from centralized Pydantic Settings."""
        config = validate_gemini_settings(settings)
        return cls(config, client=client)

    @property
    def provider_id(self) -> str:
        return GEMINI_PROVIDER_ID

    @property
    def capabilities(self) -> ProviderCapabilities:
        return GEMINI_PROVIDER_CAPABILITIES

    def get_model_metadata(self, model: str | None = None) -> ModelMetadata:
        active_model = self._resolve_model(model)
        return get_gemini_model_metadata(active_model)

    def _resolve_model(self, override: str | None) -> str:
        candidate = (override or self._config.default_model).strip()
        if not candidate:
            raise InvalidGenerationRequestError(
                "A non-empty Gemini model identifier is required.",
                provider_id=GEMINI_PROVIDER_ID,
            )
        return candidate

    def _acquire_client(self) -> tuple[Any, bool]:
        if self._injected_client is not None:
            return self._injected_client, False
        return create_gemini_client(self._config), True

    async def generate(self, request: GenerationRequest) -> GenerationResponse:
        model = self._resolve_model(request.model)
        contents = build_contents(request)
        config = build_generation_config(
            request,
            default_temperature=self._config.default_temperature,
            default_max_output_tokens=self._config.default_max_output_tokens,
        )
        client, owns_client = self._acquire_client()
        try:
            response = await client.aio.models.generate_content(
                model=model,
                contents=contents,
                config=config,
            )
            return normalize_generation_response(
                response,
                model=model,
                request_id=request.request_id,
            )
        except Exception as error:
            raise translate_gemini_error(error) from error
        finally:
            if owns_client:
                await close_gemini_async_client(client)

    async def generate_structured(
        self, request: GenerationRequest, output_spec: StructuredOutputSpec
    ) -> StructuredOutputResponse:
        model = self._resolve_model(request.model)
        contents = build_contents(request)
        config = build_generation_config(
            request,
            default_temperature=self._config.default_temperature,
            default_max_output_tokens=self._config.default_max_output_tokens,
            structured_spec=output_spec,
        )
        client, owns_client = self._acquire_client()
        try:
            response = await client.aio.models.generate_content(
                model=model,
                contents=contents,
                config=config,
            )
            return normalize_structured_response(
                response,
                model=model,
                output_spec=output_spec,
                request_id=request.request_id,
            )
        except Exception as error:
            raise translate_gemini_error(error) from error
        finally:
            if owns_client:
                await close_gemini_async_client(client)

    async def stream(self, request: GenerationRequest) -> AsyncIterator[StreamEvent]:
        model = self._resolve_model(request.model)
        contents = build_contents(request)
        config = build_generation_config(
            request,
            default_temperature=self._config.default_temperature,
            default_max_output_tokens=self._config.default_max_output_tokens,
        )
        client, owns_client = self._acquire_client()
        yield StreamEvent(
            event_type=StreamEventType.STARTED,
            provider=GEMINI_PROVIDER_ID,
            model=model,
            request_id=request.request_id,
        )
        last_finish = FinishReason.UNKNOWN
        last_usage: TokenUsage | None = None
        try:
            stream_iter = await client.aio.models.generate_content_stream(
                model=model,
                contents=contents,
                config=config,
            )
            async for chunk in stream_iter:
                chunk_finish = _extract_first_finish_reason(chunk)
                if chunk_finish is not FinishReason.UNKNOWN:
                    last_finish = chunk_finish
                chunk_usage = map_usage_metadata(getattr(chunk, "usage_metadata", None))
                if chunk_usage is not None:
                    last_usage = merge_cumulative_usage(last_usage, chunk_usage)
                for event in chunk_to_stream_events(
                    chunk,
                    model=model,
                    request_id=request.request_id,
                ):
                    yield event
            yield StreamEvent(
                event_type=StreamEventType.COMPLETED,
                provider=GEMINI_PROVIDER_ID,
                model=model,
                finish_reason=last_finish,
                usage=last_usage,
                request_id=request.request_id,
            )
        except Exception as error:  # noqa: BLE001 - emit sanitized ERROR stream events only.
            translated: ProviderError = translate_gemini_error(error)
            yield StreamEvent(
                event_type=StreamEventType.ERROR,
                provider=GEMINI_PROVIDER_ID,
                model=model,
                request_id=request.request_id,
                error_category=translated.category,
                error_message=translated.message,
                usage=last_usage,
            )
        finally:
            if owns_client:
                await close_gemini_async_client(client)


def create_managed_gemini_provider(
    settings: Settings,
    *,
    client: Any | None = None,
) -> tuple[GeminiProvider, Callable[[], Awaitable[None]]]:
    """Create a GeminiProvider sharing one SDK client across requests plus an async shutdown hook."""
    config = validate_gemini_settings(settings)
    shared_client = client if client is not None else create_gemini_client(config)
    provider = GeminiProvider(config, client=shared_client)

    async def _shutdown() -> None:
        await close_gemini_async_client(shared_client)

    return provider, _shutdown
