"""Controlled AI Tool Calling Infrastructure for EduPilot AI (Phase 2 – Task 09).

Contains zero vendor SDK imports. Separates model-requested tool calls from
validation, independent application authorization, and controlled execution.
"""

from app.tools.authorization import ToolAuthorizationPolicy
from app.tools.dependencies import build_tool_manager, get_tool_manager
from app.tools.exceptions import (
    ToolApprovalRequiredError,
    ToolAuthorizationError,
    ToolError,
    ToolExecutionError,
    ToolLoopLimitError,
    ToolNotFoundError,
    ToolRegistrationError,
    ToolValidationError,
)
from app.tools.executor import ToolExecutor
from app.tools.manager import ToolManager
from app.tools.models import (
    ToolApprovalStatus,
    ToolAuthorizationContext,
    ToolCategory,
    ToolClassification,
    ToolDefinition,
    ToolExecutionResult,
    ToolExecutionStatus,
    ToolWorkflowResult,
    ToolWorkflowStatus,
)
from app.tools.registry import ToolHandler, ToolRegistry
from app.tools.validator import ToolArgumentValidator

__all__ = [
    "ToolApprovalRequiredError",
    "ToolApprovalStatus",
    "ToolArgumentValidator",
    "ToolAuthorizationContext",
    "ToolAuthorizationError",
    "ToolAuthorizationPolicy",
    "ToolCategory",
    "ToolClassification",
    "ToolDefinition",
    "ToolError",
    "ToolExecutionError",
    "ToolExecutionResult",
    "ToolExecutionStatus",
    "ToolExecutor",
    "ToolHandler",
    "ToolLoopLimitError",
    "ToolManager",
    "ToolNotFoundError",
    "ToolRegistrationError",
    "ToolRegistry",
    "ToolValidationError",
    "ToolWorkflowResult",
    "ToolWorkflowStatus",
    "build_tool_manager",
    "get_tool_manager",
]
