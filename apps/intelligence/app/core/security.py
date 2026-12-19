from typing import Annotated

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.config import Settings, get_settings
from app.core.constants import PLACEHOLDER_SHARED_SECRET
from app.core.tokens import valid_backend_token

bearer = HTTPBearer(auto_error=False)


def verify_backend(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> None:
    """Authenticate internal requests originating from the NestJS backend."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=401, detail="Backend authentication required.")
    provided = credentials.credentials.strip()
    if not provided or len(provided) > 1024:
        raise HTTPException(status_code=401, detail="Invalid backend authentication.")
    expected = settings.ai_engine_shared_secret
    secret_value = expected.get_secret_value().strip() if expected is not None else ""
    if not secret_value or secret_value == PLACEHOLDER_SHARED_SECRET:
        raise HTTPException(status_code=503, detail="Internal authentication is not configured.")
    if not valid_backend_token(provided, secret_value):
        raise HTTPException(status_code=401, detail="Invalid backend authentication.")


__all__ = ["valid_backend_token", "verify_backend"]
