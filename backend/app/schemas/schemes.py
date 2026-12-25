from typing import Literal, Optional

from pydantic import BaseModel, Field

Sector = Literal[
    "manufacturing", "service", "trade", "food_processing", "artisan_craft", "agri_allied"
]
Gender = Literal["female", "male", "transgender", "prefer_not"]
SocialCategory = Literal["general", "obc", "sc", "st", "prefer_not"]
Stage = Literal["idea", "validating", "registered", "running"]


class CostNote(BaseModel):
    above: float
    sectors: Optional[list[str]] = None
    note: str


class MatchRules(BaseModel):
    sectors: list[str]
    sector_reason: str = ""
    stages: list[str]
    stage_reason: str = ""
    min_age: Optional[int] = None
    required_groups: list[str] = []
    required_text: str = ""
    bonus_groups: list[str] = []
    bonus_reason: str = ""
    min_cost: Optional[float] = None
    min_cost_reason: str = ""
    needs_innovative: bool = False
    needs_innovative_reason: str = ""
    cost_notes: list[CostNote] = []
    benefit_line: str


class KnowledgeDoc(BaseModel):
    id: str
    kind: Literal["scheme", "compliance"]
    title: str
    authority: str
    status: str
    status_level: Literal["active", "check"]
    sections: dict[str, str]
    caveats: list[str] = []
    rules: Optional[MatchRules] = None
    source_url: str
    verified_on: str


class Advice(BaseModel):
    summary: str
    actions: list[str]


class MatchInput(BaseModel):
    sector: Sector
    gender: Gender = "prefer_not"
    social_category: SocialCategory = "prefer_not"
    age: int = Field(ge=10, le=100)
    stage: Stage
    project_cost_inr: float = Field(ge=0, le=10_000_000_000)
    innovative: bool = False


class SchemeMatch(BaseModel):
    id: str
    title: str
    authority: str
    fit: Literal["likely", "check"]
    benefit_line: str
    reasons: list[str]
    checks: list[str]
    status_note: str
    source_url: str
    verified_on: str


class NotNow(BaseModel):
    id: str
    title: str
    reason: str


class MatchResult(BaseModel):
    matches: list[SchemeMatch]
    not_now: list[NotNow]
    advice: Optional[Advice] = None


class ChecklistInput(BaseModel):
    sector: Sector
    annual_turnover_inr: float = Field(ge=0, le=100_000_000_000)
    state: Optional[str] = Field(default=None, max_length=60)
    sells_online: bool = False
    sells_to_other_states: bool = False
    handles_food: bool = False
    innovative: bool = False


class ChecklistItem(BaseModel):
    id: str
    title: str
    status: Literal["required", "recommended", "check", "not_yet"]
    reason: str
    details: list[str]
    status_note: str
    source_url: str
    verified_on: str


class ChecklistResult(BaseModel):
    items: list[ChecklistItem]
    advice: Optional[Advice] = None


class AskInput(BaseModel):
    question: str = Field(min_length=3, max_length=500)


class SourceRef(BaseModel):
    id: str
    title: str
    section: str
    url: str
    verified_on: str


class AskOut(BaseModel):
    covered: bool
    answer: str
    sources: list[SourceRef]


class SourceSummary(BaseModel):
    id: str
    kind: str
    title: str
    status: str
    source_url: str
    verified_on: str