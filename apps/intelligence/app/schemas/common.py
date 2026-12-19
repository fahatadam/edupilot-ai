from pydantic import BaseModel, ConfigDict


class StrictModel(BaseModel):
    """Base contract rejecting unknown fields and trimming surrounding whitespace."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
