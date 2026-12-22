from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

class ResearchRequest(BaseModel):
    idea: Optional[str] = Field(default=None, min_length=10, max_length=2000)

class MarketAssumptions(BaseModel):
    target_population: float = Field(ge=1)
    population_basis: str
    annual_spend_per_customer_inr: float = Field(ge=0)
    serviceable_share_percent: float = Field(ge=0, le=100)
    obtainable_share_percent: float = Field(ge=0, le=100)

class MarketSize(BaseModel):
    tam_inr: float
    sam_inr: float
    som_inr: float

class Competitor(BaseModel):
    name: str
    type: str
    strength: str
    weakness: str

class Flaw(BaseModel):
    title: str
    detail: str
    severity: Literal["low", "medium", "high"]

class LLMReport(BaseModel):
    summary: str
    customer_segments: list[str]
    assumptions: MarketAssumptions
    competitors: list[Competitor]
    market_gaps: list[str]
    flaws: list[Flaw]
    viability_score: int = Field(ge=0, le=100)
    verdict: str
    next_steps: list[str]

class ReportResult(LLMReport):
    market_size: MarketSize

class ResearchOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    idea: str
    result: ReportResult
    created_at: datetime