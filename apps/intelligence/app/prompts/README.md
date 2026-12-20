# Prompt and System Instruction Management (`app/prompts`)

> **Status:** Implemented & Tested (Phase 2 – Task 06)
> **Scope:** Centralized, versioned, reusable prompt and system-instruction infrastructure for EduPilot AI. Integrates directly with Task 05 unified schemas (`app/llm/contracts`) and Task 04 `LLMManager` (`app/llm/manager`). Contains **zero** vendor SDK imports and **zero** dynamic expression evaluation.

---

## 1. Architecture & Component Responsibilities

```text
PromptManager ──▶ PromptRegistry ──▶ PromptTemplate ──▶ PromptRenderer ──▶ GenerationRequest ──▶ LLMManager
```

```text
app/prompts/
├── __init__.py       # Public package exports
├── exceptions.py     # PromptError hierarchy aligned with FastAPI error envelopes
├── variables.py      # PromptVariableType, PromptVariableSpec, trusted/untrusted validation
├── renderer.py       # Single-pass, non-executing PromptRenderer & placeholder validator
├── models.py         # PromptTemplate, PromptStatus, PromptCategory, RenderedPrompt, SemVer parser
├── registry.py       # Immutable versioned PromptRegistry with deterministic active resolution
├── templates.py      # Authoritative built-in EduPilot AI prompt catalog
├── manager.py        # Centralized PromptManager (lookup, render, build_request, generate/stream)
└── dependencies.py   # FastAPI lifespan & Depends(get_prompt_manager) wiring
```

---

## 2. Versioning & Storage Strategy

- **Semantic Versioning (`MAJOR.MINOR.PATCH`):** Every `PromptTemplate` carries an immutable SemVer string (e.g., `"1.0.0"`, `"1.2.0"`, `"1.10.0"`) parsed into an integer 3-tuple `(major, minor, patch)` so numeric version comparisons never suffer from string-sorting bugs (`1.10.0 > 1.2.0`).
  - **PATCH (`1.0.1`):** Wording refinements with identical variables and output schema.
  - **MINOR (`1.1.0`):** Backward-compatible optional variables.
  - **MAJOR (`2.0.0`):** Breaking changes to required variables or structured output schema.
- **Immutability:** `PromptRegistry.register(...)` rejects duplicate `(prompt_id, version)` registrations (`PromptDefinitionError`) so published versions can never be silently overwritten.
- **Lifecycle Statuses (`PromptStatus`):**
  - `active`: Eligible for default active resolution (`resolve_active` picks an explicitly pinned active version via `set_active_version`, or the highest active SemVer).
  - `deprecated`: Excluded from default active resolution when an `active` version exists, but remains retrievable when explicitly pinned (`version="1.0.0"`) while logging a non-sensitive operational warning.
  - `draft` / `inactive`: Rejected during normal execution (`PromptVersionError`), retrievable only when `allow_non_active=True` is explicitly requested for offline authoring/testing.
- **Phase 2 Storage & Future Migration:** Prompts are maintained in code-reviewed, immutable Python definitions (`templates.py`) registered at service startup so every prompt change is type-checked and tested in CI without introducing a separate prompt database prematurely. Because consumers depend strictly on `PromptManager` (`prompt_id` + optional `version`), a read-only database or cache loader can populate `PromptRegistry` later without changing consumer call sites.

---

## 3. Variable Definitions & Safe Single-Pass Rendering

### Supported Variable Types (`PromptVariableType`)

- `string` (`min_length`, `max_length`, `pattern`, `allowed_values`)
- `integer` (`min_value`, `max_value`, `allowed_values`; rejects `bool` and numeric strings)
- `number` (`min_value`, `max_value`, finite float check rejecting `NaN`/`Infinity` and `bool`)
- `boolean` (strict `bool`)
- `string_list` (`min_length`/`max_length` item counts, non-empty string items, JSON-serialized)
- `json_object` (validated via Task 05 `ensure_json_safe_value`, blocking raw SDK objects and secret keys such as `api_key` or `authorization`)

### Safe Rendering Rules (`PromptRenderer`)

1. **Restricted Placeholder Syntax:** Only bare snake_case variable placeholders (`{{ variable_name }}`) are permitted. Arbitrary expressions (`{{ a + b }}`, `{{ obj.attr }}`, `{% if ... %}`), unclosed `{{`, or stray `}}` inside templates are rejected at both template-definition time and render time.
2. **Zero Code Execution:** Never calls `eval`, `exec`, `str.format`, or dynamic template engines.
3. **Single-Pass Substitution:** `re.sub` substitutes all placeholders in one pass. Untrusted user strings containing `{{ system_instruction }}` or `{{ question }}` are inserted verbatim and **never** re-evaluated.
4. **JSON-Friendly Braces:** Single `{` and `}` characters in prompts (e.g., inline JSON examples) pass through untouched with zero escaping.

---

## 4. Trusted System Instructions vs. Untrusted User Input

1. **Role & Field Separation:** `PromptTemplate` keeps `system_instruction` and `user_template` separate, and `RenderedPrompt.to_generation_request(...)` maps them onto `GenerationRequest.system_instruction` and `GenerationRequest.prompt` respectively.
2. **Definition-Time Guardrail:** Variables default to `allow_in_system_instruction=False` (untrusted user input). Referencing an untrusted variable inside `system_instruction` fails immediately when constructing `PromptTemplate`.
3. **Render-Time Guardrail:** Even when a template declares a server-controlled `allow_in_system_instruction=True` variable (which for strings must also define `allowed_values` or `pattern`), it can **only** be populated via `trusted_variables`, never via untrusted `variables` (`PromptVariableValidationError`).
4. **Provenance Protection:** Reserved variable names (`prompt_id`, `version`, `system_instruction`, `api_key`, `secret`, etc.) are forbidden, and `extra_metadata` cannot overwrite `prompt_id`, `prompt_version`, or `prompt_category`.

> **Important Security Limitation:** Structural role separation and safe single-pass rendering prevent template-engine injection and keep untrusted student input out of `system_instruction`, reducing instruction-confusion risks. However, prompt-level separation **does not guarantee complete prevention of semantic prompt injection** within model reasoning. Downstream tool calling (Task 09) and NestJS data-access workflows must enforce independent authorization, schema validation, and least-privilege checks rather than trusting model text outputs.

---

## 5. Task-Specific Model Configuration & `LLMManager` Integration

`PromptTemplate` reuses Task 05's `GenerationConfig` and `StructuredOutputSpec` directly (e.g., `assessment.quiz_generation` preconfigures `temperature=0.2`, `response_format="json_schema"`, and the `PracticeQuiz` JSON Schema). All model calls flow exclusively through `LLMManager`:

```python
from typing import Annotated
from fastapi import APIRouter, Depends
from app.llm import LLMManager, get_llm_manager
from app.prompts import PromptManager, get_prompt_manager

router = APIRouter()


@router.post("/tutor/explain")
async def explain_concept(
    question: str,
    prompts: Annotated[PromptManager, Depends(get_prompt_manager)],
    llm: Annotated[LLMManager, Depends(get_llm_manager)],
) -> dict[str, str]:
    response = await prompts.generate(
        llm,
        "edututor.concept_explanation",
        variables={"question": question, "study_level": 200},
    )
    return {"content": response.content, "provider": response.provider, "model": response.model}
```

---

## 6. Standardized Error Handling

All prompt failures inherit from `PromptError` and map automatically to FastAPI's sanitized error envelope (`{"error": {"code", "message", "requestId"}}`):

| Exception                       |  HTTP Status  | Error Code                   | Trigger                                                                                 |
| :------------------------------ | :-----------: | :--------------------------- | :-------------------------------------------------------------------------------------- |
| `PromptNotFoundError`           |     `404`     | `PROMPT_NOT_FOUND`           | Unknown `prompt_id`                                                                     |
| `PromptVersionError`            | `404` / `400` | `PROMPT_VERSION_UNAVAILABLE` | Missing, malformed, `draft`, or `inactive` version                                      |
| `PromptVariableValidationError` |     `400`     | `INVALID_PROMPT_VARIABLES`   | Missing required var, bad type/constraint, unexpected var, or untrusted system override |
| `PromptRenderError`             |     `400`     | `PROMPT_RENDER_FAILED`       | Malformed template syntax or contract bound failure during rendering                    |
| `PromptDefinitionError`         |     `500`     | `INVALID_PROMPT_DEFINITION`  | Duplicate `(prompt_id, version)` or invalid template object registration                |

---

## 7. Adding a New Reusable Prompt

1. Define an immutable `PromptTemplate` in `app/prompts/templates.py` with a namespaced `prompt_id` (`<domain>.<task>`), SemVer `version="1.0.0"`, static trusted `system_instruction`, `user_template` using `{{ snake_case }}` placeholders, typed `PromptVariableSpec` entries, and task-appropriate `GenerationConfig` / `StructuredOutputSpec`.
2. Append the template to `DEFAULT_PROMPT_TEMPLATES` (or publish a new immutable version such as `version="1.1.0"` alongside `1.0.0` without mutating `1.0.0`).
3. Add unit and adversarial rendering checks in `tests/unit/test_prompt_management.py`.
