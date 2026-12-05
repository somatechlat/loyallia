"""Unit tests for the cashback rewards configuration contract (apps/cards/rewards.py).

Covers CBK-02 (points lifetime), CBK-03 (happy hours) and CBK-04 (cashback
tier ladder). These rules are pure functions, so they run without a database.
"""

from decimal import Decimal

from django.test import SimpleTestCase

from apps.cards.rewards import (
    RewardsConfigError,
    as_decimal,
    build_rewards_payload,
    is_int,
    minutes_to_hhmm,
    parse_hhmm,
    points_lifetime_days,
    validate_happy_hours,
    validate_points_lifetime,
    validate_rewards_config,
    validate_tiers,
)

# --------------------------------------------------------------------------- #
# Primitive coercion helpers
# --------------------------------------------------------------------------- #


class PrimitiveHelpersTest(SimpleTestCase):
    def test_is_int_accepts_integers(self):
        self.assertTrue(is_int(0))
        self.assertTrue(is_int(-3))
        self.assertTrue(is_int(42))

    def test_is_int_rejects_bools_and_non_ints(self):
        self.assertFalse(is_int(True))
        self.assertFalse(is_int(False))
        self.assertFalse(is_int(3.0))
        self.assertFalse(is_int("3"))
        self.assertFalse(is_int(None))

    def test_as_decimal_accepts_numeric_types(self):
        self.assertEqual(as_decimal(3), Decimal("3"))
        self.assertEqual(as_decimal(3.5), Decimal("3.5"))
        self.assertEqual(as_decimal(Decimal("2.25")), Decimal("2.25"))

    def test_as_decimal_rejects_strings_bools_and_garbage(self):
        self.assertIsNone(as_decimal("3.50"))
        self.assertIsNone(as_decimal(True))
        self.assertIsNone(as_decimal(None))
        self.assertIsNone(as_decimal("abc"))
        self.assertIsNone(as_decimal(float("nan")))
        self.assertIsNone(as_decimal(float("inf")))
        self.assertIsNone(as_decimal([1]))

    def test_parse_hhmm_accepts_valid_times(self):
        self.assertEqual(parse_hhmm("00:00"), 0)
        self.assertEqual(parse_hhmm("09:30"), 570)
        self.assertEqual(parse_hhmm("23:59"), 1439)

    def test_parse_hhmm_rejects_malformed_times(self):
        for bad in ("9:30", "09:5", "24:00", "12:60", "1200", "", "ab:cd", "12:30:00", None, 720, " 12:30"):
            self.assertIsNone(parse_hhmm(bad), f"expected {bad!r} to be rejected")

    def test_minutes_to_hhmm_round_trips(self):
        for minutes in (0, 570, 899, 1439):
            self.assertEqual(parse_hhmm(minutes_to_hhmm(minutes)), minutes)


# --------------------------------------------------------------------------- #
# CBK-02 — points lifetime
# --------------------------------------------------------------------------- #


class PointsLifetimeTest(SimpleTestCase):
    def test_absent_keys_are_valid(self):
        validate_points_lifetime({})

    def test_permanent_mode_is_valid(self):
        validate_points_lifetime({"points_lifetime_mode": "permanent"})

    def test_permanent_mode_rejects_duration_and_unit(self):
        with self.assertRaises(RewardsConfigError):
            validate_points_lifetime({"points_lifetime_mode": "permanent", "points_lifetime_value": 30})
        with self.assertRaises(RewardsConfigError):
            validate_points_lifetime({"points_lifetime_mode": "permanent", "points_lifetime_unit": "days"})

    def test_limited_mode_requires_value_and_unit(self):
        with self.assertRaises(RewardsConfigError):
            validate_points_lifetime({"points_lifetime_mode": "limited"})
        with self.assertRaises(RewardsConfigError):
            validate_points_lifetime({"points_lifetime_mode": "limited", "points_lifetime_value": 30})
        with self.assertRaises(RewardsConfigError):
            validate_points_lifetime({"points_lifetime_mode": "limited", "points_lifetime_unit": "days"})

    def test_limited_mode_accepts_each_unit(self):
        for unit in ("days", "months", "years"):
            validate_points_lifetime(
                {"points_lifetime_mode": "limited", "points_lifetime_value": 3, "points_lifetime_unit": unit}
            )

    def test_limited_mode_rejects_bad_values(self):
        for value in (0, -1, 2.5, "30", True, None):
            with self.assertRaises(RewardsConfigError):
                validate_points_lifetime(
                    {"points_lifetime_mode": "limited", "points_lifetime_value": value, "points_lifetime_unit": "days"}
                )

    def test_limited_mode_rejects_unknown_unit(self):
        with self.assertRaises(RewardsConfigError):
            validate_points_lifetime(
                {"points_lifetime_mode": "limited", "points_lifetime_value": 30, "points_lifetime_unit": "weeks"}
            )

    def test_unknown_mode_is_rejected(self):
        with self.assertRaises(RewardsConfigError):
            validate_points_lifetime({"points_lifetime_mode": "forever"})

    def test_orphan_value_without_mode_is_rejected(self):
        with self.assertRaises(RewardsConfigError):
            validate_points_lifetime({"points_lifetime_value": 30})

    def test_error_is_a_value_error(self):
        # The cards API catches ValueError; the contract must hold.
        with self.assertRaises(ValueError):
            validate_points_lifetime({"points_lifetime_mode": "bogus"})

    def test_points_lifetime_days_conversion(self):
        self.assertIsNone(points_lifetime_days({}))
        self.assertIsNone(points_lifetime_days({"points_lifetime_mode": "permanent"}))
        self.assertEqual(
            points_lifetime_days(
                {"points_lifetime_mode": "limited", "points_lifetime_value": 10, "points_lifetime_unit": "days"}
            ),
            10,
        )
        self.assertEqual(
            points_lifetime_days(
                {"points_lifetime_mode": "limited", "points_lifetime_value": 2, "points_lifetime_unit": "months"}
            ),
            60,
        )
        self.assertEqual(
            points_lifetime_days(
                {"points_lifetime_mode": "limited", "points_lifetime_value": 1, "points_lifetime_unit": "years"}
            ),
            365,
        )

    def test_points_lifetime_days_ignores_incomplete_config(self):
        self.assertIsNone(points_lifetime_days({"points_lifetime_mode": "limited"}))
        self.assertIsNone(
            points_lifetime_days(
                {"points_lifetime_mode": "limited", "points_lifetime_value": 5, "points_lifetime_unit": "weeks"}
            )
        )


# --------------------------------------------------------------------------- #
# CBK-03 — happy hours
# --------------------------------------------------------------------------- #


def _window(**overrides):
    base = {"days": [1, 2], "start": "18:00", "end": "20:00", "multiplier": 2}
    base.update(overrides)
    return base


class HappyHoursTest(SimpleTestCase):
    def test_absent_and_empty_are_valid(self):
        validate_happy_hours({})
        validate_happy_hours({"happy_hours": []})

    def test_valid_window_passes(self):
        validate_happy_hours({"happy_hours": [_window()]})

    def test_multiple_non_overlapping_windows_pass(self):
        validate_happy_hours(
            {"happy_hours": [_window(start="10:00", end="12:00"), _window(start="18:00", end="20:00")]}
        )

    def test_adjacent_windows_do_not_overlap(self):
        validate_happy_hours(
            {"happy_hours": [_window(start="18:00", end="20:00"), _window(start="20:00", end="22:00")]}
        )

    def test_overlapping_windows_on_same_day_fail(self):
        with self.assertRaises(RewardsConfigError):
            validate_happy_hours(
                {"happy_hours": [_window(start="18:00", end="20:00"), _window(start="19:00", end="21:00")]}
            )

    def test_overlapping_windows_on_different_days_pass(self):
        validate_happy_hours(
            {
                "happy_hours": [
                    _window(days=[1], start="18:00", end="20:00"),
                    _window(days=[2], start="18:00", end="20:00"),
                ]
            }
        )

    def test_window_containing_another_on_same_day_fails(self):
        with self.assertRaises(RewardsConfigError):
            validate_happy_hours(
                {"happy_hours": [_window(start="18:00", end="22:00"), _window(start="19:00", end="20:00")]}
            )

    def test_must_be_an_array(self):
        with self.assertRaises(RewardsConfigError):
            validate_happy_hours({"happy_hours": "18:00-20:00"})
        with self.assertRaises(RewardsConfigError):
            validate_happy_hours({"happy_hours": {"days": [1]}})

    def test_at_most_ten_windows(self):
        windows = [_window(days=[d % 7]) for d in range(11)]
        with self.assertRaises(RewardsConfigError):
            validate_happy_hours({"happy_hours": windows})

    def test_entry_must_be_an_object(self):
        with self.assertRaises(RewardsConfigError):
            validate_happy_hours({"happy_hours": ["18:00"]})

    def test_days_must_be_non_empty_unique_weekdays(self):
        with self.assertRaises(RewardsConfigError):
            validate_happy_hours({"happy_hours": [_window(days=[])]})
        with self.assertRaises(RewardsConfigError):
            validate_happy_hours({"happy_hours": [_window(days=[7])]})
        with self.assertRaises(RewardsConfigError):
            validate_happy_hours({"happy_hours": [_window(days=[-1])]})
        with self.assertRaises(RewardsConfigError):
            validate_happy_hours({"happy_hours": [_window(days=["1"])]})
        with self.assertRaises(RewardsConfigError):
            validate_happy_hours({"happy_hours": [_window(days=[1, 1])]})

    def test_time_range_must_be_well_formed_and_forward(self):
        with self.assertRaises(RewardsConfigError):
            validate_happy_hours({"happy_hours": [_window(start="25:00")]})
        with self.assertRaises(RewardsConfigError):
            validate_happy_hours({"happy_hours": [_window(start="20:00", end="18:00")]})
        with self.assertRaises(RewardsConfigError):
            validate_happy_hours({"happy_hours": [_window(start="18:00", end="18:00")]})

    def test_multiplier_must_be_a_boost_of_at_most_ten(self):
        for multiplier in (1, 1.0, 0.5, 11, "2x", None, True):
            with self.assertRaises(RewardsConfigError):
                validate_happy_hours({"happy_hours": [_window(multiplier=multiplier)]})

    def test_multiplier_accepts_decimal_boundary(self):
        validate_happy_hours({"happy_hours": [_window(multiplier=1.5)]})
        validate_happy_hours({"happy_hours": [_window(multiplier=10)]})

    def test_label_is_optional_and_length_limited(self):
        validate_happy_hours({"happy_hours": [_window(label="2x martes")]})
        validate_happy_hours({"happy_hours": [_window(label=None)]})
        with self.assertRaises(RewardsConfigError):
            validate_happy_hours({"happy_hours": [_window(label="x" * 61)]})
        with self.assertRaises(RewardsConfigError):
            validate_happy_hours({"happy_hours": [_window(label=123)]})


# --------------------------------------------------------------------------- #
# CBK-04 — tiers
# --------------------------------------------------------------------------- #


def _tier(name, threshold, multiplier=1.0, **overrides):
    entry = {"name": name, "threshold": threshold, "multiplier": multiplier}
    entry.update(overrides)
    return entry


def _ladder(count=4):
    return [_tier(f"Tier {i}", i * 100) for i in range(count)]


class TiersTest(SimpleTestCase):
    def test_absent_and_empty_are_valid(self):
        validate_tiers({})
        validate_tiers({"cashback_tiers": []})

    def test_four_and_five_tier_ladders_are_valid(self):
        validate_tiers({"cashback_tiers": _ladder(4)})
        validate_tiers({"cashback_tiers": _ladder(5)})

    def test_ladder_size_is_enforced(self):
        with self.assertRaises(RewardsConfigError):
            validate_tiers({"cashback_tiers": _ladder(3)})
        with self.assertRaises(RewardsConfigError):
            validate_tiers({"cashback_tiers": _ladder(6)})

    def test_must_be_an_array(self):
        with self.assertRaises(RewardsConfigError):
            validate_tiers({"cashback_tiers": "Bronze"})
        with self.assertRaises(RewardsConfigError):
            validate_tiers({"cashback_tiers": {"name": "Bronze"}})

    def test_entry_must_be_an_object(self):
        ladder = _ladder()
        ladder[0] = "Bronze"
        with self.assertRaises(RewardsConfigError):
            validate_tiers({"cashback_tiers": ladder})

    def test_name_rules(self):
        for bad_name in ("", "   ", None, 7, "x" * 41):
            ladder = _ladder()
            ladder[0] = _tier(bad_name, 0)
            with self.assertRaises(RewardsConfigError):
                validate_tiers({"cashback_tiers": ladder})

    def test_name_is_trimmed(self):
        ladder = _ladder()
        ladder[0] = _tier("  Bronze  ", 0)
        validate_tiers({"cashback_tiers": ladder})

    def test_names_must_be_unique_case_insensitively(self):
        ladder = _ladder()
        ladder[1] = _tier("tIeR 0", 100)
        with self.assertRaises(RewardsConfigError):
            validate_tiers({"cashback_tiers": ladder})

    def test_threshold_rules(self):
        for bad in (-1, "100", None, True):
            ladder = _ladder()
            ladder[1] = _tier("Tier 1", bad)
            with self.assertRaises(RewardsConfigError):
                validate_tiers({"cashback_tiers": ladder})

    def test_thresholds_must_be_strictly_increasing(self):
        ladder = _ladder()
        ladder[2] = _tier("Tier 2", 100)  # equal to previous
        with self.assertRaises(RewardsConfigError):
            validate_tiers({"cashback_tiers": ladder})

        ladder = _ladder()
        ladder[2] = _tier("Tier 2", 50)  # lower than previous
        with self.assertRaises(RewardsConfigError):
            validate_tiers({"cashback_tiers": ladder})

    def test_first_threshold_may_be_zero(self):
        ladder = _ladder()
        ladder[0] = _tier("Bronze", 0)
        validate_tiers({"cashback_tiers": ladder})

    def test_multiplier_rules(self):
        for bad in (0, 0.5, 11, "2x", None, True):
            ladder = _ladder()
            ladder[1] = _tier("Tier 1", 100, bad)
            with self.assertRaises(RewardsConfigError):
                validate_tiers({"cashback_tiers": ladder})

    def test_multiplier_boundary_values_are_accepted(self):
        ladder = _ladder()
        ladder[1] = _tier("Tier 1", 100, 1)
        ladder[2] = _tier("Tier 2", 200, 10)
        validate_tiers({"cashback_tiers": ladder})

    def test_benefits_are_optional_and_length_limited(self):
        ladder = _ladder()
        ladder[0] = _tier("Bronze", 0, benefits="Envío gratis")
        validate_tiers({"cashback_tiers": ladder})

        ladder[0] = _tier("Bronze", 0, benefits="x" * 201)
        with self.assertRaises(RewardsConfigError):
            validate_tiers({"cashback_tiers": ladder})

        ladder[0] = _tier("Bronze", 0, benefits=99)
        with self.assertRaises(RewardsConfigError):
            validate_tiers({"cashback_tiers": ladder})


# --------------------------------------------------------------------------- #
# Entry points
# --------------------------------------------------------------------------- #


class ValidateRewardsConfigTest(SimpleTestCase):
    def test_empty_inputs_are_valid(self):
        validate_rewards_config(None)
        validate_rewards_config({})
        validate_rewards_config({"cashback_percentage": 5})

    def test_non_mapping_metadata_is_rejected(self):
        with self.assertRaises(RewardsConfigError):
            validate_rewards_config(["not", "a", "mapping"])

    def test_all_features_combined_are_valid(self):
        validate_rewards_config(
            {
                "points_lifetime_mode": "limited",
                "points_lifetime_value": 6,
                "points_lifetime_unit": "months",
                "happy_hours": [_window()],
                "cashback_tiers": _ladder(4),
            }
        )

    def test_first_violation_is_reported(self):
        with self.assertRaises(RewardsConfigError) as ctx:
            validate_rewards_config({"points_lifetime_mode": "bogus", "happy_hours": [_window(multiplier=0)]})
        self.assertIn("points_lifetime_mode", str(ctx.exception))


class BuildRewardsPayloadTest(SimpleTestCase):
    def test_empty_meta_yields_empty_payload(self):
        self.assertEqual(build_rewards_payload(None), {})
        self.assertEqual(build_rewards_payload({}), {})
        self.assertEqual(build_rewards_payload({"cashback_percentage": 5}), {})

    def test_permanent_points_omit_duration(self):
        payload = build_rewards_payload({"points_lifetime_mode": "permanent"})
        self.assertEqual(payload["points_lifetime"], {"mode": "permanent"})

    def test_limited_points_carry_value_and_unit(self):
        payload = build_rewards_payload(
            {"points_lifetime_mode": "limited", "points_lifetime_value": 3, "points_lifetime_unit": "months"}
        )
        self.assertEqual(payload["points_lifetime"], {"mode": "limited", "value": 3, "unit": "months"})

    def test_lists_are_normalised_with_defaults(self):
        payload = build_rewards_payload(
            {
                "happy_hours": [{"days": [1], "start": "18:00", "end": "20:00", "multiplier": 2}],
                "cashback_tiers": [{"name": "Bronze", "threshold": 0, "multiplier": 1}],
            }
        )
        self.assertEqual(
            payload["happy_hours"],
            [{"days": [1], "start": "18:00", "end": "20:00", "multiplier": 2, "label": ""}],
        )
        self.assertEqual(
            payload["cashback_tiers"],
            [{"name": "Bronze", "threshold": 0, "multiplier": 1, "benefits": ""}],
        )

    def test_malformed_list_entries_are_skipped(self):
        payload = build_rewards_payload(
            {"happy_hours": ["oops", {"days": [1]}], "cashback_tiers": ["nope", {"name": "Bronze"}]}
        )
        self.assertEqual(len(payload["happy_hours"]), 1)
        self.assertEqual(len(payload["cashback_tiers"]), 1)
        self.assertEqual(payload["cashback_tiers"][0]["name"], "Bronze")

    def test_accumulated_spend_is_serialised_as_a_decimal_string(self):
        payload = build_rewards_payload(
            {"points_lifetime_mode": "permanent"},
            accumulated_spend=Decimal("300.50"),
        )
        self.assertEqual(payload["accumulated_spend"], "300.50")

    def test_accumulated_spend_is_omitted_when_not_supplied(self):
        payload = build_rewards_payload({"points_lifetime_mode": "permanent"})
        self.assertNotIn("accumulated_spend", payload)
