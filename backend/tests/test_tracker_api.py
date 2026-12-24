import json
from datetime import date

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import app.models
from app.api import tracker
from app.api.deps import get_current_user
from app.core.database import Base, get_db
from app.integrations.groq_pool import AllKeysFailedError, groq_pool
from app.models.user import FounderProfile, User


@pytest.fixture
def setup():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine, autoflush=False)
    with Session() as session:
        first = User(full_name="First Founder", phone="9876543210", password_hash="x")
        second = User(full_name="Second Founder", phone="9123456789", password_hash="x")
        session.add_all([first, second])
        session.flush()
        session.add(FounderProfile(user_id=first.id, language="hi"))
        session.commit()
        ids = {"first": first.id, "second": second.id}

    current = {"id": ids["first"]}
    api = FastAPI()
    api.include_router(tracker.router)

    def override_db():
        with Session() as session:
            yield session

    def override_user():
        with Session() as session:
            yield session.get(User, current["id"])

    api.dependency_overrides[get_db] = override_db
    api.dependency_overrides[get_current_user] = override_user
    return TestClient(api), current, ids


def put(client, month, revenue, expenses, units, notes=None):
    body = {"month": month, "revenue": revenue, "expenses": expenses, "units_sold": units}
    if notes:
        body["notes"] = notes
    return client.put("/api/tracker/records", json=body)


def test_save_and_list_records(setup):
    client, _, _ = setup
    first = put(client, "2025-10", 10000, 8000, 50)
    assert first.status_code == 200
    assert first.json()["profit"] == 2000
    put(client, "2025-11", 12000, 8500, 60, "  Good month  ")
    records = client.get("/api/tracker/records").json()
    assert [r["month"] for r in records] == ["2025-10", "2025-11"]
    assert records[1]["notes"] == "Good month"


def test_saving_the_same_month_again_replaces_it(setup):
    client, _, _ = setup
    put(client, "2025-10", 10000, 8000, 50)
    put(client, "2025-10", 11000, 8000, 55)
    records = client.get("/api/tracker/records").json()
    assert len(records) == 1
    assert records[0]["revenue"] == 11000
    assert records[0]["units_sold"] == 55


def test_future_month_and_bad_numbers_are_rejected(setup):
    client, _, _ = setup
    today = date.today()
    next_month = date(today.year + (today.month == 12), today.month % 12 + 1, 1)
    assert put(client, next_month.strftime("%Y-%m"), 100, 50, 1).status_code == 422
    assert put(client, "2025-13", 100, 50, 1).status_code == 422
    assert put(client, "Oct 2025", 100, 50, 1).status_code == 422
    assert put(client, "2025-10", -5, 50, 1).status_code == 422
    assert put(client, "2025-10", 100, 50, -1).status_code == 422


def test_summary_compares_with_the_previous_month(setup):
    client, _, _ = setup
    put(client, "2025-10", 10000, 8000, 50)
    put(client, "2025-11", 12000, 8500, 60)
    put(client, "2025-12", 9000, 9500, 45)
    summary = client.get("/api/tracker/summary").json()
    assert summary["months_recorded"] == 3
    assert summary["total_profit"] == 5000
    assert summary["best_month"] == "2025-11"
    november = summary["points"][1]
    assert november["profit_change"] == 1500
    assert november["units_change_percent"] == 20.0


def test_delete_a_record(setup):
    client, _, _ = setup
    put(client, "2025-10", 10000, 8000, 50)
    assert client.delete("/api/tracker/records/2025-10").json() == {"deleted": "2025-10"}
    assert client.get("/api/tracker/records").json() == []
    assert client.delete("/api/tracker/records/2025-10").status_code == 404
    assert client.delete("/api/tracker/records/bad").status_code == 422


def test_records_are_private_to_each_founder(setup):
    client, current, ids = setup
    put(client, "2025-10", 10000, 8000, 50)
    current["id"] = ids["second"]
    assert client.get("/api/tracker/records").json() == []
    assert client.get("/api/tracker/summary").json()["months_recorded"] == 0
    assert client.delete("/api/tracker/records/2025-10").status_code == 404


def test_insights_need_at_least_one_month(setup):
    client, _, _ = setup
    assert client.post("/api/tracker/insights").status_code == 422


def test_insights_use_the_founders_language(setup, monkeypatch):
    client, _, _ = setup
    put(client, "2025-10", 10000, 8000, 50)
    put(client, "2025-11", 12000, 8500, 60)
    seen = {}

    def fake_chat(messages, **kwargs):
        seen["system"] = messages[0]["content"]
        seen["facts"] = json.loads(messages[1]["content"])
        return json.dumps({"summary": "Profit grew.", "actions": ["a", "b", "c"]})

    monkeypatch.setattr(groq_pool, "chat", fake_chat)
    response = client.post("/api/tracker/insights")
    assert response.status_code == 200
    assert response.json()["actions"] == ["a", "b", "c"]
    assert "Hindi" in seen["system"]
    assert seen["facts"]["latest_month"]["profit_change"] == 1500


def test_insights_report_ai_failures(setup, monkeypatch):
    client, _, _ = setup
    put(client, "2025-10", 10000, 8000, 50)

    monkeypatch.setattr(groq_pool, "chat", lambda messages, **kw: "not json")
    assert client.post("/api/tracker/insights").status_code == 502

    def all_failed(messages, **kwargs):
        raise AllKeysFailedError("All Groq keys failed.")

    monkeypatch.setattr(groq_pool, "chat", all_failed)
    assert client.post("/api/tracker/insights").status_code == 503