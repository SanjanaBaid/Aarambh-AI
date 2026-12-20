from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import chat
from app.core.config import settings

app = FastAPI(title="Aarambh AI API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(chat.router)


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "app": "Aarambh AI",
        "groq_keys_loaded": len(settings.groq_key_list),
    }