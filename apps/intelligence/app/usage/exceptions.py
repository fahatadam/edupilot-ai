"""Domain exceptions for usage accounting, pricing, and persistence."""


class UsageError(Exception):
    """Base exception for sanitized usage-monitoring failures."""


class PricingConfigurationError(UsageError):
    """Raised when configured model pricing cannot be parsed or validated."""


class UsageRepositoryError(UsageError):
    """Raised when a usage repository cannot persist or query records."""
