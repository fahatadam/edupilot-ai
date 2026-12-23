"""Authenticated internal SSE streaming endpoint invoked solely by NestJS."""

from __future__ import annotations

import inspect
from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse

from app.conversation import ConversationManager, get_conversation_manager
from app.core.constants import SECURITY_HEADERS
from app.core.security import verify_backend
from app.llm import LLMManager, get_llm_manager
from app.observability import bind_usage_context
from app.prompts import PromptManager, get_prompt_manager
from app.schemas.requests import AgentStreamRequest
from app.streaming import (
    SSE_CONTENT_TYPE,
    SSE_RESPONSE_HEADERS,
    SseEventSerializer,
    StreamingManager,
    get_sse_serializer,
    get_streaming_manager,
)

router = APIRouter()

_AGENT_PROMPT_IDS: dict[str, str] = {
    "edututor": "edututor.concept_explanation",
    "mentor": "mentor.academic_guidance",
}


def _build_prompt_variables(request: AgentStreamRequest) -> dict[str, object]:
    """Map AgentStreamRequest fields into validated Task 06 prompt variables.

    Student identity (`studentId`) is intentionally excluded from LLM prompts.
    """
    study_level = request.context.studyLevel if request.context.studyLevel is not None else 200
    career_goal = (request.context.careerGoal or "").strip()

    if request.agent == "mentor":
        return {
            "student_goal": request.message,
            "study_level": study_level,
            "current_focus": career_goal or "Not specified",
        }
    return {
        "question": request.message,
        "study_level": study_level,
        "course_context": career_goal or "General university curriculum",
    }


@router.post(
    "/agents/stream",
    dependencies=[Depends(verify_backend)],
)
async def stream_agent(
    payload: AgentStreamRequest,
    http_request: Request,
    llm_manager: Annotated[LLMManager, Depends(get_llm_manager)],
    prompt_manager: Annotated[PromptManager, Depends(get_prompt_manager)],
    conversation_manager: Annotated[ConversationManager, Depends(get_conversation_manager)],
    streaming_manager: Annotated[StreamingManager, Depends(get_streaming_manager)],
    sse_serializer: Annotated[SseEventSerializer, Depends(get_sse_serializer)],
) -> StreamingResponse:
    """Stream normalized SSE events for an authenticated NestJS request."""
    default_provider = llm_manager.default_provider
    if default_provider is None or not llm_manager.is_provider_ready(default_provider):
        raise HTTPException(status_code=503, detail="A model provider is not configured.")

    prompt_id = _AGENT_PROMPT_IDS[payload.agent]
    variables = _build_prompt_variables(payload)
    request_id = getattr(http_request.state, "request_id", "unavailable")
    conversation_id = str(payload.conversationId) if payload.conversationId is not None else None
    history_payload = [
        {
            "role": turn.role,
            "content": turn.content,
            "conversation_id": conversation_id,
            "sequence": idx,
        }
        for idx, turn in enumerate(payload.history)
    ]

    async def _sse_generator() -> AsyncIterator[str]:
        with bind_usage_context(
            request_id=request_id,
            feature=payload.agent,
            module="intelligence",
        ):
            event_stream = streaming_manager.stream_prompt_with_context(
                llm_manager=llm_manager,
                prompt_manager=prompt_manager,
                conversation_manager=conversation_manager,
                prompt_id=prompt_id,
                request_id=request_id,
                variables=variables,
                history=history_payload,
                conversation_id=conversation_id,
                disconnect_checker=http_request.is_disconnected,
            )
            try:
                async for event in event_stream:
                    yield sse_serializer.serialize(event)
            finally:
                aclose = getattr(event_stream, "aclose", None)
                if callable(aclose):
                    outcome = aclose()
                    if inspect.isawaitable(outcome):
                        await outcome

    headers = {**SECURITY_HEADERS, **SSE_RESPONSE_HEADERS}
    return StreamingResponse(
        _sse_generator(),
        media_type=SSE_CONTENT_TYPE,
        headers=headers,
    )
