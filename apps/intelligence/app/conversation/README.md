# Conversation History and Context Management (`app/conversation`)

> **Status:** Implemented & Tested (Phase 2 – Task 07)
> **Scope:** Provider-independent conversation message validation, deterministic chronological ordering, token-budget calculation, configurable history truncation, derived summary contracts, and integration with `PromptManager` (Task 06), unified contracts (Task 05), and `LLMManager` (Task 04). Contains **zero** vendor SDK imports and performs **zero** independent student authorization or database access.

---

## 1. Ownership & Security Boundary (NestJS vs. FastAPI)

| Layer                                                            | Authoritative Responsibilities                                                                                                                                                                                                                                                                     |
| :--------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Next.js Frontend**                                             | Displays conversations and submits student prompts strictly to NestJS.                                                                                                                                                                                                                             |
| **NestJS Backend (`apps/backend/src/modules/ai/ai.service.ts`)** | Verifies student identity, enforces conversation ownership (`id` + `student_id` + `agent`), persists `ai_conversations` / `ai_messages` ordered by `sequence`, and calls FastAPI over the authenticated internal boundary (`AI_ENGINE_SHARED_SECRET`).                                             |
| **FastAPI Intelligence Service (`app/conversation`)**            | Validates internal message structure, enforces single-conversation isolation, blocks unauthorized `system`-role turns, computes model-aware token budgets, applies deterministic truncation, attaches trusted `system_instruction` from `PromptManager`, and delegates generation to `LLMManager`. |

FastAPI holds zero Supabase/PostgreSQL credentials and does **not** introduce a second conversation database or duplicate NestJS authorization.

---

## 2. Package Architecture & Data Flow

```text
Authorized NestJS Request
  │
  ├─▶ PromptManager (Task 06) ────────▶ Trusted system_instruction + rendered user_prompt
  │
  └─▶ ConversationManager
        ├── MessageValidator ─────────▶ Role separation, conversation_id isolation, unique IDs/sequences
        ├── HistoryProcessor ─────────▶ Deterministic ordering (sequence → created_at → input order)
        ├── BudgetManager ────────────▶ Model-aware input/history token budget via TokenCounter
        ├── TruncationStrategy ───────▶ SlidingWindow / RecentExchangePriority / SummaryAndRecent
        └── ContextBuilder ───────────▶ Task 05 GenerationRequest + non-sensitive ContextPreparationMetadata
              │
              ▼
        LLMManager (Task 04) ─────────▶ Provider Adapter (Gemini / future providers)
```

```text
app/conversation/
├── __init__.py           # Public exports
├── exceptions.py         # Sanitized ConversationError hierarchy (FastAPI error envelope)
├── models.py             # ConversationMessage, ContextStrategy, TokenBudgetPolicy, metadata models
├── summaries.py          # ConversationSummary, SummaryProvider Protocol, untrusted wrapper
├── message_validator.py  # Conversation ID, role separation, uniqueness, isolation checks
├── history.py            # Deterministic chronological ordering & tool-turn sequence check
├── token_counter.py      # TokenCounter Protocol, HeuristicTokenCounter, ProviderTokenCounterAdapter
├── budget_manager.py     # Model-aware context-window & output-reservation calculations
├── truncation.py         # SlidingWindowStrategy, RecentExchangePriorityStrategy, SummaryAndRecentStrategy
├── context_builder.py    # Assembles validated Task 05 GenerationRequest + 50-turn ceiling
├── manager.py            # ConversationManager facade integrating PromptManager & LLMManager
└── dependencies.py       # FastAPI lifespan & Depends(get_conversation_manager)
```

---

## 3. Message Representation, Roles & Deterministic Ordering

- **`ConversationMessage`** reuses Task 05's `MessageRole` (`system`, `user`, `assistant`, `tool`) and converts cleanly into Task 05's `ChatMessage` via `to_chat_message()`.
- **Strict Role Separation:** `MessageValidator(reject_system_in_history=True)` rejects any `system`-role turn inside conversation history (`INVALID_CONVERSATION_MESSAGE`). Trusted system instructions come **solely** from `PromptManager`.
- **Single-Conversation Isolation:** If any message carries a `conversation_id` differing from the active conversation (or another message in the batch), validation fails closed (`INVALID_CONVERSATION_MESSAGE`).
- **Deterministic Ordering (`HistoryProcessor`):**
  1. All messages have `sequence`: sorted strictly ascending by `sequence` (matching NestJS `ai_messages.sequence`).
  2. No `sequence` values, all messages have `created_at`: sorted by `(created_at, original_index)` ascending; mixing timezone-aware and naive timestamps fails explicitly (`INVALID_CONVERSATION_ORDER`).
  3. Neither present: preserves caller-supplied order.
  4. Partial `sequence` or partial `created_at` metadata fails explicitly (`INVALID_CONVERSATION_ORDER`).
- **Privacy:** `ContextPreparationMetadata` and error messages never echo raw conversation content, prompts, or secrets.

---

## 4. Token Counting & Context-Budget Formula

### Budget Calculation (`BudgetManager`)

```text
Available Input Budget =
    Model Context Window Limit
  - Reserved Output Token Budget
  - Trusted System Instruction Tokens
  - Request Overhead Tokens
  - max(safety_margin_tokens, ceil(context_window * safety_margin_ratio))

Available History Budget = Available Input Budget - Current User Message Tokens
```

- Context limits are read dynamically from `ModelMetadata.context_window_tokens` (via `LLMManager.get_model_metadata(...)`) or an explicit `TokenBudgetPolicy.default_context_window_tokens` fallback — never hardcoded to Gemini.
- If the current user message alone exceeds `Available Input Budget`, `ConversationTokenLimitExceededError` (`400`, `CONTEXT_TOKEN_LIMIT_EXCEEDED`) is raised rather than silently dropping or sending an oversized request.
- `ContextBuilder` also enforces Task 05's `GenerationRequest.history` 50-message ceiling deterministically (reserving one slot for a derived summary when `SUMMARY_AND_RECENT` is active).

### Token Counting Limitations (`TokenCounter`)

- `ProviderTokenCounterAdapter` reports exact provider counts as `TokenCountSource.PROVIDER` (`is_estimated=False`) whenever a provider counter callback is supplied or `message.token_count` is pre-populated.
- `HeuristicTokenCounter` is a conservative, dependency-free fallback (`max(ceil(chars / 3.5), ceil(word_and_punct_chunks * 1.15))` plus per-message framing overhead) explicitly labeled `TokenCountSource.ESTIMATED` (`is_estimated=True`). Local estimates approximate — and do not replace — vendor tokenizers across code, non-Latin scripts, or symbolic text; the safety margin absorbs estimation variance.

---

## 5. Truncation Strategies (`truncation.py`)

| Strategy                               | Behavior                                                                                                                                                                                                                                                                                      | When to Use                                                        |
| :------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------- |
| `SLIDING_WINDOW`                       | Retains newest messages fitting within `available_history_budget` in chronological order.                                                                                                                                                                                                     | Short Q&A where individual turns are self-contained.               |
| `RECENT_EXCHANGE_PRIORITY` _(default)_ | Groups turns into user-initiated exchanges and retains the newest complete exchanges so assistant replies are not stranded without their user prompt.                                                                                                                                         | Multi-turn tutoring (`EduTutor`) and mentoring (`Mentor`).         |
| `SUMMARY_AND_RECENT`                   | Validates and prepends a derived `ConversationSummary` (as an untrusted `user`-role archival note), excludes turns with `sequence <= covered_through_sequence` to avoid duplication, and fills remaining budget with recent exchanges. Falls back cleanly if the summary itself does not fit. | Long-running threads once future summarization produces summaries. |

---

## 6. Future Conversation Summarization Strategy (`summaries.py`)

Task 07 establishes the `ConversationSummary` model and `SummaryProvider` Protocol without prematurely building an AI summarization pipeline or background jobs:

- **When Triggered (Future):** When excluded history count or token utilization exceeds a configured threshold across long sessions.
- **Role Safety:** Derived summaries are **never** promoted to `role="system"`. `format_summary_as_history_message(...)` wraps each summary as JSON with `kind="derived_conversation_summary"`, `is_summary=True`, and `role=MessageRole.USER`.
- **Preserved Educational Context:** `topic`, `explained_concepts`, `unresolved_questions`, `learning_stage`, `version`, `covered_message_count`, `covered_through_sequence`, and `created_at`.
- **Validation:** `validate_summary_for_conversation(...)` rejects summaries belonging to a different `conversation_id`, and `ConversationMessage` rejects `is_summary=True` with `role="system"`.

---

## 7. Integration Usage Example

```python
from typing import Annotated
from fastapi import APIRouter, Depends
from app.conversation import ContextStrategy, ConversationManager, get_conversation_manager
from app.core.security import verify_backend
from app.llm import LLMManager, get_llm_manager
from app.prompts import PromptManager, get_prompt_manager

router = APIRouter()


@router.post("/internal/tutor/turn", dependencies=[Depends(verify_backend)])
async def tutor_turn(
    conversation_id: str,
    question: str,
    history: list[dict[str, object]],
    conv: Annotated[ConversationManager, Depends(get_conversation_manager)],
    prompts: Annotated[PromptManager, Depends(get_prompt_manager)],
    llm: Annotated[LLMManager, Depends(get_llm_manager)],
) -> dict[str, object]:
    response, prepared = await conv.generate_with_context(
        prompts,
        llm,
        "edututor.concept_explanation",
        variables={"question": question, "study_level": 200},
        history=history,
        conversation_id=conversation_id,
        strategy=ContextStrategy.RECENT_EXCHANGE_PRIORITY,
    )
    return {
        "content": response.content,
        "provider": response.provider,
        "model": response.model,
        "context": prepared.context_metadata.model_dump(),
    }
```

---

## 8. Standardized Error Codes

| Exception                             | HTTP Status | Error Code                     |
| :------------------------------------ | :---------: | :----------------------------- |
| `ConversationIdentifierError`         |    `400`    | `INVALID_CONVERSATION_ID`      |
| `ConversationMessageError`            |    `400`    | `INVALID_CONVERSATION_MESSAGE` |
| `ConversationOrderError`              |    `400`    | `INVALID_CONVERSATION_ORDER`   |
| `ConversationBudgetError`             |    `400`    | `INVALID_CONTEXT_BUDGET`       |
| `ConversationTokenLimitExceededError` |    `400`    | `CONTEXT_TOKEN_LIMIT_EXCEEDED` |
| `ConversationSummaryError`            |    `400`    | `INVALID_CONVERSATION_SUMMARY` |
| `ConversationContextError`            |    `400`    | `CONTEXT_PREPARATION_FAILED`   |
