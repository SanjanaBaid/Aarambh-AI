import pytest

from app.financial.engine import compute_financials
from app.schemas.financial import FinancialInputs, FinancialResult


def make(**overrides):
    base = dict(
        price_per_unit=100,
        variable_cost_per_unit=60,
        fixed_costs_per_month=20000,
        initial_investment=0,
        starting_cash=0,
        units_month_1=600,
        monthly_growth_percent=0,
        months=12,
    )
    base.update(overrides)
    return FinancialInputs(**base)


def codes(result):
    return {w.code for w in result.warnings}


def test_unit_economics_and_break_even():
    ue = compute_financials(make()).unit_economics
    assert ue.contribution_per_unit == 40
    assert ue.margin_percent == 40
    assert ue.break_even_units == 500
    assert ue.break_even_revenue == 50000


def test_margin_of_safety():
    ue = compute_financials(make()).unit_economics
    assert ue.margin_of_safety_percent == pytest.approx(16.67, abs=0.01)


def test_first_month_profit():
    result = compute_financials(make())
    assert result.projection[0].profit == 4000
    assert result.summary.first_profitable_month == 1


def test_monthly_growth_compounds():
    result = compute_financials(make(units_month_1=100, monthly_growth_percent=10))
    assert [row.units for row in result.projection[:3]] == [100, 110, 121]


def test_payback_month_and_cash_balance():
    result = compute_financials(make(initial_investment=30000, starting_cash=50000))
    assert result.projection[0].cash_balance == 24000
    assert result.summary.payback_month == 8


def test_negative_margin_has_no_break_even():
    result = compute_financials(make(variable_cost_per_unit=120))
    assert result.unit_economics.break_even_units is None
    assert "no_margin" in codes(result)


def test_cash_runs_out():
    result = compute_financials(make(units_month_1=100, starting_cash=30000))
    assert result.summary.cash_runs_out_month == 2
    assert "cash_runs_out" in codes(result)


def test_setup_cost_not_covered():
    result = compute_financials(make(initial_investment=50000, starting_cash=20000))
    assert result.summary.opening_cash == -30000
    assert "setup_not_covered" in codes(result)


def test_owner_pay_raises_the_break_even_point():
    result = compute_financials(make(owner_pay_per_month=10000))
    ue = result.unit_economics
    assert ue.break_even_units == 750
    assert ue.break_even_units_without_pay == 500
    assert ue.break_even_revenue == 75000
    assert result.projection[0].owner_pay == 10000
    assert result.projection[0].profit == -6000


def test_without_owner_pay_nothing_changes():
    result = compute_financials(make())
    assert result.unit_economics.break_even_units_without_pay is None
    assert result.projection[0].owner_pay == 0


def test_below_break_even_warning_mentions_pay_only_when_there_is_pay():
    with_pay = compute_financials(make(owner_pay_per_month=10000))
    warning = next(w for w in with_pay.warnings if w.code == "below_break_even")
    assert "your own pay" in warning.message
    assert "your own pay" not in compute_financials(make(units_month_1=100)).warnings[0].message


def test_cautious_case_keeps_sales_flat():
    result = compute_financials(make(monthly_growth_percent=10))
    assert result.cautious is not None
    assert [m.profit for m in result.cautious.months] == [4000] * 12
    assert result.cautious.summary.total_profit == 48000
    assert result.summary.total_profit > result.cautious.summary.total_profit


def test_no_cautious_case_without_growth():
    assert compute_financials(make()).cautious is None
    assert compute_financials(make(monthly_growth_percent=-10)).cautious is None


def test_plan_that_only_works_with_growth_is_flagged():
    result = compute_financials(
        make(units_month_1=400, monthly_growth_percent=20, starting_cash=10000)
    )
    assert result.summary.cash_runs_out_month is None
    assert result.cautious.summary.cash_runs_out_month == 3
    assert "fragile_without_growth" in codes(result)


def test_robust_plan_is_not_flagged():
    result = compute_financials(make(monthly_growth_percent=10))
    assert "fragile_without_growth" not in codes(result)


def test_old_saved_plans_still_load():
    old_inputs = {
        "price_per_unit": 100,
        "variable_cost_per_unit": 60,
        "fixed_costs_per_month": 20000,
        "units_month_1": 600,
    }
    assert FinancialInputs.model_validate(old_inputs).owner_pay_per_month == 0
    saved = compute_financials(make()).model_dump()
    del saved["cautious"]
    del saved["unit_economics"]["break_even_units_without_pay"]
    for row in saved["projection"]:
        del row["owner_pay"]
    loaded = FinancialResult.model_validate(saved)
    assert loaded.cautious is None
    assert loaded.projection[0].owner_pay == 0