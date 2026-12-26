from datetime import datetime

import pytest

from app.documents.finance_pdf import build_finance_pdf
from app.documents.i18n import LABELS
from app.documents.pdf_builder import clean_text, format_inr, indian_number
from app.documents.research_pdf import build_research_pdf
from app.financial.engine import compute_financials
from app.schemas.financial import FinancialAdvice, FinancialInputs
from app.schemas.research import ReportResult

NOW = datetime(2026, 12, 23)


def sample_research() -> ReportResult:
    return ReportResult.model_validate(
        {
            "summary": "Home-made pickles have steady demand near colleges and offices.",
            "customer_segments": ["College students", "Office workers"],
            "assumptions": {
                "target_population": 450000,
                "population_basis": "Ten percent of the city buys pickles regularly.",
                "annual_spend_per_customer_inr": 900,
                "serviceable_share_percent": 2,
                "obtainable_share_percent": 5,
            },
            "competitors": [
                {
                    "name": "Local kirana shops",
                    "type": "Traditional store",
                    "strength": "On every street",
                    "weakness": "No home-made taste",
                }
            ],
            "market_gaps": ["Small packs for students"],
            "flaws": [
                {"title": "No food licence", "detail": "Selling without FSSAI registration is risky.", "severity": "high"},
                {"title": "Seasonal demand", "detail": "Raw mango supply changes sales.", "severity": "medium"},
                {"title": "Thin profit", "detail": "Packaging costs can erase margin.", "severity": "low"},
            ],
            "viability_score": 62,
            "verdict": "Good idea, but get the licence first.",
            "next_steps": ["Ask 10 students what they would pay", "List FSSAI documents", "Make three small samples"],
            "market_size": {"tam_inr": 405000000, "sam_inr": 8100000, "som_inr": 405000},
        }
    )


def sample_finance(**overrides):
    values = dict(
        product_name="Cakes",
        price_per_unit=500,
        variable_cost_per_unit=400,
        fixed_costs_per_month=500,
        initial_investment=10000,
        starting_cash=7000,
        units_month_1=20,
        monthly_growth_percent=20,
        months=12,
    )
    values.update(overrides)
    inputs = FinancialInputs(**values)
    return inputs, compute_financials(inputs)


def test_every_language_has_the_same_labels():
    english_keys = set(LABELS["en"])
    for language, labels in LABELS.items():
        assert set(labels) == english_keys, language


def test_indian_number_grouping():
    assert indian_number(999) == "999"
    assert indian_number(1000) == "1,000"
    assert indian_number(100000) == "1,00,000"
    assert indian_number(1234567) == "12,34,567"
    assert format_inr(-3000) == "-₹3,000"
    assert format_inr(0) == "₹0"


@pytest.mark.parametrize("language", sorted(LABELS))
def test_research_pdf_is_created_in_every_language(language):
    pdf = build_research_pdf("Pickles for colleges", sample_research(), language, NOW)
    assert pdf.startswith(b"%PDF")
    assert len(pdf) > 5000


@pytest.mark.parametrize("language", sorted(LABELS))
def test_finance_pdf_is_created_in_every_language(language):
    inputs, result = sample_finance()
    advice = FinancialAdvice(explanation="Raise the price a little.", actions=["Test a higher price", "Cut one cost", "Track sales"])
    pdf = build_finance_pdf(inputs, result, advice, language, NOW)
    assert pdf.startswith(b"%PDF")
    assert len(pdf) > 5000


def test_every_warning_code_has_a_translation():
    inputs, result = sample_finance(
        price_per_unit=100,
        variable_cost_per_unit=120,
        fixed_costs_per_month=5000,
        units_month_1=10,
        initial_investment=50000,
        starting_cash=1000,
    )
    codes = {warning.code for warning in result.warnings}
    assert "no_margin" in codes
    for language, labels in LABELS.items():
        for code in codes:
            assert f"w_{code}" in labels, (language, code)

def test_all_known_warning_codes_are_translated():
    codes = [
        "no_margin",
        "setup_not_covered",
        "cash_runs_out",
        "below_break_even",
        "never_profitable",
        "slow_payback",
        "thin_margin",
        "fragile_without_growth",
    ]
    for language, labels in LABELS.items():
        for code in codes:
            assert f"w_{code}" in labels, (language, code)


@pytest.mark.parametrize("language", sorted(LABELS))
def test_finance_pdf_with_owner_pay_and_a_fragile_plan(language):
    inputs, result = sample_finance(
        price_per_unit=100,
        variable_cost_per_unit=60,
        fixed_costs_per_month=20000,
        owner_pay_per_month=5000,
        initial_investment=0,
        starting_cash=60000,
        units_month_1=600,
        monthly_growth_percent=20,
    )
    assert result.cautious is not None
    pdf = build_finance_pdf(inputs, result, None, language, NOW)
    assert pdf.startswith(b"%PDF")

def test_finance_pdf_without_advice_or_product_name():
    inputs, result = sample_finance(product_name=None, initial_investment=0)
    pdf = build_finance_pdf(inputs, result, None, "gu", NOW)
    assert pdf.startswith(b"%PDF")


def test_clean_text_removes_markdown_symbols():
    assert clean_text("**Raise** the price") == "Raise the price"
    assert clean_text("Use *less* sugar") == "Use less sugar"
    assert clean_text("- first point") == "first point"
    assert clean_text("## Heading") == "Heading"
    assert clean_text("5 * 3 = 15") == "5 * 3 = 15"
    assert clean_text("`code` and __bold__") == "code and bold"