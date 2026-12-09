"""
Unit tests for AI services: DesignerEngine, FallbackDesigner, CostTracker.

DesignerEngine tests mock _call_chat_completion (or requests.post for the
transport) to avoid real HTTP calls.
CostTracker tests use the real PostgreSQL AIQueryLog model.
FallbackDesigner tests verify deterministic rule-based fallbacks.
"""

import json
import uuid
from decimal import Decimal
from unittest import mock

from django.test import TestCase, TransactionTestCase, override_settings

from apps.ai.models import AIQueryLog
from apps.ai.services import CostTracker, DesignerEngine, DesignerEngineError, FallbackDesigner
from apps.tenants.models import Tenant


def _mock_chat_completion(system_prompt, user_prompt, json_schema, temperature=0.7):
    """Mock chat completion returning realistic responses for all schemas."""
    return {
        "variations": [
            {
                "name": "Test Variation",
                "description": "Test description",
                "confidence": 0.9,
                "design": {
                    "background_color": "#000000",
                    "foreground_color": "#FFFFFF",
                    "accent_color": "#FF0000",
                    "header_image": "",
                    "logo_position": "top",
                    "fields_layout": "standard",
                    "font_family": "system",
                },
            }
        ],
        "palettes": [
            {
                "name": "Test Palette",
                "primary": "#000000",
                "secondary": "#FFFFFF",
                "background": "#000000",
                "text": "#FFFFFF",
                "accent": "#FF0000",
            }
        ],
        "suggestions": ["Increase contrast", "Add logo"],
        "score": 75,
        "icons": ["coffee", "star", "heart", "gift", "badge", "crown"],
        "layout": {
            "name": "Standard",
            "description": "Standard layout",
            "logo_position": "top",
            "field_arrangement": "grid",
            "header_style": "banner",
            "footer_style": "minimal",
            "reasoning": "Standard layout works best",
        },
        "_tokens_used": {
            "prompt_tokens": 100,
            "completion_tokens": 200,
            "total_tokens": 300,
            "cached_tokens": 0,
        },
    }


class DesignerEngineTests(TestCase):
    """Tests for DesignerEngine with mocked chat completions."""

    def setUp(self):
        self._patch = mock.patch.object(DesignerEngine, "_call_chat_completion", side_effect=_mock_chat_completion)
        self._patch.start()
        self.service = DesignerEngine()
        self.addCleanup(self._patch.stop)

    def test_constructs_without_any_config(self):
        """DesignerEngine() must not require Vault config — only a real API call does."""
        with mock.patch("apps.ai.services.designer_engine._get_ai_setting", return_value=""):
            service = DesignerEngine()
        self.assertIsInstance(service, DesignerEngine)

    def test_generate_template_returns_variations(self):
        result = self.service.generate_template(
            description="A cozy coffee shop with warm lighting",
            card_type="stamp",
            industry="cafe",
            language="es",
        )
        self.assertIn("variations", result)
        self.assertIn("tokens_used", result)
        self.assertGreaterEqual(len(result["variations"]), 1)
        self.assertGreaterEqual(result["tokens_used"]["total_tokens"], 1)

        for v in result["variations"]:
            self.assertIn("name", v)
            self.assertIn("description", v)
            self.assertIn("confidence", v)
            self.assertIn("design", v)
            self.assertIsInstance(v["confidence"], float)
            self.assertGreaterEqual(v["confidence"], 0.0)
            self.assertLessEqual(v["confidence"], 1.0)

    def test_suggest_colors_returns_palettes(self):
        result = self.service.suggest_colors(
            description="A trendy clothing boutique",
            industry="retail",
        )
        self.assertIn("palettes", result)
        self.assertIn("tokens_used", result)
        self.assertGreaterEqual(len(result["palettes"]), 1)
        self.assertGreaterEqual(result["tokens_used"]["total_tokens"], 1)

        for p in result["palettes"]:
            self.assertIn("name", p)
            self.assertIn("primary", p)
            self.assertIn("secondary", p)
            self.assertIn("background", p)
            self.assertIn("text", p)
            self.assertIn("accent", p)

    def test_critique_design_returns_suggestions(self):
        design = {
            "background_color": "#000000",
            "foreground_color": "#111111",
            "accent_color": "#222222",
        }
        result = self.service.critique_design(design)
        self.assertIn("suggestions", result)
        self.assertIn("score", result)
        self.assertIn("tokens_used", result)
        self.assertIsInstance(result["suggestions"], list)
        self.assertIsInstance(result["score"], int)
        self.assertGreaterEqual(result["tokens_used"]["total_tokens"], 1)

    def test_suggest_stamp_icons_returns_icons(self):
        result = self.service.suggest_stamp_icons("restaurant")
        self.assertIn("icons", result)
        self.assertIn("tokens_used", result)
        self.assertIsInstance(result["icons"], list)
        self.assertGreaterEqual(len(result["icons"]), 1)
        self.assertGreaterEqual(result["tokens_used"]["total_tokens"], 1)

    def test_suggest_layout_returns_layout(self):
        design = {
            "background_color": "#000000",
            "foreground_color": "#FFFFFF",
            "accent_color": "#FF0000",
        }
        result = self.service.suggest_layout(design, "stamp")
        self.assertIn("layout", result)
        self.assertIn("tokens_used", result)
        layout = result["layout"]
        self.assertIn("name", layout)
        self.assertIn("description", layout)
        self.assertIn("logo_position", layout)
        self.assertIn("field_arrangement", layout)
        self.assertIn("header_style", layout)
        self.assertIn("footer_style", layout)
        self.assertIn("reasoning", layout)
        self.assertGreaterEqual(result["tokens_used"]["total_tokens"], 1)


class DesignerEngineTransportTests(TestCase):
    """Transport configuration resolution: provider-agnostic, settings-driven."""

    def _fake_post(self, captured, content: dict):
        def _post(url, **kwargs):
            captured["url"] = url
            captured["headers"] = kwargs.get("headers")
            captured["payload"] = kwargs.get("json")
            resp = mock.Mock()
            resp.raise_for_status.return_value = None
            resp.json.return_value = {
                "choices": [{"message": {"content": json.dumps(content)}}],
                "usage": {
                    "prompt_tokens": 10,
                    "completion_tokens": 5,
                    "total_tokens": 15,
                    "prompt_tokens_details": {"cached_tokens": 0},
                },
            }
            return resp

        return _post

    @override_settings(
        AI_DESIGNER_API_KEY="designer-key",
        AI_DESIGNER_BASE_URL="https://llm.example.com/v1",
        AI_DESIGNER_MODEL="mimo-v2.6-flash",
        AI_API_KEY="legacy-key",
        AI_API_BASE_URL="https://api.groq.com/openai/v1",
        AI_MODEL="openai/gpt-oss-120b",
    )
    def test_designer_settings_take_precedence(self):
        captured: dict = {}
        with mock.patch(
            "apps.ai.services.designer_engine.requests.post",
            side_effect=self._fake_post(captured, {"icons": ["coffee"]}),
        ):
            result = DesignerEngine().suggest_stamp_icons("cafe")

        self.assertEqual(captured["url"], "https://llm.example.com/v1/chat/completions")
        self.assertEqual(captured["headers"]["Authorization"], "Bearer designer-key")
        self.assertEqual(captured["payload"]["model"], "mimo-v2.6-flash")
        self.assertEqual(result["icons"], ["coffee"])

    @override_settings(
        AI_DESIGNER_API_KEY="",
        AI_DESIGNER_BASE_URL="",
        AI_DESIGNER_MODEL="mimo-v2.6-flash",
        AI_API_KEY="legacy-key",
        AI_API_BASE_URL="https://api.groq.com/openai/v1",
        AI_MODEL="openai/gpt-oss-120b",
    )
    def test_legacy_settings_used_as_fallback(self):
        captured: dict = {}
        with mock.patch(
            "apps.ai.services.designer_engine.requests.post",
            side_effect=self._fake_post(captured, {"icons": ["coffee"]}),
        ):
            DesignerEngine().suggest_stamp_icons("cafe")

        self.assertEqual(captured["url"], "https://api.groq.com/openai/v1/chat/completions")
        self.assertEqual(captured["headers"]["Authorization"], "Bearer legacy-key")
        self.assertEqual(captured["payload"]["model"], "openai/gpt-oss-120b")

    @override_settings(
        AI_DESIGNER_API_KEY="",
        AI_DESIGNER_BASE_URL="",
        AI_API_KEY="",
        AI_API_BASE_URL="",
    )
    def test_missing_config_raises_and_calls_nothing(self):
        with (
            mock.patch("apps.ai.services.designer_engine.requests.post") as post_mock,
            self.assertRaises(DesignerEngineError),
        ):
            DesignerEngine().suggest_stamp_icons("cafe")
        post_mock.assert_not_called()

    def test_schema_strict_contract_unchanged(self):
        """Structured Outputs contract: json_schema payload with strict=True."""
        captured: dict = {}
        with mock.patch(
            "apps.ai.services.designer_engine.requests.post",
            side_effect=self._fake_post(captured, {"icons": ["coffee"]}),
        ):
            DesignerEngine().suggest_stamp_icons("cafe")

        response_format = captured["payload"]["response_format"]
        self.assertEqual(response_format["type"], "json_schema")
        self.assertTrue(response_format["json_schema"]["strict"])
        self.assertEqual(response_format["json_schema"]["name"], "wallet_stamp_icons")


class FallbackDesignerTests(TestCase):
    """Tests for FallbackDesigner rule-based presets."""

    def setUp(self):
        self.designer = FallbackDesigner()

    def test_get_colors_for_known_industry(self):
        colors = self.designer.get_colors("restaurant")
        self.assertGreaterEqual(len(colors), 1)
        for c in colors:
            self.assertIn("primary", c)
            self.assertIn("background", c)

    def test_get_colors_for_unknown_industry_returns_default(self):
        colors = self.designer.get_colors("space_tourism")
        self.assertGreaterEqual(len(colors), 1)

    def test_get_fields_for_known_card_type(self):
        fields = self.designer.get_fields("stamp")
        self.assertGreaterEqual(len(fields), 1)
        for f in fields:
            self.assertIn("key", f)
            self.assertIn("label", f)
            self.assertIn("type", f)

    def test_get_fields_for_unknown_card_type_returns_default(self):
        fields = self.designer.get_fields("hyperspace")
        self.assertGreaterEqual(len(fields), 1)

    def test_get_layouts_returns_patterns(self):
        layouts = self.designer.get_layouts()
        self.assertGreaterEqual(len(layouts), 1)
        for layout in layouts:
            self.assertIn("id", layout)
            self.assertIn("name", layout)

    def test_build_template_completeness(self):
        template = self.designer.build_template("loyalty", "retail")
        self.assertIn("name", template)
        self.assertIn("description", template)
        self.assertIn("confidence", template)
        self.assertIn("design", template)

    def test_stamp_icons_known_business(self):
        icons = self.designer.stamp_icons("restaurant")
        self.assertGreaterEqual(len(icons), 1)

    def test_stamp_icons_unknown_business(self):
        icons = self.designer.stamp_icons("quantum_computing")
        self.assertGreaterEqual(len(icons), 1)

    def test_critique_detects_contrast_issue(self):
        design = {"background_color": "#000000", "foreground_color": "#000001"}
        result = self.designer.critique(design)
        self.assertIn("suggestions", result)
        self.assertIn("score", result)
        self.assertLessEqual(result["score"], 100)

    def test_critique_detects_too_many_colors(self):
        design = {
            "background_color": "#000000",
            "foreground_color": "#111111",
            "accent_color": "#222222",
            "header_color": "#333333",
            "footer_color": "#444444",
            "border_color": "#555555",
            "text_color": "#666666",
            "link_color": "#777777",
        }
        result = self.designer.critique(design)
        self.assertIn("suggestions", result)
        self.assertIn("score", result)

    def test_suggest_layout_returns_fallback(self):
        result = self.designer.suggest_layout("stamp")
        self.assertIn("layout", result)
        self.assertIn("tokens_used", result)
        layout = result["layout"]
        self.assertIn("name", layout)
        self.assertIn("description", layout)
        self.assertIn("logo_position", layout)
        self.assertIn("field_arrangement", layout)
        self.assertIn("reasoning", layout)


class CostTrackerTests(TransactionTestCase):
    """Tests for CostTracker using real PostgreSQL storage."""

    def setUp(self):
        self.tenant = Tenant.objects.create(
            name="Cost Test Tenant",
            email="cost@test.com",
            phone="1234567890",
            industry="retail",
            slug=f"cost-test-{uuid.uuid4().hex[:8]}",
        )
        self.tracker = CostTracker()

    def test_record_cost_creates_log_entry(self):
        result = self.tracker.record_cost(
            tenant_id=self.tenant.id,
            endpoint="generate-template",
            tokens_used={
                "prompt_tokens": 100,
                "completion_tokens": 50,
                "total_tokens": 150,
            },
            request_data={"description": "test"},
            response_data={"variations": []},
        )
        self.assertIsNotNone(result["log_id"])
        self.assertGreater(result["cost_usd"], 0)
        self.assertEqual(result["total_tokens"], 150)

        log = AIQueryLog.objects.get(id=result["log_id"])
        self.assertEqual(log.tenant_id, self.tenant.id)
        self.assertEqual(log.endpoint, "generate-template")
        self.assertEqual(log.total_tokens, 150)
        self.assertEqual(log.status, "success")

    def test_record_cost_error_status(self):
        result = self.tracker.record_cost(
            tenant_id=self.tenant.id,
            endpoint="generate-template",
            tokens_used={"prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0},
            status="error",
            error_message="API timeout",
        )
        self.assertIsNotNone(result["log_id"])

        log = AIQueryLog.objects.get(id=result["log_id"])
        self.assertEqual(log.status, "error")
        self.assertEqual(log.error_message, "API timeout")

    def test_get_monthly_cost_accumulates(self):
        self.tracker.record_cost(
            tenant_id=self.tenant.id,
            endpoint="generate-template",
            tokens_used={"total_tokens": 1000},
        )
        self.tracker.record_cost(
            tenant_id=self.tenant.id,
            endpoint="suggest-colors",
            tokens_used={"total_tokens": 500},
        )
        total = self.tracker.get_monthly_cost(self.tenant.id)
        expected = Decimal("1500") * Decimal("0.003") / Decimal("1000")
        self.assertAlmostEqual(float(total), float(expected), places=6)

    def test_get_daily_requests_counts_today(self):
        before = self.tracker.get_daily_requests(self.tenant.id)
        self.tracker.record_cost(
            tenant_id=self.tenant.id,
            endpoint="generate-template",
            tokens_used={"total_tokens": 100},
        )
        after = self.tracker.get_daily_requests(self.tenant.id)
        self.assertEqual(after, before + 1)
