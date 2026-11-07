from openai import APIError, AsyncOpenAI
from openai.types.responses import ResponseInputParam
from pydantic import ValidationError

from app.core.config import Settings
from app.core.errors import ProviderNotConfigured, ProviderUnavailable
from app.schemas.agents import AgentResponse, HistoryMessage


class OpenAIProvider:
    def __init__(self, settings: Settings) -> None:
        if not settings.openai_api_key or not settings.openai_model:
            raise ProviderNotConfigured("OPENAI_API_KEY and OPENAI_MODEL are required.")
        self.model = settings.openai_model
        self.client = AsyncOpenAI(
            api_key=settings.openai_api_key.get_secret_value(),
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
                max_output_tokens=2000,
            )
            return AgentResponse(content=result.output_text, provider="openai", model=self.model)
        except (APIError, ValidationError) as error:
            raise ProviderUnavailable("Model generation failed.") from error
        finally:
            await self.client.close()
