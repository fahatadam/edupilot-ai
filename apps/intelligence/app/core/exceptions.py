"""Domain exceptions mapped to sanitized HTTP error responses at the API boundary."""


class ProviderNotConfigured(Exception):
    """Raised when real model generation is unavailable or unconfigured."""


class ProviderUnavailable(Exception):
    """Raised for sanitized model provider failures."""
