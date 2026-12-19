from pydantic import Field

from app.schemas.common import StrictModel


class ErrorDetail(StrictModel):
    code: str = Field(min_length=1)
    message: str = Field(min_length=1)
    requestId: str = Field(min_length=1)


class ErrorResponse(StrictModel):
    error: ErrorDetail
