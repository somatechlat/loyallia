"""
Google Wallet class-sync state + Google error surfacing (BUG 7).

`update_loyalty_class` must flip `Card.google_class_synced` only after Google
confirmed the class; a failed class create leaves the flag false so the retry
re-sends the full class. Google API error bodies + HTTP status must land in
the ERROR logs, and the public save-URL endpoint must keep the Spanish
user-facing message while returning a traceable error code in `detail`.

External HTTP is mocked (no real network); everything else runs real code
paths against real Vault test overrides.
"""

from __future__ import annotations

import json
import logging
from contextlib import contextmanager
from unittest import mock

import pytest

from common.vault import clear_test_overrides
from tests.factories import make_card, make_customer, make_customer_pass, make_tenant

APP_LOGGERS = ("apps",)


@pytest.fixture(autouse=True)
def vault_cleanup():
    """Clear Vault test overrides after each test."""
    yield
    clear_test_overrides()


class _RecordingHandler(logging.Handler):
    def __init__(self):
        super().__init__()
        self.records: list[logging.LogRecord] = []

    def emit(self, record: logging.LogRecord) -> None:
        self.records.append(record)


@contextmanager
def _capture_error_logs():
    """Collect ERROR records from the app loggers (they propagate to `apps`,
    which has propagate=False upstream so root-level caplog cannot see them)."""
    handler = _RecordingHandler()
    logs = [logging.getLogger(name) for name in APP_LOGGERS]
    for log in logs:
        log.addHandler(handler)
    try:
        yield handler.records
    finally:
        for log in logs:
            log.removeHandler(handler)


def _configure_google_wallet_vault(service_account_json: str | None = None) -> None:
    from common.vault import clear_test_overrides, set_test_override
    from tests.wallet_crypto_fixtures import TEST_SERVICE_ACCOUNT_JSON

    clear_test_overrides()
    set_test_override("google_wallet_enabled", "true")
    set_test_override("google_wallet_issuer_id", "issuer-1")
    set_test_override(
        "google_service_account_json",
        service_account_json if service_account_json is not None else TEST_SERVICE_ACCOUNT_JSON,
    )


def _google_response(status_code: int, text: str):
    return mock.Mock(status_code=status_code, text=text)


def _call_update_loyalty_class(card):
    from apps.customers.pass_engine.google_pass import update_loyalty_class

    with mock.patch(
        "apps.customers.pass_engine.google_pass._get_access_token",
        return_value="test-token",
    ):
        return update_loyalty_class(card, base_url="https://app.test")


# ─── Class-sync flag ─────────────────────────────────────────────────────────


def test_class_patch_success_marks_class_synced(db):
    tenant = make_tenant()
    card = make_card(tenant)
    assert card.google_class_synced is False
    _configure_google_wallet_vault()

    with mock.patch("httpx.patch", return_value=_google_response(200, "{}")) as mock_patch:
        result = _call_update_loyalty_class(card)

    assert result == {"success": True, "action": "patch"}
    mock_patch.assert_called_once()
    card.refresh_from_db()
    assert card.google_class_synced is True


def test_class_create_success_marks_class_synced(db):
    tenant = make_tenant()
    card = make_card(tenant)
    _configure_google_wallet_vault()

    with (
        mock.patch("httpx.patch", return_value=_google_response(404, "not found")),
        mock.patch("httpx.post", return_value=_google_response(201, "{}")) as mock_post,
    ):
        result = _call_update_loyalty_class(card)

    assert result == {"success": True, "action": "create"}
    mock_post.assert_called_once()
    card.refresh_from_db()
    assert card.google_class_synced is True


def test_class_create_failure_leaves_flag_false(db):
    """Idempotency: a failed class create must not mark the class synced, so
    the next Save JWT re-sends the full class."""
    tenant = make_tenant()
    card = make_card(tenant)
    _configure_google_wallet_vault()
    google_error_body = '{"error": {"code": 500, "message": "Internal error"}}'

    with (
        mock.patch("httpx.patch", return_value=_google_response(404, "not found")),
        mock.patch("httpx.post", return_value=_google_response(500, google_error_body)),
        _capture_error_logs() as records,
    ):
        result = _call_update_loyalty_class(card)

    assert result["success"] is False
    assert result["error"] == google_error_body
    assert result["status_code"] == 500
    card.refresh_from_db()
    assert card.google_class_synced is False
    # The Google response body + HTTP status must be logged at ERROR level.
    error_text = "\n".join(r.getMessage() for r in records if r.levelno >= logging.ERROR)
    assert google_error_body in error_text
    assert "500" in error_text


def test_class_patch_failure_logs_google_error_body(db):
    tenant = make_tenant()
    card = make_card(tenant)
    _configure_google_wallet_vault()
    google_error_body = '{"error": {"code": 409, "message": "Entity already exists"}}'

    with (
        mock.patch("httpx.patch", return_value=_google_response(409, google_error_body)),
        _capture_error_logs() as records,
    ):
        result = _call_update_loyalty_class(card)

    assert result["success"] is False
    card.refresh_from_db()
    assert card.google_class_synced is False
    error_text = "\n".join(r.getMessage() for r in records if r.levelno >= logging.ERROR)
    assert google_error_body in error_text
    assert "409" in error_text


# ─── Save URL generation failure leaves the flag untouched ───────────────────


def test_save_url_generation_failure_leaves_flag_false(db):
    tenant = make_tenant()
    card = make_card(tenant)
    customer = make_customer(tenant)
    customer_pass = make_customer_pass(customer, card)
    # Invalid private key: the JWT signing fails on the real code path.
    _configure_google_wallet_vault(
        service_account_json=json.dumps(
            {"client_email": "svc@test.iam.gserviceaccount.com", "private_key": "not-a-pem-key"}
        )
    )

    from apps.customers.pass_engine.google_pass import generate_google_wallet_url

    with _capture_error_logs() as records:
        url = generate_google_wallet_url(customer_pass, base_url="https://app.test")

    assert url is None
    card.refresh_from_db()
    assert card.google_class_synced is False
    assert any(r.levelno >= logging.ERROR for r in records)


# ─── API error masking: Spanish copy + traceable detail + ERROR log ──────────


def test_google_wallet_endpoint_503_returns_traceable_detail(client, db):
    from common.messages import get_message

    tenant = make_tenant()
    card = make_card(tenant)
    customer = make_customer(tenant)
    customer_pass = make_customer_pass(customer, card)
    _configure_google_wallet_vault(service_account_json="")

    with _capture_error_logs() as records:
        resp = client.get(f"/api/v1/wallet/google/{customer_pass.id}/")

    assert resp.status_code == 503
    body = resp.json()
    assert body["success"] is False
    assert body["error"] == get_message("PASS_GOOGLE_NOT_CONFIGURED")
    error_code = body["detail"]["error_code"]
    assert error_code.startswith("GGL-WALLET-NOT_CONFIGURED-")
    # The same code appears in the ERROR log so support can correlate.
    assert any(error_code in r.getMessage() for r in records if r.levelno >= logging.ERROR)


def test_google_wallet_endpoint_500_returns_traceable_detail(client, db):
    from common.messages import get_message

    tenant = make_tenant()
    card = make_card(tenant)
    customer = make_customer(tenant)
    customer_pass = make_customer_pass(customer, card)
    # Invalid private key: configured enough to pass the 503 gate, but JWT
    # signing fails on the real code path → generic 500 must now carry detail.
    _configure_google_wallet_vault(
        service_account_json=json.dumps(
            {"client_email": "svc@test.iam.gserviceaccount.com", "private_key": "not-a-pem-key"}
        )
    )

    with _capture_error_logs() as records:
        resp = client.get(f"/api/v1/wallet/google/{customer_pass.id}/")

    assert resp.status_code == 500
    body = resp.json()
    assert body["success"] is False
    assert body["error"] == get_message("PASS_GOOGLE_GEN_ERROR")
    error_code = body["detail"]["error_code"]
    assert error_code.startswith("GGL-WALLET-URL_GEN-")
    assert any(error_code in r.getMessage() for r in records if r.levelno >= logging.ERROR)
