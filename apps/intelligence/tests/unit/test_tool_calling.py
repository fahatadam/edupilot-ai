"""Unit & security tests for Tool Calling Registry, Validation, Auth, and Execution."""

from __future__ import annotations

import ast
from pathlib import Path
from types import SimpleNamespace
from uuid import UUID

import pytest
from pydantic import ValidationError

from app.llm.contracts import ToolCallRequest
from app.tools import (
    ToolApprovalStatus,
    ToolArgumentValidator,
    ToolAuthorizationContext,
    ToolAuthorizationError,
    ToolCategory,
    ToolClassification,
    ToolDefinition,
    ToolExecutionError,
    ToolExecutionStatus,
    ToolExecutor,
    ToolManager,
    ToolNotFoundError,
    ToolRegistrationError,
    ToolRegistry,
    ToolValidationError,
)

TOOLS_PACKAGE_ROOT = Path(__file__).resolve().parents[2] / "app" / "tools"
_FORBIDDEN_SDK_ROOTS = {"google", "openai", "anthropic", "langchain", "langgraph"}

STUDENT_A = UUID("20000000-0000-4000-8000-000000000001")
STUDENT_B = UUID("20000000-0000-4000-8000-000000000002")


def test_tools_package_has_zero_vendor_sdk_imports() -> None:
    for py_file in TOOLS_PACKAGE_ROOT.rglob("*.py"):
        tree = ast.parse(py_file.read_text(encoding="utf-8"), filename=str(py_file))
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                for alias in node.names:
                    assert alias.name.split(".")[0] not in _FORBIDDEN_SDK_ROOTS, py_file
            elif isinstance(node, ast.ImportFrom) and node.module:
                assert node.module.split(".")[0] not in _FORBIDDEN_SDK_ROOTS, py_file


def _progress_tool(*, enabled: bool = True) -> ToolDefinition:
    return ToolDefinition(
        tool_id="academy.get_learning_progress",
        name="get_learning_progress",
        description="Read learning progress for a student's enrolled course.",
        category=ToolCategory.LEARNING_PROGRESS,
        parameters_schema={
            "type": "object",
            "properties": {
                "course_code": {"type": "string"},
                "student_id": {"type": "string"},
                "include_scores": {"type": "boolean"},
            },
            "required": ["course_code"],
        },
        classification=ToolClassification.READ_ONLY,
        required_scopes=frozenset({"progress:read"}),
        allowed_features=frozenset({"edututor", "academy"}),
        enabled=enabled,
    )


def _sensitive_update_tool() -> ToolDefinition:
    return ToolDefinition(
        tool_id="account.update_goal",
        name="update_study_goal",
        description="Update a student's saved academic goal.",
        category=ToolCategory.ACCOUNT,
        parameters_schema={
            "type": "object",
            "properties": {
                "goal": {"type": "string"},
                "priority": {"type": "string", "enum": ["low", "medium", "high"]},
            },
            "required": ["goal"],
        },
        classification=ToolClassification.SENSITIVE,
        required_scopes=frozenset({"profile:write"}),
        allowed_features=frozenset({"mentor"}),
    )


def test_tool_registry_registration_feature_filtering_and_toggling() -> None:
    registry = ToolRegistry()
    prog = _progress_tool()
    goal = _sensitive_update_tool()

    registry.register(prog)
    registry.register(goal)

    # Duplicate tool_id or tool name rejected
    with pytest.raises(ToolRegistrationError, match="already registered"):
        registry.register(prog)
    with pytest.raises(ToolRegistrationError, match="already registered"):
        registry.register(prog.model_copy(update={"tool_id": "academy.duplicate_name"}))
    with pytest.raises(ToolRegistrationError):
        registry.register("not-a-tool")

    # Feature-scoped listing exposes only approved enabled tools
    assert [t.name for t in registry.list_for_feature("edututor")] == ["get_learning_progress"]
    assert [t.name for t in registry.list_for_feature("mentor")] == ["update_study_goal"]
    assert [d.name for d in registry.list_declarations_for_feature("academy")] == [
        "get_learning_progress"
    ]

    # Disabling removes tool from feature listing and retrieval
    registry.disable("get_learning_progress")
    assert registry.list_for_feature("edututor") == ()
    registry.enable("get_learning_progress")
    assert len(registry.list_for_feature("edututor")) == 1

    # Invalid tool definitions rejected
    with pytest.raises(ValidationError):
        ToolDefinition(
            tool_id="bad.schema",
            name="bad_schema",
            description="Non-object root",
            parameters_schema={"type": "string"},
        )
    with pytest.raises(ValidationError):
        ToolDefinition(
            tool_id="bad.name",
            name="123-bad-name",
            description="Invalid name",
            parameters_schema={"type": "object"},
        )


def test_tool_argument_validator_rejects_invalid_and_oversized_calls() -> None:
    registry = ToolRegistry()
    registry.register(_progress_tool())
    registry.register(_sensitive_update_tool())
    validator = ToolArgumentValidator(max_argument_bytes=256)

    # Valid call passes
    defn, args = validator.validate_call(
        ToolCallRequest(
            tool_call_id="call_ok_1",
            tool_name="get_learning_progress",
            arguments={"course_code": "CS201", "include_scores": True},
        ),
        registry=registry,
        feature="edututor",
    )
    assert defn.name == "get_learning_progress"
    assert args["course_code"] == "CS201"

    # Unknown tool rejected
    with pytest.raises(ToolNotFoundError):
        validator.validate_call(
            ToolCallRequest(tool_call_id="c1", tool_name="exec_shell", arguments={}),
            registry=registry,
            feature="edututor",
        )

    # Disabled tool rejected
    registry.disable("get_learning_progress")
    with pytest.raises(ToolNotFoundError, match="disabled"):
        validator.validate_call(
            ToolCallRequest(
                tool_call_id="c2",
                tool_name="get_learning_progress",
                arguments={"course_code": "CS201"},
            ),
            registry=registry,
            feature="edututor",
        )
    registry.enable("get_learning_progress")

    # Wrong feature rejected
    with pytest.raises(ToolValidationError, match="not permitted for feature"):
        validator.validate_call(
            ToolCallRequest(
                tool_call_id="c3",
                tool_name="get_learning_progress",
                arguments={"course_code": "CS201"},
            ),
            registry=registry,
            feature="mentor",
        )

    # Missing required, wrong type, unexpected extra property, invalid enum, oversized payload
    for bad_args in (
        {},
        {"course_code": 201},
        {"course_code": "CS201", "unexpected_admin_flag": True},
        {"course_code": "A" * 400},
    ):
        with pytest.raises(ToolValidationError):
            validator.validate_call(
                ToolCallRequest(
                    tool_call_id="c4",
                    tool_name="get_learning_progress",
                    arguments=bad_args,
                ),
                registry=registry,
                feature="edututor",
            )

    with pytest.raises(ToolValidationError, match="enum"):
        validator.validate_call(
            ToolCallRequest(
                tool_call_id="c5",
                tool_name="update_study_goal",
                arguments={"goal": "Pass calculus", "priority": "critical"},
            ),
            registry=registry,
            feature="mentor",
        )

    # Raw non-JSON objects cannot enter ToolCallRequest
    with pytest.raises(ValidationError):
        ToolCallRequest(
            tool_call_id="c6",
            tool_name="get_learning_progress",
            arguments={"sdk": SimpleNamespace()},
        )


@pytest.mark.asyncio
async def test_authorization_approval_and_idempotency_boundaries() -> None:
    executed: list[tuple[str, dict[str, object]]] = []

    def _read_progress(args: dict[str, object], ctx: ToolAuthorizationContext) -> dict[str, object]:
        executed.append(("read", args))
        return {"student": str(ctx.authenticated_student_id), "course": args["course_code"]}

    async def _update_goal(
        args: dict[str, object], ctx: ToolAuthorizationContext
    ) -> dict[str, object]:
        executed.append(("update", args))
        return {"updated": True, "goal": args["goal"]}

    manager = ToolManager()
    manager.register_tool(_progress_tool(), handler=_read_progress)
    manager.register_tool(_sensitive_update_tool(), handler=_update_goal)

    # 1. Missing authenticated student rejected before handler runs
    with pytest.raises(ToolAuthorizationError, match="authenticated student"):
        await manager.execute_tool_call(
            ToolCallRequest(
                tool_call_id="call_no_auth",
                tool_name="get_learning_progress",
                arguments={"course_code": "CS101"},
            ),
            context=ToolAuthorizationContext(
                scopes=frozenset({"progress:read"}), feature="edututor"
            ),
        )

    # 2. Cross-student access spoofed in model arguments rejected
    with pytest.raises(ToolAuthorizationError, match="different student"):
        await manager.execute_tool_call(
            ToolCallRequest(
                tool_call_id="call_spoof",
                tool_name="get_learning_progress",
                arguments={"course_code": "CS101", "student_id": str(STUDENT_B)},
            ),
            context=ToolAuthorizationContext(
                authenticated_student_id=STUDENT_A,
                scopes=frozenset({"progress:read"}),
                feature="edututor",
            ),
        )

    # 3. Missing required scope rejected
    with pytest.raises(ToolAuthorizationError, match="Missing required scope"):
        await manager.execute_tool_call(
            ToolCallRequest(
                tool_call_id="call_scope",
                tool_name="get_learning_progress",
                arguments={"course_code": "CS101"},
            ),
            context=ToolAuthorizationContext(
                authenticated_student_id=STUDENT_A,
                scopes=frozenset(),
                feature="edututor",
            ),
        )

    # 4. Authorized read-only call succeeds
    ok_res = await manager.execute_tool_call(
        ToolCallRequest(
            tool_call_id="call_read_1",
            tool_name="get_learning_progress",
            arguments={"course_code": "CS101"},
        ),
        context=ToolAuthorizationContext(
            authenticated_student_id=STUDENT_A,
            scopes=frozenset({"progress:read"}),
            feature="edututor",
        ),
    )
    assert ok_res.status is ToolExecutionStatus.COMPLETED
    assert ok_res.data == {"student": str(STUDENT_A), "course": "CS101"}

    # 5. Sensitive tool without approval returns AWAITING_APPROVAL and NEVER invokes handler
    before_sensitive = len(executed)
    pending_res = await manager.execute_tool_call(
        ToolCallRequest(
            tool_call_id="call_goal_1",
            tool_name="update_study_goal",
            arguments={"goal": "Master linear algebra"},
        ),
        context=ToolAuthorizationContext(
            authenticated_student_id=STUDENT_A,
            scopes=frozenset({"profile:write"}),
            feature="mentor",
        ),
    )
    assert pending_res.status is ToolExecutionStatus.AWAITING_APPROVAL
    assert pending_res.approval_status is ToolApprovalStatus.PENDING
    assert len(executed) == before_sensitive

    # 6. Explicitly rejected approval raises ToolAuthorizationError
    with pytest.raises(ToolAuthorizationError, match="rejected"):
        await manager.execute_tool_call(
            ToolCallRequest(
                tool_call_id="call_goal_1",
                tool_name="update_study_goal",
                arguments={"goal": "Master linear algebra"},
            ),
            context=ToolAuthorizationContext(
                authenticated_student_id=STUDENT_A,
                scopes=frozenset({"profile:write"}),
                feature="mentor",
                rejected_call_ids=frozenset({"call_goal_1"}),
            ),
        )

    # 7. Approved sensitive call executes once; duplicate replay blocked by idempotency guard
    seen_sensitive: set[str] = set()
    approved_ctx = ToolAuthorizationContext(
        authenticated_student_id=STUDENT_A,
        scopes=frozenset({"profile:write"}),
        feature="mentor",
        approved_call_ids=frozenset({"call_goal_1"}),
    )
    approved_res = await manager.execute_tool_call(
        ToolCallRequest(
            tool_call_id="call_goal_1",
            tool_name="update_study_goal",
            arguments={"goal": "Master linear algebra"},
        ),
        context=approved_ctx,
        executed_sensitive_call_ids=seen_sensitive,
    )
    assert approved_res.status is ToolExecutionStatus.COMPLETED
    assert approved_res.approval_status is ToolApprovalStatus.APPROVED

    with pytest.raises(ToolExecutionError, match="Duplicate execution blocked"):
        await manager.execute_tool_call(
            ToolCallRequest(
                tool_call_id="call_goal_1",
                tool_name="update_study_goal",
                arguments={"goal": "Master linear algebra"},
            ),
            context=approved_ctx,
            executed_sensitive_call_ids=seen_sensitive,
        )

    # 8. Missing handler fails cleanly
    reg_no_handler = ToolRegistry()
    reg_no_handler.register(_progress_tool())
    with pytest.raises(ToolExecutionError, match="No execution handler"):
        await ToolExecutor().execute_call(
            ToolCallRequest(
                tool_call_id="call_no_h",
                tool_name="get_learning_progress",
                arguments={"course_code": "CS101"},
            ),
            registry=reg_no_handler,
            context=ToolAuthorizationContext(
                authenticated_student_id=STUDENT_A,
                scopes=frozenset({"progress:read"}),
                feature="edututor",
            ),
        )
