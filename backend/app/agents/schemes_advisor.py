import json

from app.agents.market_research import LANGUAGE_NAMES
from app.integrations.groq_pool import groq_pool
from app.schemas.schemes import Advice

ADVISOR_PROMPT = """You are Aarambh, a friendly guide to Indian government schemes and business registrations for first-time and small-town entrepreneurs.
You are given results that were already worked out from official sources. Explain what they mean.

Rules:
- Use only the facts provided. Never invent schemes, amounts, deadlines or eligibility rules.
- Write in __LANGUAGE__ using simple words and short sentences, as if talking to a shopkeeper.
- Write plain text only. Do not use asterisks, hashes or any markdown.
- summary: 3 to 5 sentences. __FOCUS__
- If a fact says something must be checked or confirmed, tell the founder to confirm it. Never promise approval.
- actions: exactly 3 specific steps the founder can do in the next week, such as gathering documents or visiting a bank or Common Service Centre. Each step is one sentence.

Reply with only a JSON object in this shape:
{"summary": "...", "actions": ["...", "...", "..."]}"""

FOCUS = {
    "matches": "Say which one or two options look strongest and why, and which one to start with.",
    "checklist": "Say what to register first and what can wait.",
}


def explain(topic: str, facts: dict, language: str) -> Advice | None:
    language_name = LANGUAGE_NAMES.get(language, "English")
    system = ADVISOR_PROMPT.replace("__LANGUAGE__", language_name).replace("__FOCUS__", FOCUS[topic])
    messages = [
        {"role": "system", "content": system},
        {"role": "user", "content": json.dumps(facts, ensure_ascii=False)},
    ]
    try:
        raw = groq_pool.chat(messages, temperature=0.3, response_format={"type": "json_object"})
        return Advice.model_validate(json.loads(raw))
    except Exception:
        return None