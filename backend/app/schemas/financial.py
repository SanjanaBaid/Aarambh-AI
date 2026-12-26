from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field


class FinancialInputs(BaseModel):
    product_name: Optional[str] = Field(default=None, max_length=80)
    price_per_unit: float = Field(gt=0, le=10_000_000)
    variable_cost_per_unit: float = Field(ge=0, le=10_000_000)
    fixed_costs_per_month: float = Field(ge=0, le=100_000_000)
    owner_pay_per_month: float = Field(default=0, ge=0, le=100_000_000)
    initial_investment: float = Field(default=0, ge=0, le=1_000_000_000)
    starting_cash: float = Field(default=0, ge=0, le=1_000_000_000)
    units_month_1: int = Field(ge=0, le=1_000_000)
    monthly_growth_percent: float = Field(default=0, ge=-50, le=50)
    months: int = Field(default=12, ge=6, le=36)


class UnitEconomics(BaseModel):
    price_per_unit: float
    variable_cost_per_unit: float
    contribution_per_unit: float
    margin_percent: float
    break_even_units: Optional[int]
    break_even_units_without_pay: Optional[int] = None
    break_even_revenue: Optional[float]
    margin_of_safety_percent: Optional[float]


class MonthRow(BaseModel):
    month: int
    units: int
    revenue: float
    variable_cost: float
    fixed_cost: float
    owner_pay: float = 0
    profit: float
    cumulative_profit: float
    cash_balance: float


class FinancialSummary(BaseModel):
    opening_cash: float
    first_profitable_month: Optional[int]
    payback_month: Optional[int]
    cash_runs_out_month: Optional[int]
    lowest_cash: float
    lowest_cash_month: int
    total_revenue: float
    total_profit: float
    average_monthly_profit: float


class FinancialWarning(BaseModel):
    code: str
    severity: Literal["low", "medium", "high"]
    message: str


class CautiousMonth(BaseModel):
    month: int
    profit: float
    cash_balance: float


class CautiousCase(BaseModel):
    summary: FinancialSummary
    months: list[CautiousMonth]


class FinancialResult(BaseModel):
    unit_economics: UnitEconomics
    summary: FinancialSummary
    projection: list[MonthRow]
    warnings: list[FinancialWarning]
    cautious: Optional[CautiousCase] = None


class FinancialAdvice(BaseModel):
    explanation: str
    actions: list[str]


class FinancialOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    inputs: FinancialInputs
    result: FinancialResult
    advice: Optional[FinancialAdvice] = None
    created_at: datetime