"""Transport selection for transactional email (OTP, portal, auth, invites).

Regression coverage for the incident where a user-facing deployment ran with
``EMAIL_BACKEND=console``: password-reset and temporary-password emails were
printed to container stdout and never delivered.

Contract (see ``common/transactional_email.py``):
- The test battery always captures; it can never open a real SMTP connection,
  even when SMTP (dedicated or platform fallback) is configured.
- A backend that drops the message (console/dummy) is overridden by real SMTP
  whenever SMTP is configured outside the test battery.
- ``locmem`` / ``filebased`` deliberately retain the message and are honored.
- With no SMTP configuration the configured backend capture is honored.
- Send failures raise ``TransactionalEmailError`` and never leak credentials.
"""

import logging
import smtplib

import pytest
from django.test import override_settings

from common import transactional_email as txn
from common.transactional_email import TransactionalEmailError, send_transactional_email

SMTP_CFG = {
    "host": "smtp.example.com",
    "port": 587,
    "use_tls": True,
    "user": "smtp-user",
    "password": "smtp-secret",
    "is_dedicated": False,
}

CONSOLE = "django.core.mail.backends.console.EmailBackend"
LOCMEM = "django.core.mail.backends.locmem.EmailBackend"


class _FakeSmtpBackend:
    """Stands in for TransactionalSmtpBackend: records sends, opens no sockets."""

    instances: list = []

    def __init__(self, fail_silently=False, **kwargs):
        self.fail_silently = fail_silently
        self.messages: list = []
        _FakeSmtpBackend.instances.append(self)

    def send_messages(self, messages):
        self.messages.extend(messages)
        return len(messages)


class _FailingSmtpBackend(_FakeSmtpBackend):
    """Realistic transport failure (SMTP auth rejection)."""

    def send_messages(self, messages):
        raise smtplib.SMTPAuthenticationError(535, b"5.7.8 Username and Password not accepted")


@pytest.fixture
def fake_smtp(monkeypatch):
    _FakeSmtpBackend.instances = []
    monkeypatch.setattr(txn, "TransactionalSmtpBackend", _FakeSmtpBackend)
    return _FakeSmtpBackend


@pytest.fixture
def smtp_configured(monkeypatch):
    monkeypatch.setattr(txn, "_smtp_configured", lambda: True)
    monkeypatch.setattr(txn, "_txn_settings", lambda: dict(SMTP_CFG))


@pytest.fixture
def smtp_missing(monkeypatch):
    monkeypatch.setattr(txn, "_smtp_configured", lambda: False)
    monkeypatch.setattr(txn, "_txn_settings", lambda: dict(SMTP_CFG, host="", user="", password=""))


def _send():
    return send_transactional_email(
        subject="Subject",
        to=["user@example.com"],
        body_text="text body",
        body_html="<p>html body</p>",
    )


@override_settings(EMAIL_BACKEND=CONSOLE)
def test_console_is_overridden_by_smtp_outside_tests(fake_smtp, smtp_configured, monkeypatch, caplog):
    """A user-facing deployment with console EMAIL_BACKEND still delivers."""
    monkeypatch.setattr(txn, "_running_tests", lambda: False)
    with caplog.at_level(logging.INFO, logger="common.transactional_email"):
        assert _send() is True
    assert len(fake_smtp.instances) == 1
    assert fake_smtp.instances[0].messages[0].subject == "Subject"
    assert "smtp-drop-override:smtp.example.com" in caplog.text


@override_settings(EMAIL_BACKEND=LOCMEM)
def test_locmem_capture_is_honored_even_with_smtp(fake_smtp, smtp_configured, monkeypatch, mailoutbox):
    """locmem deliberately retains the message; the override must not fire."""
    monkeypatch.setattr(txn, "_running_tests", lambda: False)
    assert _send() is True
    assert fake_smtp.instances == []
    assert len(mailoutbox) == 1


@override_settings(EMAIL_BACKEND=CONSOLE)
def test_test_battery_never_uses_smtp(fake_smtp, smtp_configured):
    """Under pytest _running_tests() is real (not patched): capture wins."""
    assert txn._running_tests() is True
    assert _send() is True
    assert fake_smtp.instances == []


@override_settings(EMAIL_BACKEND=LOCMEM)
def test_test_battery_captures_even_with_dedicated_smtp(fake_smtp, smtp_configured, monkeypatch, mailoutbox):
    """Dedicated SMTP must not fire from the test battery either."""
    monkeypatch.setattr(txn, "_has_dedicated_smtp", lambda: True)
    assert txn._running_tests() is True
    assert _send() is True
    assert fake_smtp.instances == []
    assert len(mailoutbox) == 1


@override_settings(EMAIL_BACKEND=CONSOLE)
def test_console_capture_kept_when_no_smtp_configured(fake_smtp, smtp_missing, monkeypatch):
    """Offline development: nothing to deliver with, capture is honest."""
    monkeypatch.setattr(txn, "_running_tests", lambda: False)
    assert _send() is True
    assert fake_smtp.instances == []


@override_settings(EMAIL_BACKEND=LOCMEM)
def test_dedicated_smtp_wins_outside_tests(fake_smtp, smtp_configured, monkeypatch, mailoutbox):
    monkeypatch.setattr(txn, "_has_dedicated_smtp", lambda: True)
    monkeypatch.setattr(txn, "_running_tests", lambda: False)
    assert _send() is True
    assert len(fake_smtp.instances) == 1
    assert fake_smtp.instances[0].messages[0].subject == "Subject"
    assert mailoutbox == []


@override_settings(EMAIL_BACKEND=CONSOLE)
def test_send_failure_raises_and_never_leaks_credentials(fake_smtp, smtp_configured, monkeypatch):
    monkeypatch.setattr(txn, "_running_tests", lambda: False)
    monkeypatch.setattr(txn, "TransactionalSmtpBackend", _FailingSmtpBackend)
    with pytest.raises(TransactionalEmailError) as excinfo:
        _send()
    message = str(excinfo.value)
    assert SMTP_CFG["password"] not in message
    assert SMTP_CFG["user"] not in message
    assert isinstance(excinfo.value.__cause__, smtplib.SMTPAuthenticationError)


# ── System-sender resolution (dedicated SMTP leg) ─────────────────────────────


def test_dedicated_transport_forces_system_sender(monkeypatch):
    monkeypatch.setattr(txn, "get_transactional_from_email", lambda: "info@loyallia.com")
    assert txn._resolve_from_email("dedicated-smtp", "noreply@loyallia.com") == "info@loyallia.com"


def test_dedicated_transport_falls_back_to_caller_sender(monkeypatch):
    monkeypatch.setattr(txn, "get_transactional_from_email", lambda: "")
    assert txn._resolve_from_email("dedicated-smtp", "noreply@loyallia.com") == "noreply@loyallia.com"


def test_other_transports_keep_caller_sender(monkeypatch):
    monkeypatch.setattr(txn, "get_transactional_from_email", lambda: "info@loyallia.com")
    for transport in ("email-backend:locmem", "smtp-drop-override:smtp.example.com"):
        assert txn._resolve_from_email(transport, "noreply@loyallia.com") == "noreply@loyallia.com"


def test_system_sender_reads_platform_setting(monkeypatch):
    from apps.tenants.models import PlatformSetting

    monkeypatch.setattr(
        PlatformSetting,
        "get",
        lambda key, default="": "info@loyallia.com" if key == "transactional_email_from" else default,
    )
    assert txn.get_transactional_from_email() == "info@loyallia.com"


def test_system_sender_rejects_non_address(monkeypatch):
    from apps.tenants.models import PlatformSetting

    monkeypatch.setattr(
        PlatformSetting,
        "get",
        lambda key, default="": "not-an-address" if key == "transactional_email_from" else default,
    )
    assert txn.get_transactional_from_email() == ""


def test_system_sender_survives_platform_setting_failure(monkeypatch):
    from apps.tenants.models import PlatformSetting

    def _boom(key, default=""):
        raise RuntimeError("db unavailable")

    monkeypatch.setattr(PlatformSetting, "get", _boom)
    assert txn.get_transactional_from_email() == ""
