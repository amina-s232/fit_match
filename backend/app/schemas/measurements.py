from typing import Annotated, Literal

from pydantic import BaseModel, Field

# A sanity range in cm. It rejects typos such as 9 or 960.
Cm = Annotated[float, Field(gt=20, lt=250)]


class UserMeasurements(BaseModel):
    """Body measurements in centimetres. Leave a field empty if you do not know it."""

    chest: Cm | None = None
    waist: Cm | None = None
    hip: Cm | None = None

    def get(self, name: str) -> float | None:
        if name not in type(self).model_fields:
            return None
        return getattr(self, name)


class Recommendation(BaseModel):
    size: str | None
    confidence: Literal["high", "medium", "low"]
    runner_up: str | None = None
    reasons: list[str]
    penalties: dict[str, float] = {}
