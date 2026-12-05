"""Tests for advanced analytics API: real referral metric, Finanzas revenue
segments, per-program visit filter, visit-metric hardening, and the top-buyers
notification dispatch (audit MEDIUM-6 / LOW-1 / LOW-2).

Segment contract (revenue-breakdown):
- ``referrals`` counts real referral_reward transactions.
- ``segment_new`` / ``segment_recurring`` / ``segment_unknown`` are mutually
  exclusive, exclude referral rewards, and together with referral revenue sum
  to ``total_revenue``.

Visit metrics contract (audit LOW-2 + E2E filter item):
- ``unregistered_visits`` counts visits with no registered customer.
- NULL customer groups never count as customers (unique/recurring/base).
- A non-UUID ``program_id`` answers 200 with empty metrics and echoes the id.
"""

from datetime import timedelta
from unittest import mock

from django.core.cache import cache
from django.test import RequestFactory, TestCase
from django.utils import timezone

from apps.authentication.models import UserRole
from tests.factories import (
    make_card,
    make_customer,
    make_customer_pass,
    make_plan,
    make_subscription,
    make_tenant,
    make_transaction,
    make_user,
)
from tests.test_api import _get_auth_header


def _owner_request(tenant):
    """Return a real Django request with an authenticated OWNER user."""
    request = RequestFactory().get("/")
    request.user = make_user(tenant=tenant, role=UserRole.OWNER)
    request.tenant = tenant
    return request


def _backdate_customer(customer, days):
    """Move a customer's created_at into the past (auto_now_add safe)."""
    Customer = type(customer)
    Customer.objects.filter(pk=customer.pk).update(created_at=timezone.now() - timedelta(days=days))


class RevenueBreakdownTest(TestCase):
    def setUp(self):
        cache.clear()

    def test_referrals_counts_real_referral_reward_transactions(self):
        tenant = make_tenant()
        card = make_card(tenant)
        customer = make_customer(tenant, email="ref@test.com")
        cp = make_customer_pass(customer, card)

        for _ in range(3):
            make_transaction(tenant, cp, transaction_type="referral_reward", amount=5)

        from apps.analytics.advanced_api import get_revenue_breakdown

        result = get_revenue_breakdown(_owner_request(tenant))

        self.assertEqual(result["referrals"], 3)
        self.assertEqual(result["referral"], 15.0)

    def test_segments_are_mutually_exclusive_and_sum_to_total(self):
        tenant = make_tenant()
        card = make_card(tenant)

        # Referral reward lands in the referral bucket only.
        ref_customer = make_customer(tenant, email="refseg@test.com")
        ref_cp = make_customer_pass(ref_customer, card)
        make_transaction(tenant, ref_cp, transaction_type="referral_reward", amount=10)

        # Customer acquired within the period → segment_new.
        new_customer = make_customer(tenant, email="new@test.com")
        new_cp = make_customer_pass(new_customer, card)
        make_transaction(tenant, new_cp, transaction_type="stamp_earned", amount=20)

        # Customer acquired before the period → segment_recurring.
        old_customer = make_customer(tenant, email="old@test.com")
        old_cp = make_customer_pass(old_customer, card)
        _backdate_customer(old_customer, 60)
        make_transaction(tenant, old_cp, transaction_type="coupon_redeemed", amount=30)

        # Transaction without an attributed customer → segment_unknown.
        make_transaction(tenant, None, transaction_type="gift_redeemed", amount=40)

        from apps.analytics.advanced_api import get_revenue_breakdown

        result = get_revenue_breakdown(_owner_request(tenant))

        self.assertEqual(result["referrals"], 1)
        self.assertEqual(result["segment_new"], 20.0)
        self.assertEqual(result["segment_recurring"], 30.0)
        self.assertEqual(result["segment_unknown"], 40.0)

        segment_sum = (
            result["segment_new"] + result["segment_recurring"] + result["segment_unknown"] + result["referral"]
        )
        self.assertEqual(segment_sum, result["total_revenue"])

    def test_zero_activity_returns_zero_segments(self):
        tenant = make_tenant()

        from apps.analytics.advanced_api import get_revenue_breakdown

        result = get_revenue_breakdown(_owner_request(tenant))

        self.assertEqual(result["total_revenue"], 0)
        self.assertEqual(result["referrals"], 0)
        self.assertEqual(result["segment_new"], 0)
        self.assertEqual(result["segment_recurring"], 0)
        self.assertEqual(result["segment_unknown"], 0)


class VisitMetricsProgramFilterTest(TestCase):
    def setUp(self):
        cache.clear()

    def test_visits_are_scoped_to_selected_program(self):
        tenant = make_tenant()
        card_a = make_card(tenant)
        card_b = make_card(tenant)

        shared = make_customer(tenant, email="shared@test.com")
        fresh = make_customer(tenant, email="fresh@test.com")
        silent = make_customer(tenant, email="silent@test.com")
        _backdate_customer(shared, 60)
        cp_shared_a = make_customer_pass(shared, card_a)
        cp_shared_b = make_customer_pass(shared, card_b)
        cp_fresh_a = make_customer_pass(fresh, card_a)
        # Enrolled in card A but without visits in the period.
        make_customer_pass(silent, card_a)

        make_transaction(tenant, cp_shared_a, transaction_type="stamp_earned", amount=1)
        make_transaction(tenant, cp_shared_a, transaction_type="stamp_earned", amount=1)
        make_transaction(tenant, cp_fresh_a, transaction_type="stamp_earned", amount=1)
        make_transaction(tenant, cp_shared_b, transaction_type="stamp_earned", amount=1)

        from apps.analytics.advanced_api import get_visit_metrics

        request = _owner_request(tenant)
        scoped = get_visit_metrics(request, days=30, program_id=str(card_a.id))

        self.assertEqual(scoped["program_id"], str(card_a.id))
        self.assertEqual(scoped["total_visits"], 3)
        self.assertEqual(scoped["unique_customers"], 2)
        self.assertEqual(scoped["new_visitors"], 1)
        self.assertEqual(scoped["recurring_visitors"], 1)
        # Per-program customer base: 3 enrolled in card A, 2 visited →
        # 1 non-returning (a tenant-wide base would have counted card B too).
        self.assertEqual(scoped["non_returning"], 1)

    def test_visits_without_program_include_all_transactions(self):
        tenant = make_tenant()
        card_a = make_card(tenant)
        card_b = make_card(tenant)

        customer = make_customer(tenant, email="all@test.com")
        cp_a = make_customer_pass(customer, card_a)
        cp_b = make_customer_pass(customer, card_b)

        make_transaction(tenant, cp_a, transaction_type="stamp_earned", amount=1)
        make_transaction(tenant, cp_b, transaction_type="coupon_redeemed", amount=1)

        from apps.analytics.advanced_api import get_visit_metrics

        result = get_visit_metrics(_owner_request(tenant), days=30)

        self.assertEqual(result["program_id"], "")
        self.assertEqual(result["total_visits"], 2)
        self.assertEqual(result["unique_customers"], 1)


class VisitMetricsHardeningTest(TestCase):
    """Audit LOW-2 + the E2E program-filter contract."""

    def setUp(self):
        cache.clear()

    def test_unregistered_visits_counted_and_never_counted_as_customers(self):
        tenant = make_tenant()
        card = make_card(tenant)
        customer = make_customer(tenant, email="reg@test.com")
        cp = make_customer_pass(customer, card)
        make_transaction(tenant, cp, transaction_type="stamp_earned", amount=1)
        # Two visits with no registered customer behind them.
        make_transaction(tenant, None, transaction_type="gift_redeemed", amount=1)
        make_transaction(tenant, None, transaction_type="gift_redeemed", amount=1)

        from apps.analytics.advanced_api import get_visit_metrics

        result = get_visit_metrics(_owner_request(tenant), days=30)

        self.assertEqual(result["total_visits"], 3)
        self.assertEqual(result["unregistered_visits"], 2)
        # The NULL group must not count as one extra "customer"...
        self.assertEqual(result["unique_customers"], 1)
        # ...nor as a recurring visitor.
        self.assertEqual(result["recurring_visitors"], 0)
        self.assertEqual(result["retention_rate"], 0.0)

    def test_non_uuid_program_id_returns_empty_metrics_and_echoes_id(self):
        tenant = make_tenant()
        user = make_user(tenant=tenant, role=UserRole.OWNER)
        plan = make_plan(features=["advanced_analytics", "data_export"])
        make_subscription(tenant, plan=plan)
        card = make_card(tenant)
        customer = make_customer(tenant, email="e2e-visits@test.com")
        cp = make_customer_pass(customer, card)
        make_transaction(tenant, cp, transaction_type="stamp_earned", amount=1)

        response = self.client.get(
            "/api/v1/analytics/visits/?days=30&program_id=not-a-uuid",
            HTTP_AUTHORIZATION=_get_auth_header(user),
        )

        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["program_id"], "not-a-uuid")
        self.assertEqual(data["total_visits"], 0)
        self.assertEqual(data["unique_customers"], 0)
        self.assertEqual(data["new_visitors"], 0)
        self.assertEqual(data["recurring_visitors"], 0)
        self.assertEqual(data["unregistered_visits"], 0)
        self.assertEqual(data["retention_rate"], 0.0)

    def test_unknown_but_valid_program_id_returns_empty_metrics(self):
        tenant = make_tenant()
        card = make_card(tenant)
        customer = make_customer(tenant, email="e2e-unknown@test.com")
        cp = make_customer_pass(customer, card)
        make_transaction(tenant, cp, transaction_type="stamp_earned", amount=1)

        from apps.analytics.advanced_api import get_visit_metrics

        result = get_visit_metrics(_owner_request(tenant), days=30, program_id="00000000-0000-0000-0000-000000000000")

        self.assertEqual(result["total_visits"], 0)
        self.assertEqual(result["unique_customers"], 0)
        self.assertEqual(result["unregistered_visits"], 0)


class NotifyTopBuyersDispatchTest(TestCase):
    """Audit MEDIUM-6: the endpoint must really dispatch, not only store rows.

    The push dispatcher is the outbound boundary (APNs/FCM) and is stubbed
    here; everything up to it — row creation, per-customer dispatch wiring,
    truthful counts — runs for real.
    """

    def setUp(self):
        cache.clear()

    def _top_tenant(self, email="top@test.com"):
        tenant = make_tenant()
        card = make_card(tenant)
        customer = make_customer(tenant, email=email)
        cp = make_customer_pass(customer, card)
        make_transaction(tenant, cp, transaction_type="stamp_earned", amount=100)
        return tenant, customer

    def test_top_buyer_notification_dispatches_push_per_customer(self):
        from apps.analytics.advanced_api import notify_top_buyers
        from apps.notifications.models import Notification, NotificationType
        from apps.notifications.push import dispatcher

        tenant, customer = self._top_tenant()
        dispatched = []

        def fake_dispatch_push(notification):
            dispatched.append(notification.id)
            return 1

        with mock.patch.object(dispatcher, "dispatch_push", fake_dispatch_push):
            result = notify_top_buyers(_owner_request(tenant))

        self.assertTrue(result["success"])
        self.assertEqual(result["count"], 1)
        self.assertEqual(len(dispatched), 1)

        notification = Notification.objects.get(tenant=tenant, customer=customer)
        self.assertEqual(notification.notification_type, NotificationType.SPECIAL_OFFER)
        self.assertTrue(notification.is_sent)
        self.assertIsNotNone(notification.sent_at)

    def test_count_reports_actual_dispatch_not_rows_created(self):
        from apps.analytics.advanced_api import notify_top_buyers
        from apps.notifications.models import Notification
        from apps.notifications.push import dispatcher

        tenant, customer = self._top_tenant(email="undeliverable@test.com")

        # The customer's device push reaches nobody: the row exists, but the
        # endpoint must not claim a delivery.
        with mock.patch.object(dispatcher, "dispatch_push", lambda notification: 0):
            result = notify_top_buyers(_owner_request(tenant))

        self.assertEqual(result["count"], 0)
        self.assertEqual(Notification.objects.filter(tenant=tenant, customer=customer).count(), 1)
