from typing import Annotated

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.config import Settings, get_settings
from app.core.tokens import valid_backend_token

bearer = HTTPBearer(auto_error=False)


def verify_backend(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> None:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=401, detail="Backend authentication required.")
    expected = settings.ai_engine_shared_secret
    if expected is None:
        raise HTTPException(status_code=503, detail="Internal authentication is not configured.")
    if not valid_backend_token(credentials.credentials, expected.get_secret_value()):
        raise HTTPException(status_code=401, detail="Invalid backend authentication.")
