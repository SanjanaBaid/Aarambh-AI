from app.mentors.matcher import load_directory, match_mentors
from app.schemas.mentors import MentorRequest


def ids(**values):
    return [mentor.id for mentor in match_mentors(MentorRequest(**values))]


def test_directory_entries_are_complete():
    entries = load_directory()
    assert len({m.id for m in entries}) == len(entries)
    for mentor in entries:
        assert mentor.url.startswith("https://")
        assert mentor.source_url.startswith("https://")
        assert mentor.verified_on


def test_state_programmes_come_first_and_others_are_hidden():
    found = ids(state="gujarat", stage="idea", woman_founder=True)
    assert found[0] == "westart"
    assert "we-hub" not in found
    assert "ksum" not in found


def test_women_only_and_rural_programmes_need_the_choice():
    found = ids(state="Gujarat", stage="idea")
    assert "westart" not in found
    assert "nsrcel-women" not in found
    assert "rseti" not in found
    assert "rseti" in ids(state="Gujarat", stage="idea", rural=True)


def test_stage_filter():
    assert "maarg" not in ids(stage="idea")
    assert "maarg" in ids(stage="running")
