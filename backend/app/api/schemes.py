from fastapi import APIRouter, Depends, HTTPException
from groq import APIStatusError

from app.agents.schemes_advisor import explain
from app.api.deps import get_current_user
from app.integrations.groq_pool import AllKeysFailedError
from app.models.user import User
from app.rag.knowledge import load_knowledge
from app.rag.qa import AnswerError, answer_question
from app.rag.retriever import get_retriever
from app.schemas.schemes import (
    AskInput,
    AskOut,
    ChecklistInput,
    ChecklistResult,
    MatchInput,
    MatchResult,
    SourceSummary,
)
from app.schemes.compliance import build_checklist
from app.schemes.matcher import match_schemes

router = APIRouter(prefix="/api/schemes", tags=["schemes"])


def user_language(user: User) -> str:
    return user.profile.language if user.profile else "en"


@router.get("/sources", response_model=list[SourceSummary])
def sources(user: User = Depends(get_current_user)):
    return [
        SourceSummary(
            id=doc.id,
            kind=doc.kind,
            title=doc.title,
            status=doc.status,
            source_url=doc.source_url,
            verified_on=doc.verified_on,
        )
        for doc in load_knowledge()
    ]


@router.post("/match", response_model=MatchResult)
def match(inputs: MatchInput, user: User = Depends(get_current_user)):
    result = match_schemes(inputs)
    if result.matches:
        facts = {
            "founder": inputs.model_dump(),
            "schemes": [
                {
                    "name": m.title,
                    "fit": m.fit,
                    "benefit": m.benefit_line,
                    "why_it_fits": m.reasons,
                    "confirm_first": m.checks,
                }
                for m in result.matches[:4]
            ],
        }
        result.advice = explain("matches", facts, user_language(user))
    return result


@router.post("/compliance", response_model=ChecklistResult)
def compliance(inputs: ChecklistInput, user: User = Depends(get_current_user)):
    result = build_checklist(inputs)
    facts = {
        "business": inputs.model_dump(),
        "registrations": [
            {"name": i.title, "status": i.status, "reason": i.reason, "details": i.details}
            for i in result.items
        ],
    }
    result.advice = explain("checklist", facts, user_language(user))
    return result


@router.post("/ask", response_model=AskOut)
def ask(body: AskInput, user: User = Depends(get_current_user)):
    try:
        return answer_question(body.question, user_language(user), get_retriever())
    except AllKeysFailedError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except AnswerError as exc:
        raise HTTPException(status_code=502, detail=str(exc))
    except APIStatusError as exc:
        raise HTTPException(status_code=502, detail=f"AI service error: {exc}")