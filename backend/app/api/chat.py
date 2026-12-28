from fastapi import APIRouter, Depends, HTTPException
from groq import APIStatusError
from pydantic import BaseModel, Field

from app.api.deps import get_current_user
from app.documents.pdf_builder import clean_text
from app.integrations.groq_pool import AllKeysFailedError, groq_pool
from app.models.user import User

router = APIRouter(prefix="/api/chat", tags=["chat"])

SYSTEM_PROMPT = (
    "You are Aarambh, a friendly AI co-founder for first-time, women and small-town "
    "entrepreneurs in India. Reply in the same language the user writes in. Use simple "
    "words and short sentences. Write plain text only: no asterisks, hashes, bullet symbols "
    "or markdown, because your answer may be read aloud. Give concrete steps the founder "
    "can do tomorrow. Keep the answer under 120 words."
)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1000)


def founder_context(user: User) -> str:
    profile = user.profile
    if profile is None:
        return ""
    place = ", ".join(part for part in (profile.city, profile.state) if part)
    parts = []
    if place:
        parts.append(f"The founder is in {place}.")
    parts.append(f"Their business stage is {profile.business_stage}.")
    if profile.business_idea:
        parts.append(f"Their business idea: {profile.business_idea}")
    return " " + " ".join(parts)


@router.post("/test")
def chat_test(req: ChatRequest, user: User = Depends(get_current_user)):
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT + founder_context(user)},
        {"role": "user", "content": req.message},
    ]
    try:
        reply = groq_pool.chat(messages, temperature=0.4)
    except AllKeysFailedError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except APIStatusError as e:
        raise HTTPException(status_code=502, detail=f"Groq error: {e}")
    return {"reply": clean_text(reply)}


@router.get("/keys")
def key_status(user: User = Depends(get_current_user)):
    return groq_pool.status()
