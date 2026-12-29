import json

from pydantic import ValidationError

from app.agents.market_research import LANGUAGE_NAMES
from app.integrations.groq_pool import groq_pool
from app.schemas.plan import KeyNumber, LLMPlan, PlanRequest, PlanResult

SYSTEM_PROMPT = """You are Aarambh, a practical business planning advisor for first-time, women and small-town entrepreneurs in India. Write a business model canvas, a business plan, a pitch and a grant application draft.

Rules:
- Write every text value in __LANGUAGE__. Keep the JSON keys in English.
- Use simple words and short sentences. Be specific to the idea and the place.
- The FACTS block holds the only numbers you may quote. Never invent revenue, profit, market size, customer counts, awards, partners, licences or experience.
- Where information about the founder is missing, write a placeholder in square brackets such as [your experience] for the founder to fill in.
- Do not claim the founder has done anything that is not stated.
- Canvas: 2 to 4 short points in every block.
- Milestones: exactly 4, covering the first 12 months.
- Risks: 3 to 5, each with a realistic response.
- Pitch slides: exactly 7, titled for problem, solution, market, business model, plan, funding and next steps.
- If no funding amount is given, say in fund_utilisation that the amount is [amount needed].

Reply with only a JSON object in exactly this shape:
{
  "business_name": "...",
  "one_liner": "...",
  "canvas": {"customer_segments": ["..."], "value_propositions": ["..."], "channels": ["..."], "customer_relationships": ["..."], "revenue_streams": ["..."], "key_resources": ["..."], "key_activities": ["..."], "key_partners": ["..."], "cost_structure": ["..."]},
  "plan": {"executive_summary": "...", "problem": "...", "solution": "...", "target_market": "...", "marketing": "...", "operations": "...", "milestones": [{"period": "...", "goal": "..."}], "risks": [{"risk": "...", "response": "..."}]},
  "pitch": {"elevator_pitch": "...", "slides": [{"title": "...", "points": ["..."]}]},
  "grant": {"project_title": "...", "applicant_background": "...", "project_description": "...", "social_impact": "...", "fund_utilisation": "..."}
}"""


class PlanError(Exception):
    pass


def collect_numbers(
    request: PlanRequest, research: dict | None, finance: dict | None
) -> list[KeyNumber]:
    numbers: list[KeyNumber] = []

    def add(code: str, value) -> None:
        if value is not None:
            numbers.append(KeyNumber(code=code, value=value))

    if request.funding_needed:
        add("funding_needed", request.funding_needed)
    if research:
        size = research.get("market_size", {})
        add("tam", size.get("tam_inr"))
        add("sam", size.get("sam_inr"))
        add("som", size.get("som_inr"))
    if finance:
        unit = finance.get("unit_economics", {})
        summary = finance.get("summary", {})
        add("price", unit.get("price_per_unit"))
        add("profit_per_item", unit.get("contribution_per_unit"))
        add("break_even_units", unit.get("break_even_units"))
        add("total_revenue", summary.get("total_revenue"))
        add("total_profit", summary.get("total_profit"))
    return numbers


def run_business_plan(
    idea: str,
    request: PlanRequest,
    city: str | None,
    state: str | None,
    language: str,
    stage: str,
    research: dict | None,
    finance: dict | None,
) -> PlanResult:
    numbers = collect_numbers(request, research, finance)
    facts = {item.code: item.value for item in numbers}
    context = [
        f"Business idea: {idea}",
        f"Location: {', '.join(p for p in (city, state) if p) or 'India'}",
        f"Current stage: {stage}",
        f"Money will be used for: {request.funding_use or 'not stated'}",
        f"FACTS (rupees or item counts): {json.dumps(facts)}",
    ]
    if research:
        context.append(
            "Earlier market research: "
            + json.dumps(
                {
                    "summary": research.get("summary"),
                    "customer_segments": research.get("customer_segments"),
                    "market_gaps": research.get("market_gaps"),
                    "flaws": [f.get("title") for f in research.get("flaws", [])],
                },
                ensure_ascii=False,
            )
        )
    language_name = LANGUAGE_NAMES.get(language, "English")
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT.replace("__LANGUAGE__", language_name)},
        {"role": "user", "content": "\n".join(context)},
    ]

    for _ in range(2):
        raw = groq_pool.chat(
            messages, temperature=0.3, response_format={"type": "json_object"}
        )
        try:
            plan = LLMPlan.model_validate(json.loads(raw))
        except (json.JSONDecodeError, ValidationError):
            continue
        return PlanResult(
            **plan.model_dump(),
            key_numbers=numbers,
            used_research=research is not None,
            used_finance=finance is not None,
        )

    raise PlanError("The AI returned an unreadable plan. Please try again.")
