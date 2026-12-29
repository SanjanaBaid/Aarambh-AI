from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.documents.finance_pdf import build_finance_pdf
from app.documents.plan_pdf import build_plan_pdf
from app.documents.research_pdf import build_research_pdf
from app.models.financial import FinancialPlan
from app.models.plan import BusinessPlan
from app.models.research import ResearchReport
from app.models.user import User
from app.schemas.documents import DocumentItem
from app.schemas.financial import FinancialAdvice, FinancialInputs, FinancialResult
from app.schemas.plan import PlanResult
from app.schemas.research import ReportResult

router = APIRouter(prefix="/api/documents", tags=["documents"])


def user_language(user: User) -> str:
    return user.profile.language if user.profile else "en"


def pdf_response(content: bytes, filename: str) -> Response:
    return Response(
        content=content,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("", response_model=list[DocumentItem])
def library(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    reports = db.scalars(
        select(ResearchReport)
        .where(ResearchReport.user_id == user.id)
        .order_by(ResearchReport.created_at.desc())
        .limit(50)
    )
    plans = db.scalars(
        select(FinancialPlan)
        .where(FinancialPlan.user_id == user.id)
        .order_by(FinancialPlan.created_at.desc())
        .limit(50)
    )
    items = [
        DocumentItem(
            kind="research",
            id=report.id,
            title=report.idea[:90],
            created_at=report.created_at,
        )
        for report in reports
    ]
    items += [
        DocumentItem(
            kind="finance",
            id=plan.id,
            title=plan.inputs.get("product_name") or "Financial plan",
            created_at=plan.created_at,
        )
        for plan in plans
    ]
    business_plans = db.scalars(
        select(BusinessPlan)
        .where(BusinessPlan.user_id == user.id)
        .order_by(BusinessPlan.created_at.desc())
        .limit(50)
    )
    items += [
        DocumentItem(
            kind="plan",
            id=plan.id,
            title=plan.result.get("business_name") or plan.idea[:90],
            created_at=plan.created_at,
        )
        for plan in business_plans
    ]
    items.sort(key=lambda item: item.created_at, reverse=True)
    return items


@router.get("/research/{report_id}/pdf")
def research_pdf(
    report_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    report = db.get(ResearchReport, report_id)
    if report is None or report.user_id != user.id:
        raise HTTPException(status_code=404, detail="Report not found")
    content = build_research_pdf(
        report.idea,
        ReportResult.model_validate(report.result),
        user_language(user),
        report.created_at,
    )
    return pdf_response(content, f"aarambh-market-research-{report.id}.pdf")


@router.get("/finance/{plan_id}/pdf")
def finance_pdf(
    plan_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    plan = db.get(FinancialPlan, plan_id)
    if plan is None or plan.user_id != user.id:
        raise HTTPException(status_code=404, detail="Plan not found")
    advice = FinancialAdvice.model_validate(plan.advice) if plan.advice else None
    content = build_finance_pdf(
        FinancialInputs.model_validate(plan.inputs),
        FinancialResult.model_validate(plan.result),
        advice,
        user_language(user),
        plan.created_at,
    )
    return pdf_response(content, f"aarambh-financial-plan-{plan.id}.pdf")


@router.get("/plan/{plan_id}/pdf")
def plan_pdf(
    plan_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    plan = db.get(BusinessPlan, plan_id)
    if plan is None or plan.user_id != user.id:
        raise HTTPException(status_code=404, detail="Plan not found")
    content = build_plan_pdf(
        PlanResult.model_validate(plan.result), user_language(user), plan.created_at
    )
    return pdf_response(content, f"aarambh-business-plan-{plan.id}.pdf")
