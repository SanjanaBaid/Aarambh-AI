from app.schemas.schemes import ChecklistInput
from app.schemes.compliance import build_checklist

LAKH = 100_000
CRORE = 10_000_000


def make(**overrides):
    values = dict(sector="trade", annual_turnover_inr=10 * LAKH, state="Gujarat")
    values.update(overrides)
    return ChecklistInput(**values)


def item(result, item_id):
    return next((i for i in result.items if i.id == item_id), None)


def test_gst_goods_limit_in_a_normal_state():
    assert item(build_checklist(make(annual_turnover_inr=30 * LAKH)), "gst").status == "not_yet"
    assert item(build_checklist(make(annual_turnover_inr=35 * LAKH)), "gst").status == "recommended"
    assert item(build_checklist(make(annual_turnover_inr=45 * LAKH)), "gst").status == "required"


def test_gst_services_have_a_lower_limit():
    result = build_checklist(make(sector="service", annual_turnover_inr=25 * LAKH))
    assert item(result, "gst").status == "required"


def test_gst_special_category_states_have_lower_limits():
    assert item(build_checklist(make(state="Manipur", sector="service", annual_turnover_inr=12 * LAKH)), "gst").status == "required"
    assert item(build_checklist(make(state="Telangana", annual_turnover_inr=25 * LAKH)), "gst").status == "required"
    assert item(build_checklist(make(state="Gujarat", annual_turnover_inr=25 * LAKH)), "gst").status == "not_yet"


def test_selling_online_or_across_states_below_the_limit_means_check():
    online = build_checklist(make(annual_turnover_inr=5 * LAKH, sells_online=True))
    across = build_checklist(make(annual_turnover_inr=5 * LAKH, sells_to_other_states=True))
    assert item(online, "gst").status == "check"
    assert item(across, "gst").status == "check"


def test_fssai_category_follows_turnover():
    basic = build_checklist(make(sector="food_processing", annual_turnover_inr=90 * LAKH))
    state = build_checklist(make(sector="food_processing", annual_turnover_inr=2 * CRORE))
    central = build_checklist(make(sector="food_processing", annual_turnover_inr=60 * CRORE))
    assert "Basic registration" in item(basic, "fssai").details[0]
    assert "State licence" in item(state, "fssai").details[0]
    assert "Central licence" in item(central, "fssai").details[0]
    assert item(basic, "fssai").status == "required"


def test_a_shop_that_sells_food_needs_fssai_but_other_shops_do_not():
    assert item(build_checklist(make(handles_food=True)), "fssai") is not None
    assert item(build_checklist(make()), "fssai") is None


def test_udyam_is_always_recommended_and_startup_only_when_innovative():
    plain = build_checklist(make())
    assert item(plain, "udyam").status == "recommended"
    assert item(plain, "dpiit_startup") is None
    assert item(build_checklist(make(innovative=True)), "dpiit_startup") is not None


def test_required_items_come_first():
    result = build_checklist(make(sector="food_processing", annual_turnover_inr=45 * LAKH))
    assert [i.status for i in result.items][0] == "required"
    assert result.items[-1].status in ("recommended", "not_yet")