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
from app.streaming.dependencies import build_sse_serializer, build_streaming_manager
from app.streaming.manager import StreamingManager
from app.streaming.serializer import SseEventSerializer
from app.structured_output.dependencies import build_structured_output_manager
from app.structured_output.manager import StructuredOutputManager
from app.tools.dependencies import build_tool_manager
from app.tools.manager import ToolManager


def build_lifespan(
    default_settings: Settings | None = None,
    llm_manager: LLMManager | None = None,
    prompt_manager: PromptManager | None = None,
    conversation_manager: ConversationManager | None = None,
    streaming_manager: StreamingManager | None = None,
    sse_serializer: SseEventSerializer | None = None,
    tool_manager: ToolManager | None = None,
    structured_output_manager: StructuredOutputManager | None = None,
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
        application.state.observability_manager = manager.observability
        application.state.prompt_manager = (
            prompt_manager if prompt_manager is not None else build_prompt_manager()
        )
        application.state.conversation_manager = (
            conversation_manager
            if conversation_manager is not None
            else build_conversation_manager()
        )
        application.state.streaming_manager = (
            streaming_manager if streaming_manager is not None else build_streaming_manager()
        )
        application.state.sse_serializer = (
            sse_serializer if sse_serializer is not None else build_sse_serializer()
        )
        application.state.tool_manager = (
            tool_manager if tool_manager is not None else build_tool_manager()
        )
        application.state.structured_output_manager = (
            structured_output_manager
            if structured_output_manager is not None
            else build_structured_output_manager()
        )
        try:
            yield
        finally:
            await manager.shutdown()

    return _lifespan


lifespan = build_lifespan()
