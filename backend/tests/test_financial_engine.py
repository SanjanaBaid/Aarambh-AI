import pytest

from app.financial.engine import compute_financials
from app.schemas.financial import FinancialInputs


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