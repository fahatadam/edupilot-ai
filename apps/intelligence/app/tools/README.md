# Controlled AI Tool Calling Infrastructure (`app/tools`)

> **Status:** Implemented & Tested (Phase 2 – Task 09)
> **Scope:** Provider-independent tool declarations, controlled `ToolRegistry`, independent JSON Schema argument validation (`ToolArgumentValidator`), application-side authorization & approval boundary (`ToolAuthorizationPolicy`), idempotent execution (`ToolExecutor`), and bounded `ToolManager` workflows through `LLMManager`. Contains **zero** vendor SDK imports.

---

## 1. Security Principle: Model Requests vs. Authorized Execution

```text
Model (via LLMManager) ──▶ ToolCallRequest (untrusted suggestion)
                             │
                             ▼
                     ToolArgumentValidator (registered? enabled? feature-allowed? JSON Schema valid?)
                             │
                             ▼
                     ToolAuthorizationPolicy (authenticated_student_id? scopes? no cross-student spoof? approval?)
                             │
              ┌──────────────┴──────────────┐
              ▼                             ▼
      AWAITING_APPROVAL              ToolExecutor (idempotency guard + registered handler)
  (returns pending_approvals)               │
                                            ▼
                                 ToolExecutionResult ──▶ ChatMessage(role="tool") ──▶ LLMManager
```

- **Never auto-discover arbitrary Python functions:** Only explicitly registered `ToolDefinition` items and handlers run.
- **Identity & Permission Source of Truth:** `ToolAuthorizationContext.authenticated_student_id` and `scopes` come strictly from the trusted NestJS/FastAPI auth boundary — never from model-supplied arguments.
- **Sensitive Tools:** `ToolClassification.SENSITIVE` requires explicit `tool_call_id` presence in `context.approved_call_ids`, pausing cleanly in `ToolWorkflowStatus.AWAITING_APPROVAL` otherwise and enforcing per-call idempotency.

---

## 2. Example Usage

```python
from app.llm import GenerationRequest, LLMManager
from app.tools import (
    ToolAuthorizationContext,
    ToolCategory,
    ToolClassification,
    ToolDefinition,
    ToolManager,
)

tools = ToolManager()
tools.register_tool(
    ToolDefinition(
        tool_id="academy.get_learning_progress",
        name="get_learning_progress",
        description="Read enrolled course progress.",
        category=ToolCategory.LEARNING_PROGRESS,
        parameters_schema={
            "type": "object",
            "properties": {"course_code": {"type": "string"}},
            "required": ["course_code"],
        },
        classification=ToolClassification.READ_ONLY,
        required_scopes=frozenset({"progress:read"}),
        allowed_features=frozenset({"edututor"}),
    ),
    handler=lambda args, ctx: {"course": args["course_code"], "completion_pct": 85},
)
```

---

## 3. Streaming Integration & Known Limitations

- `StreamingManager.stream_request()` emits `tool_call_ready` events when complete normalized `ToolCallRequest` payloads arrive (`StreamEventType.TOOL_CALL`), never executing partial or unvalidated tool arguments.
- Automated `test_tools_and_structured_integration.py` tests used mocked Gemini SDK responses; live Gemini function-calling behavior requires real API credentials via the opt-in live test suite.
