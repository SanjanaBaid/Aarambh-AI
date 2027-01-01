from app.rag.knowledge import load_knowledge
from app.schemas.schemes import MatchInput, MatchResult, NotNow, SchemeMatch

SECTOR_LABELS = {
    "manufacturing": "manufacturing",
    "service": "service",
    "trade": "trading",
    "food_processing": "food processing",
    "artisan_craft": "craft or artisan",
    "agri_allied": "farm-allied",
}

STAGE_LABELS = {
    "idea": "just an idea",
    "validating": "testing your idea",
    "registered": "ready to launch",
    "running": "already running",
}


def format_rs(value: float) -> str:
    if value >= 10_000_000:
        return f"Rs {value / 10_000_000:g} crore"
    if value >= 100_000:
        return f"Rs {value / 100_000:g} lakh"
    return f"Rs {value:,.0f}"


def user_groups(inputs: MatchInput) -> set[str]:
    groups = set()
    if inputs.gender == "female":
        groups.add("women")
    if inputs.gender == "transgender":
        groups.add("transgender")
    if inputs.social_category in ("sc", "st", "obc"):
        groups.add(inputs.social_category)
    return groups


def group_unknown(inputs: MatchInput) -> bool:
    return inputs.gender == "prefer_not" or inputs.social_category == "prefer_not"


def evaluate(doc, inputs: MatchInput):
    rules = doc.rules
    groups = user_groups(inputs)
    reasons: list[str] = []
    checks: list[str] = []
    fit = "likely"
    score = 0.0

    if inputs.sector not in rules.sectors:
        return None, rules.sector_reason or f"It does not cover {SECTOR_LABELS[inputs.sector]} businesses."
    reasons.append(f"Covers {SECTOR_LABELS[inputs.sector]} businesses")

    if inputs.stage not in rules.stages:
        return None, rules.stage_reason or "It does not fit the stage your business is at."
    if len(rules.stages) < 4:
        reasons.append(f"Meant for businesses that are {STAGE_LABELS[inputs.stage]}")

    if rules.min_age is not None and inputs.age < rules.min_age:
        return None, f"You must be at least {rules.min_age} years old."

    if rules.needs_innovative and not inputs.innovative:
        return None, rules.needs_innovative_reason or "It is meant for innovative startups."

    if rules.min_cost is not None and inputs.project_cost_inr < rules.min_cost:
        return None, rules.min_cost_reason or f"It starts at {format_rs(rules.min_cost)}."

    if rules.required_groups:
        if groups & set(rules.required_groups):
            reasons.append(f"You fit the group it is made for: {rules.required_text}")
            score += 2
        elif group_unknown(inputs) and inputs.social_category != "general":
            fit = "check"
            checks.append(
                f"It is only for {rules.required_text}. You chose not to say, so check this yourself."
            )
        else:
            return None, f"It is only for {rules.required_text}."

    if rules.bonus_groups and groups & set(rules.bonus_groups):
        reasons.append(rules.bonus_reason)
        score += 1

    for note in rules.cost_notes:
        applies = note.sectors is None or inputs.sector in note.sectors
        if applies and inputs.project_cost_inr > note.above:
            checks.append(note.note)

    if doc.status_level == "check":
        fit = "check"
        checks.append("Confirm that applications are open: " + doc.status)

    for caveat in doc.caveats:
        checks.append(caveat)

    return (fit, reasons, checks, score), None


def match_schemes(inputs: MatchInput, docs=None) -> MatchResult:
    docs = docs if docs is not None else load_knowledge()
    ranked = []
    not_now = []
    for doc in docs:
        if doc.kind != "scheme" or doc.rules is None:
            continue
        outcome, reason = evaluate(doc, inputs)
        if outcome is None:
            not_now.append(NotNow(id=doc.id, title=doc.title, reason=reason))
            continue
        fit, reasons, checks, score = outcome
        ranked.append(
            (
                0 if fit == "likely" else 1,
                -score,
                SchemeMatch(
                    id=doc.id,
                    title=doc.title,
                    authority=doc.authority,
                    fit=fit,
                    benefit_line=doc.rules.benefit_line,
                    reasons=reasons,
                    checks=checks,
                    status_note=doc.status,
                    source_url=doc.source_url,
                    verified_on=doc.verified_on,
                ),
            )
        )
    ranked.sort(key=lambda item: (item[0], item[1]))
    return MatchResult(matches=[item[2] for item in ranked], not_now=not_now)