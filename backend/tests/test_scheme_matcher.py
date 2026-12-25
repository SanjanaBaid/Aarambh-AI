from app.schemas.schemes import MatchInput
from app.schemes.matcher import match_schemes


def make(**overrides):
    values = dict(
        sector="manufacturing",
        gender="female",
        social_category="general",
        age=30,
        stage="idea",
        project_cost_inr=800000,
        innovative=False,
    )
    values.update(overrides)
    return MatchInput(**values)


def ids(result):
    return [m.id for m in result.matches]


def excluded(result):
    return {n.id: n.reason for n in result.not_now}


def find(result, scheme_id):
    return next(m for m in result.matches if m.id == scheme_id)


def test_woman_starting_a_small_manufacturing_unit():
    result = match_schemes(make())
    assert ids(result) == ["pmegp", "cgtmse", "pmmy"]
    assert "higher subsidy" in " ".join(find(result, "pmegp").reasons)
    reasons = excluded(result)
    assert set(reasons) == {"stand_up_india", "pm_vishwakarma", "pmfme", "dpiit_startup"}
    assert "above Rs 10 lakh" in reasons["stand_up_india"]


def test_larger_project_for_a_woman_adds_stand_up_india_first():
    result = match_schemes(make(sector="service", project_cost_inr=2500000))
    assert ids(result)[0] == "stand_up_india"
    assert ids(result)[-1] == "pmmy"
    assert any("Rs 20 lakh" in c for c in find(result, "pmegp").checks)
    assert any("Rs 20 lakh" in c for c in find(result, "pmmy").checks)


def test_man_running_a_shop_gets_only_loan_options():
    result = match_schemes(
        make(gender="male", sector="trade", stage="running", project_cost_inr=500000)
    )
    assert sorted(ids(result)) == ["cgtmse", "pmmy"]
    reasons = excluded(result)
    assert "already running" in reasons["pmegp"]
    assert "new (greenfield)" in reasons["stand_up_india"]


def test_undisclosed_group_asks_the_founder_to_check():
    result = match_schemes(
        make(gender="prefer_not", social_category="prefer_not", sector="trade", project_cost_inr=1500000)
    )
    stand_up = find(result, "stand_up_india")
    assert stand_up.fit == "check"
    assert any("chose not to say" in c for c in stand_up.checks)
    assert find(result, "pmegp").fit == "likely"


def test_man_with_undisclosed_category_is_not_ruled_out():
    result = match_schemes(
        make(gender="male", social_category="prefer_not", project_cost_inr=1500000)
    )
    assert find(result, "stand_up_india").fit == "check"


def test_sc_man_qualifies_for_stand_up_india():
    result = match_schemes(
        make(gender="male", social_category="sc", project_cost_inr=1500000)
    )
    assert find(result, "stand_up_india").fit == "likely"
    assert "higher subsidy" in " ".join(find(result, "pmegp").reasons)


def test_artisan_gets_pm_vishwakarma():
    result = match_schemes(make(sector="artisan_craft", stage="validating", project_cost_inr=100000))
    assert find(result, "pm_vishwakarma").fit == "likely"
    assert "pmegp" in ids(result)


def test_under_eighteen_is_excluded_from_age_limited_schemes():
    result = match_schemes(make(age=17, sector="artisan_craft", stage="validating", project_cost_inr=100000))
    reasons = excluded(result)
    for scheme_id in ("pmegp", "pmmy", "pm_vishwakarma"):
        assert "at least 18" in reasons[scheme_id]


def test_food_processing_gets_pmfme_with_a_status_warning():
    result = match_schemes(make(sector="food_processing", stage="registered", project_cost_inr=1000000))
    pmfme = find(result, "pmfme")
    assert pmfme.fit == "check"
    assert any("Confirm that applications are open" in c for c in pmfme.checks)
    assert ids(result).index("pmfme") > ids(result).index("pmegp")


def test_innovative_business_gets_startup_recognition():
    plain = match_schemes(make())
    assert "dpiit_startup" not in ids(plain)
    innovative = match_schemes(make(innovative=True))
    assert find(innovative, "dpiit_startup").fit == "likely"


def test_farm_allied_business_is_not_offered_non_farm_schemes():
    result = match_schemes(make(sector="agri_allied", project_cost_inr=500000))
    reasons = excluded(result)
    assert "non-farm" in reasons["pmegp"]
    assert "pmmy" in ids(result)
    assert "cgtmse" in reasons