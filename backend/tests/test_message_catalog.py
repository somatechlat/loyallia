"""
Message catalog completeness tests.

Regression guard: get_message() raises KeyError for unknown codes, which
surfaces as HTTP 500 at the call site. This happened twice in production:

- AUTH_PASSWORD_MIN_LENGTH_12 on POST /api/v1/auth/reset-password/
  (short-password submit crashed with 500 instead of returning 422).
- CUSTOMER_DUPLICATE_EMAIL on customer create (duplicate email crashed
  with 500 instead of returning 400).

Every literal code passed to get_message() must exist in the catalog.
"""

import pathlib
import re

import pytest
from pydantic import ValidationError

from common.messages import get_message

_CODE_CALL = re.compile(r'get_message\(\s*["\']([A-Z0-9_]+)["\']')
_KEY_DEF = re.compile(r'^\s*["\']([A-Z0-9_]+)["\']\s*:', re.M)


def _called_codes() -> set[str]:
    backend = pathlib.Path(__file__).resolve().parents[1]
    codes: set[str] = set()
    for root in ("apps", "common"):
        for p in (backend / root).rglob("*.py"):
            if "tests" in p.parts or "test" in p.name or "__pycache__" in p.parts:
                continue
            codes.update(_CODE_CALL.findall(p.read_text()))
    return codes


def _catalog_keys() -> set[str]:
    backend = pathlib.Path(__file__).resolve().parents[1]
    keys: set[str] = set()
    for p in (backend / "common" / "messages").glob("*.py"):
        keys.update(_KEY_DEF.findall(p.read_text()))
    return keys


def test_all_get_message_codes_exist_in_catalog():
    missing = sorted(_called_codes() - _catalog_keys())
    assert not missing, f"get_message() codes missing from the catalog: {missing}"


@pytest.mark.parametrize("lang", ["es", "en", "fr", "de"])
def test_password_min_length_12_message_exists(lang):
    assert "12" in get_message("AUTH_PASSWORD_MIN_LENGTH_12", lang=lang)


def test_customer_duplicate_email_message_exists():
    assert get_message("CUSTOMER_DUPLICATE_EMAIL")


def test_reset_password_short_password_raises_clean_validation_error():
    from apps.authentication.schemas import ResetPasswordIn

    with pytest.raises(ValidationError):
        ResetPasswordIn(uid="uid", token="token", new_password="short")

    ok = ResetPasswordIn(uid="uid", token="token", new_password="a-secure-password")
    assert ok.new_password == "a-secure-password"
