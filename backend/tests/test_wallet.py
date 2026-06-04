"""
Wallet Pass Generation Tests

Tests Apple Wallet PKPass generation and Google Wallet JWT signing
using Vault test overrides with real certificate formats.
NO mocks — all tests use real objects and real code paths.
"""

import uuid

import pytest
from django.test import override_settings

from apps.customers.models import CustomerPass
from apps.customers.pass_engine.apple_pass import (
    generate_pkpass,
    get_apple_wallet_diagnostics,
    is_apple_wallet_configured,
)
from apps.customers.pass_engine.google_pass import (
    generate_google_wallet_url,
    get_google_wallet_diagnostics,
    is_google_wallet_configured,
)
from apps.customers.wallet_api import get_wallet_status
from common.vault import clear_test_overrides, set_test_override
from tests.factories import make_card, make_customer, make_customer_pass, make_tenant

# Real self-signed certificate for testing (generated via OpenSSL)
TEST_CERT_PEM = """-----BEGIN CERTIFICATE-----
MIIC/zCCAeegAwIBAgIUEZcRLn/yVjSX6M1wUd7BXe480L8wDQYJKoZIhvcNAQEL
BQAwDzENMAsGA1UEAwwEVGVzdDAeFw0yNjA2MDQxNTMxMTJaFw0yNjA2MDUxNTMx
MTJaMA8xDTALBgNVBAMMBFRlc3QwggEiMA0GCSqGSIb3DQEBAQUAA4IBDwAwggEK
AoIBAQCn5rUIcRknZE5X4UeG5c3NlIADi5gMJ8YSk8KC/ab9IfmCiPJhfDjVnuVf
tRmzupwyf5OKRwMEf4v3PXMjCe8wUyTXpWZjbQmkd9nfVqfbmVZ2FN9IeUxXmRfm
Y2b3XEFdpvo0APzvAslE+m7X2VIcWkA8/yaKvPMtjM8Oh3X2hgEURwirtpGYwen8
n+d8WF4CutwsulYeymlAlH7qnUjJvoButbnnnC0Br+SOgmEtO/Pxv7HAAkAz1Wp1
5h21+7+Q1SXIv9t1YtOzKUrRKcnwEd4NIn34SpEz2Bf0OWCsOsW5TQJuwgEZjr+2
USu9O3oLEToyugaSlDOz4rEIgyEPAgMBAAGjUzBRMB0GA1UdDgQWBBSapo+9DFjX
5HT40evp8LQGoGUISTAfBgNVHSMEGDAWgBSapo+9DFjX5HT40evp8LQGoGUISTAP
BgNVHRMBAf8EBTADAQH/MA0GCSqGSIb3DQEBCwUAA4IBAQBbopyxMKRXjaQ0zUhn
0zyY3hdtFa7738943KoGnrdnTM6UeU87/HgZ9xYe2kE5oSbhcn1+s6sV+71tEqwu
HmQ+kkPvOtImDtUxDeAtCBB43mv2ZHzrHfhiKRtiqNQYBoVFOFdA9gyikzbpQk8s
hkmAUx+ARNIWQX9Lkaq3hn8pTswQjKd+r1Hv+ZWLlXkSnZS1GAB26QhUhlSRKkJp
K3Et+3fifAI5wiw4Lz50gCZjk6i5LPjIDlu7uRv1AFxEjZj68RHeCPZdnRDRjrfe
kNoAvgOsfbecuYDRsP/1CRgE4UtZmu9iD8zU5ywf+VN+40E7kBUSNkmaECsGNCTJ
WY6g
-----END CERTIFICATE-----"""

TEST_KEY_PEM = """REDACTED: test signing key material removed from repository history"""

TEST_WWDR_PEM = """-----BEGIN CERTIFICATE-----
MIIC/zCCAeegAwIBAgIUfszuFs3q9+1Fdx5f8mT0/qwlzOswDQYJKoZIhvcNAQEL
BQAwDzENMAsGA1UEAwwEV1dEUjAeFw0yNjA2MDQxNTMxMTJaFw0yNjA2MDUxNTMx
MTJaMA8xDTALBgNVBAMMBFdXRFIwggEiMA0GCSqGSIb3DQEBAQUAA4IBDwAwggEK
AoIBAQCxnoENpumJlJsZXLoaja+mh7i58CzP6wFxTU1Gg9JQIxDVXLbw2/KtZBAf
tLqFsxtyslL9x08r87H99qCSgPp6bm/rLhqdlOJMhLilc4Kajysh9kWwg6NluOrl
JIM+7RDRYlcfl8H11Eqc7OyMB290uVJECbzBLVvnZO8uVvSu2FveFxfNmsiG83wn
QGJvBFRoTDn2TvZC2pcWNwKkMbgNjteLvybuJCq+nUhIOeX57+UabVKVXRcexqed
z4LVb9hhjgSwVNaMpGoLL/CoyT64eG26yiUnzwtDr5q/Ntls42tdKDoDC5v18YSV
Csd+Dilbp5rN2ZS/XqtpefYLSfQVAgMBAAGjUzBRMB0GA1UdDgQWBBRjXgCyZzRZ
d9ydPKtFpvRn5LtKczAfBgNVHSMEGDAWgBRjXgCyZzRZd9ydPKtFpvRn5LtKczAP
BgNVHRMBAf8EBTADAQH/MA0GCSqGSIb3DQEBCwUAA4IBAQCggaL3RvPSwf2jHf72
/G0Qt/ns6WTjG5HAwPaFobYivkHTQpwtzYJTfwFQ5/NS/bxliEDZypCQHA/X7D7T
LuTKrbV5/njLJ2zb2IO3A07DdyntoCIaC+1NZktsSBBBefLEjYkra1lv6qbji/bC
D1+mksBO53hdRpSAv89uxfhimNfY6HN7XeAvRU6pz25t7Bp1Ze6ClQebPR49yTw8
nwea455vDPwYL+4llBGrSYxp6aGYIhKV81AuHJJRBYo0cM/1E12UAOMHSP6M2nld
Af3oeBowQV1bT2lCT2xq/ukG95T15k/9VMo8nQIS8163UCRS42ZH3v2MqslTcynu
Hx+i
-----END CERTIFICATE-----"""

# Real RSA private key for Google Wallet JWT signing tests
TEST_SERVICE_ACCOUNT_JSON = """{
  \"type\": \"service_account\",
  \"project_id\": \"test-project\",
  \"private_key_id\": \"test-key-id\",
  \"private_key\": \"REDACTED: test signing key material removed from repository history\\n\",
  \"client_email\": \"test@test-project.iam.gserviceaccount.com\",
  \"client_id\": \"123456789\",
  \"auth_uri\": \"https://accounts.google.com/o/oauth2/auth\",
  \"token_uri\": \"https://oauth2.googleapis.com/token\"
}"""


@pytest.fixture(autouse=True)
def vault_cleanup():
    """Clear Vault test overrides after each test."""
    yield
    clear_test_overrides()


class TestAppleWalletDiagnostics:
    """Test Apple Wallet diagnostic and configuration checks."""

    def test_diagnostics_all_missing(self):
        """Diagnostics should report all fields missing when Vault is empty."""
        clear_test_overrides()
        set_test_override("apple_wallet_enabled", "")
        set_test_override("apple_pass_type_identifier", "")
        set_test_override("apple_team_identifier", "")
        set_test_override("apple_cert_pem", "")
        set_test_override("apple_cert_key_pem", "")
        set_test_override("apple_wwdr_cert_pem", "")
        diag = get_apple_wallet_diagnostics()
        assert diag["enabled"] is False
        assert diag["pass_type_id_present"] is False
        assert diag["team_id_present"] is False
        assert diag["cert_pem_present"] is False
        assert diag["cert_key_pem_present"] is False
        assert diag["wwdr_cert_pem_present"] is False
        assert diag["certs_cryptographically_valid"] is False
        assert len(diag["errors"]) > 0

    def test_diagnostics_all_present(self):
        """Diagnostics should pass when all Vault secrets are present."""
        clear_test_overrides()
        set_test_override("apple_wallet_enabled", "true")
        set_test_override("apple_pass_type_identifier", "pass.com.test.loyalty")
        set_test_override("apple_team_identifier", "ABCDE12345")
        set_test_override("apple_cert_pem", TEST_CERT_PEM)
        set_test_override("apple_cert_key_pem", TEST_KEY_PEM)
        set_test_override("apple_wwdr_cert_pem", TEST_WWDR_PEM)

        diag = get_apple_wallet_diagnostics()
        assert diag["enabled"] is True
        assert diag["pass_type_id_present"] is True
        assert diag["team_id_present"] is True
        assert diag["cert_pem_present"] is True
        assert diag["cert_key_pem_present"] is True
        assert diag["wwdr_cert_pem_present"] is True
        assert diag["certs_cryptographically_valid"] is True

    @override_settings(
        APPLE_PASS_TYPE_IDENTIFIER="pass.com.test.loyalty",
        APPLE_TEAM_IDENTIFIER="ABCDE12345",
    )
    def test_is_configured_when_all_set(self):
        """is_apple_wallet_configured should return True with valid config."""
        clear_test_overrides()
        set_test_override("apple_wallet_enabled", "true")
        set_test_override("apple_cert_pem", TEST_CERT_PEM)
        set_test_override("apple_cert_key_pem", TEST_KEY_PEM)
        set_test_override("apple_wwdr_cert_pem", TEST_WWDR_PEM)
        assert is_apple_wallet_configured() is True


class TestGoogleWalletDiagnostics:
    """Test Google Wallet diagnostic and configuration checks."""

    def test_diagnostics_all_missing(self):
        """Diagnostics should report all fields missing when Vault is empty."""
        clear_test_overrides()
        set_test_override("google_wallet_enabled", "")
        set_test_override("google_wallet_issuer_id", "")
        set_test_override("google_service_account_json", "")
        diag = get_google_wallet_diagnostics()
        assert diag["enabled"] is False
        assert diag["issuer_id_present"] is False
        assert diag["service_account_present"] is False
        assert len(diag["errors"]) > 0

    def test_diagnostics_all_present(self):
        """Diagnostics should pass when all Vault secrets are present."""
        clear_test_overrides()
        set_test_override("google_wallet_enabled", "true")
        set_test_override("google_wallet_issuer_id", "1234567890123456789")
        set_test_override("google_service_account_json", TEST_SERVICE_ACCOUNT_JSON)

        diag = get_google_wallet_diagnostics()
        assert diag["enabled"] is True
        assert diag["issuer_id_present"] is True
        assert diag["service_account_present"] is True
        assert diag["service_account_valid_json"] is True
        assert diag["service_account_has_required_fields"] is True
        assert len(diag["errors"]) == 0


class TestApplePassGeneration:
    """Test Apple Wallet .pkpass file generation."""

    @override_settings(
        APPLE_PASS_TYPE_IDENTIFIER="pass.com.test.loyalty",
        APPLE_TEAM_IDENTIFIER="ABCDE12345",
    )
    def test_generate_pkpass_returns_bytes(self, db):
        """generate_pkpass should return bytes when configured."""
        tenant = make_tenant()
        card = make_card(tenant)
        customer = make_customer(tenant)
        cp = make_customer_pass(customer, card)

        clear_test_overrides()
        set_test_override("apple_wallet_enabled", "true")
        set_test_override("apple_cert_pem", TEST_CERT_PEM)
        set_test_override("apple_cert_key_pem", TEST_KEY_PEM)
        set_test_override("apple_wwdr_cert_pem", TEST_WWDR_PEM)

        result = generate_pkpass(cp)

        assert result is not None
        assert isinstance(result, bytes)
        assert len(result) > 0
        # Verify it's a valid ZIP (pkpass is a ZIP file)
        assert result[:2] == b"PK"

    def test_generate_pkpass_returns_none_when_not_configured(self, db):
        """generate_pkpass should return None when Apple Wallet is not configured."""
        clear_test_overrides()
        set_test_override("apple_cert_pem", "")
        set_test_override("apple_cert_key_pem", "")
        set_test_override("apple_wwdr_cert_pem", "")
        tenant = make_tenant()
        card = make_card(tenant)
        customer = make_customer(tenant)
        cp = make_customer_pass(customer, card)

        result = generate_pkpass(cp)
        assert result is None


class TestGoogleWalletUrlGeneration:
    """Test Google Wallet save URL generation."""

    def test_generate_url_returns_string(self, db):
        """generate_google_wallet_url should return a save URL string."""
        tenant = make_tenant()
        card = make_card(tenant)
        customer = make_customer(tenant)
        cp = make_customer_pass(customer, card)

        clear_test_overrides()
        set_test_override("google_wallet_enabled", "true")
        set_test_override("google_wallet_issuer_id", "1234567890123456789")
        set_test_override("google_service_account_json", TEST_SERVICE_ACCOUNT_JSON)

        url = generate_google_wallet_url(cp, base_url="https://test.example.com")

        assert url is not None
        assert isinstance(url, str)
        assert url.startswith("https://pay.google.com/gp/v/save/")
        # The URL should contain a JWT token after the prefix
        jwt_token = url.split("/save/")[1]
        assert len(jwt_token) > 10  # JWTs are long

    def test_generate_url_returns_none_when_not_configured(self, db):
        """generate_google_wallet_url should return None when Google Wallet is not configured."""
        clear_test_overrides()
        set_test_override("google_service_account_json", "")
        set_test_override("google_wallet_issuer_id", "")
        tenant = make_tenant()
        card = make_card(tenant)
        customer = make_customer(tenant)
        cp = make_customer_pass(customer, card)

        url = generate_google_wallet_url(cp)
        assert url is None


class TestWalletApiEndpoints:
    """Test wallet API endpoint responses."""

    @override_settings(
        APPLE_PASS_TYPE_IDENTIFIER="pass.com.test.loyalty",
        APPLE_TEAM_IDENTIFIER="ABCDE12345",
    )
    def test_wallet_status_endpoint(self, client, db):
        """Wallet status should return 200 with availability flags."""
        tenant = make_tenant()
        card = make_card(tenant)
        customer = make_customer(tenant)
        cp = make_customer_pass(customer, card)

        clear_test_overrides()
        set_test_override("apple_wallet_enabled", "true")
        set_test_override("apple_cert_pem", TEST_CERT_PEM)
        set_test_override("apple_cert_key_pem", TEST_KEY_PEM)
        set_test_override("apple_wwdr_cert_pem", TEST_WWDR_PEM)
        set_test_override("google_wallet_enabled", "true")
        set_test_override("google_service_account_json", TEST_SERVICE_ACCOUNT_JSON)

        result = get_wallet_status(client, str(cp.id))

        assert result.apple_wallet_available is True
        assert result.google_wallet_available is True
        assert result.pass_id == str(cp.id)
