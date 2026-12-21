from __future__ import annotations

from collections.abc import AsyncIterator, Callable
from contextlib import AbstractAsyncContextManager, asynccontextmanager

from fastapi import FastAPI

from app.conversation.dependencies import build_conversation_manager
from app.conversation.manager import ConversationManager
from app.core.config import Settings, get_settings
from app.llm.dependencies import build_llm_manager
from app.llm.manager import LLMManager
from app.prompts.dependencies import build_prompt_manager
from app.prompts.manager import PromptManager


def build_lifespan(
    default_settings: Settings | None = None,
    llm_manager: LLMManager | None = None,
    prompt_manager: PromptManager | None = None,
    conversation_manager: ConversationManager | None = None,
) -> Callable[[FastAPI], AbstractAsyncContextManager[None]]:
    """Build the FastAPI lifespan context manager for LLMManager startup and shutdown.

    Deliberately performs zero outbound network requests at startup; provider client
    pools are initialized locally and closed deterministically on shutdown.
    """

    @asynccontextmanager
    async def _lifespan(application: FastAPI) -> AsyncIterator[None]:
        manager = llm_manager
        if manager is None:
            override_fn = application.dependency_overrides.get(get_settings)
            active_settings: Settings = (
                override_fn()
                if callable(override_fn)
                else (default_settings if default_settings is not None else get_settings())
            )
            manager = build_llm_manager(active_settings)

        await manager.startup(strict=False)
        application.state.llm_manager = manager
        application.state.prompt_manager = (
            prompt_manager if prompt_manager is not None else build_prompt_manager()
        )
        application.state.conversation_manager = (
            conversation_manager
            if conversation_manager is not None
            else build_conversation_manager()
        )
        try:
            yield
        finally:
            await manager.shutdown()

    return _lifespan


lifespan = build_lifespan()
