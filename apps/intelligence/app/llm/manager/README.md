# Centralized LLM Manager (`app/llm/manager`)

> **Status:** Implemented & Tested (Phase 2 – Task 04)
> **Scope:** Provider-independent registration, lifecycle management, configuration resolution, capability verification, and unified generation routing. Contains **zero** vendor SDK imports and **zero** concrete adapter imports.

---

## 1. Architecture & Responsibilities

```text
app/llm/
├── dependencies.py             # Settings-driven assembly (build_llm_manager) + FastAPI Depends(get_llm_manager)
└── manager/
    ├── __init__.py             # Public exports
    ├── lifecycle.py            # ProviderState, ProviderRegistration, adapter conformance validation
    ├── registry.py             # ProviderRegistry (unique IDs, eager/factory registration, startup/shutdown)
    ├── resolver.py             # ProviderModelResolver & ResolvedTarget (precedence + capability gating)
    └── llm_manager.py          # LLMManager (single entry point for generate, stream, generate_structured)
```

Application services, agents, and FastAPI endpoints consume **`LLMManager`** exclusively rather than instantiating `GeminiProvider` or importing `google.genai`.

---

## 2. Provider Registration & Lifecycle States

Each provider moves deterministically through four `ProviderState` values:

1. `REGISTERED` — Registered via `register_provider(...)` (eager instance) or `register_provider_factory(...)` (deferred factory) before initialization.
2. `READY` — Validated against the `@runtime_checkable` `LLMProvider` Protocol and initialized during `await manager.startup()`.
3. `FAILED` — Initialization raised a configuration or setup error. In non-strict lifespan mode (`await manager.startup(strict=False)`), FastAPI still boots for `/health` liveness while requests targeting the failed provider fail closed with `InvalidModelConfigurationError` (`503`).
4. `SHUTDOWN` — Managed SDK/transport resources were released during `await manager.shutdown()` (executed in reverse registration order).

---

## 3. Provider & Model Resolution Precedence

`ProviderModelResolver.resolve(provider_id=..., request_model=...)` resolves execution targets in strict order:

- **Provider selection:**
  1. Explicit `provider_id` passed to `manager.generate(...)` / `stream(...)` / `generate_structured(...)`.
  2. Manager `default_provider` (derived from `MODEL_PROVIDER` when not `"disabled"`).
  3. Otherwise raises `InvalidModelConfigurationError`.
- **Model selection:**
  1. Explicit `request.model` on `GenerationRequest`.
  2. Provider registration `default_model` (e.g., `GEMINI_MODEL` for `"gemini"`).
  3. Manager `default_model` (applied only when targeting `default_provider`, preventing cross-provider model leakage).
  4. Adapter default model (`adapter.get_model_metadata(None).model_id`).
  5. Otherwise raises `InvalidModelConfigurationError`.

Before invoking any adapter, the resolver also enforces `allowed_models` (when configured), rejects models whose `ModelMetadata.provider_id` mismatches the selected provider or whose status is `ModelStatus.UNAVAILABLE`, and verifies `request.config.max_output_tokens <= model_metadata.max_output_tokens`.

---

## 4. Pre-Invocation Capability Verification

`LLMManager` checks declared `ProviderCapabilities` (and model-level overrides) before delegating:

- `generate(...)` requires `TEXT_GENERATION == SUPPORTED`.
- `stream(...)` requires `STREAMING == SUPPORTED` and ensures underlying async iterators are closed via `aclose()` on completion, error, or cancellation.
- `generate_structured(...)` requires `STRUCTURED_OUTPUT == SUPPORTED` for `JSON_SCHEMA` (plus a non-empty `json_schema`) and `JSON_MODE` or `STRUCTURED_OUTPUT` for `JSON_OBJECT`.
- Optional request features (`system_instruction`, `history`, non-default `GenerationConfig`) are rejected with `UnsupportedCapabilityError` whenever the target provider or model declares `SYSTEM_INSTRUCTIONS`, `CONVERSATION_HISTORY`, or `GENERATION_PARAMETERS` as `UNSUPPORTED`.

---

## 5. Error Boundaries & Secret Protection

- Known `ProviderError` subclasses raised by adapters propagate unchanged with their `ProviderErrorCategory` and `retryable` metadata intact.
- Unexpected raw exceptions from any adapter are caught and wrapped into sanitized `ProviderExecutionError` messages (or a terminal `StreamEventType.ERROR` event if failure occurs mid-stream after `STARTED`), preventing raw SDK tracebacks, prompts, or API keys from leaking.

---

## 6. FastAPI Lifespan & Dependency Injection Usage

`app/core/lifecycle.py` builds and starts one shared `LLMManager` on FastAPI startup (`app.state.llm_manager`) and shuts down all managed clients (such as Gemini's shared `genai.Client`) on application exit:

```python
from typing import Annotated
from fastapi import APIRouter, Depends
from app.llm import GenerationRequest, LLMManager, get_llm_manager

router = APIRouter()


@router.post("/example")
async def generate_explanation(
    llm: Annotated[LLMManager, Depends(get_llm_manager)],
) -> dict[str, str]:
    response = await llm.generate(
        GenerationRequest(
            prompt="Explain binary search step by step.",
            system_instruction="Teach clearly for first-year computer science students.",
        )
    )
    return {"content": response.content, "provider": response.provider, "model": response.model}
```

---

## 7. Registering Additional Providers in Future Tasks

Adding a new provider (e.g., OpenAI or Anthropic) requires zero changes to `LLMManager` or consumer services:

1. Implement an adapter under `app/llm/providers/<vendor>/` satisfying `LLMProvider`.
2. Expose a managed factory `create_managed_<vendor>_provider(settings) -> tuple[LLMProvider, ShutdownHook]`.
3. Register the factory inside `build_llm_manager(settings)` in `app/llm/dependencies.py`.

---

## 8. Scope Boundaries (Subsequent Phase 2 Tasks)

`LLMManager` centralizes Task 11 usage observation for `generate`, `generate_structured`, and `stream` (including timing, outcomes, retry context, and streaming TTFT), but intentionally excludes public gateway request/response schema redesign (Task 05), prompt templates (Task 06), conversation memory (Task 07), SSE HTTP endpoints (Task 08), retry/circuit-breaker policies (Task 10), production usage persistence, and public gateway route cutover (Task 12). See [AI usage and cost monitoring](../../../../../docs/ai/usage-cost-monitoring.md).
