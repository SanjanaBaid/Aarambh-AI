from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

import app.models
from app.api import advisor, auth, chat, documents, finance, location, mentors, plans, research, schemes, tracker
from app.core.config import settings
from app.core.database import Base, engine


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(title="Aarambh AI API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(chat.router)
app.include_router(research.router)
app.include_router(finance.router)
app.include_router(documents.router)
app.include_router(tracker.router)
app.include_router(schemes.router)
app.include_router(plans.router)
app.include_router(mentors.router)
app.include_router(location.router)
app.include_router(advisor.router)


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "app": "Aarambh AI",
        "groq_keys_loaded": len(settings.groq_key_list),
    }


@app.get("/api/health/db")
def health_db():
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
    except Exception:
        raise HTTPException(status_code=503, detail="Database is not reachable")
    return {"database": "connected"}