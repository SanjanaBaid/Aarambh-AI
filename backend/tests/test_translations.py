import json
import re
from pathlib import Path

from app.agents.market_research import LANGUAGE_NAMES
from app.documents.i18n import LABELS
from app.documents.pdf_builder import SCRIPT_FOR_LANGUAGE
from app.documents.plan_pdf import PLAN_LABELS
from app.mentors.matcher import match_mentors
from app.rag.knowledge import load_knowledge
from app.schemas.auth import ProfileOut
from app.schemas.mentors import MentorRequest

LANGUAGES = {"en", "hi", "gu", "mr"}
APP = Path(__file__).resolve().parents[1] / "app"
CATALOG = json.loads(
    (APP.parents[1] / "frontend" / "src" / "i18n" / "server.json").read_text(encoding="utf-8")
)


def test_only_four_languages_are_configured():
    assert set(LANGUAGE_NAMES) == LANGUAGES
    assert set(LABELS) == LANGUAGES
    assert set(PLAN_LABELS) == LANGUAGES
    assert set(SCRIPT_FOR_LANGUAGE) == LANGUAGES


def test_every_language_has_the_same_pdf_labels():
    for table in (LABELS, PLAN_LABELS):
        for language in LANGUAGES:
            assert set(table[language]) == set(table["en"])


def test_retired_profile_language_falls_back_to_english():
    for code in ("bn", "ta", "te"):
        assert ProfileOut(language=code).language == "en"


def test_scheme_text_is_translated():
    expected = []
    for doc in load_knowledge():
        expected += [doc.title, doc.authority, doc.status, *doc.caveats]
        rules = doc.rules
        if rules is None:
            continue
        expected += [
            rules.sector_reason,
            rules.stage_reason,
            rules.required_text,
            rules.bonus_reason,
            rules.min_cost_reason,
            rules.benefit_line,
            *[note.note for note in rules.cost_notes],
        ]
        expected.append(getattr(rules, "needs_innovative_reason", ""))
    missing = [text for text in expected if text and text not in CATALOG["exact"]]
    assert missing == []


def test_mentor_text_is_translated():
    everyone = []
    for woman in (True, False):
        for rural in (True, False):
            for state in ("Gujarat", "Maharashtra", "Kerala", "Telangana", None):
                everyone += match_mentors(MentorRequest(state=state, woman_founder=woman, rural=rural))
    missing = {
        text
        for mentor in everyone
        for text in (mentor.name, mentor.run_by, mentor.offers, mentor.who_can_apply)
        if text not in CATALOG["exact"]
    }
    assert missing == set()


def test_fixed_error_messages_are_translated():
    found = []
    for path in APP.rglob("*.py"):
        found += re.findall(r'detail="([^"]+)"', path.read_text(encoding="utf-8"))
    assert found
    assert [text for text in found if text not in CATALOG["exact"]] == []


def test_translations_keep_placeholders():
    for pattern in CATALOG["patterns"]:
        wanted = sorted(re.findall(r"\{\w+\}", pattern["en"]))
        for language in LANGUAGES - {"en"}:
            assert sorted(re.findall(r"\{\w+\}", pattern[language])) == wanted
