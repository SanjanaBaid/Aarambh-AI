from datetime import date

from app.analytics.growth import build_summary, previous_month

OCT, NOV, DEC = date(2025, 10, 1), date(2025, 11, 1), date(2025, 12, 1)


def milestone(summary, key):
    return next(m for m in summary.milestones if m.key == key)


def three_months():
    return build_summary(
        [
            (OCT, 10000, 8000, 50, None),
            (NOV, 12000, 8500, 60, None),
            (DEC, 9000, 9500, 45, "Festival month ended"),
        ]
    )


def test_profit_margin_and_running_total():
    points = three_months().points
    assert [p.profit for p in points] == [2000, 3500, -500]
    assert [p.margin_percent for p in points] == [20.0, 29.2, -5.6]
    assert [p.cumulative_profit for p in points] == [2000, 5500, 5000]


def test_month_over_month_changes():
    first, second, third = three_months().points
    assert first.has_previous is False
    assert first.revenue_change_percent is None
    assert first.profit_change is None

    assert second.revenue_change_percent == 20.0
    assert second.profit_change == 1500
    assert second.profit_change_percent == 75.0
    assert second.units_change_percent == 20.0

    assert third.revenue_change_percent == -25.0
    assert third.profit_change == -4000
    assert third.profit_change_percent == -114.3
    assert third.units_change_percent == -25.0


def test_totals_best_month_and_streaks():
    summary = three_months()
    assert summary.months_recorded == 3
    assert summary.total_revenue == 31000
    assert summary.total_profit == 5000
    assert summary.total_units == 155
    assert summary.best_month == "2025-11"
    assert summary.growth_streak == 0
    assert summary.profitable_streak == 0


def test_milestones_for_a_small_business():
    summary = three_months()
    assert milestone(summary, "first_sale").month == "2025-10"
    assert milestone(summary, "first_profit").month == "2025-10"
    assert milestone(summary, "revenue_10k").month == "2025-10"
    assert milestone(summary, "units_100").month == "2025-11"
    assert milestone(summary, "revenue_50k").achieved is False
    assert milestone(summary, "units_500").achieved is False
    assert milestone(summary, "growth_3").achieved is False


def test_a_skipped_month_is_not_compared():
    summary = build_summary([(OCT, 10000, 8000, 50, None), (DEC, 9000, 9500, 45, None)])
    december = summary.points[1]
    assert december.has_previous is False
    assert december.revenue_change_percent is None
    assert december.profit_change is None


def test_streaks_and_three_in_a_row_milestones():
    summary = build_summary(
        [
            (date(2025, 9, 1), 1000, 500, 10, None),
            (OCT, 2000, 900, 20, None),
            (NOV, 3000, 1200, 30, None),
            (DEC, 4000, 1500, 40, None),
        ]
    )
    assert summary.growth_streak == 3
    assert summary.profitable_streak == 4
    assert milestone(summary, "growth_3").month == "2025-12"
    assert milestone(summary, "profit_3").month == "2025-11"


def test_year_boundary_counts_as_consecutive():
    assert previous_month(date(2026, 1, 1)) == date(2025, 12, 1)
    summary = build_summary([(DEC, 5000, 4000, 25, None), (date(2026, 1, 1), 6000, 4500, 30, None)])
    january = summary.points[1]
    assert january.has_previous is True
    assert january.revenue_change_percent == 20.0


def test_growth_from_a_zero_month_has_no_percentage():
    summary = build_summary([(OCT, 0, 500, 0, None), (NOV, 5000, 3000, 20, None)])
    november = summary.points[1]
    assert november.revenue_change_percent is None
    assert november.profit_change == 2500
    assert summary.growth_streak == 1
    assert summary.points[0].margin_percent is None


def test_no_records_gives_an_empty_summary():
    summary = build_summary([])
    assert summary.months_recorded == 0
    assert summary.points == []
    assert all(m.achieved is False for m in summary.milestones)