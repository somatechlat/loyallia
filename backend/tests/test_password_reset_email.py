"""Password-reset emails must carry working links on the deployment host.

Regression: the reset email carried ``http://localhost:33906`` links because
the ``dashboard_url`` PlatformSetting was unset and the resolution chain fell
through to ``FRONTEND_URL``. Links are now built on
``common.platform_config.get_dashboard_url()``:

    PlatformSetting 'dashboard_url' -> PUBLIC_BASE_URL -> APP_URL -> FRONTEND_URL

Covered guarantees:
- The emailed link targets the public host, never a localhost default.
- An explicit ``dashboard_url`` PlatformSetting wins (SuperAdmin-editable).
- The email is delivered to the requested address through the real send path.
- Unknown addresses get the generic success without any email (no user
  enumeration).
"""

from django.core import mail
from django.core.cache import cache
from django.test import TestCase, override_settings

from apps.authentication import services
from apps.tenants.models import PlatformSetting
from tests.factories import make_user

PUBLIC_HOST_SETTINGS = {
    "PUBLIC_BASE_URL": "https://rewards.example.com",
    "APP_URL": "",
    "FRONTEND_URL": "http://localhost:33906",
}


def _message_bodies(message) -> str:
    parts = [message.body]
    parts.extend(alternative for _, alternative in message.alternatives)
    return "\n".join(parts)


class PasswordResetLinkTests(TestCase):
    def setUp(self):
        cache.clear()
        mail.outbox = []

    def tearDown(self):
        cache.clear()

    @override_settings(**PUBLIC_HOST_SETTINGS)
    def test_reset_link_uses_public_host_not_localhost(self):
        make_user(email="reset-link@test.com")

        result = services.send_password_reset("reset-link@test.com")

        self.assertEqual(result, {"success": True})
        self.assertEqual(len(mail.outbox), 1)
        message = mail.outbox[0]
        self.assertEqual(message.to, ["reset-link@test.com"])
        bodies = _message_bodies(message)
        self.assertIn("https://rewards.example.com/reset-password?uid=", bodies)
        self.assertIn("token=", bodies)
        self.assertNotIn("localhost", bodies)

    @override_settings(**PUBLIC_HOST_SETTINGS)
    def test_dashboard_url_platform_setting_wins(self):
        PlatformSetting.objects.create(key="dashboard_url", value="https://custom.example.com")
        make_user(email="reset-custom@test.com")

        services.send_password_reset("reset-custom@test.com")

        self.assertEqual(len(mail.outbox), 1)
        bodies = _message_bodies(mail.outbox[0])
        self.assertIn("https://custom.example.com/reset-password?uid=", bodies)
        self.assertNotIn("localhost", bodies)

    @override_settings(**PUBLIC_HOST_SETTINGS)
    def test_unknown_email_gets_generic_success_and_no_mail(self):
        result = services.send_password_reset("nobody-here@test.com")
        self.assertEqual(result, {"success": True})
        self.assertEqual(mail.outbox, [])
