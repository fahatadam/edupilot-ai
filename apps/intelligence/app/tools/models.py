"""Provider-independent tool definitions, authorization context, and execution result schemas."""

from __future__ import annotations

import json
import re
from datetime import UTC, datetime
from enum import StrEnum
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.llm.contracts import (
    ChatMessage,
    GenerationResponse,
    MessageRole,
    ToolCallRequest,
    ToolDeclaration,
    ensure_json_safe_value,
    validate_json_schema_definition,
    validate_safe_metadata_dict,
    validate_tool_call_id,
    validate_tool_name,
)

_TOOL_ID_RE = re.compile(r"^[a-z][a-z0-9_.-]{1,119}$")


class ToolCategory(StrEnum):
    """Functional domain classification for registered EduPilot AI tools."""

    LEARNING_PROGRESS = "learning_progress"
    EDUCATIONAL_CONTENT = "educational_content"
    ASSESSMENT = "assessment"
    PORTFOLIO = "portfolio"
    ACCOUNT = "account"
    UTILITY = "utility"


class ToolClassification(StrEnum):
    """Security classification governing authorization and approval controls."""

    READ_ONLY = "read_only"
    NON_SENSITIVE = "non_sensitive"
    SENSITIVE = "sensitive"


class ToolExecutionStatus(StrEnum):
    """Lifecycle states for a single tool invocation."""

    PENDING = "pending"
    VALIDATED = "validated"
    AWAITING_APPROVAL = "awaiting_approval"
    AUTHORIZED = "authorized"
    EXECUTING = "executing"
    COMPLETED = "completed"
    FAILED = "failed"
    REJECTED = "rejected"
    CANCELLED = "cancelled"


class ToolApprovalStatus(StrEnum):
    """Approval status for sensitive or state-changing tool requests."""

    NOT_REQUIRED = "not_required"
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"


class ToolDefinition(BaseModel):
    """Application-controlled definition of a tool an AI model may request."""

    model_config = ConfigDict(extra="forbid", frozen=True, str_strip_whitespace=True)

    tool_id: str = Field(min_length=2, max_length=120)
    name: str = Field(min_length=1, max_length=64)
    description: str = Field(min_length=1, max_length=1_000)
    category: ToolCategory = ToolCategory.UTILITY
    parameters_schema: dict[str, Any]
    classification: ToolClassification = ToolClassification.READ_ONLY
    required_scopes: frozenset[str] = Field(default_factory=frozenset)
    requires_authenticated_student: bool = True
    requires_approval: bool | None = None
    allowed_features: frozenset[str] = Field(default_factory=frozenset)
    enabled: bool = True
    allow_additional_properties: bool = False
    metadata: dict[str, Any] = Field(default_factory=dict)

    @field_validator("tool_id")
    @classmethod
    def _check_tool_id(cls, value: str) -> str:
        if ".." in value or not _TOOL_ID_RE.fullmatch(value):
            raise ValueError(
                "tool_id must be 2-120 lowercase alphanumeric, '.', '_' or '-' characters."
            )
        return value

    @field_validator("name")
    @classmethod
    def _check_name(cls, value: str) -> str:
        return validate_tool_name(value)

    @field_validator("parameters_schema")
    @classmethod
    def _check_parameters_schema(cls, value: dict[str, Any]) -> dict[str, Any]:
        validated = validate_json_schema_definition(value, path="parameters_schema")
        if validated.get("type") not in (None, "object"):
            raise ValueError("parameters_schema root type must be 'object'.")
        return validated

    @field_validator("metadata")
    @classmethod
    def _check_metadata(cls, value: dict[str, Any]) -> dict[str, Any]:
        return validate_safe_metadata_dict(value, field_name="tool_definition.metadata")

    @property
    def effective_requires_approval(self) -> bool:
        """Sensitive tools always require explicit approval unless explicitly overridden."""
        if self.requires_approval is not None:
            return self.requires_approval
        return self.classification is ToolClassification.SENSITIVE

    def to_llm_declaration(self) -> ToolDeclaration:
        """Convert to a provider-independent Task 05/09 ToolDeclaration."""
        return ToolDeclaration(
            name=self.name,
            description=self.description,
            parameters_schema=self.parameters_schema,
        )


class ToolAuthorizationContext(BaseModel):
    """Trusted application authorization context supplied by NestJS/FastAPI boundary.

    Must never be populated from model-generated tool arguments.
    """

    model_config = ConfigDict(extra="forbid", frozen=True)

    authenticated_student_id: UUID | None = None
    scopes: frozenset[str] = Field(default_factory=frozenset)
    feature: str | None = Field(default=None, min_length=1, max_length=80)
    approved_call_ids: frozenset[str] = Field(default_factory=frozenset)
    rejected_call_ids: frozenset[str] = Field(default_factory=frozenset)
    request_id: str | None = Field(default=None, min_length=1, max_length=128)


class ToolExecutionResult(BaseModel):
    """Standardized, validated result of validating/authorizing/executing a tool call."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    tool_call_id: str = Field(min_length=1, max_length=128)
    tool_id: str = Field(min_length=2, max_length=120)
    tool_name: str = Field(min_length=1, max_length=64)
    status: ToolExecutionStatus
    approval_status: ToolApprovalStatus = ToolApprovalStatus.NOT_REQUIRED
    data: dict[str, Any] | list[Any] | None = None
    error_code: str | None = None
    error_message: str | None = None
    executed_at: datetime = Field(default_factory=lambda: datetime.now(UTC))
    metadata: dict[str, Any] = Field(default_factory=dict)

    @field_validator("tool_call_id")
    @classmethod
    def _check_call_id(cls, value: str) -> str:
        return validate_tool_call_id(value)

    @field_validator("tool_name")
    @classmethod
    def _check_tool_name(cls, value: str) -> str:
        return validate_tool_name(value)

    @field_validator("data")
    @classmethod
    def _check_data(
        cls, value: dict[str, Any] | list[Any] | None
    ) -> dict[str, Any] | list[Any] | None:
        if value is not None:
            ensure_json_safe_value(value, path="tool_result.data")
        return value

    @field_validator("metadata")
    @classmethod
    def _check_metadata(cls, value: dict[str, Any]) -> dict[str, Any]:
        return validate_safe_metadata_dict(value, field_name="tool_result.metadata")

    @model_validator(mode="after")
    def _check_status_invariants(self) -> ToolExecutionResult:
        if self.status is ToolExecutionStatus.COMPLETED and self.error_code is not None:
            raise ValueError("Completed tool result cannot carry an error_code.")
        if self.status is ToolExecutionStatus.FAILED and not self.error_message:
            raise ValueError("Failed tool result must include an error_message.")
        return self

    def to_chat_message(self) -> ChatMessage:
        """Represent this tool execution result as a Task 05 `tool`-role ChatMessage."""
        payload: dict[str, Any] = {
            "status": str(self.status),
            "tool_name": self.tool_name,
        }
        if self.data is not None:
            payload["data"] = self.data
        if self.error_code is not None:
            payload["error_code"] = self.error_code
        if self.error_message is not None:
            payload["error_message"] = self.error_message
        return ChatMessage(
            role=MessageRole.TOOL,
            content=json.dumps(payload, ensure_ascii=False),
            tool_call_id=self.tool_call_id,
            tool_name=self.tool_name,
        )


class ToolWorkflowStatus(StrEnum):
    """Overall outcome of a controlled multi-step tool-calling workflow."""

    COMPLETED = "completed"
    AWAITING_APPROVAL = "awaiting_approval"
    FAILED = "failed"


class ToolWorkflowResult(BaseModel):
    """Outcome returned by ToolManager.run_workflow()."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    status: ToolWorkflowStatus
    final_response: GenerationResponse
    tool_results: tuple[ToolExecutionResult, ...] = Field(default=())
    pending_approvals: tuple[ToolCallRequest, ...] = Field(default=())
    cycles_used: int = Field(ge=1)
