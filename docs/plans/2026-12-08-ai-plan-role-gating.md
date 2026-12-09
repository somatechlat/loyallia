# AI Plan & Role Gating Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** AI assistant availability is decided by the subscription plan (`ai_level`) AND a per-role AI mode (default `off`), replacing the hardcoded MANAGER+ gate. A user's AI works only when the platform kill switch is on, the plan includes `ai_assistant`, the role's AI mode is not `off`, and the role mode never exceeds the plan level.

**Architecture:** `SubscriptionPlan.ai_level` (`off`/`restricted`/`full`) is the ceiling. Per-tenant `RoleAISetting` rows hold each role's mode; a missing row means `off` (nothing to seed — "not enabled by default" is structural). One resolver, `resolve_ai_access(tenant, user)`, replaces `is_manager_or_owner` + `check_feature_access` at every AI call site. `restricted` = chat Q&A only (dashboard Chatbot). `full` = chat + generation tools (wallet AI modal) + `agent_api` where the plan includes it. Tenant-scoped and own-chat-only session rules are unchanged (already enforced by `AIChatSession.resolve_for_tenant`).

**Tech Stack:** Django + django-ninja (backend), Next.js/React (frontend), pytest per module inside `api` container, Vitest/RTL (frontend units).

**Approved mapping (owner-approved 2026-12-08):**

| Plan | ai_level | ai_assistant feature | max_ai_queries_month |
|---|---|---|---|
| Trial | full | keep | 200 (was 999999 — cost abuse hole) |
| Starter | off | absent | 0 |
| Professional | restricted | **add** | 500 (keep — dead quota becomes live) |
| Enterprise | full | keep | 2000 (keep) |

Role defaults: every role `off`. OWNER grants `restricted`/`full`, SUPER_ADMIN platform-wide. STAFF hard-capped at `restricted`. Role mode is additionally capped by the plan's `ai_level`. SUPER_ADMIN's own AI mode is a platform config key (`ai_superadmin_mode`, default `off`).

---

### Task 1: `SubscriptionPlan.ai_level` + fixture + data migration

**Files:**
- Modify: `backend/apps/billing/models.py` (SubscriptionPlan, after `features` field)
- Modify: `backend/apps/billing/fixtures/subscription_plans.json`
- Create: `backend/apps/billing/migrations/0017_subscriptionplan_ai_level.py`
- Test: `backend/tests/test_billing.py` (append)

**Step 1: Write the failing tests** (append to `backend/tests/test_billing.py`):

```python
class PlanAILevelTests(TestCase):
    """ai_level ceiling per plan (owner decision 2026-12-08)."""

    def _plan(self, slug, **kw):
        return SubscriptionPlan.objects.create(
            name=slug.title(), slug=slug, **kw
        )

    def test_ai_level_default_off(self):
        plan = self._plan("plain")
        self.assertEqual(plan.ai_level, SubscriptionPlan.AILevel.OFF)

    def test_fixture_ai_levels(self):
        from apps.billing.models import SubscriptionPlan
        for slug, level in [("trial", "full"), ("starter", "off"),
                            ("professional", "restricted"), ("enterprise", "full")]:
            plan = SubscriptionPlan.objects.get(slug=slug)
            self.assertEqual(plan.ai_level, level, slug)

    def test_fixture_professional_has_ai_assistant(self):
        plan = SubscriptionPlan.objects.get(slug="professional")
        self.assertIn("ai_assistant", plan.features)

    def test_fixture_trial_ai_quota_capped(self):
        plan = SubscriptionPlan.objects.get(slug="trial")
        self.assertEqual(plan.max_ai_queries_month, 200)
```

(The fixture tests run against the seeded catalog — the test setup seeds plans via `seed_subscription_plans`; match the existing convention in `test_billing.py`.)

**Step 2: Run tests — expect FAIL** (`ai_level` field missing)

Run: `docker exec -e DJANGO_SETTINGS_MODULE=loyallia.settings.test loyallia-api pytest --reuse-db -q backend/tests/test_billing.py` (adjust path to container layout `/app/tests/test_billing.py`)
Expected: FAIL `AttributeError: ... has no attribute 'ai_level'` / fixture mismatch.

**Step 3: Implement**

`models.py` inside SubscriptionPlan:

```python
    class AILevel(models.TextChoices):
        OFF = "off", "Sin IA"
        RESTRICTED = "restricted", "IA restringida"
        FULL = "full", "IA completa"

    ai_level = models.CharField(
        max_length=16,
        choices=AILevel.choices,
        default=AILevel.OFF,
        verbose_name="Nivel de IA del plan",
        help_text=(
            "Ceiling for the per-role AI mode: no role may be granted a mode "
            "above this level. 'restricted' = chat assistant only; 'full' = "
            "chat + generation tools + agent_api (where included)."
        ),
    )
```

Fixture: set `"ai_level"` on all four plans per the table; add `"ai_assistant"` to professional features; `trial.max_ai_queries_month = 200`.

Migration `0017` (AddField + RunPython syncing existing rows to the fixture values — slug-keyed dict, `forwards` sets ai_level / appends `ai_assistant` to professional features / sets trial quota; `backwards` sets ai_level=off for all).

**Step 4: Run tests — expect PASS.** Also `seed_subscription_plans --check` reports no fixture/DB drift.

**Step 5: Commit** `feat(billing): plan ai_level ceiling (off/restricted/full)`

---

### Task 2: `RoleAISetting` model (per-tenant role AI mode)

**Files:**
- Modify: `backend/apps/tenants/models.py`
- Create: `backend/apps/tenants/migrations/0015_roleaisetting.py`
- Test: `backend/tests/test_ai_role_settings.py` (create)

**Step 1: Failing tests** — row CRUD, unique (tenant, role), default-off semantics (no row ⇒ off), STAFF cap at restricted is enforced at the API (Task 5) but the model validates choices.

```python
class RoleAISettingModelTests(TestCase):
    def test_missing_row_means_off(self):
        # resolve_ai_access falls back to OFF when no row exists
        ...

    def test_unique_tenant_role(self):
        # second row for same tenant+role raises IntegrityError
        ...
```

**Step 2: Run — FAIL. Step 3: Implement:**

```python
class RoleAISetting(TimestampedModel):
    """Per-tenant AI mode for a role. Missing row == AI disabled (default off)."""

    class AIMode(models.TextChoices):
        OFF = "off", "Sin IA"
        RESTRICTED = "restricted", "IA restringida"
        FULL = "full", "IA completa"

    tenant = models.ForeignKey(Tenant, on_delete=models.CASCADE, related_name="role_ai_settings")
    role = models.CharField(max_length=20, choices=UserRole.choices)
    ai_mode = models.CharField(max_length=16, choices=AIMode.choices, default=AIMode.OFF)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["tenant", "role"], name="uniq_role_ai_per_tenant")
        ]
```

**Step 4: PASS. Step 5: Commit** `feat(tenants): per-role AI mode setting (default off)`

---

### Task 3: `resolve_ai_access` resolver (common)

**Files:**
- Create: `backend/common/ai_access.py`
- Test: `backend/tests/test_ai_access_resolver.py` (create)

**Logic (single source of truth, mirrors `common/vault.py` style — no state, pure resolution):**

```python
LEVELS = {"off": 0, "restricted": 1, "full": 2}
STAFF_CAP = 1  # STAFF can never be granted "full"

def resolve_ai_access(tenant, user) -> str:
    """Return the effective AI mode ("restricted" | "full") or raise HttpError.

    1. Platform kill switch `ai_agent_enabled` -> 503 AI_ASSISTANT_UNAVAILABLE
    2. SUPER_ADMIN: platform config `ai_superadmin_mode` (default off) is the mode
    3. Subscription must include `ai_assistant` (reuse check_feature_access -> 402/403)
    4. Role mode from RoleAISetting (missing row == off) -> 403 AUTH_PERMISSION_DENIED
    5. effective = min(role_mode, plan.ai_level, STAFF cap for STAFF); off -> 403
    """
```

**Tests:** matrix over (kill switch, plan level, role mode, role) asserting returned level or raised HttpError code — including: default-off (no row), staff capped, professional plan cannot yield `full`, missing subscription 402, kill switch 503.

**Steps:** failing test → implement → PASS → commit `feat(common): AI access resolver (plan ceiling x role mode x kill switch)`

---

### Task 4: Wire the gates (replace hardcoded role check)

**Files:**
- Modify: `backend/apps/tenants/api.py` (`ai_chat_proxy`, ~line 420): replace
  `if not is_manager_or_owner(request): ... check_feature_access(request.tenant, "ai_assistant")`
  with `resolve_ai_access(request.tenant, request.user)` (keep the kill-switch line's message by folding it into the resolver — one call site, identical semantics plus role gate).
- Modify: `backend/apps/ai/chat_api.py:105-109` and `:138-143` — same replacement.
- Test: extend `backend/apps/ai/tests/test_ai_endpoints.py`, `backend/tests/test_ai_chat_lifecycle.py`, `backend/tests/test_ai_chat_session.py`.

**Behavior change (intended):** MANAGER/OWNER no longer get AI implicitly — the role row must grant it. STAFF can now be granted `restricted` (previously hard-denied). Update the `ai_chat_proxy` docstring pipeline list to the new gate order.

**Steps:** failing gate tests (role off ⇒ 403 even for OWNER; restricted STAFF allowed; plan ceiling respected) → implement → PASS → commit `feat(ai): plan+role AI gate replaces hardcoded MANAGER+ check`

---

### Task 5: Role AI settings API (OWNER / SUPER_ADMIN)

**Files:**
- Modify: `backend/apps/tenants/api.py` (next to team endpoints)
- Test: `backend/tests/test_ai_role_settings.py`

**Endpoints:**
- `GET /api/v1/tenants/me/ai-settings/` — `{settings: [{role, ai_mode}], plan_ai_level, ai_available}` (OWNER of tenant, or SUPER_ADMIN)
- `PUT /api/v1/tenants/me/ai-settings/` — body `{settings: [{role, ai_mode}]}` (OWNER, or SUPER_ADMIN)
  - validation: role ∈ {OWNER, MANAGER, STAFF}; ai_mode ∈ {off, restricted, full};
    ai_mode ≤ plan.ai_level (400 with detail otherwise); STAFF ≤ restricted (400 otherwise).
  - audit entry per change.

**Tests:** owner can set; manager/staff cannot (403); above-plan rejected; staff-full rejected; missing rows read as `off`; SUPER_ADMIN can edit any tenant.

**Steps:** tests → implement → PASS → commit `feat(tenants): role AI settings API with plan-ceiling validation`

---

### Task 6: Frontend access payload

**Files:**
- Modify: `backend/apps/billing/api.py` (the "my plan" payload at ~line 187): add `ai_mode` (effective user mode via resolver, computed without raising — `None` when unavailable) and `ai_level` (plan).
- Modify: `frontend/src/hooks/usePlan.ts` + PlanProvider: expose `aiMode` / `aiLevel`.
- Test: extend backend api test + `frontend/src/hooks/__tests__` (match existing hook test convention).

**Steps:** tests → implement → PASS → commit `feat: expose effective AI mode in plan payload`

---

### Task 7: Frontend gating + role AI settings UI

**Files:**
- Modify: `frontend/src/components/chat/Chatbot.tsx` — render only when `aiMode` ∈ {restricted, full}.
- Modify: `frontend/src/components/wallet/studio/AIChatModal.tsx` + `WalletStudio.tsx` entry — require `aiMode === 'full'` (plus existing `hasAIAssistant`).
- Modify: `frontend/src/app/(dashboard)/team/page.tsx` — "Asistente IA" panel per role (off/restricted/full selects), OWNER-only, respects plan ceiling and STAFF cap (UI disables impossible options + shows plan ceiling).
- Modify: `frontend/src/app/(dashboard)/superadmin/plans/page.tsx` + `PlanModal.shared.tsx` — `ai_level` selector for SUPER_ADMIN plan editor (billing plan create/update schema accepts `ai_level` — extend `backend/apps/billing/api.py` plan admin schemas if missing).
- Modify: `frontend/src/lib/i18n/locales/en.json`, `es.json` — strings (Spanish is the UI language; en mirrors).
- Test: RTL units — Chatbot hidden when off, modal requires full, settings panel validation mirrors backend.

**Steps:** tests → implement → `npm run typecheck && npm run test:unit && npm run build && npm run lint` → commit `feat(web): AI gating by role mode + role AI settings panel`

---

### Task 8: Documentation truth

**Files:**
- Modify: `backend/apps/ai/README.md` (gate description line ~71)
- Modify: `backend/apps/billing/README.md` (plan catalog + ai_level)
- Modify: `docs/06-planning/LOYALLIA-DOC-FEATURE-REQUESTS-001.md` only if it documents plans (check first)
- Run: `python3 .docs-audit/verify_docs.py` → ALL CLEAN (90)

**Commit** `docs: AI plan/role gating matches code`

---

### Task 9: Full verification + prod deploy

1. Per-module backend batteries in api container (billing, tenants, ai, common, agent_api — never monolithic).
2. Frontend typecheck/build/test/lint green.
3. Docs verifier ALL CLEAN.
4. **Prod change report** (behavior change: AI gated per role — existing users lose AI until granted; Professional gains AI; Trial quota capped).
5. Deploy: backend restart (bind mount) + web rebuild + `up -d`.
6. Verify: health 200s, login smoke, role settings API smoke, data counts unchanged (live 9/23/24/60 left intact).
7. A2A ledger entry + close claim.

---

## Execution

Owner said GO — executing in this session, task-by-task with TDD rhythm and frequent commits (no subagent handoff).
