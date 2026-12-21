"""Unit tests for Structured JSON Output registration, parsing, and local validation."""

from __future__ import annotations

import ast
from pathlib import Path

import pytest

from app.llm import (
    GenerationRequest,
    LLMManager,
    StructuredOutputFormat,
    StructuredOutputSpec,
    StructuredValidationStatus,
    UnsupportedCapabilityError,
)
from app.structured_output import (
    RegisteredOutputSchema,
    StructuredOutputManager,
    StructuredOutputValidationError,
    StructuredOutputValidator,
    StructuredSchemaError,
)
from tests.fixtures.mock_providers import FullFeatureMockProvider, TextOnlyMockProvider

STRUCTURED_PACKAGE_ROOT = Path(__file__).resolve().parents[2] / "app" / "structured_output"
_FORBIDDEN_SDK_ROOTS = {"google", "openai", "anthropic", "langchain", "langgraph"}


def test_structured_output_package_has_zero_vendor_sdk_imports() -> None:
    for py_file in STRUCTURED_PACKAGE_ROOT.rglob("*.py"):
        tree = ast.parse(py_file.read_text(encoding="utf-8"), filename=str(py_file))
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                for alias in node.names:
                    assert alias.name.split(".")[0] not in _FORBIDDEN_SDK_ROOTS, py_file
            elif isinstance(node, ast.ImportFrom) and node.module:
                assert node.module.split(".")[0] not in _FORBIDDEN_SDK_ROOTS, py_file


def test_structured_output_validator_rejects_malformed_and_schema_invalid_json() -> None:
    validator = StructuredOutputValidator()
    spec = StructuredOutputSpec(
        output_format=StructuredOutputFormat.JSON_SCHEMA,
        schema_name="LessonOutline",
        json_schema={
            "type": "object",
            "properties": {
                "title": {"type": "string"},
                "module_count": {"type": "integer"},
                "sections": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {"heading": {"type": "string"}},
                        "required": ["heading"],
                        "additionalProperties": False,
                    },
                },
            },
            "required": ["title", "module_count", "sections"],
            "additionalProperties": False,
        },
    )

    valid_json = '{"title":"Graphs","module_count":3,"sections":[{"heading":"BFS"}]}'
    parsed, status = validator.validate(raw_text=valid_json, output_spec=spec)
    assert status is StructuredValidationStatus.VALIDATED
    assert isinstance(parsed, dict) and parsed["module_count"] == 3

    for bad_raw in (
        "",
        "   ",
        "{not json",
        '"just a string"',
        '{"title":"Graphs","module_count":3}',  # missing required sections
        '{"title":"Graphs","module_count":"3","sections":[]}',  # wrong type
        '{"title":"Graphs","module_count":3,"sections":[{"wrong":1}]}',  # nested missing field
        '{"title":"Graphs","module_count":3,"sections":[],"extra":true}',  # unexpected prop
    ):
        with pytest.raises(StructuredOutputValidationError):
            validator.validate(raw_text=bad_raw, output_spec=spec)


@pytest.mark.asyncio
async def test_structured_output_manager_schema_registry_and_capability_rejection() -> None:
    manager = StructuredOutputManager()
    schema = RegisteredOutputSchema(
        schema_id="study.summary_card",
        schema_name="StudySummary",
        description="Structured summary card for student revision.",
        json_schema={
            "type": "object",
            "properties": {
                "summary": {"type": "string"},
                "schema": {"type": ["string", "null"]},
            },
            "required": ["summary"],
        },
    )
    manager.register_schema(schema)
    assert manager.list_schema_ids() == ("study.summary_card",)

    with pytest.raises(StructuredSchemaError, match="already registered"):
        manager.register_schema(schema)
    with pytest.raises(StructuredSchemaError, match="not registered"):
        manager.get_schema("missing.schema")

    llm = LLMManager(default_provider="mock-full")
    llm.register_provider(FullFeatureMockProvider())
    llm.register_provider(TextOnlyMockProvider())
    await llm.startup()

    result = await manager.generate(
        llm,
        GenerationRequest(prompt="Stacks and queues", request_id="req-struct-1"),
        schema_id="study.summary_card",
    )
    assert result.schema_id == "study.summary_card"
    assert result.validation_status is StructuredValidationStatus.VALIDATED
    assert isinstance(result.data, dict) and result.data["summary"] == "Stacks and queues"

    # Unsupported provider raises UnsupportedCapabilityError
    with pytest.raises(UnsupportedCapabilityError):
        await manager.generate(
            llm,
            GenerationRequest(prompt="Stacks"),
            schema_id="study.summary_card",
            provider_id="mock-text",
        )
