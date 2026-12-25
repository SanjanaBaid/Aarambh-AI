from app.rag.knowledge import knowledge_by_id
from app.schemes.matcher import format_rs
from app.schemas.schemes import ChecklistInput, ChecklistItem, ChecklistResult

GOODS_SECTORS = {"manufacturing", "trade", "food_processing", "artisan_craft", "agri_allied"}

LOW_GOODS_LIMIT_STATES = {
    "arunachal pradesh",
    "manipur",
    "meghalaya",
    "mizoram",
    "nagaland",
    "puducherry",
    "sikkim",
    "telangana",
    "tripura",
    "uttarakhand",
}
LOW_SERVICE_LIMIT_STATES = {"manipur", "mizoram", "nagaland", "tripura"}

LAKH = 100_000
CRORE = 10_000_000


def gst_limit(sector: str, state: str | None) -> tuple[float, str]:
    name = (state or "").strip().lower()
    if sector in GOODS_SECTORS:
        return (20 * LAKH if name in LOW_GOODS_LIMIT_STATES else 40 * LAKH), "goods"
    return (10 * LAKH if name in LOW_SERVICE_LIMIT_STATES else 20 * LAKH), "services"


def fssai_category(turnover: float) -> str:
    if turnover <= 1.5 * CRORE:
        return "Basic registration"
    if turnover <= 50 * CRORE:
        return "State licence"
    return "Central licence"


def build_checklist(inputs: ChecklistInput) -> ChecklistResult:
    docs = knowledge_by_id()
    items: list[ChecklistItem] = []

    def item(doc_id: str, status: str, reason: str, details: list[str]) -> ChecklistItem:
        doc = docs[doc_id]
        return ChecklistItem(
            id=doc.id,
            title=doc.title,
            status=status,
            reason=reason,
            details=details,
            status_note=doc.status,
            source_url=doc.source_url,
            verified_on=doc.verified_on,
        )

    if inputs.handles_food or inputs.sector == "food_processing":
        items.append(
            item(
                "fssai",
                "required",
                "Every business that makes or sells food needs FSSAI registration or a licence before it starts.",
                [
                    f"For a yearly turnover of {format_rs(inputs.annual_turnover_inr)} you need: "
                    f"{fssai_category(inputs.annual_turnover_inr)}.",
                    "Limits were raised on 1 April 2026. Older websites still show the old limits.",
                ],
            )
        )

    limit, kind = gst_limit(inputs.sector, inputs.state)
    turnover = inputs.annual_turnover_inr
    details = [
        f"Your limit for {kind} is {format_rs(limit)} of yearly turnover.",
        f"Your expected turnover is {format_rs(turnover)}.",
    ]
    if turnover > limit:
        status = "required"
        reason = "Your expected turnover is above the limit, so GST registration is compulsory."
        if turnover <= 1.5 * CRORE and kind == "goods":
            details.append("You may choose the composition scheme, which means simpler returns at a small fixed rate.")
    elif inputs.sells_to_other_states or inputs.sells_online:
        status = "check"
        reason = (
            "You are below the limit, but selling to other states or online can require registration earlier. "
            "Confirm on the GST portal or with an accountant."
        )
    elif turnover >= 0.8 * limit:
        status = "recommended"
        reason = "You are close to the limit. Plan to register before you cross it."
    else:
        status = "not_yet"
        reason = "You are below the limit, so registration is not compulsory yet. Keep track of your turnover."
    items.append(item("gst", status, reason, details))

    items.append(
        item(
            "udyam",
            "recommended",
            "It is free, takes a few minutes and many schemes and lenders ask for it.",
            [
                "With plant and machinery up to Rs 2.5 crore and turnover up to Rs 10 crore, "
                "you count as a micro enterprise."
            ],
        )
    )

    if inputs.innovative:
        items.append(
            item(
                "dpiit_startup",
                "check",
                "If your business is an innovative product that can scale, DPIIT recognition opens startup schemes.",
                ["It needs a private limited company, an LLP or a partnership firm, not a sole proprietorship."],
            )
        )

    order = {"required": 0, "check": 1, "recommended": 2, "not_yet": 3}
    items.sort(key=lambda entry: order[entry.status])
    return ChecklistResult(items=items)