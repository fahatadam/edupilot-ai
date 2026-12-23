"""Deterministic cost estimation over provider-independent token usage."""

from __future__ import annotations

from datetime import date
from decimal import ROUND_HALF_UP, Decimal

from app.llm.contracts import TokenUsage
from app.usage.pricing import ModelPricingRegistry
from app.usage.schemas import (
    CostEstimate,
    CostUnavailableReason,
    ModelPricing,
    PricingUnit,
)

_MONEY_QUANTUM = Decimal("0.000000000001")
_TOKEN_UNIT_DIVISORS: dict[PricingUnit, Decimal] = {
    PricingUnit.PER_TOKEN: Decimal(1),
    PricingUnit.PER_THOUSAND_TOKENS: Decimal(1_000),
    PricingUnit.PER_MILLION_TOKENS: Decimal(1_000_000),
}


def _round_money(value: Decimal) -> Decimal:
    return value.quantize(_MONEY_QUANTUM, rounding=ROUND_HALF_UP)


def _token_cost(tokens: int, price: Decimal, unit: PricingUnit) -> Decimal:
    return _round_money((Decimal(tokens) * price) / _TOKEN_UNIT_DIVISORS[unit])


class CostCalculator:
    """Calculates clearly-labeled cost estimates using configured pricing data."""

    def __init__(self, registry: ModelPricingRegistry | None = None) -> None:
        self._registry = registry if registry is not None else ModelPricingRegistry()

    @property
    def registry(self) -> ModelPricingRegistry:
        return self._registry

    def calculate(
        self,
        provider: str,
        model: str,
        usage: TokenUsage | None,
        *,
        as_of: date | None = None,
    ) -> CostEstimate:
        """Estimate cost for a model interaction without inventing unknown values."""
        pricing = self._registry.get(provider, model, as_of=as_of)
        if pricing is None:
            return CostEstimate(
                available=False,
                complete=False,
                reason=CostUnavailableReason.UNKNOWN_MODEL_PRICING,
            )

        pricing_context = {
            "currency": pricing.currency,
            "pricing_version": pricing.version,
            "pricing_effective_date": pricing.effective_date,
        }
        if usage is None:
            return CostEstimate(
                available=False,
                complete=False,
                reason=CostUnavailableReason.MISSING_TOKEN_USAGE,
                **pricing_context,
            )

        input_cost, cached_input_cost, cached_discount_unpriced = self._input_cost(pricing, usage)
        output_cost = (
            _token_cost(usage.completion_tokens, pricing.output_price, pricing.pricing_unit)
            if usage.completion_tokens is not None
            else None
        )

        unpriced: list[str] = []
        if cached_discount_unpriced:
            unpriced.append("cached_input_discount")
        reasoning_cost: Decimal | None = None
        if usage.reasoning_tokens is not None and usage.reasoning_tokens > 0:
            if pricing.reasoning_price is not None:
                reasoning_cost = _token_cost(
                    usage.reasoning_tokens,
                    pricing.reasoning_price,
                    pricing.pricing_unit,
                )
            else:
                unpriced.append("reasoning")

        tool_cost: Decimal | None = None
        if usage.tool_use_prompt_tokens is not None and usage.tool_use_prompt_tokens > 0:
            if pricing.tool_use_prompt_price is not None:
                tool_cost = _token_cost(
                    usage.tool_use_prompt_tokens,
                    pricing.tool_use_prompt_price,
                    pricing.pricing_unit,
                )
            else:
                unpriced.append("tool_use_prompt")

        if input_cost is None or output_cost is None:
            reason = (
                CostUnavailableReason.MISSING_INPUT_TOKENS
                if input_cost is None
                else CostUnavailableReason.MISSING_OUTPUT_TOKENS
            )
            if usage.prompt_tokens is None and usage.completion_tokens is None:
                reason = CostUnavailableReason.MISSING_TOKEN_USAGE
            return CostEstimate(
                available=False,
                complete=False,
                input_cost=input_cost,
                output_cost=output_cost,
                cached_input_cost=cached_input_cost,
                reasoning_cost=reasoning_cost,
                tool_use_prompt_cost=tool_cost,
                total_cost=None,
                reason=reason,
                unpriced_categories=tuple(unpriced),
                **pricing_context,
            )

        total_cost = input_cost + output_cost
        if reasoning_cost is not None:
            total_cost += reasoning_cost
        if tool_cost is not None:
            total_cost += tool_cost
        total_cost = _round_money(total_cost)
        return CostEstimate(
            available=True,
            complete=not unpriced,
            input_cost=input_cost,
            output_cost=output_cost,
            cached_input_cost=cached_input_cost,
            reasoning_cost=reasoning_cost,
            tool_use_prompt_cost=tool_cost,
            total_cost=total_cost,
            unpriced_categories=tuple(unpriced),
            **pricing_context,
        )

    def _input_cost(
        self,
        pricing: ModelPricing,
        usage: TokenUsage,
    ) -> tuple[Decimal | None, Decimal | None, bool]:
        if usage.prompt_tokens is None:
            return None, None, False

        cached_tokens = usage.cached_tokens or 0
        if cached_tokens > 0:
            if pricing.cached_input_price is not None:
                applied_cached = min(cached_tokens, usage.prompt_tokens)
                cached_cost = _token_cost(
                    applied_cached,
                    pricing.cached_input_price,
                    pricing.pricing_unit,
                )
                uncached_cost = _token_cost(
                    usage.prompt_tokens - applied_cached,
                    pricing.input_price,
                    pricing.pricing_unit,
                )
                return _round_money(cached_cost + uncached_cost), cached_cost, False
            # Without a cached-input rate, charge every prompt token at the standard
            # input rate but flag that the estimate cannot reflect cached discounts.
            return (
                _token_cost(usage.prompt_tokens, pricing.input_price, pricing.pricing_unit),
                None,
                True,
            )

        return (
            _token_cost(usage.prompt_tokens, pricing.input_price, pricing.pricing_unit),
            None,
            False,
        )
