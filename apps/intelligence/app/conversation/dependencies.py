"""FastAPI dependency injection helpers for the centralized ConversationManager."""

from __future__ import annotations

from fastapi import Request

from app.conversation.manager import ConversationManager


def build_conversation_manager() -> ConversationManager:
    """Construct a default ConversationManager instance."""
    return ConversationManager()


def get_conversation_manager(request: Request) -> ConversationManager:
    """FastAPI dependency returning the lifespan-managed ConversationManager instance."""
    manager = getattr(request.app.state, "conversation_manager", None)
    if isinstance(manager, ConversationManager):
        return manager
    created = build_conversation_manager()
    request.app.state.conversation_manager = created
    return created
