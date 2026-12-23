from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.agents.financial_advisor import explain_financials
from app.api.deps import get_current_user
from app.core.database import get_db
from app.financial.engine import compute_financials
from app.models.financial import FinancialPlan
from app.models.user import User
from app.schemas.financial import FinancialInputs, FinancialOut

router = APIRouter(prefix="/api/finance", tags=["finance"])


@router.post("/analyze", response_model=FinancialOut)
def analyze(
    inputs: FinancialInputs,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    result = compute_financials(inputs)
    language = user.profile.language if user.profile else "en"
    advice = explain_financials(inputs, result, language)

    plan = FinancialPlan(
        user_id=user.id,
        inputs=inputs.model_dump(),
        result=result.model_dump(),
        advice=advice.model_dump() if advice else None,
    )
    db.add(plan)
    db.commit()
    db.refresh(plan)
    return plan


@router.get("", response_model=list[FinancialOut])
def list_plans(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = (
        select(FinancialPlan)
        .where(FinancialPlan.user_id == user.id)
        .order_by(FinancialPlan.created_at.desc())
        .limit(10)
    )
    return list(db.scalars(stmt))


@router.get("/{plan_id}", response_model=FinancialOut)
def get_plan(
    plan_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    plan = db.get(FinancialPlan, plan_id)
    if plan is None or plan.user_id != user.id:
        raise HTTPException(status_code=404, detail="Plan not found")
    return plan