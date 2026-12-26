import re
from datetime import datetime
from pathlib import Path

from fpdf import FPDF
from fpdf.enums import XPos, YPos
from fpdf.fonts import FontFace

from app.documents.i18n import labels_for

FONT_DIR = Path(__file__).resolve().parent / "fonts"

FONT_FILES = {
    "Latin": "NotoSans",
    "Devanagari": "NotoSansDevanagari",
    "Gujarati": "NotoSansGujarati",
    "Bengali": "NotoSansBengali",
    "Tamil": "NotoSansTamil",
    "Telugu": "NotoSansTelugu",
}

SCRIPT_FOR_LANGUAGE = {
    "en": "Latin",
    "hi": "Devanagari",
    "mr": "Devanagari",
    "gu": "Gujarati",
    "bn": "Bengali",
    "ta": "Tamil",
    "te": "Telugu",
}

NAVY = (0, 20, 31)
PEACH = (253, 213, 171)
CREAM = (255, 244, 230)
BODY = (28, 36, 44)
MUTED = (96, 104, 112)
LINE = (226, 206, 180)
RED = (192, 57, 43)
AMBER = (176, 106, 20)

SEVERITY_COLORS = {"high": RED, "medium": AMBER, "low": MUTED}


def clean_text(text: str) -> str:
    text = re.sub(r"\*\*(.+?)\*\*", r"\1", text)
    text = re.sub(r"__(.+?)__", r"\1", text)
    text = re.sub(r"`([^`]*)`", r"\1", text)
    text = re.sub(r"(?m)^\s{0,3}#{1,6}\s+", "", text)
    text = re.sub(r"(?m)^\s*[-*•]\s+", "", text)
    text = re.sub(r"(?<!\w)\*(?!\s)([^*\n]+?)\*(?!\w)", r"\1", text)
    return text.replace("**", "").strip()


def indian_number(value: float) -> str:
    digits = str(int(round(abs(value))))
    if len(digits) <= 3:
        return digits
    head, tail = digits[:-3], digits[-3:]
    groups = []
    while len(head) > 2:
        groups.insert(0, head[-2:])
        head = head[:-2]
    if head:
        groups.insert(0, head)
    return ",".join(groups + [tail])


def format_inr(value: float) -> str:
    sign = "-" if round(value) < 0 else ""
    return f"{sign}₹{indian_number(value)}"


class ReportPDF(FPDF):
    def __init__(self, language: str, created_at: datetime):
        super().__init__(format="A4")
        self.labels = labels_for(language)
        self.script = SCRIPT_FOR_LANGUAGE.get(language, "Latin")
        self.created_at = created_at
        self.set_margins(18, 18, 18)
        self.set_auto_page_break(auto=True, margin=20)
        self.set_text_shaping(True)
        primary = ["Latin"] if self.script == "Latin" else ["Latin", self.script]
        others = [f for f in FONT_FILES if f not in primary]
        families = primary + others
        for family in families:
            base = FONT_FILES[family]
            self.add_font(family, "", str(FONT_DIR / f"{base}-Regular.ttf"))
            self.add_font(family, "B", str(FONT_DIR / f"{base}-Bold.ttf"))
        self.set_fallback_fonts([f for f in families if f != self.script])
        self.add_page()

    @property
    def content_width(self) -> float:
        return self.w - self.l_margin - self.r_margin

    def ink(self, color):
        self.set_text_color(*color)
        self.set_fill_color(*color)

    def style(self, size: float = 11, bold: bool = False, color=BODY, latin: bool = False):
        self.set_font("Latin" if latin else self.script, "B" if bold else "", size)
        self.ink(color)

    def header(self):
        self.set_fill_color(*NAVY)
        self.rect(0, 0, self.w, 12, style="F")
        self.set_font("Latin", "B", 11)
        self.ink(PEACH)
        self.set_xy(self.l_margin, 3.5)
        self.cell(0, 5, "Aarambh", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        self.set_y(20)

    def footer(self):
        self.set_y(-14)
        self.set_font(self.script, "", 8)
        self.ink(MUTED)
        date_text = self.created_at.strftime("%d/%m/%Y")
        self.cell(
            self.content_width / 2,
            6,
            self.labels["generated_on"].format(d=date_text),
            new_x=XPos.RIGHT,
            new_y=YPos.TOP,
        )
        self.cell(
            self.content_width / 2,
            6,
            self.labels["page"].format(n=self.page_no()),
            align="R",
        )

    def title_block(self, title: str, subtitle: str | None = None):
        self.style(22, True, NAVY)
        self.multi_cell(0, 10, title, align="L", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        if subtitle:
            self.style(11, False, MUTED)
            self.multi_cell(0, 6.5, subtitle, align="L", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        self.ln(2)

    def heading(self, text: str):
        self.ln(5)
        if self.get_y() > self.page_break_trigger - 30:
            self.add_page()
        self.style(14, True, NAVY)
        self.multi_cell(0, 7.5, text, align="L", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        self.set_draw_color(*PEACH)
        self.set_line_width(0.7)
        y = self.get_y() + 0.5
        self.line(self.l_margin, y, self.w - self.r_margin, y)
        self.ln(3.5)

    def paragraph(self, text: str, size: float = 11, bold: bool = False, color=BODY, gap: float = 2):
        self.style(size, bold, color)
        self.multi_cell(0, size * 0.45 + 1.6, text, align="L", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        self.ln(gap)

    def bullets(self, items: list[str]):
        for item in items:
            self.style(11, True, NAVY, latin=True)
            self.set_x(self.l_margin + 2)
            self.cell(5, 6.5, "•", new_x=XPos.RIGHT, new_y=YPos.TOP)
            self.style(11)
            self.multi_cell(0, 6.5, item, align="L", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
            self.ln(1)

    def numbered(self, items: list[str]):
        for number, item in enumerate(items, 1):
            self.style(11, True, NAVY, latin=True)
            self.set_x(self.l_margin)
            self.cell(8, 6.5, f"{number}.", new_x=XPos.RIGHT, new_y=YPos.TOP)
            self.style(11)
            self.multi_cell(0, 6.5, item, align="L", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
            self.ln(1.5)

    def stat_boxes(self, items: list[tuple[str, str]]):
        gap = 4
        width = (self.content_width - gap * (len(items) - 1)) / len(items)
        height = 30
        if self.get_y() + height > self.page_break_trigger:
            self.add_page()
        top = self.get_y()
        for index, (label, value) in enumerate(items):
            x = self.l_margin + index * (width + gap)
            self.set_fill_color(*CREAM)
            self.set_draw_color(*LINE)
            self.set_line_width(0.3)
            self.rect(x, top, width, height, style="DF")
            self.style(8.5, False, MUTED)
            self.set_xy(x + 3, top + 3)
            self.multi_cell(width - 6, 4.6, label, align="L", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
            self.style(13, True, NAVY, latin=True)
            self.set_xy(x + 3, top + height - 10)
            self.cell(width - 6, 7, value)
        self.set_xy(self.l_margin, top + height + 3)

    def score_bar(self, score: int):
        y = self.get_y()
        self.set_fill_color(*CREAM)
        self.rect(self.l_margin, y, self.content_width, 4, style="F")
        self.set_fill_color(*NAVY)
        self.rect(self.l_margin, y, self.content_width * max(0, min(score, 100)) / 100, 4, style="F")
        self.set_y(y + 8)

    def text_height(self, text: str, width: float, line_height: float, size: float, bold: bool = False) -> float:
        self.style(size, bold)
        return self.multi_cell(
            width, line_height, text, align="L", dry_run=True, output="HEIGHT"
        )

    def ensure_space(self, height: float):
        if self.get_y() + height > self.page_break_trigger:
            self.add_page()

    def draw_bar(self, top: float, color):
        self.set_fill_color(*color)
        self.rect(self.l_margin, top, 1.2, self.get_y() - top, style="F")

    def flag_block(self, label: str, color, title: str, detail: str):
        inner = self.content_width - 4
        height = 5 + self.text_height(title, inner, 6.4, 11.5, True) + self.text_height(detail, inner, 6, 10.5)
        self.ensure_space(height)
        top = self.get_y()
        self.set_x(self.l_margin + 4)
        self.style(8.5, True, color)
        self.cell(0, 5, label, new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        self.set_x(self.l_margin + 4)
        self.style(11.5, True, NAVY)
        self.multi_cell(inner, 6.4, title, align="L", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        self.set_x(self.l_margin + 4)
        self.style(10.5)
        self.multi_cell(inner, 6, detail, align="L", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        self.draw_bar(top, color)
        self.ln(3)

    def note_block(self, label: str, color, text: str):
        inner = self.content_width - 4
        self.ensure_space(5 + self.text_height(text, inner, 6, 10.5))
        top = self.get_y()
        self.set_x(self.l_margin + 4)
        self.style(8.5, True, color)
        self.cell(0, 5, label, new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        self.set_x(self.l_margin + 4)
        self.style(10.5)
        self.multi_cell(inner, 6, text, align="L", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        self.draw_bar(top, color)
        self.ln(3)

    def competitor_block(self, name: str, kind: str, strong: tuple[str, str], weak: tuple[str, str]):
        label_width = 38
        inner = self.content_width - 4
        text_width = inner - label_width
        height = self.text_height(name, inner, 6.4, 11.5, True) + self.text_height(kind, inner, 5.6, 9.5)
        for _, text in (strong, weak):
            height += self.text_height(text, text_width, 6, 10.5)
        self.ensure_space(height)
        top = self.get_y()
        self.set_x(self.l_margin + 4)
        self.style(11.5, True, NAVY)
        self.multi_cell(inner, 6.4, name, align="L", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        self.set_x(self.l_margin + 4)
        self.style(9.5, False, MUTED)
        self.multi_cell(inner, 5.6, kind, align="L", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        for label, text in (strong, weak):
            self.set_x(self.l_margin + 4)
            self.style(9.5, True, NAVY)
            self.cell(label_width, 6, label, new_x=XPos.RIGHT, new_y=YPos.TOP)
            self.style(10.5)
            self.multi_cell(text_width, 6, text, align="L", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        self.draw_bar(top, PEACH)
        self.ln(3)

    def key_value_table(self, rows: list[tuple[str, str]]):
        width = self.content_width
        label_width = width * 0.56
        value_width = width - label_width
        heights = []
        for label, value in rows:
            label_height = self.text_height(label, label_width - 3, 6.2, 10.5)
            value_height = self.text_height(value, value_width - 1, 6.2, 11, True)
            heights.append(max(label_height, value_height) + 3.5)
        if sum(heights) < 120:
            self.ensure_space(sum(heights))
        for (label, value), height in zip(rows, heights):
            self.ensure_space(height)
            top = self.get_y()
            self.style(10.5)
            self.set_xy(self.l_margin, top + 1.75)
            self.multi_cell(label_width - 3, 6.2, label, align="L", new_x=XPos.RIGHT, new_y=YPos.TOP)
            self.style(11, True, NAVY)
            self.set_xy(self.l_margin + label_width, top + 1.75)
            self.multi_cell(value_width, 6.2, value, align="R", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
            self.set_draw_color(*LINE)
            self.set_line_width(0.2)
            self.line(self.l_margin, top + height, self.w - self.r_margin, top + height)
            self.set_y(top + height)
        self.ln(2)

    def projection_table(self, headers: list[str], rows: list[list[str]]):
        width = self.content_width
        ratios = (0.15, 0.17, 0.24, 0.22, 0.22)
        self.set_draw_color(*LINE)
        self.set_line_width(0.2)
        self.style(10)
        self.set_fill_color(255, 255, 255)
        heading_style = FontFace(emphasis="BOLD", color=PEACH, fill_color=NAVY)
        number_style = FontFace(family="Latin", color=BODY)
        with self.table(
            col_widths=tuple(width * r for r in ratios),
            text_align=("LEFT", "RIGHT", "RIGHT", "RIGHT", "RIGHT"),
            headings_style=heading_style,
            borders_layout="HORIZONTAL_LINES",
            line_height=6.6,
        ) as table:
            header = table.row()
            for text in headers:
                header.cell(text)
            for values in rows:
                row = table.row()
                for text in values:
                    row.cell(text, style=number_style)
        self.ln(2)

    def to_bytes(self) -> bytes:
        return bytes(self.output())