from fastapi import APIRouter

from app.api.v1.endpoints.agents import router as agents_router
from app.api.v1.endpoints.stream import router as stream_router

router = APIRouter(prefix="/v1")
router.include_router(agents_router)
router.include_router(stream_router)
