import re
from datetime import date
from typing import Optional

from pydantic import BaseModel, Field, field_validator

MONTH_PATTERN = re.compile(r"^\d{4}-(0[1-9]|1[0-2])$")


def parse_month(value: str) -> date:
    year, month = value.split("-")
    return date(int(year), int(month), 1)


class RecordIn(BaseModel):
    month: str
    revenue: float = Field(ge=0, le=1_000_000_000)
    expenses: float = Field(ge=0, le=1_000_000_000)
    units_sold: int = Field(ge=0, le=10_000_000)
    notes: Optional[str] = Field(default=None, max_length=300)

    @field_validator("month")
    @classmethod
    def month_is_valid(cls, value: str) -> str:
        if not MONTH_PATTERN.match(value):
            raise ValueError("Month must look like 2026-12")
        chosen = parse_month(value)
        if chosen.year < 2000:
            raise ValueError("Month is too far in the past")
        if chosen > date.today().replace(day=1):
            raise ValueError("You cannot add a month that has not started yet")
        return value


class RecordOut(BaseModel):
    month: str
    revenue: float
    expenses: float
    units_sold: int
    profit: float
    notes: Optional[str] = None


class MonthPoint(BaseModel):
    month: str
    revenue: float
    expenses: float
    units_sold: int
    profit: float
    margin_percent: Optional[float]
    cumulative_profit: float
    notes: Optional[str]
    has_previous: bool
    revenue_change_percent: Optional[float]
    profit_change: Optional[float]
    profit_change_percent: Optional[float]
    units_change_percent: Optional[float]


class Milestone(BaseModel):
    key: str
    achieved: bool
    month: Optional[str]


class TrackerSummary(BaseModel):
    months_recorded: int
    total_revenue: float
    total_profit: float
    total_units: int
    best_month: Optional[str]
    growth_streak: int
    profitable_streak: int
    points: list[MonthPoint]
    milestones: list[Milestone]


class TrackerInsight(BaseModel):
    summary: str
    actions: list[str]