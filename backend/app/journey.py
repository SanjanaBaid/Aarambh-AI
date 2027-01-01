import re
from datetime import date, datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.advisor import ActionTask, JourneyEvent
from app.models.financial import FinancialPlan
from app.models.plan import BusinessPlan
from app.models.research import ResearchReport
from app.models.tracker import MonthlyRecord
from app.models.user import FounderProfile, User

STAGES = ["idea", "validating", "registered", "running"]
TASK_STAGES = {"idea", "validating"}
STEPS_IN_STAGE = {"validating": 6}
BIG_IDEA = re.compile(r"\b(restaurant|shack|hotel|factory|manufactur\w*|bar)\b", re.I)
SMALL_IDEA = re.compile(r"\b(home|tiffin|tailor\w*|pickles?|tuitions?)\b", re.I)


def steps_target(db: Session, user: User, stage: str) -> int:
    if stage != "idea":
        return STEPS_IN_STAGE[stage]
    idea = db.scalar(select(FounderProfile.business_idea).where(FounderProfile.user_id == user.id)) or ""
    if BIG_IDEA.search(idea):
        return 10
    return 5 if SMALL_IDEA.search(idea) else 7
INDIA = timezone(timedelta(hours=5, minutes=30))


def today_in_india() -> date:
    return datetime.now(INDIA).date()


def profile_of(db: Session, user: User) -> FounderProfile:
    profile = db.scalar(select(FounderProfile).where(FounderProfile.user_id == user.id))
    if profile is None:
        profile = FounderProfile(user_id=user.id, business_stage="idea", language="en")
        db.add(profile)
        db.flush()
    return profile


def current_stage(db: Session, user: User) -> str:
    stage = db.scalar(
        select(FounderProfile.business_stage).where(FounderProfile.user_id == user.id)
    )
    return stage if stage in STAGES else "idea"


def move(db: Session, user: User, stage: str, source: str) -> bool:
    previous = current_stage(db, user)
    if stage not in STAGES or stage == previous:
        return False
    profile_of(db, user).business_stage = stage
    db.add(
        JourneyEvent(
            user_id=user.id,
            from_stage=previous,
            to_stage=stage,
            source=source,
            day=today_in_india(),
        )
    )
    db.commit()
    return True


def exists(db: Session, model, user: User, *conditions) -> bool:
    stmt = select(model.id).where(model.user_id == user.id, *conditions).limit(1)
    return db.scalar(stmt) is not None


def steps_done(db: Session, user: User) -> int:
    stmt = select(func.count(ActionTask.id)).where(
        ActionTask.user_id == user.id, ActionTask.status == "done"
    )
    return db.scalar(stmt) or 0


def steps_done_in_stage(db: Session, user: User, stage: str) -> int:
    entered = db.scalar(
        select(func.max(JourneyEvent.day)).where(
            JourneyEvent.user_id == user.id, JourneyEvent.to_stage == stage
        )
    )
    stmt = select(func.count(ActionTask.id)).where(
        ActionTask.user_id == user.id, ActionTask.status == "done"
    )
    if entered is not None:
        stmt = stmt.where(ActionTask.closed_day > entered)
    return db.scalar(stmt) or 0


def month_record(db: Session, user: User) -> MonthlyRecord | None:
    return db.scalar(
        select(MonthlyRecord).where(
            MonthlyRecord.user_id == user.id,
            MonthlyRecord.month == today_in_india().replace(day=1),
        )
    )


def has_sales(db: Session, user: User) -> bool:
    registered = db.scalar(
        select(func.max(JourneyEvent.day)).where(
            JourneyEvent.user_id == user.id, JourneyEvent.to_stage == "registered"
        )
    )
    conditions = [MonthlyRecord.revenue > 0]
    if registered is not None:
        conditions.append(MonthlyRecord.month >= registered.replace(day=1))
    return exists(db, MonthlyRecord, user, *conditions)


def checks(db: Session, user: User) -> dict:
    stage = current_stage(db, user)
    passed = STAGES.index(stage)
    sales = passed >= STAGES.index("running") or has_sales(db, user)
    items = {
        "idea": {
            "research": exists(db, ResearchReport, user),
            "steps": passed > 0 or steps_done(db, user) >= steps_target(db, user, "idea"),
        },
        "validating": {
            "finance": exists(db, FinancialPlan, user),
            "plan": exists(db, BusinessPlan, user),
            "registration": passed >= STAGES.index("registered"),
        },
        "registered": {"sales": sales},
        "running": {"month": month_record(db, user) is not None},
    }
    return {
        name: [{"key": key, "done": done} for key, done in found.items()]
        for name, found in items.items()
    }


def ready_for_next(db: Session, user: User, stage: str) -> str | None:
    if stage == "registered" and has_sales(db, user):
        return "running"
    return None


def auto_advance(db: Session, user: User) -> None:
    target = ready_for_next(db, user, current_stage(db, user))
    if target and not exists(db, JourneyEvent, user, JourneyEvent.to_stage == target):
        move(db, user, target, "auto")


def journey_state(db: Session, user: User) -> dict:
    stage = current_stage(db, user)
    event = db.scalar(
        select(JourneyEvent)
        .where(JourneyEvent.user_id == user.id)
        .order_by(JourneyEvent.id.desc())
        .limit(1)
    )
    moved = None
    if (
        event is not None
        and event.source == "auto"
        and event.day == today_in_india()
        and event.to_stage == stage
    ):
        moved = {"from_stage": event.from_stage, "to_stage": event.to_stage}
    record = month_record(db, user)
    return {
        "stage": stage,
        "checks": checks(db, user),
        "moved": moved,
        "this_month": {
            "month": today_in_india().strftime("%Y-%m"),
            "updated": record is not None,
            "revenue": record.revenue if record else None,
            "profit": round(record.revenue - record.expenses, 2) if record else None,
        },
    }
