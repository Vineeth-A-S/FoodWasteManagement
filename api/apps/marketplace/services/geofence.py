"""Geofenced Haversine distance and multi-factor ranking S_ij."""
import math
from typing import Iterable, Optional

from django.conf import settings
from django.utils import timezone

EARTH_RADIUS_KM = 6371.0


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Estimate great-circle distance in kilometers using Eq. (1)."""
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    delta_phi = math.radians(lat2 - lat1)
    delta_lambda = math.radians(lon2 - lon1)

    a = (
        math.sin(delta_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(delta_lambda / 2.0) ** 2
    )
    c = 2.0 * math.asin(min(1.0, math.sqrt(a)))
    return EARTH_RADIUS_KM * c


def compute_ranking_score(
    distance_km: float,
    remaining_hours: float,
    compatibility: float,
    d_max: float = 3.0,
    tau_max: float = 24.0,
    alpha: Optional[float] = None,
    beta: Optional[float] = None,
    gamma: Optional[float] = None,
) -> float:
    """
    Compute Eq. (2) ranking score:
        S_ij = alpha * (1 - d_ij / d_max) + beta * (1 - tau_i / tau_max) + gamma * C_ij
    Weights are normalized to sum to 1.
    """
    defaults = getattr(settings, "DEFAULT_RANKING_WEIGHTS", {})
    a = defaults.get("alpha", 0.45) if alpha is None else alpha
    b = defaults.get("beta", 0.35) if beta is None else beta
    g = defaults.get("gamma", 0.20) if gamma is None else gamma

    total_w = a + b + g
    if total_w <= 0:
        a, b, g = 0.45, 0.35, 0.20
    else:
        a, b, g = a / total_w, b / total_w, g / total_w

    d_ratio = min(1.0, max(0.0, distance_km / max(0.1, d_max)))
    tau_ratio = min(1.0, max(0.0, remaining_hours / max(0.5, tau_max)))

    proximity_term = 1.0 - d_ratio
    urgency_term = 1.0 - tau_ratio
    score = a * proximity_term + b * urgency_term + g * max(0.0, min(1.0, compatibility))
    return round(score, 4)


def mask_coordinates(lat: float, lon: float, listing_id: int) -> tuple[float, float]:
    """
    Mask exact home/store coordinates in public listing responses until reservation
    (Section 4 privacy governance). Applies a deterministic ~250m offset.
    """
    lat_offset = (((listing_id * 37) % 11) - 5) * 0.00045
    lon_offset = (((listing_id * 53) % 11) - 5) * 0.00045
    return round(lat + lat_offset, 4), round(lon + lon_offset, 4)


def filter_and_rank_listings(
    listings: Iterable,
    user_lat: float,
    user_lon: float,
    radius_km: float = 3.0,
    preferred_categories: Optional[list[str]] = None,
    alpha: Optional[float] = None,
    beta: Optional[float] = None,
    gamma: Optional[float] = None,
    include_out_of_radius: bool = False,
) -> list:
    """Attach distance_km, remaining_minutes, and ranking_score S_ij to listings."""
    now = timezone.now()
    preferred = set(preferred_categories or [])
    ranked = []

    for listing in listings:
        dist = haversine_km(user_lat, user_lon, listing.latitude, listing.longitude)
        if not include_out_of_radius and dist > radius_km:
            continue

        remaining_sec = max(0.0, (listing.collection_deadline - now).total_seconds())
        remaining_hours = remaining_sec / 3600.0
        compatibility = 1.0 if (not preferred or listing.category in preferred) else 0.4

        score = compute_ranking_score(
            distance_km=dist,
            remaining_hours=remaining_hours,
            compatibility=compatibility,
            d_max=radius_km,
            alpha=alpha,
            beta=beta,
            gamma=gamma,
        )
        listing.distance_km = round(dist, 2)
        listing.remaining_minutes = int(remaining_sec // 60)
        listing.ranking_score = score
        listing.within_geofence = dist <= radius_km
        listing.within_3km = dist <= 3.0
        ranked.append(listing)

    ranked.sort(key=lambda item: item.ranking_score, reverse=True)
    return ranked
