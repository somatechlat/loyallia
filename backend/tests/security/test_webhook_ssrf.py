"""Webhook dispatch SSRF hardening (audit MEDIUM-7).

``execute_trigger_webhook`` must not become an SSRF pivot for a tenant-supplied
automation config:

- the target URL is validated before dispatch (HTTPS only, public IPs);
- redirects are followed manually with a hop cap and every hop is re-validated,
  so a public URL cannot bounce the request into private/loopback/metadata
  space;
- tenant-supplied headers are filtered by a denylist (framing/routing headers
  like Host or Transfer-Encoding cannot be set on outbound calls).

The tests use IP-literal hosts so no DNS resolution is involved.
"""

from types import SimpleNamespace
from unittest import mock

import requests
from django.test import TestCase

from apps.automation.webhook_executor import MAX_REDIRECT_HOPS, execute_trigger_webhook

PUBLIC_URL = "https://93.184.216.34/hook"


def _automation(url, headers=None):
    action_config = {"webhook_url": url}
    if headers is not None:
        action_config["headers"] = headers
    return SimpleNamespace(
        id="auto-1",
        tenant_id="tenant-1",
        name="Welcome",
        trigger="customer_created",
        trigger_config={},
        action_config=action_config,
    )


def _customer():
    return SimpleNamespace(
        id="cust-1",
        first_name="Ana",
        last_name="Smith",
        email="ana@example.com",
        phone="",
    )


def _response(status_code, location=None):
    headers = {"Location": location} if location else {}
    response = mock.Mock(status_code=status_code, headers=headers)
    response.close = mock.Mock()
    return response


class WebhookUrlValidationTest(TestCase):
    """The initial URL must pass SSRF validation before any request."""

    def test_loopback_url_blocked_without_request(self):
        with mock.patch("apps.automation.webhook_executor.requests.post") as post:
            ok = execute_trigger_webhook(_automation("https://127.0.0.1/hook"), _customer(), {})

        self.assertFalse(ok)
        post.assert_not_called()

    def test_cloud_metadata_url_blocked_without_request(self):
        with mock.patch("apps.automation.webhook_executor.requests.post") as post:
            ok = execute_trigger_webhook(_automation("https://169.254.169.254/meta"), _customer(), {})

        self.assertFalse(ok)
        post.assert_not_called()

    def test_http_scheme_rejected(self):
        """Outbound webhooks are HTTPS-only (allow_http=False)."""
        with mock.patch("apps.automation.webhook_executor.requests.post") as post:
            ok = execute_trigger_webhook(_automation("http://93.184.216.34/hook"), _customer(), {})

        self.assertFalse(ok)
        post.assert_not_called()

    def test_missing_url_returns_false(self):
        with mock.patch("apps.automation.webhook_executor.requests.post") as post:
            ok = execute_trigger_webhook(_automation(None), _customer(), {})

        self.assertFalse(ok)
        post.assert_not_called()

    def test_public_https_url_dispatches(self):
        with mock.patch("apps.automation.webhook_executor.requests.post") as post:
            post.return_value = _response(200)
            ok = execute_trigger_webhook(_automation(PUBLIC_URL), _customer(), {})

        self.assertTrue(ok)
        post.assert_called_once()
        _, kwargs = post.call_args
        self.assertFalse(kwargs["allow_redirects"])
        self.assertEqual(kwargs["json"]["customer_id"], "cust-1")


class WebhookRedirectHardeningTest(TestCase):
    """Redirects are followed manually, capped, and re-validated per hop."""

    def test_redirect_to_private_target_blocked_after_first_hop(self):
        with mock.patch("apps.automation.webhook_executor.requests.post") as post:
            post.return_value = _response(302, location="https://10.0.0.5/inner")
            ok = execute_trigger_webhook(_automation(PUBLIC_URL), _customer(), {})

        self.assertFalse(ok)
        # The private hop must never be requested.
        post.assert_called_once()

    def test_redirect_to_metadata_target_blocked(self):
        with mock.patch("apps.automation.webhook_executor.requests.post") as post:
            post.return_value = _response(307, location="https://169.254.169.254/steal")
            ok = execute_trigger_webhook(_automation(PUBLIC_URL), _customer(), {})

        self.assertFalse(ok)
        post.assert_called_once()

    def test_safe_redirect_followed_to_final_target(self):
        final = "https://93.184.216.34/final"
        with mock.patch("apps.automation.webhook_executor.requests.post") as post:
            post.side_effect = [_response(302, location=final), _response(200)]
            ok = execute_trigger_webhook(_automation(PUBLIC_URL), _customer(), {})

        self.assertTrue(ok)
        self.assertEqual(post.call_count, 2)
        self.assertEqual(post.call_args_list[1][0][0], final)

    def test_hop_cap_enforced(self):
        with mock.patch("apps.automation.webhook_executor.requests.post") as post:
            post.return_value = _response(302, location="https://93.184.216.34/loop")
            ok = execute_trigger_webhook(_automation(PUBLIC_URL), _customer(), {})

        self.assertFalse(ok)
        # Initial request + at most MAX_REDIRECT_HOPS redirect hops.
        self.assertEqual(post.call_count, MAX_REDIRECT_HOPS + 1)

    def test_http_error_returns_false(self):
        with mock.patch("apps.automation.webhook_executor.requests.post") as post:
            response = _response(500)
            response.raise_for_status.side_effect = requests.HTTPError("500")
            post.return_value = response
            ok = execute_trigger_webhook(_automation(PUBLIC_URL), _customer(), {})

        self.assertFalse(ok)


class WebhookHeaderDenylistTest(TestCase):
    """Tenant-supplied headers cannot override framing/routing headers."""

    def test_blocked_headers_filtered_from_custom_headers(self):
        with mock.patch("apps.automation.webhook_executor.requests.post") as post:
            post.return_value = _response(200)
            ok = execute_trigger_webhook(
                _automation(
                    PUBLIC_URL,
                    headers={
                        "Host": "internal.service",
                        "Transfer-Encoding": "chunked",
                        "Content-Length": "0",
                        "X-Api-Key": "secret-key",
                    },
                ),
                _customer(),
                {},
            )

        self.assertTrue(ok)
        _, kwargs = post.call_args
        sent = {k.lower(): v for k, v in kwargs["headers"].items()}
        self.assertNotIn("host", sent)
        self.assertNotIn("transfer-encoding", sent)
        self.assertNotIn("content-length", sent)
        self.assertEqual(sent["x-api-key"], "secret-key")
        self.assertEqual(sent["content-Type".lower()], "application/json")

    def test_non_dict_headers_config_ignored(self):
        """A malformed headers config must not crash the dispatch."""
        with mock.patch("apps.automation.webhook_executor.requests.post") as post:
            post.return_value = _response(200)
            ok = execute_trigger_webhook(_automation(PUBLIC_URL, headers="not-a-dict"), _customer(), {})

        self.assertTrue(ok)
        _, kwargs = post.call_args
        self.assertEqual(kwargs["headers"], {"Content-Type": "application/json"})
