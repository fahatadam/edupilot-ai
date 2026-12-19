"""Shared constants for the EduPilot AI Intelligence Service."""

SERVICE_NAME = "edupilot-ai-engine"
SERVICE_TITLE = "EduPilot AI Intelligence Service"
SERVICE_VERSION = "0.1.0"

DEFAULT_MAX_REQUEST_BYTES = 1_000_000
MAX_OUTPUT_TOKENS = 2_000
MIN_SHARED_SECRET_LENGTH = 32

PLACEHOLDER_SHARED_SECRET = "replace-with-a-random-secret-at-least-32-characters"
PLACEHOLDER_OPENAI_API_KEY = "your-openai-api-key"
PLACEHOLDER_OPENAI_MODEL = "your-explicitly-selected-openai-model"
PLACEHOLDER_GEMINI_API_KEY = "your-gemini-api-key"
PLACEHOLDER_GEMINI_MODEL = "your-explicitly-selected-gemini-model"

# Prevent third-party HTTP/SDK clients from emitting request URLs or headers at DEBUG level.
SILENCED_EXTERNAL_LOGGERS = ("httpx", "httpcore", "openai", "google", "google_genai", "urllib3")

# Baseline response security headers for private internal API responses.
SECURITY_HEADERS: dict[str, str] = {
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
    "X-Frame-Options": "DENY",
}
