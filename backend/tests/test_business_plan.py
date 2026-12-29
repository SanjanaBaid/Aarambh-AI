import json

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import app.models
from app.api import documents, plans
from app.api.deps import get_current_user
from app.core.database import Base, get_db
from app.integrations.groq_pool import AllKeysFailedError, groq_pool
from app.models.research import ResearchReport
from app.models.user import FounderProfile, User

IDEA = "Home-made desserts sold to offices in Surat"


def fake_plan():
    points = ["point"]
    return {
        "business_name": "Meethi",
        "one_liner": "Home-made desserts",
        "canvas": {
            key: points
            for key in (
                "customer_segments", "value_propositions", "channels",
                "customer_relationships", "revenue_streams", "key_resources",
                "key_activities", "key_partners", "cost_structure",
            )
        },
        "plan": {
            "executive_summary": "s", "problem": "p", "solution": "s", "target_market": "t",
            "marketing": "m", "operations": "o",
            "milestones": [{"period": "Month 1", "goal": "Sell"}],
            "risks": [{"risk": "r", "response": "a"}],
        },
        "pitch": {"elevator_pitch": "e", "slides": [{"title": "Problem", "points": points}]},
        "grant": {
            "project_title": "t", "applicant_background": "[your experience]",
            "project_description": "d", "social_impact": "i", "fund_utilisation": "f",
        },
    }


@pytest.fixture
def setup():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine, autoflush=False)
    with Session() as session:
        user = User(full_name="Founder", phone="9876543210", password_hash="x")
        session.add(user)
        session.flush()
        session.add(FounderProfile(user_id=user.id, language="gu", business_idea=IDEA))
        session.add(
            ResearchReport(
                user_id=user.id,
                idea=IDEA,
                result={"market_size": {"tam_inr": 1000, "sam_inr": 100, "som_inr": 10}},
            )
        )
        session.commit()
        user_id = user.id

    api = FastAPI()
    api.include_router(plans.router)
    api.include_router(documents.router)

    def override_db():
        with Session() as session:
            yield session

    def override_user():
        with Session() as session:
            user = session.get(User, user_id)
            user.profile
            yield user

    api.dependency_overrides[get_db] = override_db
    api.dependency_overrides[get_current_user] = override_user
    return TestClient(api)


def test_plan_uses_saved_numbers_and_appears_in_documents(setup, monkeypatch):
    monkeypatch.setattr(groq_pool, "chat", lambda messages, **kw: json.dumps(fake_plan()))
    created = setup.post("/api/plans", json={"funding_needed": 50000})
    assert created.status_code == 200
    result = created.json()["result"]
    numbers = {n["code"]: n["value"] for n in result["key_numbers"]}
    assert numbers == {"funding_needed": 50000, "tam": 1000, "sam": 100, "som": 10}
    assert result["used_research"] and not result["used_finance"]
    assert [item["kind"] for item in setup.get("/api/documents").json()].count("plan") == 1
    pdf = setup.get(f"/api/documents/plan/{created.json()['id']}/pdf")
    assert pdf.status_code == 200 and pdf.content.startswith(b"%PDF")


def test_research_for_another_idea_is_ignored(setup, monkeypatch):
    monkeypatch.setattr(groq_pool, "chat", lambda messages, **kw: json.dumps(fake_plan()))
    created = setup.post("/api/plans", json={"idea": "Tailoring shop for school uniforms"})
    assert created.json()["result"]["key_numbers"] == []


def test_errors_are_reported(setup, monkeypatch):
    assert setup.post("/api/plans", json={"idea": "tiny"}).status_code == 422
    monkeypatch.setattr(groq_pool, "chat", lambda messages, **kw: "not json")
    assert setup.post("/api/plans", json={}).status_code == 502

    def fail(messages, **kw):
        raise AllKeysFailedError("All Groq keys are cooling down.")

    monkeypatch.setattr(groq_pool, "chat", fail)
    assert setup.post("/api/plans", json={}).status_code == 503
