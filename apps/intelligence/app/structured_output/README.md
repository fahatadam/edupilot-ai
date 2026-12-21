# Structured JSON Output Infrastructure (`app/structured_output`)

> **Status:** Implemented & Tested (Phase 2 – Task 09)
> **Scope:** Reusable schema registration (`RegisteredOutputSchema`), safe JSON parsing (`StructuredOutputValidator`), and local JSON Schema verification (`StructuredOutputManager`) delegating all generation through `LLMManager`. Contains **zero** vendor SDK imports.

---

## 1. Local Validation Guarantee

Even when an LLM provider supports native `response_json_schema` (such as Google Gemini), `StructuredOutputManager.generate()` **always** parses and validates the returned `raw_text` locally against the original JSON Schema before returning `ValidatedStructuredResult` (`StructuredValidationStatus.VALIDATED`). Empty, malformed, type-mismatched, missing-required, or extra-property responses raise `StructuredOutputValidationError` (`502`, `STRUCTURED_OUTPUT_VALIDATION_FAILED`).

---

## 2. Example Usage

```python
from app.llm import GenerationRequest, LLMManager
from app.structured_output import RegisteredOutputSchema, StructuredOutputManager

schemas = StructuredOutputManager()
schemas.register_schema(
    RegisteredOutputSchema(
        schema_id="study.flashcard_deck",
        schema_name="FlashcardDeck",
        description="Structured revision flashcards.",
        json_schema={
            "type": "object",
            "properties": {
                "topic": {"type": "string"},
                "cards": {"type": "array", "items": {"type": "string"}},
            },
            "required": ["topic", "cards"],
            "additionalProperties": False,
        },
    )
)
# result = await schemas.generate(llm_manager, GenerationRequest(prompt="Graphs"), schema_id="study.flashcard_deck")
```
