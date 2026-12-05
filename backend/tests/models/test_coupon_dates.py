"""
Loyallia Coupon Date Rules Unit Tests
Date validation for coupon programs (gap §12 "Date validation"): end >= start,
no new/changed date in the past, unchanged stored dates keep passing so
already-running or expired coupons stay editable.
"""

from django.test import TestCase

from apps.cards.models import CardType
from tests.factories import make_card, make_tenant


class CouponDateRulesTest(TestCase):
    """validate_coupon_config date rules."""

    def test_same_day_range_is_valid(self):
        """The gap rule is end >= start — same-day coupons are allowed."""
        t = make_tenant()
        card = make_card(t, card_type=CardType.COUPON)
        card.metadata = {
            **card.metadata,
            "coupon_start_date": "2999-01-01",
            "coupon_end_date": "2999-01-01",
        }
        card.validate_coupon_config()  # Should not raise

    def test_end_before_start_is_rejected(self):
        t = make_tenant()
        card = make_card(t, card_type=CardType.COUPON)
        card.metadata = {
            **card.metadata,
            "coupon_start_date": "2999-02-01",
            "coupon_end_date": "2999-01-01",
        }
        with self.assertRaisesRegex(ValueError, "on or after"):
            card.validate_coupon_config()

    def test_new_past_start_date_is_rejected(self):
        t = make_tenant()
        card = make_card(t, card_type=CardType.COUPON)
        card.metadata = {**card.metadata, "coupon_start_date": "2000-01-01"}
        with self.assertRaisesRegex(ValueError, "coupon_start_date cannot be in the past"):
            card.validate_coupon_config()

    def test_new_past_end_date_is_rejected(self):
        t = make_tenant()
        card = make_card(t, card_type=CardType.COUPON)
        card.metadata = {**card.metadata, "coupon_end_date": "2000-01-01"}
        with self.assertRaisesRegex(ValueError, "coupon_end_date cannot be in the past"):
            card.validate_coupon_config()

    def test_future_dates_pass(self):
        t = make_tenant()
        card = make_card(t, card_type=CardType.COUPON)
        card.metadata = {
            **card.metadata,
            "coupon_start_date": "2999-01-01",
            "coupon_end_date": "2999-01-02",
        }
        card.validate_coupon_config()  # Should not raise

    def test_unchanged_past_dates_pass(self):
        """Editing an already-running/expired coupon must keep working: dates
        that match the stored row are never re-checked against today."""
        t = make_tenant()
        # make_card writes the past-dated metadata to the DB (validation is
        # bypassed there on purpose), so these values count as stored/unchanged.
        card = make_card(
            t,
            card_type=CardType.COUPON,
            metadata={"coupon_start_date": "2020-01-01", "coupon_end_date": "2020-02-01"},
        )
        card.validate_coupon_config()  # Should not raise

    def test_changed_date_moved_to_past_is_rejected(self):
        t = make_tenant()
        card = make_card(t, card_type=CardType.COUPON, metadata={"coupon_end_date": "2999-01-01"})
        card.metadata = {**card.metadata, "coupon_end_date": "2000-01-01"}
        with self.assertRaisesRegex(ValueError, "coupon_end_date cannot be in the past"):
            card.validate_coupon_config()

    def test_invalid_date_format_is_rejected(self):
        t = make_tenant()
        card = make_card(t, card_type=CardType.COUPON)
        card.metadata = {**card.metadata, "coupon_end_date": "not-a-date"}
        with self.assertRaisesRegex(ValueError, "coupon_end_date must be a valid YYYY-MM-DD date"):
            card.validate_coupon_config()
