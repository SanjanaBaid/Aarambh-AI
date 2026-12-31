import pytest

from app.location import planner
from app.schemas.location import ExpansionRequest

SURAT = dict(latitude=21.17, longitude=72.83)
BASE = dict(profit_per_item=40, items_per_trip=200, cost_per_km=12, **SURAT)


@pytest.fixture(autouse=True)
def no_network(monkeypatch):
    monkeypatch.setattr(planner, "road_distances", lambda origin, destinations: None)


def run(**changes):
    return planner.plan_expansion(ExpansionRequest(**{**BASE, **changes}))


def test_places_cover_all_states_and_union_territories():
    states = {p["state"] for p in planner.load_places()}
    assert len(states) == 36
    assert {"Goa", "Kerala", "Assam", "Punjab", "Tamil Nadu", "Ladakh"} <= states


def test_towns_are_sorted_by_state_and_name():
    names = [(town.state, town.name) for town in planner.towns()]
    assert names == sorted(names)
    assert ("Goa", "Panaji") in names


@pytest.mark.parametrize(
    "latitude,longitude",
    [(15.49, 73.83), (26.14, 91.74), (9.93, 76.27), (30.9, 75.86), (25.59, 85.14)],
)
def test_suggestions_work_across_india(latitude, longitude):
    assert run(latitude=latitude, longitude=longitude).opportunities


def test_only_profitable_places_within_range_are_suggested():
    result = run()
    assert result.distance_source == "estimate"
    assert result.opportunities
    assert result.loss_making > 0
    for place in result.opportunities:
        assert place.net_per_trip > 0
        assert place.name != "Surat"
        assert planner.straight_km(21.17, 72.83, place.latitude, place.longitude) <= 500
    nets = [p.net_per_trip for p in result.opportunities]
    assert nets == sorted(nets, reverse=True)


def test_costly_travel_gives_no_suggestion():
    result = run(cost_per_km=900, items_per_trip=10)
    assert result.opportunities == []
    assert result.loss_making > 0


def test_time_limit_removes_far_places():
    result = run(max_hours=3)
    assert result.too_far > 0
    assert all(p.hours <= 3 for p in result.opportunities)


def test_road_distances_replace_the_estimate(monkeypatch):
    monkeypatch.setattr(
        planner, "road_distances", lambda origin, destinations: [(100, 2)] * len(destinations)
    )
    result = run()
    assert result.distance_source == "road"
    assert result.opportunities[0].travel_cost == 2400
