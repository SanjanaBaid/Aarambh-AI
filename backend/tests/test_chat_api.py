import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import app.models
from app.api import chat
from app.api.deps import get_current_user
from app.core.database import Base, get_db
from app.integrations.groq_pool import AllKeysFailedError, groq_pool
from app.models.user import FounderProfile, User


@pytest.fixture
def client():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine, autoflush=False)
    with Session() as session:
        user = User(full_name="Founder", phone="9876543210", password_hash="x")
        session.add(user)
        session.flush()
        session.add(
            FounderProfile(
                user_id=user.id,
                language="gu",
                city="Ahmedabad",
                state="Gujarat",
                business_stage="idea",
                business_idea="Home-made pickles",
            )
        )
        session.commit()
        user_id = user.id

    api = FastAPI()
    api.include_router(chat.router)

    def override_db():
        with Session() as session:
            yield session

    def override_user():
        with Session() as session:
            yield session.get(User, user_id)

    api.dependency_overrides[get_db] = override_db
    api.dependency_overrides[get_current_user] = override_user
    return TestClient(api), api


def test_reply_is_plain_text_and_knows_the_founder(client, monkeypatch):
    test_client, _ = client
    seen = {}

    def fake(messages, **kwargs):
        seen["system"] = messages[0]["content"]
        return "**Start** small.\n- Ask ten customers"

    monkeypatch.setattr(groq_pool, "chat", fake)
    response = test_client.post("/api/chat/test", json={"message": "How do I start?"})
    assert response.status_code == 200
    assert "*" not in response.json()["reply"]
    assert response.json()["reply"].startswith("Start small.")
    assert "plain text only" in seen["system"]
    assert "read aloud" in seen["system"]
    assert "Ahmedabad, Gujarat" in seen["system"]
    assert "Home-made pickles" in seen["system"]


def test_chat_reports_ai_failure_and_bad_input(client, monkeypatch):
    test_client, _ = client

    def down(messages, **kwargs):
        raise AllKeysFailedError("All keys failed")

    monkeypatch.setattr(groq_pool, "chat", down)
    assert test_client.post("/api/chat/test", json={"message": "hello"}).status_code == 503
    assert test_client.post("/api/chat/test", json={"message": ""}).status_code == 422


def test_key_status_needs_a_login(client, monkeypatch):
    test_client, api = client
    monkeypatch.setattr(groq_pool, "status", lambda: [{"key": "gsk_...abcd", "state": "ready"}], raising=False)
    assert test_client.get("/api/chat/keys").status_code == 200

    api.dependency_overrides.pop(get_current_user)
    anonymous = TestClient(api)
    assert anonymous.get("/api/chat/keys").status_code in (401, 403)
    assert anonymous.post("/api/chat/test", json={"message": "hello"}).status_code in (401, 403)
