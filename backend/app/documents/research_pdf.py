from datetime import datetime

from app.documents.pdf_builder import (
    NAVY,
    SEVERITY_COLORS,
    ReportPDF,
    clean_text,
    format_inr,
    indian_number,
)
from app.schemas.research import ReportResult


def score_label(labels: dict[str, str], score: int) -> str:
    if score >= 70:
        return labels["score_promising"]
    if score >= 45:
        return labels["score_needs_work"]
    return labels["score_risky"]


def build_research_pdf(
    idea: str, result: ReportResult, language: str, created_at: datetime
) -> bytes:
    pdf = ReportPDF(language, created_at)
    labels = pdf.labels
    pdf.set_title(labels["research_title"])
    pdf.set_author("Aarambh")

    pdf.title_block(labels["research_title"])

    pdf.heading(labels["your_idea"])
    pdf.paragraph(clean_text(idea))

    pdf.heading(labels["viability"])
    pdf.style(30, True, NAVY, latin=True)
    pdf.cell(0, 14, f"{result.viability_score}/100", new_x="LMARGIN", new_y="NEXT")
    pdf.paragraph(score_label(labels, result.viability_score), 12, True, NAVY, gap=1)
    pdf.score_bar(result.viability_score)
    pdf.paragraph(clean_text(result.verdict), 11.5, True)
    pdf.paragraph(clean_text(result.summary))

    pdf.heading(labels["market_size"])
    size = result.market_size
    pdf.stat_boxes(
        [
            (labels["tam"], format_inr(size.tam_inr)),
            (labels["sam"], format_inr(size.sam_inr)),
            (labels["som"], format_inr(size.som_inr)),
        ]
    )

    pdf.heading(labels["how_estimated"])
    assumptions = result.assumptions
    pdf.paragraph(
        labels["est_population"].format(
            n=indian_number(assumptions.target_population),
            basis=clean_text(assumptions.population_basis),
        )
    )
    pdf.paragraph(
        labels["est_spend"].format(amt=format_inr(assumptions.annual_spend_per_customer_inr))
    )
    pdf.paragraph(
        labels["est_share"].format(
            s=f"{assumptions.serviceable_share_percent:g}",
            o=f"{assumptions.obtainable_share_percent:g}",
        )
    )

    pdf.heading(labels["flaws"])
    for flaw in result.flaws:
        pdf.flag_block(
            labels[f"sev_{flaw.severity}"],
            SEVERITY_COLORS[flaw.severity],
            clean_text(flaw.title),
            clean_text(flaw.detail),
        )

    pdf.heading(labels["competitors"])
    for competitor in result.competitors:
        pdf.competitor_block(
            clean_text(competitor.name),
            clean_text(competitor.type),
            (labels["strong_at"], clean_text(competitor.strength)),
            (labels["weak_at"], clean_text(competitor.weakness)),
        )

    pdf.heading(labels["customers"])
    pdf.bullets([clean_text(item) for item in result.customer_segments])

    pdf.heading(labels["gaps"])
    pdf.bullets([clean_text(item) for item in result.market_gaps])

    pdf.heading(labels["next_steps"])
    pdf.numbered([clean_text(item) for item in result.next_steps])

    pdf.ln(4)
    pdf.paragraph(labels["disclaimer_research"], 9, False, (96, 104, 112))
    return pdf.to_bytes()