"""Centralized StreamingManager coordinating Prompt, Conversation, and LLM streaming.

Contains zero vendor SDK imports. All model interactions flow strictly through the
Task 04 centralized `LLMManager` using Task 05 contracts.
"""

from __future__ import annotations

import asyncio
import inspect
from collections.abc import AsyncIterator, Awaitable, Callable, Mapping, Sequence
from typing import Any

from app.conversation.exceptions import ConversationError
from app.conversation.manager import ConversationManager
from app.conversation.models import ContextStrategy
from app.conversation.summaries import ConversationSummary
from app.llm.contracts import (
    FinishReason,
    GenerationConfig,
    GenerationRequest,
    StreamEventType,
)
from app.llm.exceptions import ProviderError
from app.llm.manager import LLMManager
from app.prompts.exceptions import PromptError
from app.prompts.manager import PromptManager
from app.streaming.events import StreamingEvent, StreamingEventType
from app.streaming.lifecycle import StreamLifecycleController

DisconnectChecker = Callable[[], Awaitable[bool]]


class StreamingManager:
    """Produces normalized, ordered, lifecycle-safe `StreamingEvent` streams."""

    async def stream_request(
        self,
        llm_manager: LLMManager,
        request: GenerationRequest,
        *,
        request_id: str,
        conversation_id: str | None = None,
        provider_id: str | None = None,
        context_metadata: dict[str, Any] | None = None,
        disconnect_checker: DisconnectChecker | None = None,
    ) -> AsyncIterator[StreamingEvent]:
        """Stream a validated Task 05 `GenerationRequest` through `LLMManager`.

        Guarantees:
          - Monotonic `sequence` numbers starting at 0.
          - Exactly one terminal event (`stream_complete`, `stream_error`, or
            `stream_cancelled`) when the stream ends naturally, fails, or is cancelled.
          - Progressive forwarding (zero full-response buffering).
          - Deterministic `aclose()` cleanup of the underlying provider iterator.
        """
        lifecycle = StreamLifecycleController(
            request_id=request_id,
            conversation_id=conversation_id,
        )
        effective_request = (
            request
            if request.request_id == request_id
            else request.model_copy(update={"request_id": request_id})
        )

        # Acquire provider iterator BEFORE emitting stream_start so pre-stream
        # configuration/capability errors fail cleanly as sanitized stream_error events.
        try:
            provider_iter = llm_manager.stream(effective_request, provider_id=provider_id)
        except ProviderError as error:
            yield lifecycle.emit_error(
                code=str(error.category),
                message=error.message,
                retryable=error.retryable,
            )
            return
        except Exception:  # noqa: BLE001 - never leak internal tracebacks or credentials.
            yield lifecycle.emit_error(
                code="provider_failure",
                message="Streaming generation could not be started.",
                retryable=True,
            )
            return

        resolved_provider = (
            provider_id or effective_request.provider or llm_manager.default_provider
        )
        resolved_model = effective_request.model or llm_manager.default_model
        yield lifecycle.emit_start(
            provider=resolved_provider,
            model=resolved_model,
        )

        if context_metadata:
            yield lifecycle.emit_metadata({"context": context_metadata})

        last_finish = FinishReason.UNKNOWN
        last_usage: dict[str, Any] | None = None
        last_provider = resolved_provider
        last_model = resolved_model

        try:
            async for chunk in provider_iter:
                if disconnect_checker is not None and await disconnect_checker():
                    yield lifecycle.emit_cancelled(reason="client_disconnected")
                    return

                last_provider = chunk.provider or last_provider
                last_model = chunk.model or last_model

                if chunk.event_type is StreamEventType.STARTED:
                    continue

                if chunk.event_type is StreamEventType.TEXT_DELTA:
                    if chunk.delta:
                        yield lifecycle.emit_delta(chunk.delta)
                    continue

                if chunk.event_type is StreamEventType.TOOL_CALL:
                    for tc in chunk.tool_calls:
                        yield lifecycle.emit_tool_event(
                            StreamingEventType.TOOL_CALL_READY,
                            {
                                "tool_call_id": tc.tool_call_id,
                                "tool_name": tc.tool_name,
                                "arguments": tc.arguments,
                            },
                        )
                    continue

                if chunk.event_type is StreamEventType.ERROR:
                    yield lifecycle.emit_error(
                        code=str(chunk.error_category or "provider_failure"),
                        message=chunk.error_message or "Model streaming failed.",
                        retryable=False,
                    )
                    return

                if chunk.event_type is StreamEventType.COMPLETED:
                    if chunk.finish_reason is not None:
                        last_finish = chunk.finish_reason
                    if chunk.usage is not None:
                        last_usage = chunk.usage.model_dump()
                    if not lifecycle.is_terminated:
                        if last_usage is not None:
                            yield lifecycle.emit_metadata(
                                {
                                    "usage": last_usage,
                                    "provider": last_provider,
                                    "model": last_model,
                                }
                            )
                        yield lifecycle.emit_complete(
                            finish_reason=str(last_finish),
                            provider=last_provider,
                            model=last_model,
                            usage=last_usage,
                        )
                    return

            # Empty/EOF stream without explicit COMPLETED chunk: terminate safely.
            if not lifecycle.is_terminated:
                yield lifecycle.emit_complete(
                    finish_reason=str(last_finish),
                    provider=last_provider,
                    model=last_model,
                    usage=last_usage,
                )
        except asyncio.CancelledError:
            if not lifecycle.is_terminated:
                lifecycle.emit_cancelled(reason="request_cancelled")
            raise
        except ProviderError as error:
            if not lifecycle.is_terminated:
                yield lifecycle.emit_error(
                    code=str(error.category),
                    message=error.message,
                    retryable=error.retryable,
                )
        except Exception:  # noqa: BLE001 - sanitize unexpected upstream errors.
            if not lifecycle.is_terminated:
                yield lifecycle.emit_error(
                    code="provider_failure",
                    message="Model streaming was interrupted unexpectedly.",
                    retryable=True,
                )
        finally:
            aclose = getattr(provider_iter, "aclose", None)
            if callable(aclose):
                outcome = aclose()
                if inspect.isawaitable(outcome):
                    await outcome

    async def stream_prompt_with_context(
        self,
        *,
        llm_manager: LLMManager,
        prompt_manager: PromptManager,
        conversation_manager: ConversationManager,
        prompt_id: str,
        request_id: str,
        variables: Mapping[str, Any] | None = None,
        trusted_variables: Mapping[str, Any] | None = None,
        version: str | None = None,
        history: Sequence[object] = (),
        conversation_id: str | None = None,
        provider_id: str | None = None,
        model: str | None = None,
        config_override: GenerationConfig | None = None,
        strategy: ContextStrategy | None = None,
        summary: ConversationSummary | None = None,
        extra_metadata: Mapping[str, str] | None = None,
        disconnect_checker: DisconnectChecker | None = None,
    ) -> AsyncIterator[StreamingEvent]:
        """Prepare context via Tasks 06-07 and stream normalized events through `LLMManager`."""
        try:
            prepared = conversation_manager.prepare_prompt_context(
                prompt_manager,
                prompt_id,
                variables=variables,
                trusted_variables=trusted_variables,
                version=version,
                history=history,
                conversation_id=conversation_id,
                llm_manager=llm_manager,
                provider_id=provider_id,
                model=model,
                config_override=config_override,
                strategy=strategy,
                summary=summary,
                request_id=request_id,
                extra_metadata=extra_metadata,
            )
        except (PromptError, ConversationError) as error:
            lifecycle = StreamLifecycleController(
                request_id=request_id,
                conversation_id=conversation_id,
            )
            yield lifecycle.emit_error(
                code=error.code.lower(),
                message=error.message,
                retryable=False,
            )
            return
        except ProviderError as error:
            lifecycle = StreamLifecycleController(
                request_id=request_id,
                conversation_id=conversation_id,
            )
            yield lifecycle.emit_error(
                code=str(error.category),
                message=error.message,
                retryable=error.retryable,
            )
            return

        async for event in self.stream_request(
            llm_manager,
            prepared.generation_request,
            request_id=request_id,
            conversation_id=prepared.context_metadata.conversation_id,
            provider_id=provider_id,
            context_metadata=prepared.context_metadata.model_dump(),
            disconnect_checker=disconnect_checker,
        ):
            yield event
