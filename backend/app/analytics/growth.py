from datetime import date

import pandas as pd

from app.schemas.tracker import Milestone, MonthPoint, TrackerSummary

REVENUE_MILESTONES = (("revenue_10k", 10_000), ("revenue_50k", 50_000), ("revenue_1l", 100_000))
UNIT_MILESTONES = (("units_100", 100), ("units_500", 500))
MILESTONE_KEYS = (
    "first_sale",
    "first_profit",
    "revenue_10k",
    "revenue_50k",
    "revenue_1l",
    "units_100",
    "units_500",
    "growth_3",
    "profit_3",
)


def month_key(value: date) -> str:
    return f"{value.year:04d}-{value.month:02d}"


def previous_month(value: date) -> date:
    if value.month == 1:
        return date(value.year - 1, 12, 1)
    return date(value.year, value.month - 1, 1)


def percent_change(current: float, previous: float | None) -> float | None:
    if previous is None or previous <= 0:
        return None
    return round((current - previous) / previous * 100, 1)


def empty_summary() -> TrackerSummary:
    return TrackerSummary(
        months_recorded=0,
        total_revenue=0,
        total_profit=0,
        total_units=0,
        best_month=None,
        growth_streak=0,
        profitable_streak=0,
        points=[],
        milestones=[Milestone(key=key, achieved=False, month=None) for key in MILESTONE_KEYS],
    )


def build_summary(rows: list[tuple[date, float, float, int, str | None]]) -> TrackerSummary:
    if not rows:
        return empty_summary()

    df = (
        pd.DataFrame(rows, columns=["month", "revenue", "expenses", "units", "notes"])
        .sort_values("month")
        .reset_index(drop=True)
    )
    df["profit"] = df["revenue"] - df["expenses"]
    df["cumulative_profit"] = df["profit"].cumsum()
    df["cumulative_units"] = df["units"].cumsum()

    records = list(df.itertuples(index=False))
    by_month = {row.month: row for row in records}

    points: list[MonthPoint] = []
    growth_run: list[int] = []
    profit_run: list[int] = []

    for index, row in enumerate(records):
        prev = by_month.get(previous_month(row.month))
        grew = prev is not None and row.revenue > prev.revenue
        growth_run.append(((growth_run[index - 1] if index > 0 else 0) + 1) if grew else 0)

        if row.profit > 0:
            consecutive = index > 0 and records[index - 1].month == previous_month(row.month)
            profit_run.append(profit_run[index - 1] + 1 if consecutive else 1)
        else:
            profit_run.append(0)

        profit_change = round(row.profit - prev.profit, 2) if prev is not None else None
        points.append(
            MonthPoint(
                month=month_key(row.month),
                revenue=round(float(row.revenue), 2),
                expenses=round(float(row.expenses), 2),
                units_sold=int(row.units),
                profit=round(float(row.profit), 2),
                margin_percent=(
                    round(float(row.profit) / float(row.revenue) * 100, 1)
                    if row.revenue > 0
                    else None
                ),
                cumulative_profit=round(float(row.cumulative_profit), 2),
                notes=row.notes if isinstance(row.notes, str) and row.notes else None,
                has_previous=prev is not None,
                revenue_change_percent=percent_change(row.revenue, prev.revenue if prev else None),
                profit_change=profit_change,
                profit_change_percent=percent_change(row.profit, prev.profit if prev else None),
                units_change_percent=percent_change(row.units, prev.units if prev else None),
            )
        )

    def first_month(condition) -> str | None:
        for index, row in enumerate(records):
            if condition(index, row):
                return month_key(row.month)
        return None

    found = {
        "first_sale": first_month(lambda i, r: r.units > 0 or r.revenue > 0),
        "first_profit": first_month(lambda i, r: r.profit > 0),
        "growth_3": first_month(lambda i, r: growth_run[i] >= 3),
        "profit_3": first_month(lambda i, r: profit_run[i] >= 3),
    }
    for key, target in REVENUE_MILESTONES:
        found[key] = first_month(lambda i, r, t=target: r.revenue >= t)
    for key, target in UNIT_MILESTONES:
        found[key] = first_month(lambda i, r, t=target: r.cumulative_units >= t)

    best_index = int(df["profit"].idxmax())
    best_month = month_key(records[best_index].month) if records[best_index].profit > 0 else None

    return TrackerSummary(
        months_recorded=len(records),
        total_revenue=round(float(df["revenue"].sum()), 2),
        total_profit=round(float(df["profit"].sum()), 2),
        total_units=int(df["units"].sum()),
        best_month=best_month,
        growth_streak=growth_run[-1],
        profitable_streak=profit_run[-1],
        points=points,
        milestones=[
            Milestone(key=key, achieved=found[key] is not None, month=found[key])
            for key in MILESTONE_KEYS
        ],
    )