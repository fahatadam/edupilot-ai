"""FastAPI dependency injection helpers for StructuredOutputManager."""

from __future__ import annotations

from fastapi import Request

from app.structured_output.manager import StructuredOutputManager


def build_structured_output_manager() -> StructuredOutputManager:
    """Construct a default StructuredOutputManager."""
    return StructuredOutputManager()


def get_structured_output_manager(request: Request) -> StructuredOutputManager:
    """FastAPI dependency returning the lifespan-managed StructuredOutputManager."""
    manager = getattr(request.app.state, "structured_output_manager", None)
    if isinstance(manager, StructuredOutputManager):
        return manager
    created = build_structured_output_manager()
    request.app.state.structured_output_manager = created
    return created
