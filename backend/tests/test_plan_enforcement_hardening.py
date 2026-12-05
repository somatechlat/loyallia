"""
Plan enforcement hardening regression tests (audit MEDIUM-2, MEDIUM-3).

MEDIUM-2 (TOCTOU): check_plan_limit() released its Subscription row lock
before the caller created the resource, so two concurrent requests could both
pass the check and both create beyond the plan limit. plan_limit_guard() now
holds the row lock across check + write, and @enforce_limit runs the view
inside the guard.

MEDIUM-3 (limit divergence): get_tenant_limits() reported raw plan-row values
(e.g. 999999 for the auto-created 'trial' plan) while enforcement resolved
Subscription.get_limit() (TRIAL_LIMITS for trials). Both now go through
get_limit(), and get_limit() raises on unknown resources instead of silently
returning 0 ("unknown resource" is not "not allowed").
"""

import json
import threading
import uuid

from django.db import connections
from django.test import Client, RequestFactory, TestCase
from ninja.errors import HttpError

from apps.authentication.models import UserRole
from apps.billing.models import Subscription, SubscriptionStatus
from apps.customers.models import Customer
from common.plan_enforcement import (
    check_plan_limit,
    enforce_limit,
    get_tenant_limits,
    plan_limit_guard,
)
from tests.factories import (
    make_customer,
    make_plan,
    make_subscription,
    make_tenant,
    make_user,
)
from tests.test_api import _get_auth_header
from tests.test_concurrency import ConcurrencyTestCase

THREAD_TIMEOUT = 10
BLOCK_PROBE_SECONDS = 0.5


class PlanLimitGuardLockScopeTest(ConcurrencyTestCase):
    """The guard holds the Subscription row lock across its whole block."""

    def test_guard_serializes_check_and_create(self):
        """A write-check issued while another request holds the guard must
        block, then observe that request's row and deny with 403. Before the
        guard, the check ran without any held lock and would have passed."""
        plan = make_plan(max_customers=1)
        tenant = make_tenant()
        make_subscription(tenant, plan=plan)

        holder_inside = threading.Event()
        release_holder = threading.Event()
        checker_result = {}

        def holder():
            try:
                with plan_limit_guard(tenant, "customers"):
                    make_customer(tenant, email="guard-holder@test.com")
                    holder_inside.set()
                    release_holder.wait(timeout=THREAD_TIMEOUT)
            finally:
                connections.close_all()

        def checker():
            try:
                try:
                    check_plan_limit(tenant, "customers", write=True)
                    checker_result["status"] = "passed"
                except HttpError as exc:
                    checker_result["status"] = exc.status_code
            finally:
                connections.close_all()

        holder_thread = threading.Thread(target=holder)
        holder_thread.start()
        try:
            self.assertTrue(holder_inside.wait(timeout=THREAD_TIMEOUT))

            checker_thread = threading.Thread(target=checker)
            checker_thread.start()
            checker_thread.join(timeout=BLOCK_PROBE_SECONDS)
            self.assertTrue(
                checker_thread.is_alive(),
                "check_plan_limit must block while plan_limit_guard holds the lock",
            )
        finally:
            release_holder.set()

        holder_thread.join(timeout=THREAD_TIMEOUT)
        checker_thread.join(timeout=THREAD_TIMEOUT)
        self.assertEqual(checker_result.get("status"), 403)


class PlanLimitGuardApiRaceTest(ConcurrencyTestCase):
    """Concurrent creates through the real endpoint cannot exceed the limit."""

    def test_concurrent_customer_creates_exactly_one_succeeds(self):
        plan = make_plan(max_customers=1)
        tenant = make_tenant()
        make_subscription(tenant, plan=plan)
        owner = make_user(tenant=tenant, role=UserRole.OWNER)
        header = _get_auth_header(owner)

        barrier = threading.Barrier(2)
        statuses: list[int] = []
        errors: list[Exception] = []

        def create_customer(index: int):
            try:
                barrier.wait(timeout=THREAD_TIMEOUT)
                response = Client().post(
                    "/api/v1/customers/",
                    data=json.dumps(
                        {
                            "first_name": "Race",
                            "last_name": f"Tester{index}",
                            "email": f"race-{index}-{uuid.uuid4().hex[:8]}@test.com",
                            "phone": "+593991234567",
                        }
                    ),
                    content_type="application/json",
                    HTTP_AUTHORIZATION=header,
                )
                statuses.append(response.status_code)
            except Exception as exc:
                errors.append(exc)
            finally:
                connections.close_all()

        threads = [threading.Thread(target=create_customer, args=(i,)) for i in range(2)]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join(timeout=THREAD_TIMEOUT)

        self.assertEqual(errors, [])
        self.assertEqual(statuses.count(403), 1, f"exactly one request must be denied, got {statuses}")
        self.assertEqual(
            len([s for s in statuses if s in (200, 201)]), 1, f"exactly one create must pass, got {statuses}"
        )
        self.assertEqual(Customer.objects.filter(tenant=tenant).count(), 1)


class EnforceLimitViewRaceTest(ConcurrencyTestCase):
    """@enforce_limit runs the view inside the guard (check + write atomic)."""

    def test_decorated_view_creates_at_most_the_limit(self):
        plan = make_plan(max_customers=1)
        tenant = make_tenant()
        make_subscription(tenant, plan=plan)

        @enforce_limit("customers")
        def view(request):
            make_customer(tenant, email=f"guarded-view-{uuid.uuid4().hex[:8]}@test.com")
            return "ok"

        barrier = threading.Barrier(2)
        outcomes: list[str] = []
        errors: list[Exception] = []

        def invoke():
            try:
                barrier.wait(timeout=THREAD_TIMEOUT)
                request = RequestFactory().get("/")
                request.tenant = tenant
                result = view(request)
                outcomes.append("ok" if result == "ok" else f"status:{getattr(result, 'status_code', '?')}")
            except Exception as exc:
                errors.append(exc)
            finally:
                connections.close_all()

        threads = [threading.Thread(target=invoke) for _ in range(2)]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join(timeout=THREAD_TIMEOUT)

        self.assertEqual(errors, [])
        self.assertEqual(outcomes.count("ok"), 1, f"exactly one call must pass, got {outcomes}")
        self.assertEqual(outcomes.count("status:403"), 1, f"exactly one call must be denied, got {outcomes}")
        self.assertEqual(Customer.objects.filter(tenant=tenant).count(), 1)


class TenantLimitsConsistencyTest(TestCase):
    """get_tenant_limits() and Subscription.get_limit() never diverge (MEDIUM-3)."""

    def test_trial_with_linked_plan_row_reports_trial_limits(self):
        """The test factory auto-creates a 'trial' plan row with 999999
        columns. A TRIALING subscription linked to it must report
        TRIAL_LIMITS (500 customers), matching what enforcement uses — the
        old get_tenant_limits() returned the raw 999999 row values."""
        tenant = make_tenant()
        subscription = make_subscription(tenant, status=SubscriptionStatus.TRIALING)

        limits = get_tenant_limits(tenant)

        self.assertEqual(limits["customers"], 500)
        self.assertEqual(limits["customers"], subscription.get_limit("customers"))
        self.assertNotEqual(limits["customers"], 999999)

    def test_paid_plan_limits_match_get_limit_for_every_resource(self):
        plan = make_plan(max_customers=7, max_programs=3, max_users=2)
        tenant = make_tenant()
        subscription = make_subscription(tenant, plan=plan)

        limits = get_tenant_limits(tenant)

        self.assertEqual(limits["customers"], 7)
        self.assertEqual(limits["programs"], 3)
        self.assertEqual(limits["users"], 2)
        for resource, value in limits.items():
            self.assertEqual(value, subscription.get_limit(resource), f"divergence for {resource}")

    def test_get_limit_unknown_resource_raises_on_paid_plan(self):
        plan = make_plan()
        tenant = make_tenant()
        subscription = make_subscription(tenant, plan=plan)

        with self.assertRaises(ValueError):
            subscription.get_limit("nonexistent_resource")

    def test_get_limit_unknown_resource_raises_on_trial(self):
        tenant = make_tenant()
        subscription = make_subscription(
            tenant,
            status=SubscriptionStatus.TRIALING,
        )

        with self.assertRaises(ValueError):
            subscription.get_limit("nonexistent_resource")

    def test_get_limit_no_plan_still_returns_zero(self):
        tenant = make_tenant()
        subscription = Subscription.objects.create(tenant=tenant)
        self.assertEqual(subscription.get_limit("customers"), 0)
