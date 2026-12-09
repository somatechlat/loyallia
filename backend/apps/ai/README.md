# AI

AI-powered features: design assistants for the wallet pass studio and the dashboard AI chat proxy. Also owns AI usage accounting and the AI rate-limit middleware.

## Models

- `AIQueryLog` — per-call log (endpoint, prompt/completion/total tokens, `cost_usd`, status, request/response data).
- `AIChatSession` — chat session keyed by `context_id` + `agent_profile`, owned by (`tenant`, `created_by` user), with message count and expiry. A context is only ever resumed by the user it was created for (`resolve_for_tenant(tenant, user_id, context_id)`).

## API endpoints

Design assistants (plain Django views + JWT, `apps/ai/urls.py`, mounted at `/api/v1/ai/`):

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/v1/ai/generate-template/` | Generate a wallet pass design template |
| POST | `/api/v1/ai/suggest-colors/` | Color palette suggestions |
| POST | `/api/v1/ai/critique-design/` | Design critique |
| POST | `/api/v1/ai/suggest-stamp-icons/` | Stamp icon suggestions |
| POST | `/api/v1/ai/suggest-layout/` | Layout suggestions |

Chat (`apps/ai/chat_api.py`, mounted under `/api/v1/tenants/` by `apps/tenants/api.py`):

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/tenants/me/ai-chat/session/` | Resume session state (204 when none) |
| POST | `/api/v1/tenants/me/ai-chat/end/` | Terminate the active chat session |

The chat turn itself (`POST /api/v1/tenants/me/ai-chat/`) lives in `apps/tenants/api.py` and is proxied by `apps/tenants/services/ai_proxy.py` to the Agent Zero sidecar (`ai-agent` container: `POST {ai_agent_base_url}/api/api_message`).

## Services (`apps/ai/services/`)

- `designer_engine.py` — Loyallia Designer Engine (OpenAI-compatible LLM) integration for design generation.
- `fallback_designer.py` — deterministic design fallback when AI is unavailable.
- `cost_tracker.py` — token/cost accounting into `AIQueryLog`.
- `session_lifecycle.py` — user-scoped teardown of chat sessions (`end_session`, `clear_user_sessions`), shared by logout, password reset, supersession and the daily sweep.

## Chat session lifecycle

The chatbot conversation **mirrors the Loyallia login session**:

- **Kept open** while the user stays logged in — the context lifetime tracks the
  refresh-token window (`ai_agent_context_lifetime_hours`, default
  `JWT_REFRESH_TOKEN_LIFETIME_DAYS * 24`, clamped to that window), refreshed on
  every message. There is no idle teardown while the login lives.
- **Cleared when the login ends**: explicit `POST /auth/logout/`, password reset
  (all refresh tokens revoked), or the daily sweep once the owner holds no
  valid refresh token. Every clear terminates the agent-side context
  (`api_terminate_chat`, best-effort) and deactivates the binding.
- **One conversation per user** — starting a new context supersedes and cleans
  up the previous open one.
- A session is bound to the user logged in when it was created; a colleague on
  the same tenant can neither resume nor end it.

## Access gating (plan ceiling × role mode)

Every AI surface resolves through one gate, `common/ai_access.py`
(`resolve_ai_access(tenant, user)`):

- platform kill switch `ai_agent_enabled` (503 when off),
- the tenant's plan includes `ai_assistant` (402 without a subscription,
  403 without the feature),
- the role's granted AI mode — `tenants.RoleAISetting`, **default off**
  (a missing row IS the off state) — capped by the plan's
  `SubscriptionPlan.ai_level` ceiling and, for `STAFF`, at `restricted`.

Modes: `off` | `restricted` (chat assistant only) | `full` (chat +
generation tools + `agent_api` where the plan includes it). The chat
surfaces need `restricted`+, the design assistants need `full`
(`require_ai_mode`). `SUPER_ADMIN` has no role row: its mode is the
platform setting `ai_superadmin_mode` (default `off`). Tenant scope and
own-chat-only sessions remain enforced by
`AIChatSession.resolve_for_tenant`.

## Tasks and middleware

- `tasks.py` → `cleanup_expired_ai_chat_sessions` (Celery, `default` queue,
  daily 3 AM): sweep 1 clears sessions past `expires_at`; sweep 2 clears
  sessions whose owner has no valid refresh token (the login is gone) or has
  no owner at all.
- `schedule.py` → single source of truth for that schedule; `apps.py` seeds it
  into the django-celery-beat `PeriodicTask` table (authoritative for the
  `DatabaseScheduler`) after every migrate and on first DB use of every
  process — data-only restores have been observed to drop the row, silently
  stopping the sweep.
- `middleware.py` → `AIRateLimitMiddleware` (hourly/daily AI endpoint limits on top of the global rate limiter).

## Configuration and quotas

- Vault keys: `ai_api_key`, `ai_api_base_url`, `ai_model`, `ai_cost_per_1k_tokens`, `AI_MAX_TOKENS`, `AI_TIMEOUT_SECONDS`, plus `ai_agent_api_key` / `ai_agent_base_url` for the Agent Zero proxy.
- Quotas: plan limit `ai_queries_month`; every AI surface resolves through the plan+role gate (`common/ai_access.py`): `ai_assistant` plan feature, the plan's `ai_level` ceiling, the role's granted AI mode (default off), and the `ai_agent_enabled` platform kill switch.

## Change control

| Version | Date | Description of Changes |
|---------|------|------------------------|
| 2.2 | 2026-12-08 | AI access gating unified as plan ceiling × per-role mode (`common/ai_access.py`): every role defaults to off, STAFF capped at `restricted`, SUPER_ADMIN via `ai_superadmin_mode`; chat needs `restricted`+, design assistants `full`. |
| 2.1 | 2026-12-08 | Chat session lifecycle made login-mirrored: logout/password-reset clears, per-user context resolution, supersession cleanup, sweep of sessions whose owner is no longer logged in, schedule seeding (`schedule.py`, `apps.py`), lifetime clamped to the refresh-token window. |
| 2.0 | 2026-12-08 | Rewritten against current code. |

1. All changes to this document MUST be recorded in the Revision History table above.
2. Status transitions: `draft` → `review` → `approved` → `active` → `deprecated` → `archived`.
3. Changes after `approved` status require a new version number and re-approval.
4. Minor corrections (typos, formatting) increment the minor version (e.g., 1.0 → 1.1).
5. Major changes (new requirements, scope changes) increment the major version (e.g., 1.0 → 2.0).
6. Deprecated documents are hard-deleted; git history is the audit trail.
7. All dates in this document use ISO 8601 format (`YYYY-MM-DD`).
