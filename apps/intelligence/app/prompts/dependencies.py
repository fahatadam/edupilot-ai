"""FastAPI dependency injection helpers for the centralized PromptManager."""

from __future__ import annotations

from fastapi import Request

from app.prompts.manager import PromptManager


def build_prompt_manager() -> PromptManager:
    """Construct a PromptManager preloaded with built-in EduPilot AI prompt templates."""
    return PromptManager()


def get_prompt_manager(request: Request) -> PromptManager:
    """FastAPI dependency returning the lifespan-managed PromptManager instance."""
    manager = getattr(request.app.state, "prompt_manager", None)
    if isinstance(manager, PromptManager):
        return manager
    created = build_prompt_manager()
    request.app.state.prompt_manager = created
    return created
