from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.schemas.size_chart import SizeChart


class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class ChartOut(BaseModel):
    id: int
    source_site: str | None
    created_at: datetime
    chart: SizeChart


class RecommendationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    chart_id: int
    recommended_size: str | None
    confidence: Literal["high", "medium", "low"]
    reasons: list[str]
    created_at: datetime