"""FastAPI dependency injection helpers for the centralized ToolManager."""

from __future__ import annotations

from fastapi import Request

from app.tools.manager import ToolManager


def build_tool_manager() -> ToolManager:
    """Construct a default ToolManager with an empty, explicitly controlled ToolRegistry."""
    return ToolManager()


def get_tool_manager(request: Request) -> ToolManager:
    """FastAPI dependency returning the lifespan-managed ToolManager instance."""
    manager = getattr(request.app.state, "tool_manager", None)
    if isinstance(manager, ToolManager):
        return manager
    created = build_tool_manager()
    request.app.state.tool_manager = created
    return created
