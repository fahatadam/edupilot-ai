class ProviderNotConfigured(Exception):
    """Raised when real generation is unavailable."""


class ProviderUnavailable(Exception):
    """Sanitized model provider failure."""
