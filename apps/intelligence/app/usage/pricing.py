"""Configurable, versioned model pricing registry.

Pricing data is intentionally data-driven: no provider prices are hardcoded in
application logic. Operators supply verified definitions through configuration.
"""

from __future__ import annotations

import json
from collections.abc import Iterable
from datetime import UTC, date, datetime

from pydantic import TypeAdapter, ValidationError

from app.llm.contracts import validate_model_identifier, validate_provider_identifier
from app.usage.exceptions import PricingConfigurationError
from app.usage.schemas import ModelPricing

_PRICING_LIST_ADAPTER = TypeAdapter(list[ModelPricing])


class ModelPricingRegistry:
    """Registry of versioned provider/model pricing definitions."""

    def __init__(self, definitions: Iterable[ModelPricing] = ()) -> None:
        self._definitions: list[ModelPricing] = []
        for definition in definitions:
            self.register(definition)

    @classmethod
    def from_json(cls, raw: str | None) -> ModelPricingRegistry:
        """Parse a JSON array (or single object) of pricing definitions safely."""
        if raw is None or not raw.strip():
            return cls()
        try:
            decoded = json.loads(raw)
        except json.JSONDecodeError as error:
            raise PricingConfigurationError(
                "Model pricing configuration must be valid JSON."
            ) from error
        if isinstance(decoded, dict):
            decoded = [decoded]
        if not isinstance(decoded, list):
            raise PricingConfigurationError(
                "Model pricing configuration must be a JSON array of pricing definitions."
            )
        try:
            definitions = _PRICING_LIST_ADAPTER.validate_python(decoded)
        except ValidationError as error:
            fields = sorted(
                {
                    ".".join(str(part) for part in issue["loc"]) or "pricing"
                    for issue in error.errors()
                }
            )
            raise PricingConfigurationError(
                "Invalid model pricing configuration. Check fields: " + ", ".join(fields) + "."
            ) from None
        return cls(definitions)

    def register(self, pricing: ModelPricing) -> ModelPricing:
        """Register a pricing version, replacing an identical version/effective date."""
        provider = validate_provider_identifier(pricing.provider)
        model = validate_model_identifier(pricing.model)
        if provider != pricing.provider or model != pricing.model:
            raise PricingConfigurationError("Pricing provider/model identifiers must be canonical.")
        identity = (pricing.provider, pricing.model, pricing.version, pricing.effective_date)
        for index, existing in enumerate(self._definitions):
            existing_identity = (
                existing.provider,
                existing.model,
                existing.version,
                existing.effective_date,
            )
            if existing_identity == identity:
                self._definitions[index] = pricing
                return pricing
        self._definitions.append(pricing)
        return pricing

    def get(
        self,
        provider: str,
        model: str,
        *,
        as_of: date | None = None,
    ) -> ModelPricing | None:
        """Resolve the latest pricing effective on or before `as_of`."""
        normalized_provider = validate_provider_identifier(provider)
        normalized_model = validate_model_identifier(model)
        effective_on = as_of if as_of is not None else datetime.now(UTC).date()
        matching = [
            (index, definition)
            for index, definition in enumerate(self._definitions)
            if definition.provider == normalized_provider
            and definition.model == normalized_model
            and definition.effective_date <= effective_on
        ]
        if not matching:
            return None
        _, selected = max(matching, key=lambda item: (item[1].effective_date, item[0]))
        return selected

    def list_definitions(self) -> tuple[ModelPricing, ...]:
        """Return all registered pricing definitions in registration order."""
        return tuple(self._definitions)

    def __len__(self) -> int:
        return len(self._definitions)
