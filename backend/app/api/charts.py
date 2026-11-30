import logging
from pathlib import Path
from typing import Annotated
from uuid import uuid4

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from sqlalchemy import select

from app.api.deps import CurrentUser, DbDep, ExtractorDep
from app.core.config import settings
from app.models import Measurement, RecommendationRecord, SizeChartRecord
from app.schemas.api import ChartOut, RecommendationOut
from app.schemas.measurements import UserMeasurements
from app.schemas.size_chart import SizeChart
from app.services.matcher import recommend

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/charts", tags=["charts"])


def sniff_extension(data: bytes) -> str | None:
    """Identify the image type from its first bytes. The Content-Type header is
    sent by the client, so it cannot be trusted."""
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"
    if data.startswith(b"\xff\xd8\xff"):
        return ".jpg"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return ".webp"
    return None


def chart_out(record: SizeChartRecord) -> ChartOut:
    return ChartOut(
        id=record.id,
        source_site=record.source_site,
        created_at=record.created_at,
        chart=SizeChart.model_validate(record.extracted_json),
    )


def get_owned_chart(db, chart_id: int, user) -> SizeChartRecord:
    record = db.get(SizeChartRecord, chart_id)
    # Someone else's chart gets the same 404 as a missing one, so ids reveal nothing.
    if record is None or record.user_id != user.id:
        raise HTTPException(status_code=404, detail="Chart not found")
    return record


# A plain "def" (not "async def") on purpose: the extractor and the database
# session are blocking, and FastAPI runs plain "def" endpoints in a thread pool.
@router.post("", response_model=ChartOut, status_code=201)
def upload_chart(
    file: Annotated[UploadFile, File()],
    db: DbDep,
    user: CurrentUser,
    extractor: ExtractorDep,
    source_site: Annotated[str | None, Form(max_length=100)] = None,
):
    limit = settings.max_upload_mb * 1024 * 1024
    data = file.file.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(status_code=413, detail=f"Image is larger than {settings.max_upload_mb} MB")
    extension = sniff_extension(data)
    if extension is None:
        raise HTTPException(status_code=415, detail="Upload a PNG, JPEG or WebP image")

    settings.upload_dir.mkdir(parents=True, exist_ok=True)
    path = settings.upload_dir / f"{uuid4().hex}{extension}"
    path.write_bytes(data)

    try:
        chart = extractor(path)
    except ValueError as exc:  # the extractor could not produce a valid chart
        path.unlink(missing_ok=True)
        logger.info("Extraction rejected: %s", exc)
        raise HTTPException(status_code=422, detail="Could not read a size chart from that image")
    except Exception:  # network, quota, key problems and so on
        path.unlink(missing_ok=True)
        logger.exception("Chart reader failed")
        raise HTTPException(status_code=502, detail="The chart reader is unavailable right now")

    record = SizeChartRecord(
        user_id=user.id,
        source_site=source_site,
        garment_type=chart.garment_type,
        image_path=str(path),
        extracted_json=chart.model_dump(),
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return chart_out(record)


@router.get("/{chart_id}", response_model=ChartOut)
def read_chart(chart_id: int, db: DbDep, user: CurrentUser):
    return chart_out(get_owned_chart(db, chart_id, user))


@router.post("/{chart_id}/recommend", response_model=RecommendationOut, status_code=201)
def recommend_size(chart_id: int, db: DbDep, user: CurrentUser):
    record = get_owned_chart(db, chart_id, user)
    saved = db.scalar(select(Measurement).where(Measurement.user_id == user.id))
    if saved is None:
        raise HTTPException(status_code=409, detail="Save your measurements first (PUT /me/measurements)")

    result = recommend(
        SizeChart.model_validate(record.extracted_json),
        UserMeasurements(chest=saved.chest_cm, waist=saved.waist_cm, hip=saved.hip_cm),
    )
    row = RecommendationRecord(
        chart_id=record.id,
        recommended_size=result.size,
        confidence=result.confidence,
        reasons=result.reasons,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row
