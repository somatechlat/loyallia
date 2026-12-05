"""Tests for advanced analytics API: real referral metric, Finanzas revenue
segments, and the per-program visit filter (dashboard tasks).

Segment contract (revenue-breakdown):
- ``referrals`` counts real referral_reward transactions.
- ``segment_new`` / ``segment_recurring`` / ``segment_unknown`` are mutually
  exclusive, exclude referral rewards, and together with referral revenue sum
  to ``total_revenue``.
"""

from datetime import timedelta

from django.core.cache import cache
from django.test import RequestFactory, TestCase
from django.utils import timezone

from apps.authentication.models import UserRole
from tests.factories import (
    make_card,
    make_customer,
    make_customer_pass,
    make_tenant,
    make_transaction,
    make_user,
)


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
