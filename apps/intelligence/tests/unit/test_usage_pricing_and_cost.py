"""Unit tests for versioned model pricing and deterministic cost estimation."""

from __future__ import annotations

import json
from datetime import date
from decimal import Decimal
from typing import Any

import pytest

from app.llm.contracts import TokenUsage
from app.usage import (
    CostCalculator,
    CostUnavailableReason,
    ModelPricing,
    ModelPricingRegistry,
    PricingConfigurationError,
    PricingUnit,
)


def _pricing(**overrides: Any) -> ModelPricing:
    values: dict[str, Any] = {
        "provider": "test-provider",
        "model": "test-model",
        "currency": "USD",
        "pricing_unit": PricingUnit.PER_MILLION_TOKENS,
        "input_price": Decimal("1.50"),
        "output_price": Decimal("6.00"),
        "effective_date": date(2026, 1, 1),
        "version": "2026-01",
    }
    values.update(overrides)
    return ModelPricing(**values)


def _cost(pricing: ModelPricing, **overrides: Any) -> CostCalculator:
    del overrides
    return CostCalculator(ModelPricingRegistry([pricing]))


def test_registry_parses_json_array_single_object_and_empty_values() -> None:
    definition = {
        "provider": "test-provider",
        "model": "test-model",
        "currency": "usd",
        "pricing_unit": "per_million_tokens",
        "input_price": "1.25",
        "output_price": "5.00",
        "effective_date": "2026-01-01",
        "version": "v1",
    }

    from_array = ModelPricingRegistry.from_json(json.dumps([definition]))
    assert len(from_array) == 1
    loaded = from_array.get("test-provider", "test-model", as_of=date(2026, 6, 1))
    assert loaded is not None
    assert loaded.currency == "USD"
    assert loaded.input_price == Decimal("1.25")

    from_object = ModelPricingRegistry.from_json(json.dumps(definition))
    assert len(from_object) == 1

    assert len(ModelPricingRegistry.from_json(None)) == 0
    assert len(ModelPricingRegistry.from_json("")) == 0
    assert len(ModelPricingRegistry.from_json("   ")) == 0


def test_registry_rejects_invalid_configuration_without_leaking_values() -> None:
    with pytest.raises(PricingConfigurationError, match="valid JSON"):
        ModelPricingRegistry.from_json("{not-json")

    with pytest.raises(PricingConfigurationError, match="JSON array"):
        ModelPricingRegistry.from_json("123")

    bad_definition = {
        "provider": "test-provider",
        "model": "test-model",
        "currency": "USD",
        "input_price": "-1",
        "output_price": "2",
        "effective_date": "not-a-date",
        "version": "v1",
        "unexpected_secret": "sk-never-echo-this-value",
    }
    with pytest.raises(PricingConfigurationError) as error:
        ModelPricingRegistry.from_json(json.dumps(bad_definition))
    message = str(error.value)
    assert "Invalid model pricing configuration" in message
    assert "sk-never-echo-this-value" not in message


def test_registry_selects_latest_effective_version_and_ignores_future_dates() -> None:
    registry = ModelPricingRegistry(
        [
            _pricing(version="v1", effective_date=date(2025, 1, 1), input_price=Decimal(1)),
            _pricing(version="v2", effective_date=date(2026, 1, 1), input_price=Decimal(2)),
        ]
    )

    assert registry.get("test-provider", "test-model", as_of=date(2024, 12, 31)) is None
    v1 = registry.get("test-provider", "test-model", as_of=date(2025, 6, 1))
    v2 = registry.get("test-provider", "test-model", as_of=date(2026, 6, 1))
    assert v1 is not None and v1.version == "v1" and v1.input_price == Decimal(1)
    assert v2 is not None and v2.version == "v2" and v2.input_price == Decimal(2)

    # Unrelated provider/model pairs never collide.
    assert registry.get("other-provider", "test-model", as_of=date(2026, 6, 1)) is None
    assert registry.get("test-provider", "other-model", as_of=date(2026, 6, 1)) is None


def test_registry_replaces_identical_version_and_effective_date() -> None:
    registry = ModelPricingRegistry([_pricing(input_price=Decimal(1))])
    registry.register(_pricing(input_price=Decimal(3)))
    assert len(registry) == 1
    selected = registry.get("test-provider", "test-model", as_of=date(2026, 6, 1))
    assert selected is not None
    assert selected.input_price == Decimal(3)
    assert len(registry.list_definitions()) == 1


def test_cost_calculator_per_million_input_output_and_total() -> None:
    calculator = _cost(_pricing())
    estimate = calculator.calculate(
        "test-provider",
        "test-model",
        TokenUsage(prompt_tokens=1_000_000, completion_tokens=500_000, total_tokens=1_500_000),
        as_of=date(2026, 12, 22),
    )
    assert estimate.available is True
    assert estimate.complete is True
    assert estimate.input_cost == Decimal("1.5")
    assert estimate.output_cost == Decimal("3.0")
    assert estimate.total_cost == Decimal("4.5")
    assert estimate.currency == "USD"
    assert estimate.pricing_version == "2026-01"
    assert estimate.pricing_effective_date == date(2026, 1, 1)
    assert estimate.is_estimate is True
    assert estimate.unpriced_categories == ()


def test_cost_calculator_distinguishes_providers_and_models() -> None:
    registry = ModelPricingRegistry(
        [
            _pricing(
                provider="provider-a",
                model="shared-model",
                input_price=Decimal(1),
                output_price=Decimal(2),
            ),
            _pricing(
                provider="provider-b",
                model="shared-model",
                input_price=Decimal(3),
                output_price=Decimal(4),
            ),
            _pricing(
                provider="provider-a",
                model="other-model",
                input_price=Decimal(5),
                output_price=Decimal(6),
            ),
        ]
    )
    calculator = CostCalculator(registry)
    usage = TokenUsage(prompt_tokens=1_000_000, completion_tokens=1_000_000, total_tokens=2_000_000)
    as_of = date(2026, 12, 22)

    a = calculator.calculate("provider-a", "shared-model", usage, as_of=as_of)
    b = calculator.calculate("provider-b", "shared-model", usage, as_of=as_of)
    other = calculator.calculate("provider-a", "other-model", usage, as_of=as_of)
    assert a.total_cost == Decimal(3)
    assert b.total_cost == Decimal(7)
    assert other.total_cost == Decimal(11)


def test_cost_calculator_units_precision_and_half_up_rounding() -> None:
    per_thousand = _cost(
        _pricing(
            pricing_unit=PricingUnit.PER_THOUSAND_TOKENS,
            input_price=Decimal("0.002"),
            output_price=Decimal("0.004"),
        )
    ).calculate(
        "test-provider",
        "test-model",
        TokenUsage(prompt_tokens=1500, completion_tokens=500, total_tokens=2000),
        as_of=date(2026, 12, 22),
    )
    assert per_thousand.input_cost == Decimal("0.003")
    assert per_thousand.output_cost == Decimal("0.002")
    assert per_thousand.total_cost == Decimal("0.005")

    per_token = _cost(
        _pricing(
            pricing_unit=PricingUnit.PER_TOKEN,
            input_price=Decimal("0.001"),
            output_price=Decimal("0.002"),
        )
    ).calculate(
        "test-provider",
        "test-model",
        TokenUsage(prompt_tokens=3, completion_tokens=2, total_tokens=5),
        as_of=date(2026, 12, 22),
    )
    assert per_token.input_cost == Decimal("0.003")
    assert per_token.output_cost == Decimal("0.004")
    assert per_token.total_cost == Decimal("0.007")

    half_up = _cost(
        _pricing(
            pricing_unit=PricingUnit.PER_TOKEN,
            input_price=Decimal("0.0000000000005"),
            output_price=Decimal(0),
        )
    ).calculate(
        "test-provider",
        "test-model",
        TokenUsage(prompt_tokens=1, completion_tokens=0, total_tokens=1),
        as_of=date(2026, 12, 22),
    )
    assert half_up.input_cost == Decimal("0.000000000001")
    assert half_up.total_cost == Decimal("0.000000000001")


def test_cost_calculator_cached_pricing_and_conservative_fallback() -> None:
    usage = TokenUsage(
        prompt_tokens=1000,
        completion_tokens=100,
        total_tokens=1100,
        cached_tokens=400,
    )
    priced = _cost(
        _pricing(
            input_price=Decimal("2.00"),
            output_price=Decimal("4.00"),
            cached_input_price=Decimal("0.50"),
        )
    ).calculate("test-provider", "test-model", usage, as_of=date(2026, 12, 22))
    assert priced.available is True
    assert priced.complete is True
    assert priced.cached_input_cost == Decimal("0.0002")
    assert priced.input_cost == Decimal("0.0014")
    assert priced.output_cost == Decimal("0.0004")
    assert priced.total_cost == Decimal("0.0018")

    fallback = _cost(_pricing(input_price=Decimal("2.00"), output_price=Decimal("4.00"))).calculate(
        "test-provider", "test-model", usage, as_of=date(2026, 12, 22)
    )
    assert fallback.available is True
    assert fallback.complete is False
    assert fallback.cached_input_cost is None
    assert fallback.input_cost == Decimal("0.002")
    assert fallback.total_cost == Decimal("0.0024")
    assert fallback.unpriced_categories == ("cached_input_discount",)

    zero_cached = _cost(
        _pricing(input_price=Decimal("2.00"), output_price=Decimal("4.00"))
    ).calculate(
        "test-provider",
        "test-model",
        TokenUsage(prompt_tokens=1000, completion_tokens=100, total_tokens=1100, cached_tokens=0),
        as_of=date(2026, 12, 22),
    )
    assert zero_cached.complete is True
    assert zero_cached.unpriced_categories == ()


def test_cost_calculator_reasoning_and_tool_use_categories() -> None:
    usage = TokenUsage(
        prompt_tokens=1000,
        completion_tokens=100,
        total_tokens=1200,
        reasoning_tokens=50,
        tool_use_prompt_tokens=50,
    )
    with_rates = _cost(
        _pricing(
            input_price=Decimal("2.00"),
            output_price=Decimal("4.00"),
            reasoning_price=Decimal("4.00"),
            tool_use_prompt_price=Decimal("1.00"),
        )
    ).calculate("test-provider", "test-model", usage, as_of=date(2026, 12, 22))
    assert with_rates.available is True
    assert with_rates.complete is True
    assert with_rates.reasoning_cost == Decimal("0.0002")
    assert with_rates.tool_use_prompt_cost == Decimal("0.00005")
    assert with_rates.total_cost == Decimal("0.00265")

    without_rates = _cost(
        _pricing(input_price=Decimal("2.00"), output_price=Decimal("4.00"))
    ).calculate("test-provider", "test-model", usage, as_of=date(2026, 12, 22))
    assert without_rates.available is True
    assert without_rates.complete is False
    assert without_rates.reasoning_cost is None
    assert without_rates.tool_use_prompt_cost is None
    assert without_rates.total_cost == Decimal("0.0024")
    assert without_rates.unpriced_categories == ("reasoning", "tool_use_prompt")


def test_cost_calculator_unknown_pricing_missing_usage_and_partial_usage() -> None:
    calculator = _cost(_pricing())
    as_of = date(2026, 12, 22)
    usage = TokenUsage(prompt_tokens=1000, completion_tokens=100, total_tokens=1100)

    unknown = calculator.calculate("unknown-provider", "unknown-model", usage, as_of=as_of)
    assert unknown.available is False
    assert unknown.complete is False
    assert unknown.total_cost is None
    assert unknown.currency is None
    assert unknown.reason is CostUnavailableReason.UNKNOWN_MODEL_PRICING

    no_usage = calculator.calculate("test-provider", "test-model", None, as_of=as_of)
    assert no_usage.available is False
    assert no_usage.total_cost is None
    assert no_usage.reason is CostUnavailableReason.MISSING_TOKEN_USAGE
    assert no_usage.currency == "USD"
    assert no_usage.pricing_version == "2026-01"

    missing_input = calculator.calculate(
        "test-provider",
        "test-model",
        TokenUsage(completion_tokens=100),
        as_of=as_of,
    )
    assert missing_input.available is False
    assert missing_input.reason is CostUnavailableReason.MISSING_INPUT_TOKENS
    assert missing_input.input_cost is None
    assert missing_input.output_cost == Decimal("0.0006")
    assert missing_input.total_cost is None

    missing_output = calculator.calculate(
        "test-provider",
        "test-model",
        TokenUsage(prompt_tokens=1000),
        as_of=as_of,
    )
    assert missing_output.available is False
    assert missing_output.reason is CostUnavailableReason.MISSING_OUTPUT_TOKENS
    assert missing_output.input_cost == Decimal("0.0015")
    assert missing_output.output_cost is None
    assert missing_output.total_cost is None

    all_missing = calculator.calculate(
        "test-provider",
        "test-model",
        TokenUsage(),
        as_of=as_of,
    )
    assert all_missing.available is False
    assert all_missing.reason is CostUnavailableReason.MISSING_TOKEN_USAGE

    genuine_zero = calculator.calculate(
        "test-provider",
        "test-model",
        TokenUsage(prompt_tokens=0, completion_tokens=0, total_tokens=0),
        as_of=as_of,
    )
    assert genuine_zero.available is True
    assert genuine_zero.total_cost == Decimal(0)


def test_cost_calculator_tracks_pricing_version_by_effective_date() -> None:
    registry = ModelPricingRegistry(
        [
            _pricing(
                version="v1",
                effective_date=date(2025, 1, 1),
                input_price=Decimal(1),
                output_price=Decimal(2),
            ),
            _pricing(
                version="v2",
                effective_date=date(2026, 1, 1),
                input_price=Decimal(3),
                output_price=Decimal(4),
            ),
        ]
    )
    calculator = CostCalculator(registry)
    usage = TokenUsage(prompt_tokens=1_000_000, completion_tokens=1_000_000, total_tokens=2_000_000)

    old = calculator.calculate("test-provider", "test-model", usage, as_of=date(2025, 6, 1))
    assert old.pricing_version == "v1"
    assert old.pricing_effective_date == date(2025, 1, 1)
    assert old.total_cost == Decimal(3)

    new = calculator.calculate("test-provider", "test-model", usage, as_of=date(2026, 6, 1))
    assert new.pricing_version == "v2"
    assert new.pricing_effective_date == date(2026, 1, 1)
    assert new.total_cost == Decimal(7)

    future = calculator.calculate("test-provider", "test-model", usage, as_of=date(2024, 6, 1))
    assert future.available is False
    assert future.reason is CostUnavailableReason.UNKNOWN_MODEL_PRICING
