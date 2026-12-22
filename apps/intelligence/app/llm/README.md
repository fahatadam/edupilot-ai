# LLM Provider Abstraction Layer (`app/llm`)

> **Status:** Implemented & Tested (Tasks 02–09)
> **Scope:** Provider-independent interfaces, unified Pydantic v2 request/response contracts, capabilities, metadata, error categories, and centralized `LLMManager` gateway (consumed by `app/prompts`, `app/conversation`, `app/streaming`, `app/tools`, and `app/structured_output`). Shared modules contain **zero** vendor SDK imports.

---

## 1. Architecture Overview

```text
app/llm/
├── __init__.py                        # Public re-exports
├── interfaces/provider.py             # LLMProvider (@runtime_checkable Protocol)
├── contracts/                         # Unified Pydantic v2 schemas (see contracts/README.md)
│   ├── common.py                      # CONTRACT_SCHEMA_VERSION, ID regexes, JSON-safety & secret-key guards
│   ├── enums.py                       # MessageRole, FinishReason, ResponseFormatType, StructuredValidationStatus, ...
│   ├── messages.py                    # LLMMessage, ChatMessage, conversation sequence validation
│   ├── configuration.py               # GenerationConfig (tuning bounds + explicit field tracking)
│   ├── generation.py                  # GenerationRequest
│   ├── responses.py                   # GenerationResponse
│   ├── usage.py                       # TokenUsage (prompt/completion/total/cached/reasoning invariants)
│   ├── metadata.py                    # ResponseMetadata
│   ├── structured_output.py           # StructuredOutputSpec, StructuredOutputResponse, JSON Schema validators
│   ├── streaming.py                   # StreamEventType, StreamEvent
│   └── model.py                       # ModelStatus, ModelMetadata
├── capabilities/definitions.py        # ProviderCapability, CapabilitySupport, ProviderCapabilities
├── exceptions/provider.py             # ProviderErrorCategory & sanitized ProviderError hierarchy
├── dependencies.py                    # build_llm_manager(Settings) + FastAPI get_llm_manager
├── manager/                           # Centralized LLMManager, ProviderRegistry, ProviderModelResolver, lifecycle
└── providers/gemini/                  # Google Gemini LLMProvider adapter (Task 03)
```

---

## 2. Design Decision: `typing.Protocol` vs. `abc.ABC`

Selected **`@runtime_checkable class LLMProvider(Protocol)`** over `abc.ABC` because:

1. Matches the repository's existing `app/providers/base.py` convention (`ModelProvider` Protocol).
2. Avoids forced inheritance hierarchies and accidental shared mutable state across unrelated vendors (Gemini, OpenAI, local models, test doubles).
3. Enforces full static verification under strict `mypy`, while `@runtime_checkable` allows runtime conformance checks (`isinstance(adapter, LLMProvider)`).
4. Keeps adapters decoupled and easy to mock without stubbing abstract base helpers.

---

## 3. Contract Summary

- **Text Generation:** `async def generate(request: GenerationRequest) -> GenerationResponse`
  - Separates `system_instruction` from `history` (`user`/`assistant` only — `system` role forbidden inside history) and `prompt`.
  - Translates vendor finishes into `FinishReason` and token counts into optional `TokenUsage`.
- **Streaming:** `def stream(request: GenerationRequest) -> AsyncIterator[StreamEvent]`
  - Emits normalized lifecycle events: `STARTED`, `TEXT_DELTA`, `COMPLETED`, `ERROR`.
  - Adapters must clean up underlying streams on cancellation (`GeneratorExit` / `CancelledError`).
- **Structured Output:** `async def generate_structured(request, output_spec) -> StructuredOutputResponse`
  - Explicitly supports `JSON_OBJECT` and `JSON_SCHEMA`. Unsupported providers raise `UnsupportedCapabilityError`.
- **Capabilities:** Tri-state `CapabilitySupport` (`SUPPORTED`, `UNSUPPORTED`, `UNKNOWN`). Omitted capabilities default to **`UNKNOWN`**, never assumed supported.
- **Model Metadata:** `ModelMetadata` carries `model_id`, `provider_id`, `display_name`, optional `context_window_tokens` / `max_output_tokens`, `capabilities`, `status`, and extensible `metadata`.
- **Error Boundaries:** `ProviderError` subclasses map vendor failures into 8 normalized `ProviderErrorCategory` values with explicit `retryable` flags and sanitized messages (never leaking keys or prompts).

---

## 4. Minimal Usage Example (Consumer Code)

```python
from app.llm import GenerationConfig, GenerationRequest, LLMProvider


async def explain(provider: LLMProvider, question: str) -> str:
    response = await provider.generate(
        GenerationRequest(
            prompt=question,
            system_instruction="Explain clearly for university students.",
            config=GenerationConfig(temperature=0.4, max_output_tokens=1024),
        )
    )
    return response.content
```

---

## 5. Error Translation Guide for Future Adapters

| Upstream Failure                           | Translated `app/llm` Exception   | Retryable? |
| :----------------------------------------- | :------------------------------- | :--------: |
| Invalid input / prompt limit exceeded      | `InvalidGenerationRequestError`  |     No     |
| Requested feature unsupported by model     | `UnsupportedCapabilityError`     |     No     |
| Missing/placeholder API key or model ID    | `InvalidModelConfigurationError` |     No     |
| Upstream `401`/`403` auth rejection        | `ProviderAuthenticationError`    |     No     |
| Upstream `429` quota / rate limit          | `ProviderRateLimitError`         |    Yes     |
| Request / read timeout                     | `ProviderTimeoutError`           |    Yes     |
| Upstream `5xx` / transport error           | `ProviderExecutionError`         |    Yes     |
| Empty, malformed, or schema-invalid output | `InvalidProviderResponseError`   |     No     |

---

## 6. How Subsequent Tasks Consume This Layer

- **Phase 1 compatibility:** Existing `app/providers/` (`ModelProvider`, `OpenAIProvider`, `AgentOrchestrator`, `IntelligenceService`) and `app/core/exceptions.py` remain completely intact.
- **Task 03 (Google Gemini Provider Adapter):** Implemented `GeminiProvider` under `app/llm/providers/gemini/` conforming to `LLMProvider` using `google-genai` (`client.aio`), plus `create_managed_gemini_provider` for shared lifespan pooling.
- **Task 04 (Centralized LLM Manager):** Implemented `LLMManager`, `ProviderRegistry`, `ProviderModelResolver`, and FastAPI lifespan DI (`get_llm_manager`) under `app/llm/manager/` and `app/llm/dependencies.py` (see [manager/README.md](manager/README.md)).
- **Task 05 (Unified Request and Response Schemas):** Expanded and hardened `app/llm/contracts/` into a modular, JSON-safe, secret-guarded Pydantic v2 contract system with cross-provider interoperability tests and JSON examples (see [contracts/README.md](contracts/README.md)).
- **Task 06 (Prompt and System Instruction Management):** Implemented centralized versioned `PromptManager`, `PromptRegistry`, `PromptTemplate`, variable validators, and safe single-pass `PromptRenderer` under `app/prompts/`, constructing Task 05 `GenerationRequest` payloads and delegating execution through `LLMManager` (see [../prompts/README.md](../prompts/README.md)).
- **Task 07 (Conversation History and Context Management):** Implemented `ConversationManager`, `MessageValidator`, `HistoryProcessor`, `TokenCounter`, `BudgetManager`, truncation strategies, and `ConversationSummary` contracts under `app/conversation/`, integrating `PromptManager` and `LLMManager` while preserving NestJS conversation ownership (see [../conversation/README.md](../conversation/README.md)).
- **Task 08 (Streaming AI Response Infrastructure):** Implemented `StreamingManager`, `StreamLifecycleController`, `SseEventSerializer`, `POST /v1/agents/stream`, and NestJS SSE incremental consumer/proxy (`apps/backend/src/integrations/ai-engine/streaming.ts` & `ai.controller.ts`), routing all streams through `LLMManager.stream()` with cancellation propagation (see [../streaming/README.md](../streaming/README.md)).
- **Task 09 (Tool Calling & Structured Output Support):** Extended `GenerationRequest` / `GenerationResponse` / `StreamEvent` and `GeminiProvider` with provider-independent `ToolDeclaration` & `ToolCallRequest` support, and implemented `app/tools/` (controlled `ToolRegistry`, schema validator, independent authorization/approval policy, idempotent executor, bounded `ToolManager`) plus `app/structured_output/` (reusable schema registry and local JSON Schema validation). See [../tools/README.md](../tools/README.md) and [../structured_output/README.md](../structured_output/README.md).
- **Task 11 (Token Usage, Cost, and Model Monitoring):** Added normalized `TokenUsage` extraction and cumulative streaming merge, Gemini/OpenAI usage mapping, centralized `ObservabilityManager`/`UsageTracker`, configurable pricing and Decimal cost estimates, in-process metrics, and privacy-safe structured usage logging while keeping all model calls on `LLMManager`. See [../../../../docs/ai/usage-cost-monitoring.md](../../../../docs/ai/usage-cost-monitoring.md).
- **Task 08 / 09 / 10:** Streaming FastAPI endpoints, structured-output validation/tool execution, and retries/circuit-breakers build directly on `StreamEvent`, `StructuredOutputSpec`, and `ProviderError.retryable`.
