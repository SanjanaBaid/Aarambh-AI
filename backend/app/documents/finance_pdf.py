from datetime import datetime

from app.documents.pdf_builder import (
    SEVERITY_COLORS,
    ReportPDF,
    clean_text,
    format_inr,
    indian_number,
)
from app.schemas.financial import (
    FinancialAdvice,
    FinancialInputs,
    FinancialResult,
    FinancialWarning,
)


def warning_text(
    labels: dict[str, str],
    warning: FinancialWarning,
    inputs: FinancialInputs,
    result: FinancialResult,
) -> str:
    template = labels.get(f"w_{warning.code}")
    if template is None:
        return warning.message
    unit = result.unit_economics
    summary = result.summary
    return template.format(
        amt=format_inr(abs(summary.opening_cash)),
        m=summary.cash_runs_out_month,
        units=indian_number(inputs.units_month_1),
        be=indian_number(unit.break_even_units or 0),
        n=len(result.projection),
        pct=f"{unit.margin_percent:.0f}",
    )


def build_finance_pdf(
    inputs: FinancialInputs,
    result: FinancialResult,
    advice: FinancialAdvice | None,
    language: str,
    created_at: datetime,
) -> bytes:
    pdf = ReportPDF(language, created_at)
    labels = pdf.labels
    pdf.set_title(labels["finance_title"])
    pdf.set_author("Aarambh")

    pdf.title_block(
        labels["finance_title"],
        clean_text(inputs.product_name) if inputs.product_name else None,
    )

    unit = result.unit_economics
    summary = result.summary
    months = len(result.projection)

    if unit.break_even_units is not None and unit.break_even_revenue is not None:
        break_even = f"{indian_number(unit.break_even_units)} ({format_inr(unit.break_even_revenue)})"
    else:
        break_even = labels["not_possible"]

    if summary.lowest_cash_month > 0:
        lowest = f"{format_inr(summary.lowest_cash)}, {labels['month_n'].format(n=summary.lowest_cash_month)}"
    else:
        lowest = f"{format_inr(summary.lowest_cash)}, {labels['at_launch']}"

    if inputs.initial_investment <= 0:
        payback = "-"
    elif summary.payback_month is not None:
        payback = labels["month_n"].format(n=summary.payback_month)
    else:
        payback = labels["not_in_period"].format(n=months)

    pdf.heading(labels["key_numbers"])
    pdf.key_value_table(
        [
            (labels["k_profit_item"], f"{format_inr(unit.contribution_per_unit)} ({unit.margin_percent:g}%)"),
            (labels["k_break_even"], break_even),
            (labels["k_cash_after"], format_inr(summary.opening_cash)),
            (labels["k_lowest"], lowest),
            (labels["k_payback"], payback),
            (labels["k_total"].format(n=months), format_inr(summary.total_profit)),
        ]
    )

    if result.warnings:
        pdf.heading(labels["watch_out"])
        for warning in result.warnings:
            pdf.note_block(
                labels[f"sev_{warning.severity}"],
                SEVERITY_COLORS[warning.severity],
                warning_text(labels, warning, inputs, result),
            )

    if advice:
        pdf.heading(labels["what_means"])
        pdf.paragraph(clean_text(advice.explanation))
        pdf.numbered([clean_text(action) for action in advice.actions])

    pdf.heading(labels["projection"])
    pdf.projection_table(
        [
            labels["col_month"],
            labels["col_items"],
            labels["col_sales"],
            labels["col_profit"],
            labels["col_cash"],
        ],
        [
            [
                str(row.month),
                indian_number(row.units),
                format_inr(row.revenue),
                format_inr(row.profit),
                format_inr(row.cash_balance),
            ]
            for row in result.projection
        ],
    )

    pdf.ln(3)
    pdf.paragraph(labels["disclaimer_finance"], 9, False, (96, 104, 112))
    return pdf.to_bytes()