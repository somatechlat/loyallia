"""
Loyallia Geocoding Proxy API
Proxies the browser's location lookups to Nominatim behind a stable shape.

Why a proxy: the production CSP `connect-src` is `'self'` only, so the browser
can never call Nominatim directly (deploy/rewards.loyallia.com.conf). And
clients must never inherit Nominatim's response schema — both endpoints answer
THE SAME slim shape::

    {"results": [{"lat": float, "lon": float, "display_name": str}, ...]}

SEC: the upstream base URL is fixed configuration (never user input), so the
proxy cannot be turned into an SSRF pivot; every request is bounded by
``HTTP_TIMEOUT_GEOCODING`` and the platform RateLimitMiddleware. The endpoints
are public: they must work for anonymous visitors picking a business location,
and there is no tenant data to protect.
"""

import logging

import httpx
from django.conf import settings
from django.http import HttpRequest
from ninja import Router, Schema
from ninja.errors import HttpError

from common.messages import get_message

logger = logging.getLogger(__name__)

router = Router(tags=["Geocoding"])

# Nominatim's usage policy requires a descriptive User-Agent identifying the
# application and a contact route — never a generic client string.
NOMINATIM_USER_AGENT = "Loyallia/1.0 (+https://rewards.loyallia.com)"
NOMINATIM_ACCEPT_LANGUAGE = "es"
NOMINATIM_SEARCH_LIMIT = 5  # matches the frontend LocationPicker default
NOMINATIM_REVERSE_ZOOM = 18  # street/address level


class GeoResult(Schema):
    lat: float
    lon: float
    display_name: str


class GeoResultsOut(Schema):
    results: list[GeoResult]


def _nominate(path: str, params: dict) -> list | dict:
    """GET ``{GEOCODING_NOMINATIM_URL}/{path}`` and return the decoded JSON.

    Every upstream failure (network error, non-200, undecodable body) becomes
    a structured 502 — the client never sees an upstream schema or a raw
    traceback.

    Raises:
        HttpError: 502 when the upstream call fails in any way.
    """
    base = settings.GEOCODING_NOMINATIM_URL.rstrip("/")
    try:
        resp = httpx.get(
            f"{base}/{path}",
            params=params,
            headers={
                "User-Agent": NOMINATIM_USER_AGENT,
                "Accept-Language": NOMINATIM_ACCEPT_LANGUAGE,
            },
            timeout=settings.HTTP_TIMEOUT_GEOCODING,
        )
    except Exception as exc:
        logger.warning("Geocoding upstream request failed (%s): %s", path, exc)
        raise HttpError(502, get_message("GEOCODING_UNAVAILABLE")) from exc

    if resp.status_code != 200:
        logger.warning("Geocoding upstream returned HTTP %s for %s", resp.status_code, path)
        raise HttpError(502, get_message("GEOCODING_UNAVAILABLE"))

    try:
        return resp.json()
    except ValueError as exc:
        logger.warning("Geocoding upstream returned undecodable JSON (%s): %s", path, exc)
        raise HttpError(502, get_message("GEOCODING_UNAVAILABLE")) from exc


def _slim_results(payload) -> list[dict]:
    """Project Nominatim's schema onto the stable slim shape.

    Entries without parseable coordinates are dropped (e.g. the reverse
    endpoint's ``{"error": ...}`` body) and every key except ``lat``/``lon``/
    ``display_name`` is discarded — Nominatim internals (place_id, osm_type,
    boundingbox, ...) must never leak to clients.
    """
    if isinstance(payload, list):
        items = payload
    elif isinstance(payload, dict):
        items = [payload]
    else:
        items = []

    results = []
    for item in items:
        if not isinstance(item, dict):
            continue
        try:
            lat = float(item["lat"])
            lon = float(item["lon"])
        except (KeyError, TypeError, ValueError):
            continue
        results.append(
            {
                "lat": lat,
                "lon": lon,
                "display_name": str(item.get("display_name") or ""),
            }
        )
    return results


def _valid_coord(value: str, low: float, high: float) -> bool:
    try:
        parsed = float(value)
    except (TypeError, ValueError):
        return False
    return low <= parsed <= high


@router.get("/search/", response=GeoResultsOut, summary="Geocode an address query")
def geo_search(request: HttpRequest, q: str = ""):
    """Forward ``q`` to Nominatim's search endpoint (Ecuador, max 5 results)
    and return the slim shape. 400 when ``q`` is missing or blank — nothing is
    sent upstream on invalid input."""
    query = (q or "").strip()
    if not query:
        raise HttpError(400, get_message("VALIDATION_ERROR", detail="q is required"))

    payload = _nominate(
        "search",
        {
            "format": "json",
            "q": query,
            "countrycodes": "ec",
            "limit": NOMINATIM_SEARCH_LIMIT,
        },
    )
    return {"results": _slim_results(payload)}


@router.get("/reverse/", response=GeoResultsOut, summary="Reverse geocode coordinates")
def geo_reverse(request: HttpRequest, lat: str = "", lon: str = ""):
    """Reverse-geocode ``lat``/``lon`` via Nominatim at address zoom level and
    return the slim shape (zero or one result). 400 when either coordinate is
    missing, unparseable or out of range — nothing is sent upstream on invalid
    input."""
    if not _valid_coord(lat, -90, 90) or not _valid_coord(lon, -180, 180):
        raise HttpError(
            400,
            get_message("VALIDATION_ERROR", detail="lat and lon are required valid coordinates"),
        )

    payload = _nominate(
        "reverse",
        {
            "format": "json",
            "lat": lat,
            "lon": lon,
            "zoom": NOMINATIM_REVERSE_ZOOM,
        },
    )
    return {"results": _slim_results(payload)}
