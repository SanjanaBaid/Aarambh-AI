from fastapi import APIRouter, HTTPException
from groq import APIStatusError
from pydantic import BaseModel

from app.integrations.groq_pool import AllKeysFailedError, groq_pool

router = APIRouter(prefix="/api/chat", tags=["chat"])

SYSTEM_PROMPT = (
    "You are Aarambh, a friendly AI co-founder for first-time, women and small-town "
    "entrepreneurs in India. Reply in the same language the user writes in. Use simple "
    "words and short sentences. Give concrete steps the founder can do tomorrow."
)


class ChatRequest(BaseModel):
    message: str


@router.post("/test")
def chat_test(req: ChatRequest):
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": req.message},
    ]
    try:
        reply = groq_pool.chat(messages, temperature=0.4)
    except AllKeysFailedError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except APIStatusError as e:
        raise HTTPException(status_code=502, detail=f"Groq error: {e}")
    return {"reply": reply}


@router.get("/keys")
def key_status():
    return groq_pool.status()