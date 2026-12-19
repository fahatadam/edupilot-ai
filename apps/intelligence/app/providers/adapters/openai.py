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
from app.schemas.agent import HistoryMessage
from app.schemas.responses import AgentResponse


class OpenAIProvider:
    """Optional OpenAI Responses API adapter (store=False, zero automatic retries)."""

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
            return AgentResponse(content=result.output_text, provider="openai", model=self.model)
        except (APIError, ValidationError) as error:
            raise ProviderUnavailable("Model generation failed.") from error
        finally:
            await self.client.close()
