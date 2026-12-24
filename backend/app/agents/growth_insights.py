import json

from pydantic import ValidationError

from app.agents.market_research import LANGUAGE_NAMES
from app.integrations.groq_pool import groq_pool
from app.schemas.tracker import TrackerInsight, TrackerSummary

INSIGHT_PROMPT = """You are Aarambh, a friendly business coach for first-time and small-town entrepreneurs in India.
You are given the founder's monthly results. All numbers were already calculated. Explain what they mean.

Rules:
- Use only the numbers provided. Never invent or recalculate figures. Money is in rupees.
- Write in __LANGUAGE__ using simple words and short sentences, as if talking to a shopkeeper.
- summary: 3 to 5 sentences. Compare the latest month with the previous month on profit and items sold when a comparison exists. If has_previous is false, say there is no earlier month to compare with yet. Mention one thing that is going well and one thing to watch.
- Do not state causes as facts. Say "this may be because" when you guess.
- actions: exactly 3 specific steps the founder can take next month. Each step is one sentence.

Reply with only a JSON object in this shape:
{"summary": "...", "actions": ["...", "...", "..."]}"""


class InsightError(Exception):
    pass


def generate_insights(summary: TrackerSummary, language: str) -> TrackerInsight:
    latest = summary.points[-1]
    facts = {
        "months_recorded": summary.months_recorded,
        "latest_month": latest.model_dump(exclude={"notes"}),
        "recent_months": [
            point.model_dump(exclude={"notes", "cumulative_profit"})
            for point in summary.points[-6:]
        ],
        "total_revenue": summary.total_revenue,
        "total_profit": summary.total_profit,
        "total_units": summary.total_units,
        "best_month": summary.best_month,
        "growth_streak_months": summary.growth_streak,
        "profitable_streak_months": summary.profitable_streak,
        "milestones_reached": [m.key for m in summary.milestones if m.achieved],
    }
    language_name = LANGUAGE_NAMES.get(language, "English")
    messages = [
        {"role": "system", "content": INSIGHT_PROMPT.replace("__LANGUAGE__", language_name)},
        {"role": "user", "content": json.dumps(facts, ensure_ascii=False)},
    ]
    for _ in range(2):
        raw = groq_pool.chat(
            messages, temperature=0.3, response_format={"type": "json_object"}
        )
        try:
            return TrackerInsight.model_validate(json.loads(raw))
        except (json.JSONDecodeError, ValidationError):
            continue
    raise InsightError("The AI returned an unreadable answer. Please try again.")