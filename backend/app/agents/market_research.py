import json

from pydantic import ValidationError

from app.integrations.groq_pool import groq_pool
from app.schemas.research import LLMReport, MarketAssumptions, MarketSize, ReportResult

LANGUAGE_NAMES = {
    "en": "English",
    "hi": "Hindi",
    "gu": "Gujarati",
    "mr": "Marathi",
    "bn": "Bengali",
    "ta": "Tamil",
    "te": "Telugu",
}

SYSTEM_PROMPT = """You are Aarambh, a candid market research advisor for first-time, women and small-town entrepreneurs in India. You pressure-test business ideas before the founder spends money.

Rules:
- Be honest and specific. Point out real weaknesses. Do not flatter.
- Use realistic Indian prices in rupees and local context. Think about what a small-town customer actually pays.
- Include informal and local competitors (neighbourhood shops, street vendors, WhatsApp sellers), not only big brands.
- Use simple words and short sentences.
- Write every text value in __LANGUAGE__. Keep the JSON keys in English.
- Give 3 to 5 flaws, 2 to 4 competitors, 2 to 4 customer segments, 2 to 4 market gaps and exactly 3 next steps.
- next_steps must be things the founder can do tomorrow at almost no cost, such as talking to 10 potential customers or checking a price.
- viability_score is from 0 to 100. Be conservative.
- Percentages are numbers between 0 and 100. Money is in rupees per year.
- target_population is the number of people or households in the area who could plausibly buy. population_basis explains where that number comes from.
- annual_spend_per_customer_inr is what one customer would realistically spend on this kind of product or service in a year.
- serviceable_share_percent is the share of the target population this founder can reach with the planned location and channel.
- obtainable_share_percent is the share of that reachable group the founder can win in the first year.

Reply with only a JSON object in exactly this shape:
{
  "summary": "two sentences on the idea and its market",
  "customer_segments": ["..."],
  "assumptions": {
    "target_population": 0,
    "population_basis": "...",
    "annual_spend_per_customer_inr": 0,
    "serviceable_share_percent": 0,
    "obtainable_share_percent": 0
  },
  "competitors": [{"name": "...", "type": "...", "strength": "...", "weakness": "..."}],
  "market_gaps": ["..."],
  "flaws": [{"title": "...", "detail": "...", "severity": "low|medium|high"}],
  "viability_score": 0,
  "verdict": "one honest sentence",
  "next_steps": ["...", "...", "..."]
}"""

class ResearchError(Exception):
    pass


def compute_market_size(assumptions: MarketAssumptions) -> MarketSize:
    tam = assumptions.target_population * assumptions.annual_spend_per_customer_inr
    sam = tam * assumptions.serviceable_share_percent / 100
    som = sam * assumptions.obtainable_share_percent / 100
    return MarketSize(tam_inr=round(tam), sam_inr=round(sam), som_inr=round(som))


def run_market_research(
    idea: str,
    city: str | None,
    state: str | None,
    language: str,
    stage: str,
) -> ReportResult:
    language_name = LANGUAGE_NAMES.get(language, "English")
    location = ", ".join(part for part in (city, state) if part) or "India"
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT.replace("__LANGUAGE__", language_name)},
        {
            "role": "user",
            "content": f"Business idea: {idea}\nLocation: {location}\nCurrent stage: {stage}",
        },
    ]

    for _ in range(2):
        raw = groq_pool.chat(
            messages, temperature=0.3, response_format={"type": "json_object"}
        )
        try:
            report = LLMReport.model_validate(json.loads(raw))
        except (json.JSONDecodeError, ValidationError):
            continue
        return ReportResult(
            **report.model_dump(),
            market_size=compute_market_size(report.assumptions),
        )

    raise ResearchError("The AI returned an unreadable report. Please try again.")