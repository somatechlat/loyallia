"""
Transactional email sender (OTP, portal, auth, team invites).

Separate from campaign mass-mail (Mailjet). Transport selection, in order:

1. Test runs (pytest / ``manage.py test``) always capture through Django's
   configured ``EMAIL_BACKEND`` — the test battery can never open a real
   SMTP connection, even when SMTP is configured.
2. Dedicated transactional SMTP (``TRANSACTIONAL_EMAIL_HOST`` + ``_HOST_USER``
   fully configured): sent through ``TransactionalSmtpBackend``.
3. Django's configured ``EMAIL_BACKEND`` when it can actually deliver or
   deliberately captures the message (PlatformSetting-aware SMTP in
   production, ``locmem`` under the test runner, ``filebased`` for review).
4. If the configured backend would DROP the message (``console``/``dummy``)
   and SMTP credentials resolve (``TRANSACTIONAL_EMAIL_*`` or the platform
   SMTP fallback — Mailjet from Vault), the message is delivered through
   ``TransactionalSmtpBackend`` instead. A user-facing deployment must never
   swallow mail users are waiting for (password resets, OTP codes, invites).
5. With no SMTP configuration at all, the configured backend is honored
   (offline development capture).

SEC: credentials never logged or returned.
"""

from __future__ import annotations

import logging
import os
import sys

from django.conf import settings
from django.core.mail import EmailMultiAlternatives, get_connection
from django.core.mail.backends.smtp import EmailBackend as SmtpBackend

logger = logging.getLogger(__name__)


class TransactionalEmailError(Exception):
    """Raised when a transactional email cannot be delivered.

    Surfaces transport failures and misconfiguration to callers instead of
    silently dropping the message. Never contains credentials.
    """


def _txn_settings() -> dict:
    host = getattr(settings, "TRANSACTIONAL_EMAIL_HOST", "") or getattr(settings, "EMAIL_HOST", "")
    port = int(getattr(settings, "TRANSACTIONAL_EMAIL_PORT", 0) or getattr(settings, "EMAIL_PORT", 587))
    use_tls = getattr(settings, "TRANSACTIONAL_EMAIL_USE_TLS", None)
    if use_tls is None:
        use_tls = getattr(settings, "EMAIL_USE_TLS", True)
    user = getattr(settings, "TRANSACTIONAL_EMAIL_HOST_USER", "") or getattr(settings, "EMAIL_HOST_USER", "")
    password = getattr(settings, "TRANSACTIONAL_EMAIL_HOST_PASSWORD", "") or getattr(
        settings, "EMAIL_HOST_PASSWORD", ""
    )
    return {
        "host": host,
        "port": port,
        "use_tls": bool(use_tls),
        "user": user,
        "password": password,
        "is_dedicated": _has_dedicated_smtp(),
    }


def _has_dedicated_smtp() -> bool:
    """True when the dedicated transactional SMTP transport is fully configured."""
    return bool(
        getattr(settings, "TRANSACTIONAL_EMAIL_HOST", "") and getattr(settings, "TRANSACTIONAL_EMAIL_HOST_USER", "")
    )


def _smtp_configured() -> bool:
    """True when any SMTP transport (dedicated or platform fallback) resolves."""
    cfg = _txn_settings()
    return bool(cfg["host"] and cfg["user"] and cfg["password"])


def get_transactional_from_email() -> str:
    """Return the dedicated system-sender address (PlatformSetting), or ``""``.

    The transactional identity (e.g. ``info@loyallia.com``) is a NON-SECRET
    PlatformSetting (``transactional_email_from``) so SysAdmin can change it
    without a restart. It only applies to the dedicated SMTP transport —
    campaign mail keeps using the Mailjet sender.
    """
    try:
        from apps.tenants.models import PlatformSetting

        value = PlatformSetting.get("transactional_email_from", "")
        if value and "@" in value:
            return value
    except Exception as e:
        logger.debug("PlatformSetting transactional_email_from unavailable (%s).", e)
    return ""


def _resolve_from_email(transport: str, from_email: str | None) -> str | None:
    """Force the system identity when the dedicated SMTP transport is used.

    Callers pass the platform default sender (noreply@...); sending that
    through the dedicated Gmail SMTP would break SPF/DMARC alignment for the
    system sender, so the dedicated transport always sends as
    ``transactional_email_from`` when it is configured. Every other
    transport keeps the caller's sender untouched.
    """
    if transport == "dedicated-smtp":
        return get_transactional_from_email() or from_email
    return from_email


def _is_drop_capture_backend(backend: str) -> bool:
    """True for backends that silently discard the message.

    ``console`` only prints to stdout and ``dummy`` discards outright: in a
    user-facing deployment both mean the recipient never receives mail they
    are waiting for. ``locmem`` (test runner) and ``filebased`` deliberately
    retain the message and are honored.
    """
    return "console" in backend or "dummy" in backend


def _running_tests() -> bool:
    """True inside the pytest / ``manage.py test`` battery."""
    if "PYTEST_CURRENT_TEST" in os.environ:
        return True
    argv = sys.argv
    if "pytest" in os.path.basename(argv[0] or ""):
        return True
    return "test" in argv[1:3]


class TransactionalSmtpBackend(SmtpBackend):
    """SMTP backend for transactional mail only."""

    def __init__(self, fail_silently=False, **kwargs):
        cfg = _txn_settings()
        super().__init__(
            host=cfg["host"] or "localhost",
            port=cfg["port"],
            username=cfg["user"] or None,
            password=cfg["password"] or None,
            use_tls=cfg["use_tls"],
            fail_silently=fail_silently,
            **kwargs,
        )


def send_transactional_email(
    *,
    subject: str,
    to: list[str],
    body_text: str,
    body_html: str,
    from_email: str | None = None,
) -> bool:
    """Send one transactional email.

    Transport selection: see the module docstring. Summary — test runs
    always capture; then dedicated SMTP; otherwise Django's configured
    ``EMAIL_BACKEND`` when it delivers or deliberately captures (locmem in
    tests); otherwise, if the configured backend would drop the message
    (console/dummy) and SMTP is configured, the message is delivered over
    SMTP regardless.

    Returns True if at least one message was accepted by the transport.

    Raises:
        TransactionalEmailError: the transport failed to send. The original
            exception is chained as ``__cause__``; no credentials are logged.
    """
    if not to:
        logger.warning("send_transactional_email called with empty recipients")
        return False

    configured_backend = getattr(settings, "EMAIL_BACKEND", "")
    if _running_tests():
        connection = get_connection(fail_silently=False)
        transport = f"email-backend:{configured_backend or 'default'}"
    elif _has_dedicated_smtp():
        connection = TransactionalSmtpBackend(fail_silently=False)
        transport = "dedicated-smtp"
    elif _is_drop_capture_backend(configured_backend) and _smtp_configured():
        connection = TransactionalSmtpBackend(fail_silently=False)
        transport = f"smtp-drop-override:{_txn_settings()['host']}"
    else:
        connection = get_connection(fail_silently=False)
        transport = f"email-backend:{configured_backend or 'default'}"

    from_email = _resolve_from_email(transport, from_email)

    msg = EmailMultiAlternatives(
        subject=subject,
        body=body_text,
        from_email=from_email,
        to=to,
        connection=connection,
    )
    msg.attach_alternative(body_html, "text/html")
    try:
        sent = msg.send(fail_silently=False)
    except Exception as exc:
        # SEC: exception text may contain SMTP dialogue; never log credentials.
        logger.exception(
            "Transactional email FAILED subject=%r to=%s transport=%s",
            subject,
            to,
            transport,
        )
        raise TransactionalEmailError(f"transactional email send failed (transport={transport})") from exc
    logger.info(
        "Transactional email subject=%r to=%s sent=%s transport=%s",
        subject,
        to,
        sent,
        transport,
    )
    return bool(sent)


