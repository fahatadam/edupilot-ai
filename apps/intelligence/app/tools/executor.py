"""Controlled tool execution boundary enforcing validation, auth, and idempotency."""

from __future__ import annotations

from app.llm.contracts import ToolCallRequest
from app.tools.authorization import ToolAuthorizationPolicy
from app.tools.exceptions import (
    ToolApprovalRequiredError,
    ToolError,
    ToolExecutionError,
)
from app.tools.models import (
    ToolApprovalStatus,
    ToolAuthorizationContext,
    ToolClassification,
    ToolExecutionResult,
    ToolExecutionStatus,
)
from app.tools.registry import ToolRegistry
from app.tools.validator import ToolArgumentValidator


class ToolExecutor:
    """Executes only validated, authorized, registered tool handlers with idempotency guards."""

    def __init__(
        self,
        *,
        validator: ToolArgumentValidator | None = None,
        authorization: ToolAuthorizationPolicy | None = None,
    ) -> None:
        self._validator = validator if validator is not None else ToolArgumentValidator()
        self._authorization = (
            authorization if authorization is not None else ToolAuthorizationPolicy()
        )

    async def execute_call(
        self,
        call: ToolCallRequest,
        *,
        registry: ToolRegistry,
        context: ToolAuthorizationContext,
        executed_sensitive_call_ids: set[str] | None = None,
    ) -> ToolExecutionResult:
        """Validate, authorize, and execute a single model-requested tool call."""
        definition, validated_args = self._validator.validate_call(
            call,
            registry=registry,
            feature=context.feature,
        )

        # Idempotency guard for state-changing / sensitive tool calls across retries.
        if (
            executed_sensitive_call_ids is not None
            and definition.classification is ToolClassification.SENSITIVE
            and call.tool_call_id in executed_sensitive_call_ids
        ):
            raise ToolExecutionError(
                f"Duplicate execution blocked for sensitive tool call '{call.tool_call_id}'.",
                tool_name=definition.name,
                tool_call_id=call.tool_call_id,
                status_code=409,
            )

        try:
            approval_status = self._authorization.authorize(
                definition=definition,
                arguments=validated_args,
                tool_call_id=call.tool_call_id,
                context=context,
            )
        except ToolApprovalRequiredError:
            return ToolExecutionResult(
                tool_call_id=call.tool_call_id,
                tool_id=definition.tool_id,
                tool_name=definition.name,
                status=ToolExecutionStatus.AWAITING_APPROVAL,
                approval_status=ToolApprovalStatus.PENDING,
                error_code="TOOL_APPROVAL_REQUIRED",
                error_message="Explicit application approval is required before execution.",
            )

        if registry.get_handler(definition.name) is None:
            raise ToolExecutionError(
                f"No execution handler is registered for tool '{definition.name}'.",
                tool_name=definition.name,
                tool_call_id=call.tool_call_id,
            )

        try:
            raw_result = await registry.invoke_handler(
                definition.name,
                validated_args,
                context,
            )
        except ToolError:
            raise
        except Exception as error:
            raise ToolExecutionError(
                f"Tool '{definition.name}' execution failed.",
                tool_name=definition.name,
                tool_call_id=call.tool_call_id,
            ) from error

        if (
            executed_sensitive_call_ids is not None
            and definition.classification is ToolClassification.SENSITIVE
        ):
            executed_sensitive_call_ids.add(call.tool_call_id)

        return ToolExecutionResult(
            tool_call_id=call.tool_call_id,
            tool_id=definition.tool_id,
            tool_name=definition.name,
            status=ToolExecutionStatus.COMPLETED,
            approval_status=approval_status,
            data=raw_result,
        )
