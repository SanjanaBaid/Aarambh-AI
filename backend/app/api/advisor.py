from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from groq import APIStatusError
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.agents.advisor import (
    HISTORY_LIMIT,
    AdvisorError,
    build_context,
    chat_reply,
    next_steps,
    stage_from_note,
    translate_steps,
)
from app.agents.step_rules import tidy
from app.api.deps import get_current_user
from app.core.database import get_db
from app.integrations.groq_pool import AllKeysFailedError
from app.journey import (
    STAGES,
    TASK_STAGES,
    auto_advance,
    current_stage,
    journey_state,
    move,
    steps_done,
    today_in_india,
)
from app.models.advisor import ActionTask, AdvisorMessage
from app.models.user import User
from app.schemas.advisor import (
    ChatOut,
    ContextOut,
    JourneyOut,
    MessageIn,
    MessageOut,
    StageIn,
    TaskOut,
    TaskUpdate,
    TodayIn,
    TodayOut,
)

router = APIRouter(prefix="/api/advisor", tags=["advisor"])

SHOWN_MESSAGES = 50
DAILY_TASKS = 3
REMEMBERED_TASKS = 30


def run_ai(call):
    try:
        return call()
    except AllKeysFailedError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except AdvisorError as exc:
        raise HTTPException(status_code=502, detail=str(exc))
    except APIStatusError as exc:
        raise HTTPException(status_code=502, detail=f"AI service error: {exc}")


def recent_messages(db: Session, user: User, limit: int) -> list[AdvisorMessage]:
    stmt = (
        select(AdvisorMessage)
        .where(AdvisorMessage.user_id == user.id)
        .order_by(AdvisorMessage.id.desc())
        .limit(limit)
    )
    return list(db.scalars(stmt))[::-1]


@router.get("/context", response_model=ContextOut)
def context(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return ContextOut(used=build_context(db, user)[1])


@router.get("/messages", response_model=list[MessageOut])
def list_messages(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return recent_messages(db, user, SHOWN_MESSAGES)


@router.post("/messages", response_model=ChatOut)
def send_message(
    data: MessageIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    text = data.message.strip()
    if not text:
        raise HTTPException(status_code=422, detail="Write a message first")
    facts, _ = build_context(db, user)
    history = [(m.role, m.text) for m in recent_messages(db, user, HISTORY_LIMIT)]
    reply, stage = run_ai(lambda: chat_reply(facts, history, text))
    asked = AdvisorMessage(user_id=user.id, role="user", text=text)
    answered = AdvisorMessage(user_id=user.id, role="assistant", text=reply)
    db.add(asked)
    db.flush()
    db.add(answered)
    db.commit()
    moved = stage is not None and move(db, user, stage, "chat")
    return ChatOut(messages=[asked, answered], moved_to=stage if moved else None)


@router.delete("/messages")
def clear_messages(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.execute(delete(AdvisorMessage).where(AdvisorMessage.user_id == user.id))
    db.commit()
    return {"cleared": True}


def all_tasks(db: Session, user: User) -> list[ActionTask]:
    stmt = select(ActionTask).where(ActionTask.user_id == user.id).order_by(ActionTask.id)
    return list(db.scalars(stmt))


def shown_today(tasks: list[ActionTask], day: date) -> list[ActionTask]:
    return [
        task
        for task in tasks
        if task.status == "open" or (task.status == "done" and task.closed_day == day)
    ]


def in_language(db: Session, tasks: list[ActionTask], language: str) -> None:
    others = [task for task in tasks if task.language != language]
    if not others:
        return
    steps = [
        {"title": t.title, "how": t.how, "why": t.why, "minutes": t.minutes, "area": t.area}
        for t in others
    ]
    try:
        translated = translate_steps(steps, language)
    except (AllKeysFailedError, AdvisorError, APIStatusError):
        return
    for task, step in zip(others, translated):
        task.title, task.how, task.why = step["title"], step["how"], step["why"]
        task.language = language
    db.commit()


def apply_rules(db: Session, tasks: list[ActionTask]) -> None:
    for task in tasks:
        step = {
            "title": task.title,
            "how": task.how,
            "minutes": task.minutes,
            "area": task.area,
        }
        for field, value in tidy(step, task.language).items():
            setattr(task, field, value)
    db.commit()


def add_tasks(db: Session, user: User, stage: str, language: str, needed: int) -> None:
    day = today_in_india()
    tasks = all_tasks(db, user)
    past = [
        {"title": t.title, "status": t.status, "progress_note": t.note}
        for t in tasks
        if t.status != "open"
    ][-REMEMBERED_TASKS:]
    facts, _ = build_context(db, user)
    steps = next_steps(
        facts,
        stage,
        [t.title for t in tasks if t.status == "open"],
        past,
        [t.title for t in tasks],
        language,
        needed,
    )
    db.add_all(
        [ActionTask(user_id=user.id, language=language, created_day=day, **step) for step in steps]
    )
    db.commit()


@router.post("/today", response_model=TodayOut)
def today(
    data: TodayIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    day = today_in_india()
    stage = current_stage(db, user)
    active = stage in TASK_STAGES
    shown: list[ActionTask] = []
    if active:
        shown = shown_today(all_tasks(db, user), day)
        in_language(db, shown, data.language)
        needed = DAILY_TASKS - len(shown)
        if needed > 0:
            try:
                run_ai(lambda: add_tasks(db, user, stage, data.language, needed))
            except HTTPException:
                if not shown:
                    raise
            shown = shown_today(all_tasks(db, user), day)
        apply_rules(db, shown)
    return TodayOut(
        day=day,
        stage=stage,
        active=active,
        tasks=[TaskOut.model_validate(task) for task in shown],
        completed=steps_done(db, user),
    )


@router.patch("/tasks/{task_id}", response_model=TaskOut)
def update_task(
    task_id: int,
    data: TaskUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    task = db.get(ActionTask, task_id)
    if task is None or task.user_id != user.id:
        raise HTTPException(status_code=404, detail="That step was not found")
    if data.note is not None:
        task.note = data.note.strip() or None
    if data.skip:
        task.status, task.closed_day = "skipped", today_in_india()
    elif data.done is not None:
        task.status = "done" if data.done else "open"
        task.closed_day = today_in_india() if data.done else None
    db.commit()
    if data.note and task.note:
        following = STAGES.index(current_stage(db, user)) + 1
        if following < len(STAGES) and stage_from_note(task.note) in STAGES[following:]:
            move(db, user, STAGES[following], "auto")
    return task


@router.get("/history", response_model=list[TaskOut])
def history(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    stmt = (
        select(ActionTask)
        .where(ActionTask.user_id == user.id, ActionTask.status == "done")
        .order_by(ActionTask.closed_day.desc(), ActionTask.id.desc())
        .limit(REMEMBERED_TASKS)
    )
    return list(db.scalars(stmt))


@router.post("/journey/check", response_model=JourneyOut)
def check_journey(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    auto_advance(db, user)
    return journey_state(db, user)


@router.put("/journey", response_model=JourneyOut)
def set_stage(
    data: StageIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    move(db, user, data.stage, "manual")
    return journey_state(db, user)
