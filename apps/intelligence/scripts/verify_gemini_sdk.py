"""Safe offline-first verification helper for the google-genai SDK foundation.

Default mode performs ZERO network calls and never prints secret values.
Pass --live explicitly only when a real GEMINI_API_KEY and GEMINI_MODEL are set locally.
"""

from __future__ import annotations

import argparse
import importlib.metadata
import sys
from pathlib import Path

SERVICE_ROOT = Path(__file__).resolve().parents[1]
if str(SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(SERVICE_ROOT))

from app.core.config import get_settings
from app.core.constants import PLACEHOLDER_GEMINI_API_KEY, PLACEHOLDER_GEMINI_MODEL


def verify_offline() -> tuple[str | None, str | None]:
    from google import genai  # noqa: F401
    from google.genai import types  # noqa: F401

    version = importlib.metadata.version("google-genai")
    print(f"OK: google-genai {version} imported successfully.")

    settings = get_settings()
    raw_key = settings.gemini_api_key.get_secret_value().strip() if settings.gemini_api_key else ""
    raw_model = settings.gemini_model.strip() if settings.gemini_model else ""

    key_ready = bool(raw_key and raw_key != PLACEHOLDER_GEMINI_API_KEY)
    model_ready = bool(raw_model and raw_model != PLACEHOLDER_GEMINI_MODEL)

    print(
        f"OK: Settings loaded (env={settings.app_env}, provider={settings.model_provider}, "
        f"temperature={settings.ai_default_temperature}, timeout={settings.model_timeout_seconds}s)."
    )
    print(f"INFO: GEMINI_API_KEY configured: {key_ready}")
    print(f"INFO: GEMINI_MODEL configured: {model_ready}")

    return (raw_key if key_ready else None), (raw_model if model_ready else None)


def verify_live(api_key: str, model: str) -> None:
    from google import genai

    client = genai.Client(api_key=api_key)
    response = client.models.generate_content(
        model=model,
        contents="Reply with the single word: OK",
    )
    text = (response.text or "").strip()
    print(f"OK: Live Gemini response received (length={len(text)} chars, model={model}).")


def main() -> int:
    parser = argparse.ArgumentParser(description="Verify EduPilot Gemini SDK setup.")
    parser.add_argument(
        "--live",
        action="store_true",
        help="Send a single harmless synthetic prompt to Gemini using local env credentials.",
    )
    args = parser.parse_args()

    api_key, model = verify_offline()
    if not args.live:
        print("INFO: Live API call skipped (pass --live to opt in).")
        return 0

    if not api_key or not model:
        print(
            "SKIP: Live verification requires non-placeholder GEMINI_API_KEY and GEMINI_MODEL.",
            file=sys.stderr,
        )
        return 1

    verify_live(api_key, model)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
