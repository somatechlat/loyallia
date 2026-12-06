"""
EPIC 1 — Rewards accrual on live transactions.

Every real transaction-creation path accrues per card configuration using the
documented formulas (CBK-02/03/04):

 - points/cashback earn = amount * cashback_percentage / 100
   * happy_hour_multiplier * tier_multiplier (rounded half up at the cent)
 - happy hours are evaluated on the transaction timestamp in the tenant's
   business wall clock (start inclusive, end exclusive; weekdays follow
   JavaScript's Date.getDay(): 0 = Sunday)
 - the tier ladder resolves to the highest rung whose accumulated-spend
   threshold is met by (total_spent + current amount), matching the
   "300/500" progress shown on the pass
 - reward unlocks (stamp reward ready, tier upgrade) reuse the notification
   plumbing (apps.notifications.service.NotificationService)

Transaction-creation paths covered:
 - RedemptionGateway.process          (scanner v1/v2 + remote-issue API)
 - apps.transactions.api.transact     (v1 scanner endpoint)
 - TransactionService.scan_qr         (QR scan entry)
 - TransactionService.remote_issue    (bulk stamp entry / remote rewards)
 - CustomerPass.process_transaction   (wallet + automation remote_reward)
"""

from datetime import UTC, datetime
from decimal import Decimal

from django.test import TestCase
from django.utils import timezone

from apps.cards.models import Card
from apps.customers.models import Customer, CustomerPass
from apps.customers.services.pass_transactions import process_pass_transaction
from apps.notifications.models import Notification, NotificationType
from apps.redemption.accrual import (
    ACCRUAL_FORMULA,
    compute_cashback_earned,
    resolve_happy_hour_multiplier,
    resolve_tier_multiplier,
    scan_wall_time,
)
from apps.redemption.command import RedemptionCommand
from apps.redemption.context import RedemptionContext
from apps.redemption.gateway import RedemptionGateway
from apps.redemption.strategies.registry import get_strategy
from apps.tenants.models import Tenant
from apps.transactions.models import Transaction, TransactionType

# Tuesday 2026-12-08 (JavaScript weekday 2), 14:00-17:00 wall clock, double points.
TUESDAY_2X = [{"days": [2], "start": "14:00", "end": "17:00", "multiplier": 2, "label": "Martes 2x"}]
# 15:00 in America/Guayaquil (UTC-5) is 20:00 UTC — the tenant wall clock hour.
TUESDAY_1500_LOCAL = datetime(2026, 12, 8, 20, 0, tzinfo=UTC)

TIER_LADDER = [
    {"name": "Bronce", "threshold": 0, "multiplier": 1, "benefits": "Beneficio base"},
    {"name": "Plata", "threshold": 500, "multiplier": 1.5, "benefits": "Envío gratis"},
    {"name": "Oro", "threshold": 1000, "multiplier": 2, "benefits": "Café gratis"},
    {"name": "Platino", "threshold": 2000, "multiplier": 3, "benefits": "Soporte VIP"},
]


class AccrualBaseTestCase(TestCase):
    """Real tenant, customer, card and pass — no mocks."""

    def setUp(self):
        self.tenant = Tenant.objects.create(
            name="Cafe Test",
            email="cafe@test.com",
            phone="0999999999",
            timezone="America/Guayaquil",
        )
        self.customer = Customer.objects.create(
            tenant=self.tenant,
            first_name="Ana",
            last_name="Diaz",
            email="ana@test.com",
        )

    def make_cashback_pass(self, *, percentage=10, happy_hours=None, tiers=None, total_spent=None, extra_metadata=None):
        metadata = {
            "cashback_percentage": percentage,
            "minimum_purchase": 0,
            "credit_expiry_days": 365,
        }
        if happy_hours is not None:
            metadata["happy_hours"] = happy_hours
        if tiers is not None:
            metadata["cashback_tiers"] = tiers
        if extra_metadata:
            metadata.update(extra_metadata)
        card = Card.objects.create(
            tenant=self.tenant,
            card_type="cashback",
            name="Cashback Test",
            is_active=True,
            is_published=True,
            metadata=metadata,
        )
        if total_spent is not None:
            Customer.objects.filter(pk=self.customer.pk).update(total_spent=total_spent)
            self.customer.refresh_from_db()
        return CustomerPass.objects.create(customer=self.customer, card=card, is_active=True)

    def make_stamp_pass(self, *, stamps_required=5):
        card = Card.objects.create(
            tenant=self.tenant,
            card_type="stamp",
            name="Sellos Test",
            is_active=True,
            is_published=True,
            metadata={"stamps_required": stamps_required, "reward_description": "Café gratis"},
        )
        return CustomerPass.objects.create(customer=self.customer, card=card, is_active=True)

    def run_strategy(self, customer_pass, intent, *, amount=Decimal("0"), quantity=1, scanned_at=None):
        """Execute the registry strategy directly with a pinned scan time."""
        context = RedemptionContext(
            tenant=self.tenant,
            customer_pass=customer_pass,
            card=customer_pass.card,
            amount=amount,
            quantity=quantity,
            staff_id=None,
            location_id=None,
            scanned_at=scanned_at or timezone.now(),
            intent=intent,
        )
        return get_strategy(customer_pass.card.card_type, intent).execute(context)

    def run_gateway(
        self,
        customer_pass,
        *,
        intent="auto",
        amount=Decimal("0"),
        quantity=1,
        scanned_at=None,
        idempotency_key="",
    ):
        command_kwargs = {}
        if scanned_at is not None:
            command_kwargs["scanned_at"] = scanned_at
        command = RedemptionCommand(
            tenant_id=str(self.tenant.id),
            qr_code=customer_pass.qr_code,
            intent=intent,
            amount=amount,
            quantity=quantity,
            idempotency_key=idempotency_key,
            **command_kwargs,
        )
        return RedemptionGateway().process(command, self.tenant)

    @staticmethod
    def only_txn(customer_pass) -> Transaction:
        return Transaction.objects.get(customer_pass=customer_pass)


class AccrualMathTest(AccrualBaseTestCase):
    """Unit tests for the documented accrual formulas."""

    def test_happy_hour_window_boundaries(self):
        """Window start is inclusive, end is exclusive (mirrors cashback-rewards.ts)."""
        tuesday_1400 = datetime(2026, 12, 8, 14, 0)
        tuesday_1659 = datetime(2026, 12, 8, 16, 59)
        tuesday_1700 = datetime(2026, 12, 8, 17, 0)
        tuesday_1359 = datetime(2026, 12, 8, 13, 59)

        self.assertEqual(resolve_happy_hour_multiplier(TUESDAY_2X, tuesday_1400), Decimal("2"))
        self.assertEqual(resolve_happy_hour_multiplier(TUESDAY_2X, tuesday_1659), Decimal("2"))
        self.assertEqual(resolve_happy_hour_multiplier(TUESDAY_2X, tuesday_1700), Decimal("1"))
        self.assertEqual(resolve_happy_hour_multiplier(TUESDAY_2X, tuesday_1359), Decimal("1"))

    def test_weekdays_use_javascript_convention(self):
        """``days`` is Date.getDay(): 0 = Sunday .. 6 = Saturday, NOT Python's weekday()."""
        sunday_window = [{"days": [0], "start": "10:00", "end": "12:00", "multiplier": 3}]
        sunday_1100 = datetime(2026, 12, 6, 11, 0)  # Sunday
        monday_1100 = datetime(2026, 12, 7, 11, 0)  # Monday

        self.assertEqual(resolve_happy_hour_multiplier(sunday_window, sunday_1100), Decimal("3"))
        self.assertEqual(resolve_happy_hour_multiplier(sunday_window, monday_1100), Decimal("1"))

    def test_malformed_windows_are_ignored(self):
        """Config is validated at save time; runtime resolution just skips bad rows."""
        windows = [
            {"days": [2], "start": "25:00", "end": "26:00", "multiplier": 5},
            {"days": [], "start": "14:00", "end": "17:00", "multiplier": 5},
            {"days": [2], "start": "14:00", "end": "13:00", "multiplier": 5},
            "not-a-window",
        ]
        self.assertEqual(resolve_happy_hour_multiplier(windows, datetime(2026, 12, 8, 15, 0)), Decimal("1"))
        self.assertEqual(resolve_happy_hour_multiplier([], datetime(2026, 12, 8, 15, 0)), Decimal("1"))

    def test_scan_wall_time_uses_tenant_timezone(self):
        """Happy hours are a point-of-sale concept: evaluated on the business clock."""
        local = scan_wall_time(TUESDAY_1500_LOCAL, "America/Guayaquil")
        self.assertEqual((local.hour, local.minute), (15, 0))
        self.assertEqual(local.weekday(), 1)  # Tuesday

        utc_clock = scan_wall_time(TUESDAY_1500_LOCAL, "UTC")
        self.assertEqual((utc_clock.hour, utc_clock.minute), (20, 0))

    def test_scan_wall_time_unknown_zone_falls_back_to_utc(self):
        local = scan_wall_time(TUESDAY_1500_LOCAL, "Not/AZone")
        self.assertEqual((local.hour, local.minute), (20, 0))

    def test_tier_resolution_matches_pass_display(self):
        """Highest rung whose threshold <= accumulated spend ("300/500" display)."""
        self.assertEqual(resolve_tier_multiplier(TIER_LADDER, Decimal("0")), (Decimal("1"), "Bronce"))
        self.assertEqual(resolve_tier_multiplier(TIER_LADDER, Decimal("499.99")), (Decimal("1"), "Bronce"))
        self.assertEqual(resolve_tier_multiplier(TIER_LADDER, Decimal("500")), (Decimal("1.5"), "Plata"))
        self.assertEqual(resolve_tier_multiplier(TIER_LADDER, Decimal("1500")), (Decimal("2"), "Oro"))
        self.assertEqual(resolve_tier_multiplier(TIER_LADDER, Decimal("99999")), (Decimal("3"), "Platino"))

    def test_tier_resolution_without_ladder_or_below_first_rung(self):
        self.assertEqual(resolve_tier_multiplier([], Decimal("5000")), (Decimal("1"), None))
        ladder = [{"name": "Oro", "threshold": 100, "multiplier": 2}]
        self.assertEqual(resolve_tier_multiplier(ladder, Decimal("99")), (Decimal("1"), None))
        self.assertEqual(resolve_tier_multiplier(ladder, Decimal("100")), (Decimal("2"), "Oro"))

    def test_earned_formula_and_rounding(self):
        """earned = amount * pct / 100 * happy * tier, rounded half up at the cent."""
        d = Decimal
        self.assertEqual(compute_cashback_earned(d("100"), d("10"), d("1"), d("1")), d("10.00"))
        self.assertEqual(compute_cashback_earned(d("100"), d("10"), d("2"), d("1")), d("20.00"))
        self.assertEqual(compute_cashback_earned(d("100"), d("10"), d("1"), d("1.5")), d("15.00"))
        self.assertEqual(compute_cashback_earned(d("100"), d("10"), d("2"), d("1.5")), d("30.00"))
        # 33.33 * 10% * 1.5 = 4.9995 -> 5.00 (half up)
        self.assertEqual(compute_cashback_earned(d("33.33"), d("10"), d("1.5"), d("1")), d("5.00"))
        # 1 * 0.5% = 0.005 -> 0.01 (half up)
        self.assertEqual(compute_cashback_earned(d("1"), d("0.5"), d("1"), d("1")), d("0.01"))


class CashbackAccrualTest(AccrualBaseTestCase):
    """Accrual through the redemption strategy with audit trail."""

    def test_happy_hour_multiplier_applies_at_accrual(self):
        """Tuesday 15:00 in the tenant timezone doubles the credit earned."""
        customer_pass = self.make_cashback_pass(happy_hours=TUESDAY_2X)

        result = self.run_strategy(customer_pass, "earn", amount=Decimal("100"), scanned_at=TUESDAY_1500_LOCAL)

        self.assertTrue(result.success)
        customer_pass.refresh_from_db()
        self.assertEqual(customer_pass.cashback_balance, Decimal("20.00"))

        txn = self.only_txn(customer_pass)
        self.assertEqual(txn.transaction_type, TransactionType.CASHBACK_EARNED)
        self.assertEqual(txn.amount, Decimal("20.00"))
        self.assertEqual(
            txn.transaction_data["accrual"],
            {
                "formula": ACCRUAL_FORMULA,
                "amount": "100.00",
                "cashback_percentage": "10",
                "base_credit": "10.00",
                "happy_hour_multiplier": "2",
                "tier_multiplier": "1",
                "tier_name": None,
                "earned": "20.00",
            },
        )

    def test_happy_hour_uses_tenant_wall_clock(self):
        """Same instant, tenant on UTC: 20:00 is outside the 14-17 window."""
        customer_pass = self.make_cashback_pass(happy_hours=TUESDAY_2X)
        Tenant.objects.filter(pk=self.tenant.pk).update(timezone="UTC")
        self.tenant.refresh_from_db()

        self.run_strategy(customer_pass, "earn", amount=Decimal("100"), scanned_at=TUESDAY_1500_LOCAL)

        customer_pass.refresh_from_db()
        self.assertEqual(customer_pass.cashback_balance, Decimal("10.00"))
        self.assertEqual(self.only_txn(customer_pass).transaction_data["accrual"]["happy_hour_multiplier"], "1")

    def test_no_matching_window_earns_base_credit(self):
        customer_pass = self.make_cashback_pass(happy_hours=TUESDAY_2X)

        self.run_strategy(
            customer_pass,
            "earn",
            amount=Decimal("100"),
            scanned_at=datetime(2026, 12, 9, 20, 0, tzinfo=UTC),  # Wednesday
        )

        customer_pass.refresh_from_db()
        self.assertEqual(customer_pass.cashback_balance, Decimal("10.00"))

    def test_tier_multiplier_applies_on_crossing_purchase(self):
        """The purchase that crosses a threshold earns the new tier's multiplier."""
        customer_pass = self.make_cashback_pass(tiers=TIER_LADDER, total_spent=Decimal("400"))

        result = self.run_strategy(customer_pass, "earn", amount=Decimal("200"))

        self.assertTrue(result.success)
        customer_pass.refresh_from_db()
        # base 20.00 * Plata 1.5 = 30.00
        self.assertEqual(customer_pass.cashback_balance, Decimal("30.00"))
        txn = self.only_txn(customer_pass)
        self.assertEqual(
            txn.transaction_data["accrual"],
            {
                "formula": ACCRUAL_FORMULA,
                "amount": "200.00",
                "cashback_percentage": "10",
                "base_credit": "20.00",
                "happy_hour_multiplier": "1",
                "tier_multiplier": "1.5",
                "tier_name": "Plata",
                "earned": "30.00",
            },
        )
        # Post-transaction spend drives the "300/500" display.
        self.customer.refresh_from_db()
        self.assertEqual(self.customer.total_spent, Decimal("600"))

    def test_purchase_below_first_rung_keeps_base_multiplier(self):
        customer_pass = self.make_cashback_pass(tiers=TIER_LADDER, total_spent=Decimal("100"))

        self.run_strategy(customer_pass, "earn", amount=Decimal("50"))

        customer_pass.refresh_from_db()
        self.assertEqual(customer_pass.cashback_balance, Decimal("5.00"))
        record = self.only_txn(customer_pass).transaction_data["accrual"]
        self.assertEqual(record["tier_multiplier"], "1")
        self.assertEqual(record["tier_name"], "Bronce")

    def test_happy_hour_and_tier_multipliers_compound(self):
        """Promotions stack: base * happy_hour_multiplier * tier_multiplier."""
        customer_pass = self.make_cashback_pass(happy_hours=TUESDAY_2X, tiers=TIER_LADDER, total_spent=Decimal("500"))

        self.run_strategy(customer_pass, "earn", amount=Decimal("100"), scanned_at=TUESDAY_1500_LOCAL)

        customer_pass.refresh_from_db()
        # base 10.00 * happy 2 * Plata 1.5 = 30.00
        self.assertEqual(customer_pass.cashback_balance, Decimal("30.00"))
        record = self.only_txn(customer_pass).transaction_data["accrual"]
        self.assertEqual(record["happy_hour_multiplier"], "2")
        self.assertEqual(record["tier_multiplier"], "1.5")
        self.assertEqual(record["earned"], "30.00")

    def test_total_visits_and_total_spent_increment_on_accrual(self):
        customer_pass = self.make_cashback_pass()

        self.run_strategy(customer_pass, "earn", amount=Decimal("80"))

        self.customer.refresh_from_db()
        self.assertEqual(self.customer.total_visits, 1)
        self.assertEqual(self.customer.total_spent, Decimal("80"))


class RewardUnlockNotificationTest(AccrualBaseTestCase):
    """Reward unlocks reuse the notification plumbing (email/push)."""

    def test_stamp_reward_unlock_notifies_once(self):
        customer_pass = self.make_stamp_pass(stamps_required=5)

        with self.captureOnCommitCallbacks(execute=True):
            self.run_strategy(customer_pass, "earn", quantity=4, amount=Decimal("40"))
        self.assertEqual(
            Notification.objects.filter(tenant=self.tenant, notification_type=NotificationType.REWARD_READY).count(),
            0,
        )

        with self.captureOnCommitCallbacks(execute=True):
            self.run_strategy(customer_pass, "earn", quantity=1, amount=Decimal("10"))

        customer_pass.refresh_from_db()
        self.assertEqual(customer_pass.lifecycle_state, CustomerPass.LifecycleState.REWARD_READY)
        self.assertEqual(
            Notification.objects.filter(tenant=self.tenant, notification_type=NotificationType.REWARD_READY).count(),
            1,
        )

    def test_tier_upgrade_notifies_via_reward_plumbing(self):
        customer_pass = self.make_cashback_pass(tiers=TIER_LADDER, total_spent=Decimal("480"))

        with self.captureOnCommitCallbacks(execute=True):
            self.run_strategy(customer_pass, "earn", amount=Decimal("100"))

        notifications = Notification.objects.filter(
            tenant=self.tenant, notification_type=NotificationType.REWARD_EARNED
        )
        self.assertEqual(notifications.count(), 1)
        self.assertEqual(notifications.first().notification_data["reward_type"], "tier_upgrade")

    def test_no_unlock_no_notification(self):
        customer_pass = self.make_cashback_pass(tiers=TIER_LADDER, total_spent=Decimal("100"))

        with self.captureOnCommitCallbacks(execute=True):
            self.run_strategy(customer_pass, "earn", amount=Decimal("50"))

        self.assertEqual(Notification.objects.filter(tenant=self.tenant).count(), 0)

    def test_wallet_and_automation_path_also_notifies(self):
        """process_pass_transaction bypasses gateway side effects; unlocks must still fire."""
        customer_pass = self.make_stamp_pass(stamps_required=5)

        with self.captureOnCommitCallbacks(execute=True):
            customer_pass.process_transaction("remote_reward", Decimal("0"), 5)

        self.assertEqual(
            Notification.objects.filter(tenant=self.tenant, notification_type=NotificationType.REWARD_READY).count(),
            1,
        )


class AccrualTransactionPathTest(AccrualBaseTestCase):
    """Every real transaction-creation path accrues per card config."""

    def test_scanner_v1_api_path_accrues_multipliers(self):
        """The scanner API (v1 -> v2 -> gateway) accrues with the tier multiplier.

        Happy-hour multipliers are exercised with a pinned scan time at the
        strategy/gateway level; the API scans "now" so only the deterministic
        tier factor is configured here.
        """
        from apps.transactions.api import ScanTransactIn, transact
        from tests.factories import make_staff

        customer_pass = self.make_cashback_pass(tiers=TIER_LADDER, total_spent=Decimal("400"))

        request = type("Req", (), {})()
        request.tenant = self.tenant
        request.user = make_staff(self.tenant)
        request.META = {"REMOTE_ADDR": "127.0.0.1"}

        result = transact(  # type: ignore[reportArgumentType]
            request,
            ScanTransactIn(qr_code=customer_pass.qr_code, amount=200.0, quantity=1),
        )

        self.assertTrue(result["success"])
        customer_pass.refresh_from_db()
        # base 20.00 * Plata 1.5 = 30.00
        self.assertEqual(customer_pass.cashback_balance, Decimal("30.00"))
        record = self.only_txn(customer_pass).transaction_data["accrual"]
        self.assertEqual(record["tier_name"], "Plata")
        self.assertEqual(record["happy_hour_multiplier"], "1")

    def test_gateway_path_accrues_with_pinned_scan_time(self):
        customer_pass = self.make_cashback_pass(happy_hours=TUESDAY_2X)

        result = self.run_gateway(customer_pass, amount=Decimal("100"), scanned_at=TUESDAY_1500_LOCAL)

        self.assertTrue(result.success)
        customer_pass.refresh_from_db()
        self.assertEqual(customer_pass.cashback_balance, Decimal("20.00"))

    def test_scan_qr_service_path_accrues(self):
        from apps.transactions.service import TransactionService

        customer_pass = self.make_cashback_pass()

        TransactionService.scan_qr(self.tenant, customer_pass.qr_code, amount=Decimal("200"))

        customer_pass.refresh_from_db()
        self.assertEqual(customer_pass.cashback_balance, Decimal("20.00"))

    def test_remote_issue_bulk_stamps_accrue(self):
        """Remote reward issue is the bulk stamp-entry path (quantity bundles)."""
        from apps.transactions.service import TransactionService

        customer_pass = self.make_stamp_pass(stamps_required=10)

        result = TransactionService.remote_issue(self.tenant, self.customer, customer_pass.card, quantity=3)

        self.assertTrue(result["success"])
        customer_pass.refresh_from_db()
        self.assertEqual(customer_pass.stamp_count, 3)
        self.assertEqual(self.only_txn(customer_pass).quantity, 3)

    def test_wallet_pass_transaction_path_accrues_multipliers(self):
        customer_pass = self.make_cashback_pass(tiers=TIER_LADDER, total_spent=Decimal("400"))

        result = process_pass_transaction(customer_pass, "earn", Decimal("200"))

        self.assertTrue(result["success"])
        customer_pass.refresh_from_db()
        self.assertEqual(customer_pass.cashback_balance, Decimal("30.00"))
        self.assertEqual(self.only_txn(customer_pass).transaction_data["accrual"]["tier_name"], "Plata")
