"""Versioned PromptTemplate, status/category enums, and RenderedPrompt contracts.

Reuses Task 05's `GenerationConfig`, `StructuredOutputSpec`, `ChatMessage`, and
`GenerationRequest` contracts directly without duplicating model configuration schemas.
"""

from __future__ import annotations

import re
from collections.abc import Mapping
from datetime import UTC, datetime
from enum import StrEnum
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.llm.contracts import (
    ChatMessage,
    GenerationConfig,
    GenerationRequest,
    ResponseFormatType,
    StructuredOutputFormat,
    StructuredOutputSpec,
    validate_safe_metadata_dict,
)
from app.prompts.exceptions import PromptDefinitionError
from app.prompts.renderer import extract_template_placeholders
from app.prompts.variables import PromptVariableSpec

_PROMPT_ID_RE = re.compile(r"^[a-z][a-z0-9_.-]{1,119}$")
_SEMVER_RE = re.compile(r"^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$")


def parse_semver(version: str) -> tuple[int, int, int]:
    """Parse a strict `MAJOR.MINOR.PATCH` semantic version string into an integer 3-tuple."""
    cleaned = version.strip()
    match = _SEMVER_RE.fullmatch(cleaned)
    if match is None:
        raise ValueError(
            f"Prompt version '{version}' must follow MAJOR.MINOR.PATCH semantic versioning "
            "(e.g., '1.0.0')."
        )
    return (int(match.group(1)), int(match.group(2)), int(match.group(3)))


class PromptStatus(StrEnum):
    """Lifecycle status of a versioned PromptTemplate."""

    DRAFT = "draft"
    ACTIVE = "active"
    INACTIVE = "inactive"
    DEPRECATED = "deprecated"


class PromptCategory(StrEnum):
    """Educational feature / task category for reusable EduPilot AI prompts."""

    TUTORING = "tutoring"
    MENTORSHIP = "mentorship"
    ACADEMY = "academy"
    EXPLANATION = "explanation"
    ASSESSMENT = "assessment"
    SUMMARIZATION = "summarization"
    STUDY_ASSISTANCE = "study_assistance"


class PromptTemplate(BaseModel):
    """Immutable, versioned prompt definition separating trusted system & user templates."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    prompt_id: str = Field(min_length=2, max_length=120)
    version: str = Field(min_length=5, max_length=40)
    name: str = Field(min_length=1, max_length=160)
    description: str = Field(min_length=1, max_length=1_000)
    category: PromptCategory
    status: PromptStatus = PromptStatus.ACTIVE
    system_instruction: str = Field(min_length=1, max_length=32_000)
    user_template: str = Field(min_length=1, max_length=64_000)
    variables: tuple[PromptVariableSpec, ...] = Field(default=())
    allow_extra_variables: bool = False
    generation_config: GenerationConfig = Field(default_factory=GenerationConfig)
    structured_output: StructuredOutputSpec | None = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(UTC))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(UTC))
    metadata: dict[str, Any] = Field(default_factory=dict)

    @field_validator("prompt_id")
    @classmethod
    def _check_prompt_id(cls, value: str) -> str:
        cleaned = value.strip()
        if ".." in cleaned or not _PROMPT_ID_RE.fullmatch(cleaned):
            raise ValueError(
                "prompt_id must be 2-120 lowercase alphanumeric, '.', '_' or '-' characters "
                "starting with a letter."
            )
        return cleaned

    @field_validator("version")
    @classmethod
    def _check_version(cls, value: str) -> str:
        cleaned = value.strip()
        parse_semver(cleaned)
        return cleaned

    @field_validator("name", "description")
    @classmethod
    def _check_non_blank_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Prompt name and description cannot be blank.")
        return cleaned

    @field_validator("system_instruction", "user_template")
    @classmethod
    def _check_template_non_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Prompt instructions and user_template cannot be blank.")
        return value

    @field_validator("metadata")
    @classmethod
    def _check_metadata(cls, value: dict[str, Any]) -> dict[str, Any]:
        return validate_safe_metadata_dict(value, field_name="prompt_template.metadata")

    @property
    def semver_tuple(self) -> tuple[int, int, int]:
        """Parsed `(major, minor, patch)` tuple for deterministic version comparison."""
        return parse_semver(self.version)

    @model_validator(mode="after")
    def _validate_template_integrity(self) -> PromptTemplate:
        seen_names: set[str] = set()
        for spec in self.variables:
            if spec.name in seen_names:
                raise ValueError(f"Duplicate variable specification '{spec.name}'.")
            seen_names.add(spec.name)

        spec_by_name = {spec.name: spec for spec in self.variables}

        try:
            sys_placeholders = extract_template_placeholders(
                self.system_instruction,
                template_label="system_instruction",
                prompt_id=self.prompt_id,
                version=self.version,
            )
            user_placeholders = extract_template_placeholders(
                self.user_template,
                template_label="user_template",
                prompt_id=self.prompt_id,
                version=self.version,
            )
        except PromptDefinitionError as error:
            raise ValueError(error.message) from error

        undeclared_sys = [name for name in sys_placeholders if name not in spec_by_name]
        if undeclared_sys:
            raise ValueError(
                f"Undeclared placeholder(s) in system_instruction: {', '.join(undeclared_sys)}."
            )

        # Structural boundary: untrusted variables can NEVER be placed in system_instruction.
        untrusted_in_sys = [
            name for name in sys_placeholders if not spec_by_name[name].allow_in_system_instruction
        ]
        if untrusted_in_sys:
            raise ValueError(
                f"Untrusted user variable(s) forbidden in system_instruction: "
                f"{', '.join(untrusted_in_sys)}."
            )

        undeclared_user = [name for name in user_placeholders if name not in spec_by_name]
        if undeclared_user:
            raise ValueError(
                f"Undeclared placeholder(s) in user_template: {', '.join(undeclared_user)}."
            )

        # Verify task-specific GenerationConfig and StructuredOutputSpec compatibility.
        explicit_cfg = self.generation_config.explicit_parameter_names()
        fmt = self.generation_config.response_format
        if self.structured_output is not None and "response_format" in explicit_cfg:
            if fmt is ResponseFormatType.TEXT:
                raise ValueError(
                    "generation_config.response_format='text' conflicts with structured_output."
                )
            if (
                fmt is ResponseFormatType.JSON_OBJECT
                and self.structured_output.output_format is StructuredOutputFormat.JSON_SCHEMA
            ) or (
                fmt is ResponseFormatType.JSON_SCHEMA
                and self.structured_output.output_format is StructuredOutputFormat.JSON_OBJECT
            ):
                raise ValueError(
                    "generation_config.response_format does not match "
                    "structured_output.output_format."
                )
        if fmt is ResponseFormatType.JSON_SCHEMA and self.structured_output is None:
            raise ValueError(
                "generation_config.response_format='json_schema' requires structured_output."
            )
        if (
            self.structured_output is not None
            and self.structured_output.output_format is StructuredOutputFormat.JSON_SCHEMA
            and not self.structured_output.json_schema
        ):
            raise ValueError(
                "Prompt structured_output with 'json_schema' format requires a non-empty json_schema."
            )

        return self


def merge_generation_configs(
    base: GenerationConfig,
    override: GenerationConfig | None,
) -> GenerationConfig:
    """Overlay explicitly set fields from `override` onto task-specific `base` config."""
    if override is None:
        return base
    explicit = override.explicit_parameter_names()
    if not explicit:
        return base
    merged_data = base.model_dump()
    override_data = override.model_dump()
    for field_name in explicit:
        merged_data[field_name] = override_data[field_name]
    return GenerationConfig(**merged_data)


class RenderedPrompt(BaseModel):
    """Validated output of PromptManager.render() ready for Task 05 GenerationRequest conversion."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    prompt_id: str
    version: str
    category: PromptCategory
    system_instruction: str = Field(min_length=1, max_length=32_000)
    user_prompt: str = Field(min_length=1, max_length=100_000)
    generation_config: GenerationConfig = Field(default_factory=GenerationConfig)
    structured_output: StructuredOutputSpec | None = None
    metadata: dict[str, str] = Field(default_factory=dict)

    def to_generation_request(
        self,
        *,
        history: tuple[ChatMessage, ...] = (),
        provider: str | None = None,
        model: str | None = None,
        config_override: GenerationConfig | None = None,
        request_id: str | None = None,
        extra_metadata: Mapping[str, str] | None = None,
    ) -> GenerationRequest:
        """Construct a Task 05 GenerationRequest preserving strict system/user separation."""
        effective_config = merge_generation_configs(self.generation_config, config_override)
        combined_metadata: dict[str, str] = dict(self.metadata)
        if extra_metadata is not None:
            for key, val in extra_metadata.items():
                if key in ("prompt_id", "prompt_version", "prompt_category"):
                    continue
                combined_metadata[key] = val

        return GenerationRequest(
            prompt=self.user_prompt,
            system_instruction=self.system_instruction,
            history=history,
            provider=provider,
            model=model,
            config=effective_config,
            structured_output=self.structured_output,
            request_id=request_id,
            metadata=combined_metadata,
        )
