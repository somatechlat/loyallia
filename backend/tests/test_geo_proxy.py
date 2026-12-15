"""
Geocoding proxy endpoint tests (browser → /api/v1/geo/* → Nominatim).

The browser must never call Nominatim directly (prod CSP `connect-src`
blocks it); the backend proxies the request and returns a STABLE slim shape
``{"results": [{"lat": float, "lon": float, "display_name": str}, ...]}``
that never leaks Nominatim's full response schema.

The upstream HTTP call is mocked at the ``httpx.get`` boundary so the tests
pin the exact upstream URL, params and policy headers we emit.
"""

import httpx
import pytest
from django.conf import settings

from apps.api import geo_api

pytestmark = pytest.mark.api

NOMINATIM_SEARCH_BODY = [
    {
        "lat": "-0.1806532",
        "lon": "-78.4678382",
        "display_name": "Quito, Ecuador",
        "place_id": 123,
        "osm_type": "relation",
        "boundingbox": ["-0.3", "-0.1", "-78.6", "-78.3"],
    },
    {
        "lat": "-0.22",
        "lon": "-78.51",
        "display_name": "Quito Centro, Pichincha, Ecuador",
    },
]

NOMINATIM_REVERSE_BODY = {
    "lat": "-0.1806532",
    "lon": "-78.4678382",
    "display_name": "Av. Amazonas, Quito, Ecuador",
    "place_id": 456,
}


class FakeResponse:
    def __init__(self, status_code=200, json_data=None, bad_json=False):
        self.status_code = status_code
        self._json_data = json_data
        self._bad_json = bad_json

    def json(self):
        if self._bad_json:
            raise ValueError("not json")
        return self._json_data


def _capture_upstream(monkeypatch, response=None, exc=None):
    """Replace httpx.get with a recorder; returns the calls list."""
    calls = []

    def fake_get(url, **kwargs):
        calls.append({"url": url, **kwargs})
        if exc is not None:
            raise exc
        return response if response is not None else FakeResponse(json_data=[])

    monkeypatch.setattr(httpx, "get", fake_get)
    return calls


# ── Success shape ────────────────────────────────────────────────────────────


def test_search_returns_slim_stable_shape(client, monkeypatch):
    _capture_upstream(monkeypatch, FakeResponse(json_data=NOMINATIM_SEARCH_BODY))

    resp = client.get("/api/v1/geo/search/", {"q": "Quito"})

    assert resp.status_code == 200
    body = resp.json()
    assert body == {
        "results": [
            {"lat": -0.1806532, "lon": -78.4678382, "display_name": "Quito, Ecuador"},
            {"lat": -0.22, "lon": -78.51, "display_name": "Quito Centro, Pichincha, Ecuador"},
        ]
    }
    # Nominatim's full schema must never pass through.
    for result in body["results"]:
        assert set(result) == {"lat", "lon", "display_name"}


def test_reverse_returns_slim_stable_shape(client, monkeypatch):
    _capture_upstream(monkeypatch, FakeResponse(json_data=NOMINATIM_REVERSE_BODY))

    resp = client.get("/api/v1/geo/reverse/", {"lat": "-0.1806532", "lon": "-78.4678382"})

    assert resp.status_code == 200
    assert resp.json() == {
        "results": [{"lat": -0.1806532, "lon": -78.4678382, "display_name": "Av. Amazonas, Quito, Ecuador"}]
    }


def test_reverse_with_no_upstream_match_returns_empty_results(client, monkeypatch):
    _capture_upstream(monkeypatch, FakeResponse(json_data={}))

    resp = client.get("/api/v1/geo/reverse/", {"lat": "0", "lon": "0"})

    assert resp.status_code == 200
    assert resp.json() == {"results": []}


# ── Parameter validation ─────────────────────────────────────────────────────


def test_search_without_query_is_400(client, monkeypatch):
    calls = _capture_upstream(monkeypatch)

    resp = client.get("/api/v1/geo/search/")

    assert resp.status_code == 400
    body = resp.json()
    assert body["success"] is False
    assert body["error"]  # user-facing message (VALIDATION_ERROR + detail)
    assert calls == []  # no upstream call on invalid input


def test_reverse_with_missing_or_invalid_coords_is_400(client, monkeypatch):
    calls = _capture_upstream(monkeypatch)

    assert client.get("/api/v1/geo/reverse/", {"lat": "0.5"}).status_code == 400
    assert client.get("/api/v1/geo/reverse/", {"lat": "abc", "lon": "1"}).status_code == 400
    assert calls == []


# ── Upstream failure ─────────────────────────────────────────────────────────


@pytest.mark.parametrize(
    "outcome",
    [
        {"exc": httpx.ConnectError("boom")},
        {"response": FakeResponse(status_code=503)},
        {"response": FakeResponse(json_data=None, bad_json=True)},
    ],
)
def test_upstream_failure_returns_structured_502(client, monkeypatch, outcome):
    _capture_upstream(monkeypatch, response=outcome.get("response"), exc=outcome.get("exc"))

    resp = client.get("/api/v1/geo/search/", {"q": "Quito"})

    assert resp.status_code == 502
    body = resp.json()
    assert body["success"] is False
    assert body["error"]  # GEOCODING_UNAVAILABLE message, never a raw traceback


# ── Upstream request contract ────────────────────────────────────────────────


def test_search_builds_policy_compliant_upstream_request(client, monkeypatch):
    calls = _capture_upstream(monkeypatch, FakeResponse(json_data=[]))

    client.get("/api/v1/geo/search/", {"q": "Av. Amazonas y Naciones Unidas"})

    assert len(calls) == 1
    call = calls[0]
    assert call["url"] == f"{settings.GEOCODING_NOMINATIM_URL.rstrip('/')}/search"
    assert call["params"] == {
        "format": "json",
        "q": "Av. Amazonas y Naciones Unidas",
        "countrycodes": "ec",
        "limit": 5,
    }
    assert call["headers"]["User-Agent"] == geo_api.NOMINATIM_USER_AGENT
    assert call["headers"]["Accept-Language"] == "es"
    assert call["timeout"] == pytest.approx(settings.HTTP_TIMEOUT_GEOCODING)


def test_reverse_builds_policy_compliant_upstream_request(client, monkeypatch):
    calls = _capture_upstream(monkeypatch, FakeResponse(json_data={}))

    client.get("/api/v1/geo/reverse/", {"lat": "-0.18", "lon": "-78.46"})

    assert len(calls) == 1
    call = calls[0]
    assert call["url"] == f"{settings.GEOCODING_NOMINATIM_URL.rstrip('/')}/reverse"
    assert call["params"] == {"format": "json", "lat": "-0.18", "lon": "-78.46", "zoom": 18}
    assert call["headers"]["User-Agent"] == geo_api.NOMINATIM_USER_AGENT
    assert call["headers"]["Accept-Language"] == "es"
