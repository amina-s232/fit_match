from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import select

from app.api.deps import CurrentUser, DbDep
from app.models import RecommendationRecord, SizeChartRecord
from app.schemas.api import RecommendationOut

router = APIRouter(prefix="/recommendations", tags=["recommendations"])


@router.get("", response_model=list[RecommendationOut])
def list_recommendations(
    db: DbDep,
    user: CurrentUser,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
):
    """Your past recommendations, newest first."""
    statement = (
        select(RecommendationRecord)
        .join(SizeChartRecord, RecommendationRecord.chart_id == SizeChartRecord.id)
        .where(SizeChartRecord.user_id == user.id)
        .order_by(RecommendationRecord.created_at.desc(), RecommendationRecord.id.desc())
        .limit(limit)
        .offset(offset)
    )
    return list(db.scalars(statement))
