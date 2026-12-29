import httpx

from app.core.config import settings


def road_distances(
    origin: tuple[float, float], destinations: list[tuple[float, float]]
) -> list[tuple[float, float] | None] | None:
    base = settings.osrm_url.rstrip("/")
    if not base or not destinations:
        return None
    points = [origin, *destinations]
    path = ";".join(f"{lon:.4f},{lat:.4f}" for lat, lon in points)
    try:
        response = httpx.get(
            f"{base}/table/v1/driving/{path}",
            params={"sources": "0", "annotations": "distance,duration"},
            headers={"User-Agent": "Aarambh"},
            timeout=8,
        )
        response.raise_for_status()
        body = response.json()
        distances = body["distances"][0][1:]
        durations = body["durations"][0][1:]
    except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError):
        return None
    if len(distances) != len(destinations) or len(durations) != len(destinations):
        return None
    return [
        None if metres is None or seconds is None else (metres / 1000, seconds / 3600)
        for metres, seconds in zip(distances, durations)
    ]
