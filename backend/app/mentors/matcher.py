import json
from functools import lru_cache
from pathlib import Path

from app.schemas.mentors import Mentor, MentorMatch, MentorRequest

DIRECTORY = Path(__file__).resolve().parent / "directory.json"


@lru_cache
def load_directory() -> tuple[Mentor, ...]:
    data = json.loads(DIRECTORY.read_text(encoding="utf-8"))
    return tuple(Mentor.model_validate(item) for item in data)


def match_mentors(request: MentorRequest) -> list[MentorMatch]:
    state = (request.state or "").strip().lower()
    matches: list[tuple[int, MentorMatch]] = []
    for mentor in load_directory():
        in_state = bool(state) and state in (name.lower() for name in mentor.states)
        if mentor.states and not in_state:
            continue
        if mentor.women_only and not request.woman_founder:
            continue
        if mentor.rural_focus and not request.rural:
            continue
        if request.stage and request.stage not in mentor.stages:
            continue
        score = 0
        reasons = []
        if in_state:
            score += 4
            reasons.append("state")
        else:
            reasons.append("national")
        if request.woman_founder and mentor.women_focus:
            score += 3
            reasons.append("women")
        if request.rural and mentor.rural_focus:
            score += 3
            reasons.append("rural")
        if request.stage:
            score += 1
            reasons.append("stage")
        matches.append((score, MentorMatch(**mentor.model_dump(), reasons=reasons)))
    matches.sort(key=lambda entry: entry[0], reverse=True)
    return [mentor for _, mentor in matches]
