from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, computed_field

from app.agents.milestones import is_milestone
from app.schemas.auth import Language

Area = Literal["research", "finance", "plan", "schemes", "mentors", "tracker", "expand", "none"]
ContextSource = Literal["profile", "research", "finance", "plan", "tracker", "progress"]
Stage = Literal["idea", "validating", "registered", "running"]


class MessageIn(BaseModel):
    message: str = Field(min_length=1, max_length=1000)


class MessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    role: Literal["user", "assistant"]
    text: str


class ContextOut(BaseModel):
    used: list[ContextSource]


class LLMStep(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    how: str = Field(min_length=1, max_length=600)
    why: str = Field(min_length=1, max_length=400)
    minutes: int = Field(ge=5, le=480)
    area: Area = "none"


class LLMSteps(BaseModel):
    steps: list[LLMStep] = Field(min_length=3)


class TaskOut(LLMStep):
    model_config = ConfigDict(from_attributes=True)

    id: int
    status: Literal["open", "done", "skipped"]
    note: str | None = None
    language: str
    created_day: date
    closed_day: date | None = None

    @computed_field
    @property
    def milestone(self) -> bool:
        return is_milestone(self.title)


class TodayIn(BaseModel):
    language: Language = "en"


class TodayOut(BaseModel):
    day: date
    stage: Stage
    active: bool
    tasks: list[TaskOut]
    completed: int
    suggest: Stage | None = None


class TaskUpdate(BaseModel):
    done: bool | None = None
    skip: bool = False
    note: str | None = Field(default=None, max_length=500)


class ChatOut(BaseModel):
    messages: list[MessageOut]
    moved_to: Stage | None = None


class LLMChat(BaseModel):
    reply: str = Field(min_length=1)
    stage: str | None = None


class Check(BaseModel):
    key: Literal["research", "steps", "finance", "plan", "registration", "sales", "month"]
    done: bool


class Move(BaseModel):
    from_stage: Stage
    to_stage: Stage


class MonthStatus(BaseModel):
    month: str
    updated: bool
    revenue: float | None = None
    profit: float | None = None


class JourneyOut(BaseModel):
    stage: Stage
    checks: dict[Stage, list[Check]]
    moved: Move | None = None
    this_month: MonthStatus


class StageIn(BaseModel):
    stage: Stage
