from openai import APIError, AsyncOpenAI
from openai.types.responses import ResponseInputParam
from pydantic import ValidationError

from app.core.config import Settings
from app.core.constants import (
    MAX_OUTPUT_TOKENS,
    PLACEHOLDER_OPENAI_API_KEY,
    PLACEHOLDER_OPENAI_MODEL,
)
from app.core.exceptions import ProviderNotConfigured, ProviderUnavailable
from app.llm.contracts import TokenUsage
from app.schemas.agent import HistoryMessage
from app.schemas.responses import AgentResponse
from app.usage.collector import normalize_usage_values


def _safe_count(value: object) -> int | None:
    if isinstance(value, int) and not isinstance(value, bool) and value >= 0:
        return value
    return None


def _first_count(*values: object) -> int | None:
    for value in values:
        parsed = _safe_count(value)
        if parsed is not None:
            return parsed
    return None


def _extract_openai_usage(usage: object) -> TokenUsage | None:
    if usage is None:
        return None
    input_details = getattr(usage, "input_tokens_details", None)
    output_details = getattr(usage, "output_tokens_details", None)
    return normalize_usage_values(
        prompt_tokens=_first_count(
            getattr(usage, "input_tokens", None),
            getattr(usage, "prompt_tokens", None),
        ),
        completion_tokens=_first_count(
            getattr(usage, "output_tokens", None),
            getattr(usage, "completion_tokens", None),
        ),
        total_tokens=_safe_count(getattr(usage, "total_tokens", None)),
        cached_tokens=_safe_count(getattr(input_details, "cached_tokens", None)),
        reasoning_tokens=_safe_count(getattr(output_details, "reasoning_tokens", None)),
    )


class OpenAIProvider:
    """Optional OpenAI Responses API adapter (store=False, zero automatic retries)."""

    provider_id = "openai"

    def __init__(self, settings: Settings) -> None:
        api_key = (
            settings.openai_api_key.get_secret_value().strip() if settings.openai_api_key else ""
        )
        model = settings.openai_model.strip() if settings.openai_model else ""
        if (
            not api_key
            or not model
            or api_key == PLACEHOLDER_OPENAI_API_KEY
            or model == PLACEHOLDER_OPENAI_MODEL
        ):
            raise ProviderNotConfigured("OPENAI_API_KEY and OPENAI_MODEL are required.")
        self.model = model
        self.client = AsyncOpenAI(
            api_key=api_key,
            timeout=settings.model_timeout_seconds,
            max_retries=0,
        )

    async def generate(
        self, *, instructions: str, message: str, history: list[HistoryMessage]
    ) -> AgentResponse:
        response, _ = await self.generate_with_usage(
            instructions=instructions,
            message=message,
            history=history,
        )
        return response

    async def generate_with_usage(
        self, *, instructions: str, message: str, history: list[HistoryMessage]
    ) -> tuple[AgentResponse, TokenUsage | None]:
        messages: ResponseInputParam = [
            {"role": item.role, "content": item.content} for item in history
        ]
        messages.append({"role": "user", "content": message})
        try:
            result = await self.client.responses.create(
                model=self.model,
                instructions=instructions,
                input=messages,
                store=False,
                max_output_tokens=MAX_OUTPUT_TOKENS,
            )
            response = AgentResponse(
                content=result.output_text,
                provider="openai",
                model=self.model,
            )
            return response, _extract_openai_usage(getattr(result, "usage", None))
        except (APIError, ValidationError) as error:
            raise ProviderUnavailable("Model generation failed.") from error
        finally:
            await self.client.close()
