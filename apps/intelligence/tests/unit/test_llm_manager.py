"""Unit, provider-independence, and mocked Gemini tests for the Centralized LLM Manager."""

from __future__ import annotations

import ast
from collections.abc import AsyncIterator
from contextlib import aclosing
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest
from google.genai import types

from app.core.config import Settings
from app.llm import (
    CapabilitySupport,
    ChatMessage,
    GenerationConfig,
    GenerationRequest,
    GenerationResponse,
    InvalidGenerationRequestError,
    InvalidModelConfigurationError,
    LLMManager,
    MessageRole,
    ModelMetadata,
    ModelStatus,
    ProviderCapabilities,
    ProviderCapability,
    ProviderErrorCategory,
    ProviderExecutionError,
    ProviderRateLimitError,
    ProviderRegistry,
    ProviderState,
    StreamEvent,
    StreamEventType,
    StructuredOutputFormat,
    StructuredOutputSpec,
    UnsupportedCapabilityError,
)
from app.llm.providers.gemini import GEMINI_PROVIDER_ID, create_managed_gemini_provider
from tests.fixtures.mock_providers import FullFeatureMockProvider, TextOnlyMockProvider

MANAGER_PACKAGE_ROOT = Path(__file__).resolve().parents[2] / "app" / "llm" / "manager"
_FORBIDDEN_IMPORTS = {"google", "openai", "anthropic", "langchain", "langgraph"}
FAKE_KEY = "AIzaFakeOnlyForUnitTestingNotARealKey"


def test_manager_package_has_zero_vendor_or_concrete_provider_imports() -> None:
    """Ensure app/llm/manager depends strictly on abstractions, never on concrete adapters."""
    for py_file in MANAGER_PACKAGE_ROOT.rglob("*.py"):
        tree = ast.parse(py_file.read_text(encoding="utf-8"), filename=str(py_file))
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                for alias in node.names:
                    assert alias.name.split(".")[0] not in _FORBIDDEN_IMPORTS, py_file
                    assert not alias.name.startswith("app.llm.providers"), py_file
            elif isinstance(node, ast.ImportFrom) and node.module:
                assert node.module.split(".")[0] not in _FORBIDDEN_IMPORTS, py_file
                assert not node.module.startswith("app.llm.providers"), py_file


def test_manager_initialization_and_provider_registration() -> None:
    manager = LLMManager(default_provider="mock-full", default_model="mock-full-v2")
    assert manager.default_provider == "mock-full"
    assert manager.default_model == "mock-full-v2"
    assert manager.is_started is False
    assert manager.list_registered_providers() == ()
    assert manager.list_ready_providers() == ()

    reg = manager.register_provider(FullFeatureMockProvider())
    assert reg.provider_id == "mock-full"
    assert manager.is_provider_registered("mock-full") is True
    assert manager.is_provider_ready("mock-full") is False
    assert manager.get_provider_state("mock-full") is ProviderState.REGISTERED
    assert manager.list_registered_providers() == ("mock-full",)


def test_duplicate_and_invalid_provider_registrations_are_rejected() -> None:
    registry = ProviderRegistry()
    registry.register(FullFeatureMockProvider())

    # Duplicate ID
    with pytest.raises(InvalidModelConfigurationError, match="already registered"):
        registry.register(FullFeatureMockProvider())

    with pytest.raises(InvalidModelConfigurationError, match="already registered"):
        registry.register_factory("mock-full", FullFeatureMockProvider)

    # Invalid provider IDs
    for bad_id in ("", "   ", "InvalidUpper", "bad space", "../bad"):
        with pytest.raises(InvalidModelConfigurationError):
            registry.register_factory(bad_id, FullFeatureMockProvider)

    # Object not implementing LLMProvider
    class _NotAProvider:
        provider_id = "invalid-obj"

    with pytest.raises(InvalidModelConfigurationError, match="does not implement LLMProvider"):
        registry.register(_NotAProvider())

    # Mismatched explicit provider_id vs adapter.provider_id
    with pytest.raises(InvalidModelConfigurationError, match="does not match"):
        registry.register(FullFeatureMockProvider(), provider_id="other-id")

    # Non-callable required attribute
    class _BrokenCallableProvider(FullFeatureMockProvider):
        @property
        def provider_id(self) -> str:
            return "broken-callable"

        generate = "not-a-function"  # type: ignore[assignment]

    with pytest.raises(InvalidModelConfigurationError, match="non-callable"):
        registry.register(_BrokenCallableProvider())

    # Invalid capabilities type
    class _BrokenCapabilitiesProvider(FullFeatureMockProvider):
        @property
        def provider_id(self) -> str:
            return "broken-caps"

        @property
        def capabilities(self) -> ProviderCapabilities:
            return "invalid"  # type: ignore[return-value]

    with pytest.raises(InvalidModelConfigurationError, match="ProviderCapabilities"):
        registry.register(_BrokenCapabilitiesProvider())

    # Default model outside allowed_models
    with pytest.raises(InvalidModelConfigurationError, match="allowed_models"):
        registry.register(
            TextOnlyMockProvider(),
            default_model="model-a",
            allowed_models=["model-b"],
        )


def test_unknown_provider_lookup_raises_configuration_error() -> None:
    manager = LLMManager()
    assert manager.is_provider_registered("nonexistent") is False
    assert manager.is_provider_ready("nonexistent") is False
    with pytest.raises(InvalidModelConfigurationError, match="not registered"):
        manager.get_provider("nonexistent")
    with pytest.raises(InvalidModelConfigurationError, match="not registered"):
        manager.get_provider_state("nonexistent")


@pytest.mark.asyncio
async def test_lifecycle_startup_readiness_idempotency_and_shutdown_order() -> None:
    events: list[str] = []
    factory_calls = 0

    def _build_full() -> tuple[FullFeatureMockProvider, Any]:
        nonlocal factory_calls
        factory_calls += 1
        events.append("init:mock-full")

        async def _close_full() -> None:
            events.append("close:mock-full")

        return FullFeatureMockProvider(), _close_full

    manager = LLMManager(default_provider="mock-full")
    manager.register_provider_factory("mock-full", _build_full)
    manager.register_provider(
        TextOnlyMockProvider(),
        shutdown_hook=lambda: events.append("close:mock-text"),
    )

    # Fail closed before startup
    with pytest.raises(InvalidModelConfigurationError, match="not ready"):
        await manager.generate(GenerationRequest(prompt="Hello"))

    outcomes = await manager.startup()
    assert outcomes == {
        "mock-full": ProviderState.READY,
        "mock-text": ProviderState.READY,
    }
    assert manager.is_started is True
    assert manager.list_ready_providers() == ("mock-full", "mock-text")
    assert factory_calls == 1

    # Idempotent repeat startup must not recreate factory client
    await manager.startup()
    assert factory_calls == 1

    # Shutdown runs hooks in reverse registration order and is idempotent
    await manager.shutdown()
    assert manager.is_started is False
    assert manager.list_ready_providers() == ()
    assert manager.get_provider_state("mock-full") is ProviderState.SHUTDOWN
    assert manager.get_provider_state("mock-text") is ProviderState.SHUTDOWN
    assert events == ["init:mock-full", "close:mock-text", "close:mock-full"]

    await manager.shutdown()
    assert events == ["init:mock-full", "close:mock-text", "close:mock-full"]


@pytest.mark.asyncio
async def test_initialization_failure_modes_strict_and_non_strict() -> None:
    def _failing_factory() -> FullFeatureMockProvider:
        raise InvalidModelConfigurationError("Missing API key.", provider_id="broken")

    def _crashing_factory() -> FullFeatureMockProvider:
        raise RuntimeError(f"raw secret leak {FAKE_KEY}")

    # Non-strict mode isolates failure and keeps healthy providers operational
    manager = LLMManager(default_provider="mock-full")
    manager.register_provider_factory("broken", _failing_factory)
    manager.register_provider_factory("crashing", _crashing_factory)
    manager.register_provider(FullFeatureMockProvider())

    outcomes = await manager.startup(strict=False)
    assert outcomes["broken"] is ProviderState.FAILED
    assert outcomes["crashing"] is ProviderState.FAILED
    assert outcomes["mock-full"] is ProviderState.READY

    ok_res = await manager.generate(GenerationRequest(prompt="Still works"))
    assert ok_res.provider == "mock-full"

    with pytest.raises(InvalidModelConfigurationError) as exc_info:
        await manager.generate(GenerationRequest(prompt="Fail"), provider_id="crashing")
    assert FAKE_KEY not in exc_info.value.message

    # Strict mode raises immediately on startup failure
    strict_manager = LLMManager()
    strict_manager.register_provider_factory("broken", _failing_factory)
    with pytest.raises(InvalidModelConfigurationError, match="Missing API key"):
        await strict_manager.startup(strict=True)


@pytest.mark.asyncio
async def test_provider_and_model_resolution_precedence() -> None:
    manager = LLMManager(default_provider="mock-full", default_model="manager-default-v1")
    manager.register_provider(FullFeatureMockProvider(default_model="adapter-default-v1"))
    manager.register_provider(
        TextOnlyMockProvider(default_model="text-adapter-v1"),
        default_model="text-registered-v2",
    )
    await manager.startup()

    # 1. Manager default provider + manager default model (when registration has no default_model)
    r1 = await manager.generate(GenerationRequest(prompt="Q1"))
    assert r1.provider == "mock-full"
    assert r1.model == "manager-default-v1"

    # 2. Explicit request.model overrides defaults
    r2 = await manager.generate(GenerationRequest(prompt="Q2", model="explicit-v9"))
    assert r2.provider == "mock-full"
    assert r2.model == "explicit-v9"

    # 3. Explicit provider_id uses that provider's registered default_model (no cross-provider leak)
    r3 = await manager.generate(GenerationRequest(prompt="Q3"), provider_id="mock-text")
    assert r3.provider == "mock-text"
    assert r3.model == "text-registered-v2"

    # 4. Manager without default_provider requires explicit provider_id
    no_default = LLMManager()
    no_default.register_provider(FullFeatureMockProvider())
    await no_default.startup()
    with pytest.raises(InvalidModelConfigurationError, match="no default provider"):
        await no_default.generate(GenerationRequest(prompt="Q4"))


@pytest.mark.asyncio
async def test_invalid_provider_model_combinations_and_token_limits() -> None:
    class _RestrictedProvider(FullFeatureMockProvider):
        def get_model_metadata(self, model: str | None = None) -> ModelMetadata:
            chosen = model or "allowed-small"
            if chosen == "retired-model":
                return ModelMetadata(
                    model_id=chosen,
                    provider_id=self.provider_id,
                    display_name="Retired",
                    status=ModelStatus.UNAVAILABLE,
                )
            if chosen == "foreign-model":
                return ModelMetadata(
                    model_id=chosen,
                    provider_id="another-vendor",
                    display_name="Foreign",
                    status=ModelStatus.AVAILABLE,
                )
            return ModelMetadata(
                model_id=chosen,
                provider_id=self.provider_id,
                display_name="Small",
                max_output_tokens=256,
                capabilities=self.capabilities,
                status=ModelStatus.AVAILABLE,
            )

    manager = LLMManager(default_provider="mock-full")
    manager.register_provider(
        _RestrictedProvider(),
        default_model="allowed-small",
        allowed_models=["allowed-small", "retired-model", "foreign-model"],
    )
    await manager.startup()

    # Disallowed model rejected before invocation
    with pytest.raises(InvalidGenerationRequestError, match="not permitted"):
        await manager.generate(GenerationRequest(prompt="Hi", model="gpt-4o"))

    # Unavailable model status rejected
    with pytest.raises(InvalidGenerationRequestError, match="unavailable"):
        await manager.generate(GenerationRequest(prompt="Hi", model="retired-model"))

    # Foreign provider metadata mismatch rejected
    with pytest.raises(InvalidGenerationRequestError, match="belongs to provider"):
        await manager.generate(GenerationRequest(prompt="Hi", model="foreign-model"))

    # max_output_tokens exceeding model limit rejected
    with pytest.raises(InvalidGenerationRequestError, match="max_output_tokens"):
        await manager.generate(
            GenerationRequest(
                prompt="Hi",
                config=GenerationConfig(max_output_tokens=512),
            )
        )


@pytest.mark.asyncio
async def test_unified_generation_delegation_and_capability_enforcement() -> None:
    class _BareTextProvider(TextOnlyMockProvider):
        def __init__(self) -> None:
            super().__init__()
            self._capabilities = ProviderCapabilities(
                features={
                    ProviderCapability.TEXT_GENERATION: CapabilitySupport.SUPPORTED,
                    ProviderCapability.STREAMING: CapabilitySupport.UNSUPPORTED,
                    ProviderCapability.STRUCTURED_OUTPUT: CapabilitySupport.UNSUPPORTED,
                    ProviderCapability.JSON_MODE: CapabilitySupport.UNSUPPORTED,
                    ProviderCapability.SYSTEM_INSTRUCTIONS: CapabilitySupport.UNSUPPORTED,
                    ProviderCapability.CONVERSATION_HISTORY: CapabilitySupport.UNSUPPORTED,
                    ProviderCapability.GENERATION_PARAMETERS: CapabilitySupport.UNSUPPORTED,
                }
            )

        @property
        def provider_id(self) -> str:
            return "bare-text"

    manager = LLMManager(default_provider="mock-full")
    manager.register_provider(FullFeatureMockProvider())
    manager.register_provider(_BareTextProvider())
    await manager.startup()

    # Stream delegation + early cancellation cleanup
    closed_streams = 0

    class _ClosableStreamProvider(FullFeatureMockProvider):
        @property
        def provider_id(self) -> str:
            return "closable-stream"

        async def stream(self, request: GenerationRequest) -> AsyncIterator[StreamEvent]:
            nonlocal closed_streams
            try:
                async for item in super().stream(request):
                    yield item
            finally:
                closed_streams += 1

    manager.register_provider(_ClosableStreamProvider())
    await manager.initialize_provider("closable-stream")

    events = [
        ev
        async for ev in manager.stream(
            GenerationRequest(prompt="Stream test"),
            provider_id="closable-stream",
        )
    ]
    assert [e.event_type for e in events] == [
        StreamEventType.STARTED,
        StreamEventType.TEXT_DELTA,
        StreamEventType.TEXT_DELTA,
        StreamEventType.COMPLETED,
    ]
    assert closed_streams == 1

    # Early consumer cancellation via aclosing() closes underlying async generator cleanly
    async with aclosing(
        manager.stream(
            GenerationRequest(prompt="Cancel me"),
            provider_id="closable-stream",
        )
    ) as active_stream:
        async for ev in active_stream:
            if ev.event_type is StreamEventType.STARTED:
                break
    assert closed_streams == 2

    # Structured output delegation and missing schema check
    schema_spec = StructuredOutputSpec(
        output_format=StructuredOutputFormat.JSON_SCHEMA,
        schema_name="ConceptCard",
        json_schema={"type": "object", "properties": {"summary": {"type": "string"}}},
    )
    structured = await manager.generate_structured(
        GenerationRequest(prompt="Binary search"),
        schema_spec,
    )
    assert structured.parsed == {"summary": "Binary search", "schema": "ConceptCard"}

    with pytest.raises(InvalidGenerationRequestError, match="json_schema is required"):
        await manager.generate_structured(
            GenerationRequest(prompt="Missing schema"),
            StructuredOutputSpec(output_format=StructuredOutputFormat.JSON_SCHEMA),
        )

    # Capability gating rejects unsupported operations before adapter invocation
    with pytest.raises(UnsupportedCapabilityError):
        async for _ in manager.stream(
            GenerationRequest(prompt="No stream"), provider_id="bare-text"
        ):
            pass

    with pytest.raises(UnsupportedCapabilityError):
        await manager.generate_structured(
            GenerationRequest(prompt="No JSON"),
            StructuredOutputSpec(output_format=StructuredOutputFormat.JSON_OBJECT),
            provider_id="bare-text",
        )

    with pytest.raises(UnsupportedCapabilityError, match="System instructions"):
        await manager.generate(
            GenerationRequest(prompt="Hi", system_instruction="Be brief"),
            provider_id="bare-text",
        )

    with pytest.raises(UnsupportedCapabilityError, match="Conversation history"):
        await manager.generate(
            GenerationRequest(
                prompt="Hi",
                history=(ChatMessage(role=MessageRole.USER, content="Prev"),),
            ),
            provider_id="bare-text",
        )

    with pytest.raises(UnsupportedCapabilityError, match="Custom generation parameters"):
        await manager.generate(
            GenerationRequest(prompt="Hi", config=GenerationConfig(temperature=0.2)),
            provider_id="bare-text",
        )


@pytest.mark.asyncio
async def test_unexpected_adapter_exceptions_are_sanitized() -> None:
    class _ExplodingProvider(FullFeatureMockProvider):
        def __init__(self, *, fail_after_stream_start: bool = False) -> None:
            super().__init__()
            self._fail_after_start = fail_after_stream_start

        @property
        def provider_id(self) -> str:
            return "exploding-after" if self._fail_after_start else "exploding"

        async def generate(self, request: GenerationRequest) -> GenerationResponse:
            if request.prompt == "rate-limit":
                raise ProviderRateLimitError("Quota exceeded.", provider_id=self.provider_id)
            raise RuntimeError(f"SDK crash with key={FAKE_KEY}")

        async def generate_structured(
            self, request: GenerationRequest, output_spec: StructuredOutputSpec
        ) -> Any:
            raise ValueError(f"internal parse secret={FAKE_KEY}")

        async def stream(self, request: GenerationRequest) -> AsyncIterator[StreamEvent]:
            if self._fail_after_start:
                yield StreamEvent(
                    event_type=StreamEventType.STARTED,
                    provider=self.provider_id,
                    model="mock-full-v1",
                )
            raise RuntimeError(f"socket leak {FAKE_KEY}")

    manager = LLMManager(default_provider="exploding")
    manager.register_provider(_ExplodingProvider(fail_after_stream_start=False))
    manager.register_provider(_ExplodingProvider(fail_after_stream_start=True))
    await manager.startup()

    # Standardized ProviderError passes through unchanged
    with pytest.raises(ProviderRateLimitError):
        await manager.generate(GenerationRequest(prompt="rate-limit"))

    # Unexpected exception wrapped into sanitized ProviderExecutionError
    with pytest.raises(ProviderExecutionError) as gen_err:
        await manager.generate(GenerationRequest(prompt="boom"))
    assert FAKE_KEY not in gen_err.value.message

    with pytest.raises(ProviderExecutionError) as struct_err:
        await manager.generate_structured(
            GenerationRequest(prompt="boom"),
            StructuredOutputSpec(output_format=StructuredOutputFormat.JSON_OBJECT),
        )
    assert FAKE_KEY not in struct_err.value.message

    with pytest.raises(ProviderExecutionError) as pre_stream_err:
        async for _ in manager.stream(GenerationRequest(prompt="boom")):
            pass
    assert FAKE_KEY not in pre_stream_err.value.message

    stream_events = [
        ev
        async for ev in manager.stream(
            GenerationRequest(prompt="boom"),
            provider_id="exploding-after",
        )
    ]
    assert [e.event_type for e in stream_events] == [
        StreamEventType.STARTED,
        StreamEventType.ERROR,
    ]
    assert stream_events[-1].error_category is ProviderErrorCategory.PROVIDER_FAILURE
    assert FAKE_KEY not in (stream_events[-1].error_message or "")


@pytest.mark.asyncio
async def test_provider_independence_interchangeable_consumers() -> None:
    """Demonstrate one application consumer switching providers with zero code changes."""

    async def ask_tutor(
        llm: LLMManager,
        question: str,
        *,
        provider_id: str | None = None,
    ) -> GenerationResponse:
        return await llm.generate(
            GenerationRequest(
                prompt=question,
                system_instruction="Explain clearly for first-year students.",
            ),
            provider_id=provider_id,
        )

    manager = LLMManager(default_provider="mock-full")
    manager.register_provider(FullFeatureMockProvider())
    manager.register_provider(TextOnlyMockProvider())
    await manager.startup()

    first = await ask_tutor(manager, "What is Big-O notation?")
    second = await ask_tutor(manager, "What is Big-O notation?", provider_id="mock-text")

    assert first.provider == "mock-full"
    assert "What is Big-O notation?" in first.content
    assert second.provider == "mock-text"
    assert "What is Big-O notation?" in second.content


@pytest.mark.asyncio
async def test_gemini_integration_through_llm_manager_shares_and_closes_client() -> None:
    """Verify GeminiProvider operates end-to-end via LLMManager using a single shared client."""
    close_calls = 0
    captured_models: list[str] = []

    class _FakeAsyncModels:
        async def generate_content(self, *, model: str, contents: Any, config: Any) -> Any:
            captured_models.append(model)
            is_json = getattr(config, "response_mime_type", None) == "application/json"
            text = '{"topic": "recursion"}' if is_json else "Recursion solves smaller subproblems."
            return SimpleNamespace(
                text=text,
                candidates=[SimpleNamespace(finish_reason=types.FinishReason.STOP)],
                usage_metadata=SimpleNamespace(
                    prompt_token_count=14,
                    candidates_token_count=7,
                    total_token_count=21,
                    cached_content_token_count=None,
                    thoughts_token_count=0,
                ),
                model_version=model,
                prompt_feedback=None,
            )

        async def generate_content_stream(
            self, *, model: str, contents: Any, config: Any
        ) -> AsyncIterator[Any]:
            captured_models.append(model)

            async def _gen() -> AsyncIterator[Any]:
                yield SimpleNamespace(
                    text="Base case ",
                    candidates=[SimpleNamespace(finish_reason=None)],
                    usage_metadata=None,
                    prompt_feedback=None,
                )
                yield SimpleNamespace(
                    text="and recursive step.",
                    candidates=[SimpleNamespace(finish_reason=types.FinishReason.STOP)],
                    usage_metadata=SimpleNamespace(
                        prompt_token_count=10,
                        candidates_token_count=6,
                        total_token_count=16,
                        cached_content_token_count=None,
                        thoughts_token_count=None,
                    ),
                    prompt_feedback=None,
                )

            return _gen()

    class _FakeAio:
        def __init__(self) -> None:
            self.models = _FakeAsyncModels()

        async def aclose(self) -> None:
            nonlocal close_calls
            close_calls += 1

    fake_client = SimpleNamespace(aio=_FakeAio())
    settings = Settings(
        _env_file=None,
        app_env="test",
        model_provider="gemini",
        gemini_api_key=FAKE_KEY,
        gemini_model="gemini-3.5-flash-lite",
    )

    manager = LLMManager(default_provider=GEMINI_PROVIDER_ID, default_model="gemini-3.5-flash-lite")
    manager.register_provider_factory(
        GEMINI_PROVIDER_ID,
        lambda: create_managed_gemini_provider(settings, client=fake_client),
        default_model="gemini-3.5-flash-lite",
    )
    await manager.startup()

    assert manager.is_provider_ready(GEMINI_PROVIDER_ID) is True
    meta = manager.get_model_metadata()
    assert meta.model_id == "gemini-3.5-flash-lite"
    assert manager.get_provider_capabilities().supports(ProviderCapability.STREAMING) is True

    # 1. Text generation
    text_res = await manager.generate(GenerationRequest(prompt="Explain recursion"))
    assert text_res.provider == GEMINI_PROVIDER_ID
    assert text_res.model == "gemini-3.5-flash-lite"
    assert text_res.content == "Recursion solves smaller subproblems."
    assert close_calls == 0

    # 2. Streaming generation with per-request model override
    chunks = [
        ev
        async for ev in manager.stream(
            GenerationRequest(prompt="Stream recursion", model="gemini-3.5-flash")
        )
    ]
    assert "".join(ev.delta or "" for ev in chunks) == "Base case and recursive step."
    assert chunks[-1].event_type is StreamEventType.COMPLETED
    assert close_calls == 0

    # 3. Structured generation
    struct_res = await manager.generate_structured(
        GenerationRequest(prompt="Return topic JSON"),
        StructuredOutputSpec(output_format=StructuredOutputFormat.JSON_OBJECT),
    )
    assert struct_res.parsed == {"topic": "recursion"}
    assert captured_models == [
        "gemini-3.5-flash-lite",
        "gemini-3.5-flash",
        "gemini-3.5-flash-lite",
    ]
    assert close_calls == 0

    # 4. Shared client closed once on manager shutdown
    await manager.shutdown()
    assert close_calls == 1
    assert manager.is_provider_ready(GEMINI_PROVIDER_ID) is False
