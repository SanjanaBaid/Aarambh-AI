import json

from app.agents.financial_advisor import explain_financials
from app.financial.engine import compute_financials
from app.integrations.groq_pool import AllKeysFailedError, groq_pool
from app.schemas.financial import FinancialInputs


def cakes():
    inputs = FinancialInputs(
        product_name="cakes",
        price_per_unit=500,
        variable_cost_per_unit=100,
        fixed_costs_per_month=20000,
        owner_pay_per_month=5000,
        initial_investment=0,
        starting_cash=60000,
        units_month_1=400,
        monthly_growth_percent=20,
        months=12,
    )
    return inputs, compute_financials(inputs)


def test_advisor_receives_the_pay_and_the_flat_sales_case(monkeypatch):
    seen = {}

    def fake(messages, **kwargs):
        seen["system"] = messages[0]["content"]
        seen["facts"] = json.loads(messages[1]["content"])
        return json.dumps({"explanation": "Healthy plan.", "actions": ["a", "b", "c"]})

    monkeypatch.setattr(groq_pool, "chat", fake)
    inputs, result = cakes()
    advice = explain_financials(inputs, result, "gu")
    assert advice.actions == ["a", "b", "c"]
    assert "Gujarati" in seen["system"]
    assert seen["facts"]["inputs"]["owner_pay_per_month"] == 5000
    assert seen["facts"]["unit_economics"]["break_even_units"] == 63
    assert seen["facts"]["unit_economics"]["break_even_units_without_pay"] == 50
    assert seen["facts"]["cautious_case"]["total_profit"] == 1620000
    assert "do not call the lack of growth the biggest risk" in seen["system"]
    assert "Do not mix up the break-even number" in seen["system"]


def test_advisor_gives_nothing_when_the_ai_fails(monkeypatch):
    inputs, result = cakes()

    def down(messages, **kwargs):
        raise AllKeysFailedError("All keys failed")

    monkeypatch.setattr(groq_pool, "chat", down)
    assert explain_financials(inputs, result, "hi") is None

    monkeypatch.setattr(groq_pool, "chat", lambda messages, **kw: "not json")
    assert explain_financials(inputs, result, "hi") is None