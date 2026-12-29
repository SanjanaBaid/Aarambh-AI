from fastapi import APIRouter, Depends, HTTPException
from groq import APIStatusError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.agents.business_planner import PlanError, run_business_plan
from app.api.deps import get_current_user
from app.core.database import get_db
from app.integrations.groq_pool import AllKeysFailedError
from app.models.financial import FinancialPlan
from app.models.plan import BusinessPlan
from app.models.research import ResearchReport
from app.models.user import User
from app.schemas.plan import PlanOut, PlanRequest

router = APIRouter(prefix="/api/plans", tags=["plans"])


def latest(db: Session, model, user_id: int):
    stmt = (
        select(model)
        .where(model.user_id == user_id)
        .order_by(model.created_at.desc(), model.id.desc())
        .limit(1)
    )
    return db.scalars(stmt).first()


@router.post("", response_model=PlanOut)
def create_plan(
    req: PlanRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = user.profile
    idea = (req.idea or (profile.business_idea if profile else None) or "").strip()
    if len(idea) < 10:
        raise HTTPException(
            status_code=422, detail="Describe your business idea in a few more words"
        )

    research = latest(db, ResearchReport, user.id)
    if research is not None and research.idea.strip().lower() != idea.lower():
        research = None
    finance = latest(db, FinancialPlan, user.id)

    try:
        result = run_business_plan(
            idea=idea,
            request=req,
            city=profile.city if profile else None,
            state=profile.state if profile else None,
            language=profile.language if profile else "en",
            stage=profile.business_stage if profile else "idea",
            research=research.result if research else None,
            finance=finance.result if finance else None,
        )
    except AllKeysFailedError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except PlanError as exc:
        raise HTTPException(status_code=502, detail=str(exc))
    except APIStatusError as exc:
        raise HTTPException(status_code=502, detail=f"AI service error: {exc}")

    plan = BusinessPlan(
        user_id=user.id, idea=idea, inputs=req.model_dump(), result=result.model_dump()
    )
    db.add(plan)
    db.commit()
    db.refresh(plan)
    return plan


@router.get("", response_model=list[PlanOut])
def list_plans(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = (
        select(BusinessPlan)
        .where(BusinessPlan.user_id == user.id)
        .order_by(BusinessPlan.created_at.desc(), BusinessPlan.id.desc())
        .limit(10)
    )
    return list(db.scalars(stmt))
