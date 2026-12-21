"""Independent authorization and approval boundary for tool execution."""

from __future__ import annotations

from typing import Any

from app.tools.exceptions import ToolApprovalRequiredError, ToolAuthorizationError
from app.tools.models import (
    ToolApprovalStatus,
    ToolAuthorizationContext,
    ToolDefinition,
)


class ToolAuthorizationPolicy:
    """Evaluates whether an authenticated context may execute a validated tool call.

    Never derives permission or student identity from model-generated tool arguments.
    """

    def authorize(
        self,
        *,
        definition: ToolDefinition,
        arguments: dict[str, Any],
        tool_call_id: str,
        context: ToolAuthorizationContext,
    ) -> ToolApprovalStatus:
        """Authorize a validated tool call or raise ToolAuthorizationError / ToolApprovalRequiredError."""
        if definition.requires_authenticated_student and context.authenticated_student_id is None:
            raise ToolAuthorizationError(
                f"Tool '{definition.name}' requires an authenticated student context.",
                tool_name=definition.name,
                tool_call_id=tool_call_id,
            )

        # Reject model arguments attempting to access another student's data.
        supplied_student_id = arguments.get("student_id")
        if (
            supplied_student_id is not None
            and context.authenticated_student_id is not None
            and str(supplied_student_id).strip() != str(context.authenticated_student_id)
        ):
            raise ToolAuthorizationError(
                f"Tool '{definition.name}' cannot access records for a different student.",
                tool_name=definition.name,
                tool_call_id=tool_call_id,
            )

        if definition.required_scopes:
            missing_scopes = sorted(definition.required_scopes - context.scopes)
            if missing_scopes:
                raise ToolAuthorizationError(
                    f"Missing required scope(s) for tool '{definition.name}': "
                    f"{', '.join(missing_scopes)}.",
                    tool_name=definition.name,
                    tool_call_id=tool_call_id,
                )

        if tool_call_id in context.rejected_call_ids:
            raise ToolAuthorizationError(
                f"Tool execution for '{definition.name}' was explicitly rejected by the user.",
                tool_name=definition.name,
                tool_call_id=tool_call_id,
            )

        if definition.effective_requires_approval:
            if tool_call_id not in context.approved_call_ids:
                raise ToolApprovalRequiredError(
                    f"Sensitive tool '{definition.name}' requires explicit application approval.",
                    tool_name=definition.name,
                    tool_call_id=tool_call_id,
                )
            return ToolApprovalStatus.APPROVED

        return ToolApprovalStatus.NOT_REQUIRED
