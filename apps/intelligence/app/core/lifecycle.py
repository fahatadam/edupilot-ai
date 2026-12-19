from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    """Application startup/shutdown boundary.

    Deliberately performs no outbound AI provider calls at startup.
    Shared HTTP pools or worker clients can be initialized and closed here when needed.
    """
    yield
