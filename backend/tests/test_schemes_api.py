import json

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import app.models
from app.api import schemes
from app.api.deps import get_current_user
from app.core.database import Base, get_db
from app.integrations.groq_pool import AllKeysFailedError, groq_pool
from app.models.user import FounderProfile, User

MATCH_BODY = {
    "sector": "manufacturing",
    "gender": "female",
    "social_category": "general",
    "age": 30,
    "stage": "idea",
    "project_cost_inr": 800000,
    "innovative": False,
}
CHECK_BODY = {"sector": "trade", "annual_turnover_inr": 4500000, "state": "Gujarat"}


@pytest.fixture
def client(retriever, monkeypatch):
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine, autoflush=False)
    with Session() as session:
        user = User(full_name="Founder", phone="9876543210", password_hash="x")
        session.add(user)
        session.flush()
        session.add(FounderProfile(user_id=user.id, language="gu"))
        session.commit()
        user_id = user.id

    api = FastAPI()
    api.include_router(schemes.router)

    def override_db():
        with Session() as session:
            yield session

    def override_user():
        with Session() as session:
            yield session.get(User, user_id)

    api.dependency_overrides[get_db] = override_db
    api.dependency_overrides[get_current_user] = override_user
    monkeypatch.setattr(schemes, "get_retriever", lambda: retriever)
    return TestClient(api)


def fake_ai(calls):
    def chat(messages, **kwargs):
        system = messages[0]["content"]
        calls.append(system[:40])
        if "short English search query" in system:
            return json.dumps({"query": messages[1]["content"]})
        if "careful guide" in system:
            return json.dumps({"answer": "**Stand-Up India** gives loans.", "source_ids": ["S1"]})
        return json.dumps({"summary": "Start with PMEGP.", "actions": ["a", "b", "c"]})

    return chat


def test_sources_list_every_verified_source(client):
    response = client.get("/api/schemes/sources")
    assert response.status_code == 200
    assert len(response.json()) == 10
    assert all(item["verified_on"] for item in response.json())


def test_match_returns_schemes_and_advice_in_the_founders_language(client, monkeypatch):
    seen = {}

    def chat(messages, **kwargs):
        seen["system"] = messages[0]["content"]
        seen["facts"] = json.loads(messages[1]["content"])
        return json.dumps({"summary": "Start with PMEGP.", "actions": ["a", "b", "c"]})

    monkeypatch.setattr(groq_pool, "chat", chat)
    response = client.post("/api/schemes/match", json=MATCH_BODY)
    assert response.status_code == 200
    body = response.json()
    assert [m["id"] for m in body["matches"]] == ["pmegp", "cgtmse", "pmmy"]
    assert body["advice"]["actions"] == ["a", "b", "c"]
    assert "Gujarati" in seen["system"]
    assert "appear in the facts" in seen["system"]
    assert "Common Service Centre" not in seen["system"]
    assert seen["facts"]["schemes"][0]["name"].startswith("PMEGP")


def test_match_still_works_when_the_ai_is_down(client, monkeypatch):
    def down(messages, **kwargs):
        raise AllKeysFailedError("All keys failed")

    monkeypatch.setattr(groq_pool, "chat", down)
    response = client.post("/api/schemes/match", json=MATCH_BODY)
    assert response.status_code == 200
    assert response.json()["advice"] is None
    assert len(response.json()["matches"]) == 3


def test_match_rejects_invalid_input(client):
    assert client.post("/api/schemes/match", json={**MATCH_BODY, "age": 5}).status_code == 422
    assert client.post("/api/schemes/match", json={**MATCH_BODY, "sector": "rockets"}).status_code == 422


def test_compliance_checklist_with_advice(client, monkeypatch):
    monkeypatch.setattr(groq_pool, "chat", fake_ai([]))
    response = client.post("/api/schemes/compliance", json=CHECK_BODY)
    assert response.status_code == 200
    body = response.json()
    assert body["items"][0]["id"] == "gst"
    assert body["items"][0]["status"] == "required"
    assert body["advice"]["summary"] == "Start with PMEGP."


def test_ask_answers_from_the_sources_and_cleans_the_text(client, monkeypatch):
    monkeypatch.setattr(groq_pool, "chat", fake_ai([]))
    response = client.post("/api/schemes/ask", json={"question": "collateral free loan for women entrepreneurs"})
    assert response.status_code == 200
    body = response.json()
    assert body["covered"] is True
    assert "*" not in body["answer"]
    assert body["sources"]
    assert body["sources"][0]["url"].startswith("https://")


def test_ask_does_not_guess_when_nothing_matches(client, monkeypatch):
    calls = []
    monkeypatch.setattr(groq_pool, "chat", fake_ai(calls))
    response = client.post("/api/schemes/ask", json={"question": "quantum physics lecture notes"})
    assert response.status_code == 200
    assert response.json() == {"covered": False, "answer": "", "sources": []}
    assert not any("careful guide" in call for call in calls)


def test_ask_reports_ai_failures(client, monkeypatch):
    def broken(messages, **kwargs):
        if "short English search query" in messages[0]["content"]:
            return json.dumps({"query": "gst registration limit"})
        return "not json"

    monkeypatch.setattr(groq_pool, "chat", broken)
    assert client.post("/api/schemes/ask", json={"question": "gst limit"}).status_code == 502

    def down(messages, **kwargs):
        raise AllKeysFailedError("All keys failed")

    monkeypatch.setattr(groq_pool, "chat", down)
    assert client.post("/api/schemes/ask", json={"question": "gst registration limit"}).status_code == 503