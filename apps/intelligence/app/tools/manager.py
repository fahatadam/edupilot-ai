"""Centralized ToolManager coordinating controlled tool workflows with LLMManager.

Contains zero vendor SDK imports. All model interactions flow through `LLMManager`
and all tool calls pass through `ToolArgumentValidator`, `ToolAuthorizationPolicy`,
and `ToolExecutor` before any handler runs.
"""

from __future__ import annotations

import re
import uuid

from app.llm.contracts import (
    ChatMessage,
    GenerationRequest,
    MessageRole,
    ToolCallRequest,
)
from app.llm.manager import LLMManager
from app.observability.context import bind_usage_context
from app.tools.exceptions import ToolLoopLimitError
from app.tools.executor import ToolExecutor
from app.tools.models import (
    ToolAuthorizationContext,
    ToolDefinition,
    ToolExecutionResult,
    ToolExecutionStatus,
    ToolWorkflowResult,
    ToolWorkflowStatus,
)
from app.tools.registry import ToolHandler, ToolRegistry


class ToolManager:
    """Authoritative entry point for tool registration, validation, and bounded workflows."""

    def __init__(
        self,
        *,
        registry: ToolRegistry | None = None,
        executor: ToolExecutor | None = None,
        max_cycles: int = 4,
        max_tool_calls_per_cycle: int = 8,
    ) -> None:
        if max_cycles < 1 or max_cycles > 16:
            raise ValueError("max_cycles must be between 1 and 16.")
        if max_tool_calls_per_cycle < 1 or max_tool_calls_per_cycle > 32:
            raise ValueError("max_tool_calls_per_cycle must be between 1 and 32.")
        self._registry = registry if registry is not None else ToolRegistry()
        self._executor = executor if executor is not None else ToolExecutor()
        self._max_cycles = max_cycles
        self._max_tool_calls_per_cycle = max_tool_calls_per_cycle

    @property
    def registry(self) -> ToolRegistry:
        return self._registry

    def register_tool(
        self,
        definition: ToolDefinition,
        *,
        handler: ToolHandler | None = None,
    ) -> ToolDefinition:
        return self._registry.register(definition, handler=handler)

    async def execute_tool_call(
        self,
        call: ToolCallRequest,
        *,
        context: ToolAuthorizationContext,
        executed_sensitive_call_ids: set[str] | None = None,
    ) -> ToolExecutionResult:
        return await self._executor.execute_call(
            call,
            registry=self._registry,
            context=context,
            executed_sensitive_call_ids=executed_sensitive_call_ids,
        )

    async def run_workflow(
        self,
        llm_manager: LLMManager,
        request: GenerationRequest,
        *,
        context: ToolAuthorizationContext,
        provider_id: str | None = None,
        max_cycles: int | None = None,
    ) -> ToolWorkflowResult:
        """Execute a bounded model <-> validated tool workflow via LLMManager."""
        cycle_limit = max_cycles if max_cycles is not None else self._max_cycles
        if cycle_limit < 1 or cycle_limit > 16:
            raise ValueError("max_cycles must be between 1 and 16.")

        declarations = request.tools or self._registry.list_declarations_for_feature(
            context.feature
        )
        running_history: list[ChatMessage] = list(request.history)
        all_results: list[ToolExecutionResult] = []
        executed_sensitive_ids: set[str] = set()
        workflow_candidate = context.request_id or request.request_id
        workflow_id = (
            workflow_candidate
            if workflow_candidate and re.fullmatch(r"[A-Za-z0-9._:-]{1,128}", workflow_candidate)
            else f"workflow-{uuid.uuid4().hex}"
        )
        trusted_feature = (
            context.feature
            if context.feature and re.fullmatch(r"[a-z0-9][a-z0-9._-]{0,79}", context.feature)
            else None
        )

        for cycle in range(1, cycle_limit + 1):
            cycle_request = request.model_copy(
                update={
                    "history": tuple(running_history),
                    "tools": declarations,
                }
            )
            with bind_usage_context(
                feature=trusted_feature,
                workflow_id=workflow_id,
                tool_call_cycle=cycle,
            ):
                response = await llm_manager.generate(
                    cycle_request,
                    provider_id=provider_id,
                )

            if not response.has_tool_calls:
                return ToolWorkflowResult(
                    status=ToolWorkflowStatus.COMPLETED,
                    final_response=response,
                    tool_results=tuple(all_results),
                    cycles_used=cycle,
                )

            if len(response.tool_calls) > self._max_tool_calls_per_cycle:
                raise ToolLoopLimitError(
                    f"Model requested {len(response.tool_calls)} tool calls in one cycle, "
                    f"exceeding limit ({self._max_tool_calls_per_cycle})."
                )

            # Record assistant tool-request turn before appending validated tool results.
            summary_names = ", ".join(tc.tool_name for tc in response.tool_calls)
            assistant_text = response.content.strip() or f"Requested tool(s): {summary_names}"
            running_history.append(
                ChatMessage(
                    role=MessageRole.ASSISTANT,
                    content=assistant_text,
                )
            )

            pending_approvals: list[ToolCallRequest] = []
            cycle_results: list[ToolExecutionResult] = []
            for call in response.tool_calls:
                result = await self.execute_tool_call(
                    call,
                    context=context,
                    executed_sensitive_call_ids=executed_sensitive_ids,
                )
                cycle_results.append(result)
                all_results.append(result)
                if result.status is ToolExecutionStatus.AWAITING_APPROVAL:
                    pending_approvals.append(call)

            if pending_approvals:
                return ToolWorkflowResult(
                    status=ToolWorkflowStatus.AWAITING_APPROVAL,
                    final_response=response,
                    tool_results=tuple(all_results),
                    pending_approvals=tuple(pending_approvals),
                    cycles_used=cycle,
                )

            for result in cycle_results:
                running_history.append(result.to_chat_message())

        raise ToolLoopLimitError(
            f"Tool-calling workflow exceeded maximum interaction cycles ({cycle_limit})."
        )
