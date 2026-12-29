from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class PlanRequest(BaseModel):
    idea: Optional[str] = Field(default=None, max_length=2000)
    funding_needed: float = Field(default=0, ge=0, le=1_000_000_000)
    funding_use: str = Field(default="", max_length=500)


class Canvas(BaseModel):
    customer_segments: list[str]
    value_propositions: list[str]
    channels: list[str]
    customer_relationships: list[str]
    revenue_streams: list[str]
    key_resources: list[str]
    key_activities: list[str]
    key_partners: list[str]
    cost_structure: list[str]


class Milestone(BaseModel):
    period: str
    goal: str


class Risk(BaseModel):
    risk: str
    response: str


class PlanSections(BaseModel):
    executive_summary: str
    problem: str
    solution: str
    target_market: str
    marketing: str
    operations: str
    milestones: list[Milestone]
    risks: list[Risk]


class Slide(BaseModel):
    title: str
    points: list[str]


class Pitch(BaseModel):
    elevator_pitch: str
    slides: list[Slide]


class Grant(BaseModel):
    project_title: str
    applicant_background: str
    project_description: str
    social_impact: str
    fund_utilisation: str


class LLMPlan(BaseModel):
    business_name: str
    one_liner: str
    canvas: Canvas
    plan: PlanSections
    pitch: Pitch
    grant: Grant


class KeyNumber(BaseModel):
    code: str
    value: float


class PlanResult(LLMPlan):
    key_numbers: list[KeyNumber]
    used_research: bool
    used_finance: bool


class PlanOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    idea: str
    inputs: PlanRequest
    result: PlanResult
    created_at: datetime
