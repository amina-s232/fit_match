from fastapi import APIRouter, HTTPException
from sqlalchemy import select

from app.api.deps import CurrentUser, DbDep
from app.models import Measurement
from app.schemas.measurements import UserMeasurements

router = APIRouter(prefix="/me", tags=["measurements"])


@router.get("/measurements", response_model=UserMeasurements)
def read_measurements(db: DbDep, user: CurrentUser):
    row = db.scalar(select(Measurement).where(Measurement.user_id == user.id))
    if row is None:
        raise HTTPException(status_code=404, detail="No measurements saved yet")
    return UserMeasurements(chest=row.chest_cm, waist=row.waist_cm, hip=row.hip_cm)


@router.put("/measurements", response_model=UserMeasurements)
def save_measurements(body: UserMeasurements, db: DbDep, user: CurrentUser):
    """Replace your saved measurements. Fields you leave out are cleared."""
    if body.chest is None and body.waist is None and body.hip is None:
        raise HTTPException(status_code=422, detail="Provide at least one measurement")
    row = db.scalar(select(Measurement).where(Measurement.user_id == user.id))
    if row is None:
        row = Measurement(user_id=user.id)
        db.add(row)
    row.chest_cm = body.chest
    row.waist_cm = body.waist
    row.hip_cm = body.hip
    db.commit()
    return body
