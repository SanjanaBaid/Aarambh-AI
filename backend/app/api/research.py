from fastapi import APIRouter, Depends, HTTPException
from groq import APIStatusError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.agents.market_research import ResearchError, run_market_research
from app.api.deps import get_current_user
from app.core.database import get_db
from app.integrations.groq_pool import AllKeysFailedError
from app.models.research import ResearchReport
from app.models.user import User
from app.schemas.research import ResearchOut, ResearchRequest

router = APIRouter(prefix="/api/research", tags=["research"])

@router.post("/validate", response_model=ResearchOut)
def validate_idea(
    req: ResearchRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = user.profile
    idea = (req.idea or (profile.business_idea if profile else None) or "").strip()
    if len(idea) < 10:
        raise HTTPException(
            status_code=422, detail="Describe your business idea in a few more words"
        )

    try:
        result = run_market_research(
            idea=idea,
            city=profile.city if profile else None,
            state=profile.state if profile else None,
            language=profile.language if profile else "en",
            stage=profile.business_stage if profile else "idea",
        )
    except AllKeysFailedError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except ResearchError as exc:
        raise HTTPException(status_code=502, detail=str(exc))
    except APIStatusError as exc:
        raise HTTPException(status_code=502, detail=f"AI service error: {exc}")

    report = ResearchReport(user_id=user.id, idea=idea, result=result.model_dump())
    db.add(report)
    db.commit()
    db.refresh(report)
    return report

@router.get("", response_model=list[ResearchOut])
def list_reports(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = (
        select(ResearchReport)
        .where(ResearchReport.user_id == user.id)
        .order_by(ResearchReport.created_at.desc())
        .limit(10)
    )
    return list(db.scalars(stmt))

@router.get("/{report_id}", response_model=ResearchOut)
def get_report(
    report_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    report = db.get(ResearchReport, report_id)
    if report is None or report.user_id != user.id:
        raise HTTPException(status_code=404, detail="Report not found")
    return report