from typing import Literal

from pydantic import BaseModel, Field


class ExpansionRequest(BaseModel):
    latitude: float = Field(ge=6, le=38)
    longitude: float = Field(ge=67, le=98)
    profit_per_item: float = Field(gt=0, le=10_000_000)
    items_per_trip: int = Field(gt=0, le=1_000_000)
    buyers_per_thousand: float = Field(default=1, gt=0, le=1000)
    cost_per_km: float = Field(ge=0, le=1000)
    other_trip_cost: float = Field(default=0, ge=0, le=10_000_000)
    trips_per_month: int = Field(default=4, ge=1, le=31)
    max_hours: float = Field(default=12, gt=0, le=24)


class Town(BaseModel):
    name: str
    state: str
    latitude: float
    longitude: float


class Opportunity(BaseModel):
    name: str
    state: str
    population: int
    latitude: float
    longitude: float
    road_km: float
    hours: float
    items_sold: int
    earnings: float
    travel_cost: float
    net_per_trip: float
    net_per_month: float
    travel_share_percent: int


class ExpansionResult(BaseModel):
    distance_source: Literal["road", "estimate"]
    checked: int
    loss_making: int
    too_far: int
    opportunities: list[Opportunity]
