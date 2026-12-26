import json

from groq import APIStatusError
from pydantic import ValidationError

from app.agents.market_research import LANGUAGE_NAMES
from app.integrations.groq_pool import AllKeysFailedError, groq_pool
from app.schemas.financial import FinancialAdvice, FinancialInputs, FinancialResult

ADVISOR_PROMPT = """You are Aarambh, a friendly money coach for first-time and small-town entrepreneurs in India.
You are given numbers that were already calculated from the founder's own inputs. Explain what they mean.

Rules:
- Use only the numbers provided. Never invent or recalculate figures.
- Write in __LANGUAGE__ using simple words and short sentences, as if talking to a shopkeeper.
- Write plain text only. Do not use asterisks, hashes or any markdown.
- explanation: 3 to 5 sentences covering the profit on each item, how many items must be sold each month to cover costs, and the biggest risk that the warnings or numbers actually show. If there are no warnings, say the plan looks healthy and name the one number to keep watching.
- If owner_pay_per_month in the inputs is above 0, say how many items cover the costs and the founder's own pay (break_even_units) and how many cover the costs alone (break_even_units_without_pay).
- If cautious_case is not null, say whether the plan still works when sales stay flat, quoting its total_profit and whether cash runs out (cash_runs_out_month). If the plan still makes a profit when sales stay flat, do not call the lack of growth the biggest risk. Do not mix up the break-even number with the number of items sold in the flat case.
- actions: exactly 3 specific steps the founder can take this week to improve the numbers, such as testing a slightly higher price, lowering the cost of one item or cutting a fixed cost. Each step is one sentence.
- If the warnings list is not empty, deal with the most serious warning first.

Reply with only a JSON object in this shape:
{"explanation": "...", "actions": ["...", "...", "..."]}"""


def explain_financials(
    inputs: FinancialInputs, result: FinancialResult, language: str
) -> FinancialAdvice | None:
    facts = {
        "inputs": inputs.model_dump(),
        "unit_economics": result.unit_economics.model_dump(),
        "summary": result.summary.model_dump(),
        "cautious_case": result.cautious.summary.model_dump() if result.cautious else None,
        "warnings": [w.message for w in result.warnings],
    }
    language_name = LANGUAGE_NAMES.get(language, "English")
    messages = [
        {"role": "system", "content": ADVISOR_PROMPT.replace("__LANGUAGE__", language_name)},
        {"role": "user", "content": json.dumps(facts, ensure_ascii=False)},
    ]
    try:
        raw = groq_pool.chat(
            messages, temperature=0.3, response_format={"type": "json_object"}
        )
        return FinancialAdvice.model_validate(json.loads(raw))
    except (AllKeysFailedError, APIStatusError, ValidationError, json.JSONDecodeError):
        return None