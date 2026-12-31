import json
import math
from functools import lru_cache
from pathlib import Path

from app.location.routing import road_distances
from app.schemas.location import ExpansionRequest, ExpansionResult, Opportunity, Town

PLACES = Path(__file__).resolve().parent / "places.json"
RADIUS_KM = 500
LOCAL_KM = 15
ROAD_FACTOR = 1.35
AVERAGE_SPEED = 40
MAX_ROUTED = 99
MAX_RESULTS = 8


@lru_cache
def load_places() -> tuple[dict, ...]:
    return tuple(json.loads(PLACES.read_text(encoding="utf-8")))


@lru_cache
def towns() -> tuple[Town, ...]:
    return tuple(
        Town(name=p["name"], state=p["state"], latitude=p["lat"], longitude=p["lon"])
        for p in sorted(load_places(), key=lambda p: (p["state"], p["name"]))
    )


def straight_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    p1, p2 = math.radians(lat1), math.radians(lat2)
    half = (
        math.sin((p2 - p1) / 2) ** 2
        + math.cos(p1) * math.cos(p2) * math.sin(math.radians(lon2 - lon1) / 2) ** 2
    )
    return 2 * 6371 * math.asin(math.sqrt(half))


def build(place: dict, road_km: float, hours: float, req: ExpansionRequest) -> Opportunity:
    demand = place["population"] * req.buyers_per_thousand / 1000
    sold = int(min(req.items_per_trip, demand))
    earnings = sold * req.profit_per_item
    travel = 2 * road_km * req.cost_per_km + req.other_trip_cost
    net = earnings - travel
    return Opportunity(
        name=place["name"],
        state=place["state"],
        population=place["population"],
        latitude=place["lat"],
        longitude=place["lon"],
        road_km=round(road_km),
        hours=round(hours, 1),
        items_sold=sold,
        earnings=round(earnings, 2),
        travel_cost=round(travel, 2),
        net_per_trip=round(net, 2),
        net_per_month=round(net * req.trips_per_month, 2),
        travel_share_percent=round(100 * travel / earnings) if earnings else 100,
    )


def rank(items: list[Opportunity]) -> list[Opportunity]:
    return sorted(items, key=lambda o: (-o.net_per_trip, o.road_km))


def plan_expansion(req: ExpansionRequest) -> ExpansionResult:
    nearby = []
    for place in load_places():
        distance = straight_km(req.latitude, req.longitude, place["lat"], place["lon"])
        if LOCAL_KM < distance <= RADIUS_KM:
            nearby.append((place, distance))

    estimates = {
        id(place): (distance * ROAD_FACTOR, distance * ROAD_FACTOR / AVERAGE_SPEED)
        for place, distance in nearby
    }
    nearby.sort(
        key=lambda entry: build(entry[0], *estimates[id(entry[0])], req).net_per_trip,
        reverse=True,
    )
    candidates = [place for place, _ in nearby[:MAX_ROUTED]]
    routed = road_distances(
        (round(req.latitude, 2), round(req.longitude, 2)),
        [(p["lat"], p["lon"]) for p in candidates],
    )

    found = []
    for index, place in enumerate(candidates):
        leg = routed[index] if routed else estimates[id(place)]
        if leg is not None:
            found.append(build(place, *leg, req))

    reachable = [o for o in found if o.hours <= req.max_hours]
    profitable = [o for o in reachable if o.net_per_trip > 0]
    return ExpansionResult(
        distance_source="road" if routed else "estimate",
        checked=len(found),
        too_far=len(found) - len(reachable),
        loss_making=len(reachable) - len(profitable),
        opportunities=rank(profitable)[:MAX_RESULTS],
    )
