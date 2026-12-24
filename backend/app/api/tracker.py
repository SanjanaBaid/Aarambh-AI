from fastapi import APIRouter, Depends, HTTPException
from groq import APIStatusError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.agents.growth_insights import InsightError, generate_insights
from app.analytics.growth import build_summary, month_key
from app.api.deps import get_current_user
from app.core.database import get_db
from app.integrations.groq_pool import AllKeysFailedError
from app.models.tracker import MonthlyRecord
from app.models.user import User
from app.schemas.tracker import (
    MONTH_PATTERN,
    RecordIn,
    RecordOut,
    TrackerInsight,
    TrackerSummary,
    parse_month,
)

router = APIRouter(prefix="/api/tracker", tags=["tracker"])


def record_out(record: MonthlyRecord) -> RecordOut:
    return RecordOut(
        month=month_key(record.month),
        revenue=record.revenue,
        expenses=record.expenses,
        units_sold=record.units_sold,
        profit=round(record.revenue - record.expenses, 2),
        notes=record.notes,
    )


def user_records(db: Session, user: User) -> list[MonthlyRecord]:
    stmt = (
        select(MonthlyRecord)
        .where(MonthlyRecord.user_id == user.id)
        .order_by(MonthlyRecord.month)
    )
    return list(db.scalars(stmt))


def summary_for(db: Session, user: User) -> TrackerSummary:
    rows = [
        (r.month, r.revenue, r.expenses, r.units_sold, r.notes)
        for r in user_records(db, user)
    ]
    return build_summary(rows)


@router.put("/records", response_model=RecordOut)
def save_record(
    data: RecordIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    month = parse_month(data.month)
    record = db.scalar(
        select(MonthlyRecord).where(
            MonthlyRecord.user_id == user.id, MonthlyRecord.month == month
        )
    )
    if record is None:
        record = MonthlyRecord(user_id=user.id, month=month)
    record.revenue = data.revenue
    record.expenses = data.expenses
    record.units_sold = data.units_sold
    record.notes = data.notes.strip() if data.notes and data.notes.strip() else None
    db.add(record)
    db.commit()
    db.refresh(record)
    return record_out(record)


@router.get("/records", response_model=list[RecordOut])
def list_records(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return [record_out(r) for r in user_records(db, user)]


@router.delete("/records/{month}")
def delete_record(
    month: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not MONTH_PATTERN.match(month):
        raise HTTPException(status_code=422, detail="Month must look like 2026-12")
    record = db.scalar(
        select(MonthlyRecord).where(
            MonthlyRecord.user_id == user.id, MonthlyRecord.month == parse_month(month)
        )
    )
    if record is None:
        raise HTTPException(status_code=404, detail="No entry for that month")
    db.delete(record)
    db.commit()
    return {"deleted": month}


@router.get("/summary", response_model=TrackerSummary)
def summary(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return summary_for(db, user)


@router.post("/insights", response_model=TrackerInsight)
def insights(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    current = summary_for(db, user)
    if current.months_recorded == 0:
        raise HTTPException(status_code=422, detail="Add at least one month first")
    language = user.profile.language if user.profile else "en"
    try:
        return generate_insights(current, language)
    except AllKeysFailedError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except InsightError as exc:
        raise HTTPException(status_code=502, detail=str(exc))
    except APIStatusError as exc:
        raise HTTPException(status_code=502, detail=f"AI service error: {exc}")