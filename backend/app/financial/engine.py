import math

import numpy as np
import pandas as pd

from app.schemas.financial import (
    CautiousCase,
    CautiousMonth,
    FinancialInputs,
    FinancialResult,
    FinancialSummary,
    FinancialWarning,
    MonthRow,
    UnitEconomics,
)


def first_true_month(months: pd.Series, mask: pd.Series) -> int | None:
    hits = months[mask]
    return int(hits.iloc[0]) if len(hits) else None


def build_projection(inputs: FinancialInputs) -> pd.DataFrame:
    months = np.arange(1, inputs.months + 1)
    growth = 1 + inputs.monthly_growth_percent / 100
    units = np.floor(inputs.units_month_1 * growth ** (months - 1) + 0.5)
    revenue = units * inputs.price_per_unit
    variable_cost = units * inputs.variable_cost_per_unit
    fixed_cost = np.full(len(months), inputs.fixed_costs_per_month, dtype=float)
    owner_pay = np.full(len(months), inputs.owner_pay_per_month, dtype=float)
    profit = revenue - variable_cost - fixed_cost - owner_pay
    cumulative_profit = np.cumsum(profit)
    opening_cash = inputs.starting_cash - inputs.initial_investment
    return pd.DataFrame(
        {
            "month": months,
            "units": units,
            "revenue": revenue,
            "variable_cost": variable_cost,
            "fixed_cost": fixed_cost,
            "owner_pay": owner_pay,
            "profit": profit,
            "cumulative_profit": cumulative_profit,
            "cash_balance": opening_cash + cumulative_profit,
        }
    )


def compute_financials(inputs: FinancialInputs, include_cautious: bool = True) -> FinancialResult:
    contribution = inputs.price_per_unit - inputs.variable_cost_per_unit
    margin_percent = contribution / inputs.price_per_unit * 100
    monthly_costs = inputs.fixed_costs_per_month + inputs.owner_pay_per_month

    break_even_units = None
    break_even_units_without_pay = None
    break_even_revenue = None
    margin_of_safety = None
    if contribution > 0:
        break_even_units = math.ceil(round(monthly_costs / contribution, 6))
        break_even_revenue = break_even_units * inputs.price_per_unit
        if inputs.owner_pay_per_month > 0:
            break_even_units_without_pay = math.ceil(
                round(inputs.fixed_costs_per_month / contribution, 6)
            )
        if inputs.units_month_1 > 0:
            margin_of_safety = (
                (inputs.units_month_1 - break_even_units) / inputs.units_month_1 * 100
            )

    df = build_projection(inputs)
    opening_cash = inputs.starting_cash - inputs.initial_investment

    first_profitable = first_true_month(df["month"], df["profit"] > 0)
    payback = None
    if inputs.initial_investment > 0:
        payback = first_true_month(
            df["month"], df["cumulative_profit"] >= inputs.initial_investment
        )
    runs_out = first_true_month(df["month"], df["cash_balance"] < 0)

    lowest_index = int(df["cash_balance"].idxmin())
    lowest_cash = float(df["cash_balance"].iloc[lowest_index])
    lowest_month = int(df["month"].iloc[lowest_index])
    if opening_cash < lowest_cash:
        lowest_cash = opening_cash
        lowest_month = 0

    total_profit = float(df["profit"].sum())

    warnings: list[FinancialWarning] = []
    if contribution <= 0:
        warnings.append(
            FinancialWarning(
                code="no_margin",
                severity="high",
                message="You lose money on every item you sell. Raise your price or cut the cost of making one item.",
            )
        )
    if opening_cash < 0:
        warnings.append(
            FinancialWarning(
                code="setup_not_covered",
                severity="high",
                message=f"The money you have does not cover your setup cost. You are short by ₹{abs(opening_cash):,.0f}.",
            )
        )
    elif runs_out is not None:
        warnings.append(
            FinancialWarning(
                code="cash_runs_out",
                severity="high",
                message=f"Your cash runs out in month {runs_out}. Keep extra money aside or reduce costs before you start.",
            )
        )
    if break_even_units is not None and inputs.units_month_1 < break_even_units:
        covered = "monthly costs and your own pay" if inputs.owner_pay_per_month > 0 else "monthly costs"
        warnings.append(
            FinancialWarning(
                code="below_break_even",
                severity="medium",
                message=f"At {inputs.units_month_1} items in the first month you sell fewer than the {break_even_units} needed to cover your {covered}.",
            )
        )
    if contribution > 0 and first_profitable is None:
        warnings.append(
            FinancialWarning(
                code="never_profitable",
                severity="medium",
                message=f"With these numbers you do not make a monthly profit in {inputs.months} months.",
            )
        )
    if contribution > 0 and inputs.initial_investment > 0 and payback is None:
        warnings.append(
            FinancialWarning(
                code="slow_payback",
                severity="medium",
                message=f"You do not earn back your setup cost within {inputs.months} months.",
            )
        )
    if 0 < margin_percent < 20:
        warnings.append(
            FinancialWarning(
                code="thin_margin",
                severity="low",
                message=f"You keep only {margin_percent:.0f}% of each sale. A small rise in costs could erase your profit.",
            )
        )

    cautious = None
    if include_cautious and inputs.monthly_growth_percent > 0:
        flat = compute_financials(
            inputs.model_copy(update={"monthly_growth_percent": 0}), include_cautious=False
        )
        cautious = CautiousCase(
            summary=flat.summary,
            months=[
                CautiousMonth(month=row.month, profit=row.profit, cash_balance=row.cash_balance)
                for row in flat.projection
            ],
        )
        if flat.summary.cash_runs_out_month is not None and runs_out is None and opening_cash >= 0:
            warnings.append(
                FinancialWarning(
                    code="fragile_without_growth",
                    severity="medium",
                    message=f"Your plan only works if sales keep growing. If sales stay flat, your cash runs out in month {flat.summary.cash_runs_out_month}.",
                )
            )

    rows = [
        MonthRow(
            month=int(r.month),
            units=int(r.units),
            revenue=round(float(r.revenue), 2),
            variable_cost=round(float(r.variable_cost), 2),
            fixed_cost=round(float(r.fixed_cost), 2),
            owner_pay=round(float(r.owner_pay), 2),
            profit=round(float(r.profit), 2),
            cumulative_profit=round(float(r.cumulative_profit), 2),
            cash_balance=round(float(r.cash_balance), 2),
        )
        for r in df.itertuples(index=False)
    ]

    return FinancialResult(
        unit_economics=UnitEconomics(
            price_per_unit=inputs.price_per_unit,
            variable_cost_per_unit=inputs.variable_cost_per_unit,
            contribution_per_unit=round(contribution, 2),
            margin_percent=round(margin_percent, 2),
            break_even_units=break_even_units,
            break_even_units_without_pay=break_even_units_without_pay,
            break_even_revenue=break_even_revenue,
            margin_of_safety_percent=(
                round(margin_of_safety, 2) if margin_of_safety is not None else None
            ),
        ),
        summary=FinancialSummary(
            opening_cash=round(opening_cash, 2),
            first_profitable_month=first_profitable,
            payback_month=payback,
            cash_runs_out_month=runs_out,
            lowest_cash=round(lowest_cash, 2),
            lowest_cash_month=lowest_month,
            total_revenue=round(float(df["revenue"].sum()), 2),
            total_profit=round(total_profit, 2),
            average_monthly_profit=round(total_profit / inputs.months, 2),
        ),
        projection=rows,
        warnings=warnings,
        cautious=cautious,
    )