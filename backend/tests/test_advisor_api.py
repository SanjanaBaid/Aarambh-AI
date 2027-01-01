import json
from datetime import date

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import app.models
from app.api import advisor
from app.api.deps import get_current_user
from app import journey
from app.agents.step_rules import linked_area
from app.core.database import Base, get_db
from app.models.advisor import ActionTask
from app.integrations.groq_pool import AllKeysFailedError, groq_pool
from app.models.tracker import MonthlyRecord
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
        session.add(
            FounderProfile(user_id=first.id, language="hi", city="Surat", business_idea="Pickles")
        )
        session.add(
            MonthlyRecord(
                user_id=first.id, month=date(2026, 11, 1), revenue=9000, expenses=6000, units_sold=60
            )
        )
        session.commit()
        ids = {"first": first.id, "second": second.id}

    current = {"id": ids["first"]}
    api = FastAPI()
    api.include_router(advisor.router)

    def override_db():
        with Session() as session:
            yield session

    def override_user():
        with Session() as session:
            yield session.get(User, current["id"])

    override_db.__wrapped_session__ = Session
    api.dependency_overrides[get_db] = override_db
    api.dependency_overrides[get_current_user] = override_user
    return TestClient(api), current, ids


def steps_reply(prefix):
    return json.dumps(
        {
            "steps": [
                {"title": f"{prefix} {n}", "how": "Do it", "why": "It helps", "minutes": 20, "area": "finance"}
                for n in range(3)
            ]
        }
    )


def test_context_lists_only_what_is_saved(setup):
    client, current, ids = setup
    assert client.get("/api/advisor/context").json() == {"used": ["profile", "tracker"]}
    current["id"] = ids["second"]
    assert client.get("/api/advisor/context").json() == {"used": []}


def test_chat_remembers_earlier_messages_and_numbers(setup, monkeypatch):
    client, current, ids = setup
    seen = []

    def fake(messages, **kwargs):
        seen.append(messages)
        return f"**Answer** {len(seen)}"

    monkeypatch.setattr(groq_pool, "chat", fake)
    client.post("/api/advisor/messages", json={"message": "First question"})
    reply = client.post("/api/advisor/messages", json={"message": "Second question"})

    assert [m["role"] for m in reply.json()["messages"]] == ["user", "assistant"]
    assert reply.json()["messages"][1]["text"] == "Answer 2"
    assert reply.json()["moved_to"] is None
    assert "Surat" in seen[1][0]["content"]
    assert "9000" in seen[1][0]["content"]
    assert [m["content"] for m in seen[1][1:]] == ["First question", "Answer 1", "Second question"]
    assert len(client.get("/api/advisor/messages").json()) == 4

    current["id"] = ids["second"]
    assert client.get("/api/advisor/messages").json() == []
    current["id"] = ids["first"]
    client.delete("/api/advisor/messages")
    assert client.get("/api/advisor/messages").json() == []


def test_failed_or_blank_messages_are_not_saved(setup, monkeypatch):
    client, _, _ = setup

    def down(messages, **kwargs):
        raise AllKeysFailedError("All keys failed")

    monkeypatch.setattr(groq_pool, "chat", down)
    assert client.post("/api/advisor/messages", json={"message": "hello"}).status_code == 503
    assert client.post("/api/advisor/messages", json={"message": "   "}).status_code == 422
    assert client.get("/api/advisor/messages").json() == []


def steps(*titles):
    return json.dumps(
        {
            "steps": [
                {"title": title, "how": "Do it", "why": "It helps", "minutes": 20, "area": "finance"}
                for title in titles
            ]
        }
    )


def script(monkeypatch, *replies):
    calls = []
    queue = list(replies)

    def fake(messages, **kwargs):
        if messages[0]["content"].startswith("A founder wrote a progress note"):
            return json.dumps({"stage": None})
        calls.append(messages)
        return queue.pop(0)

    monkeypatch.setattr(groq_pool, "chat", fake)
    return calls


def set_day(monkeypatch, day):
    monkeypatch.setattr(advisor, "today_in_india", lambda: day)
    monkeypatch.setattr(journey, "today_in_india", lambda: day)


def today(client, language="en"):
    return client.post("/api/advisor/today", json={"language": language}).json()


def titles(body):
    return [task["title"] for task in body["tasks"]]


FIRST = ("Visit the market", "Ask ten buyers", "Cost one jar")


def test_unfinished_tasks_carry_over_and_done_ones_are_replaced(setup, monkeypatch):
    client, _, _ = setup
    calls = script(
        monkeypatch,
        steps(*FIRST),
        steps("Visit the market", "Print a label", "Call a shop"),
    )
    set_day(monkeypatch, date(2026, 12, 1))
    first = today(client)
    assert today(client) == first

    task = first["tasks"][0]
    update = client.patch(
        f"/api/advisor/tasks/{task['id']}", json={"done": True, "note": " Sold two jars "}
    )
    assert update.json()["note"] == "Sold two jars"
    assert len(today(client)["tasks"]) == 3
    assert len(calls) == 1

    set_day(monkeypatch, date(2026, 12, 2))
    second = today(client)
    assert titles(second) == ["Ask ten buyers", "Cost one jar", "Print a label"]
    assert second["tasks"][0]["created_day"] == "2026-12-01"
    assert second["completed"] == 1
    assert "Sold two jars" in calls[-1][1]["content"]
    assert [t["title"] for t in client.get("/api/advisor/history").json()] == ["Visit the market"]


def test_skipped_task_is_swapped_and_others_cannot_touch_it(setup, monkeypatch):
    client, current, ids = setup
    script(monkeypatch, steps(*FIRST), steps("Ask ten buyers", "Photograph the jar", "Call a shop"))
    first = today(client)
    url = f"/api/advisor/tasks/{first['tasks'][1]['id']}"
    current["id"] = ids["second"]
    assert client.patch(url, json={"done": True}).status_code == 404
    current["id"] = ids["first"]
    client.patch(url, json={"skip": True})
    assert titles(today(client)) == ["Visit the market", "Cost one jar", "Photograph the jar"]


def test_language_change_translates_and_keeps_ticks(setup, monkeypatch):
    client, _, _ = setup
    script(monkeypatch, steps(*FIRST), steps("एक", "दो", "तीन"))
    first = today(client)
    client.patch(f"/api/advisor/tasks/{first['tasks'][0]['id']}", json={"done": True})
    hindi = today(client, "hi")
    assert titles(hindi) == ["एक", "दो", "तीन"]
    assert [t["status"] for t in hindi["tasks"]] == ["done", "open", "open"]


def test_no_daily_tasks_after_registration(setup, monkeypatch):
    client, _, _ = setup
    calls = script(monkeypatch)
    client.put("/api/advisor/journey", json={"stage": "running"})
    body = today(client)
    assert body["active"] is False
    assert body["tasks"] == []
    assert calls == []


def test_unreadable_answers_are_reported(setup, monkeypatch):
    client, _, _ = setup
    monkeypatch.setattr(groq_pool, "chat", lambda messages, **kwargs: "not json")
    assert client.post("/api/advisor/today", json={"language": "en"}).status_code == 502


def test_chat_can_move_the_journey(setup, monkeypatch):
    client, _, _ = setup
    script(monkeypatch, json.dumps({"reply": "Well done", "stage": "registered"}))
    body = client.post("/api/advisor/messages", json={"message": "I registered"}).json()
    assert body["moved_to"] == "registered"
    assert body["messages"][1]["text"] == "Well done"
    assert client.post("/api/advisor/journey/check").json()["stage"] in {"registered", "running"}


def test_journey_moves_one_step_once(setup, monkeypatch):
    client, _, _ = setup
    set_day(monkeypatch, date(2026, 11, 20))
    client.put("/api/advisor/journey", json={"stage": "registered"})
    body = client.post("/api/advisor/journey/check").json()
    assert body["stage"] == "running"
    assert body["moved"] == {"from_stage": "registered", "to_stage": "running"}
    assert body["this_month"] == {"month": "2026-11", "updated": True, "revenue": 9000, "profit": 3000}

    client.put("/api/advisor/journey", json={"stage": "registered"})
    assert client.post("/api/advisor/journey/check").json()["stage"] == "registered"


def test_finished_idea_steps_suggest_validating(setup, monkeypatch):
    client, _, _ = setup
    monkeypatch.setattr("app.api.advisor.steps_target", lambda db, user, stage: 3)
    script(monkeypatch, steps(*FIRST))
    for task in today(client)["tasks"]:
        client.patch(f"/api/advisor/tasks/{task['id']}", json={"done": True})
    assert today(client)["suggest"] == "validating"
    assert client.post("/api/advisor/journey/check").json()["stage"] == "idea"


def test_sales_from_before_registering_do_not_move_to_running(setup, monkeypatch):
    client, _, _ = setup
    set_day(monkeypatch, date(2026, 12, 5))
    client.put("/api/advisor/journey", json={"stage": "registered"})
    assert client.post("/api/advisor/journey/check").json()["stage"] == "registered"


@pytest.mark.parametrize(
    "area,title,how,expected",
    [
        ("expand", "Launch WhatsApp discount promo", "Post it in local groups", "none"),
        ("research", "Set up online pre-order form", "Share the link in your community chat", "none"),
        ("finance", "Sell five boxes", "Offer them to friends at a discount price", "none"),
        ("finance", "Check your price per box", "Add up what one box costs", "finance"),
        ("research", "List three competitors", "Note what they sell", "research"),
        ("schemes", "Apply for FSSAI registration", "Keep your ID ready", "schemes"),
        ("schemes", "पंजीकरण के कागज़ जुटाएँ", "पहचान पत्र रखें", "schemes"),
    ],
)
def test_steps_link_only_to_the_page_they_are_about(area, title, how, expected):
    assert linked_area(area, title, how) == expected


def test_new_tracker_tasks_become_one_month_end_note(setup, monkeypatch):
    client, _, _ = setup
    reply = json.dumps(
        {
            "steps": [
                {
                    "title": title,
                    "how": "Add today's orders to the tracker sheet",
                    "why": "It helps",
                    "minutes": 30,
                    "area": "tracker",
                }
                for title in ("Log orders in tracker", "Update tracker", "Fill tracker")
            ]
        }
    )
    script(monkeypatch, reply, reply)
    tasks = today(client)["tasks"]
    assert [task["title"] for task in tasks] == ["Note today's sales and costs"]
    assert "end of the month" in tasks[0]["how"]
    assert tasks[0]["area"] == "none"


def test_tasks_saved_earlier_are_corrected(setup, monkeypatch):
    client, _, _ = setup
    saved = (
        ("Set up online pre-order form", "Share the form link in your community chat", "research"),
        ("Launch WhatsApp discount promo", "Post it in local groups", "expand"),
        ("Log orders in tracker", "Add today's orders to the tracker sheet", "tracker"),
    )
    script(monkeypatch, steps(*FIRST))
    first = today(client)
    with client.app.dependency_overrides[get_db].__wrapped_session__() as session:
        for task, (title, how, area) in zip(first["tasks"], saved):
            row = session.get(ActionTask, task["id"])
            row.title, row.how, row.area = title, how, area
        session.commit()
    tasks = today(client)["tasks"]
    assert [task["area"] for task in tasks] == ["none", "none", "none"]
    assert tasks[2]["title"] == "Note today's sales and costs"


def test_a_progress_note_can_move_the_journey(setup, monkeypatch):
    client, _, _ = setup

    def fake(messages, **kwargs):
        if messages[0]["content"].startswith("A founder wrote a progress note"):
            return json.dumps({"stage": "validating"})
        return steps(*FIRST)

    monkeypatch.setattr(groq_pool, "chat", fake)
    task = today(client)["tasks"][0]
    client.patch(f"/api/advisor/tasks/{task['id']}", json={"note": "Five people paid for a box"})
    assert client.post("/api/advisor/journey/check").json()["stage"] == "validating"


def finish(client, body):
    for task in body["tasks"]:
        client.patch(f"/api/advisor/tasks/{task['id']}", json={"done": True})


DAY_ONE = ("Visit the market", "Ask ten buyers", "Cost one jar")
DAY_TWO = ("Print a label", "Call a shop", "Sell five jars")


def test_validating_ends_with_registration_then_suggests_registered(setup, monkeypatch):
    client, _, _ = setup
    calls = script(monkeypatch, steps(*DAY_ONE), steps(*DAY_TWO))
    set_day(monkeypatch, date(2026, 12, 1))
    client.put("/api/advisor/journey", json={"stage": "validating"})
    for number in (2, 3):
        set_day(monkeypatch, date(2026, 12, number))
        body = today(client)
        assert body["suggest"] is None
        finish(client, body)

    set_day(monkeypatch, date(2026, 12, 4))
    body = today(client)
    assert titles(body) == ["Register your business"]
    assert body["tasks"][0]["area"] == "schemes"
    assert body["tasks"][0]["milestone"] is True
    assert len(calls) == 2
    assert titles(today(client, "hi")) == ["अपना व्यवसाय पंजीकृत करें"]
    assert today(client)["tasks"][0]["area"] == "schemes"

    finish(client, body)
    assert today(client)["suggest"] == "registered"
    set_day(monkeypatch, date(2026, 12, 5))
    later = today(client)
    assert later["tasks"] == []
    assert later["suggest"] == "registered"


def test_a_day_can_have_fewer_steps_when_no_new_ones_are_left(setup, monkeypatch):
    client, _, _ = setup
    repeats = steps(*DAY_ONE)
    only_two = steps("Visit the market", "Print a label", "Call a shop")
    script(monkeypatch, repeats, only_two, only_two)
    set_day(monkeypatch, date(2026, 12, 1))
    client.put("/api/advisor/journey", json={"stage": "validating"})
    finish(client, today(client))
    set_day(monkeypatch, date(2026, 12, 2))
    assert titles(today(client)) == ["Print a label", "Call a shop"]


def test_registration_appears_when_the_ai_has_nothing_new(setup, monkeypatch):
    client, _, _ = setup
    script(monkeypatch, *[steps(*DAY_ONE)] * 3)
    set_day(monkeypatch, date(2026, 12, 1))
    client.put("/api/advisor/journey", json={"stage": "validating"})
    finish(client, today(client))
    set_day(monkeypatch, date(2026, 12, 2))
    assert titles(today(client)) == ["Register your business"]
