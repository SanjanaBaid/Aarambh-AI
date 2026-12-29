from typing import Optional

from pydantic import BaseModel, Field


class MentorRequest(BaseModel):
    state: Optional[str] = Field(default=None, max_length=60)
    stage: Optional[str] = Field(default=None, max_length=20)
    woman_founder: bool = False
    rural: bool = False


class Mentor(BaseModel):
    id: str
    name: str
    run_by: str
    offers: str
    who_can_apply: str
    states: list[str]
    women_focus: bool
    women_only: bool
    rural_focus: bool
    stages: list[str]
    url: str
    source_url: str
    verified_on: str


class MentorMatch(Mentor):
    reasons: list[str]
