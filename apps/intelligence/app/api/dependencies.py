from typing import Annotated

from fastapi import Depends

from app.core.config import Settings, get_settings
from app.providers.factory import build_provider
from app.services.intelligence_service import IntelligenceService


def get_intelligence_service(
    settings: Annotated[Settings, Depends(get_settings)],
) -> IntelligenceService:
    """Resolve an IntelligenceService that validates provider configuration on execution."""
    return IntelligenceService(lambda: build_provider(settings))
