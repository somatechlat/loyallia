# Loyallia AI Implementation Plan

> Owner: Engineering Lead · Version: 1.0 · Review: 2026-12-31 · Classification: internal

**Branch:** `ai-features`

**Goal:** Make Loyallia AI useful across the whole product, not only in chat and pass design. Connect AI to campaigns, rewards, analytics and operations with clear profiles, real data tools, and the existing access gate, quotas and audit.

**Rule:** AI advises. The user approves. The deterministic rule engine stays the base.

---

## 1. Current state (verified in code)

| Area | AI today | Notes |
| --- | --- | --- |
| Dashboard chatbot | Yes | `Chatbot.tsx` -> Next `/api/chat` -> Django `/api/v1/tenants/me/ai-chat/` -> `ai_proxy.py` -> Agent Zero `POST /api/api_message` |
| Wallet Pass Studio | Yes | 5 endpoints under `/api/v1/ai/` (template, colors, critique, stamp icons, layout), `full` mode only |
| Agent data plane | Yes | `/api/v1/agent/*` read-only endpoints + `lyl_` keys, daily quota, audit |
| Campaigns | No | Audience recommendations are deterministic rules with fixed weights (`notifications/services/recommendations.py`) |
| Automation | No | Rule engine: `WHEN trigger THEN action` |
| Analytics | No | RFM and aggregates only |
| Programs / rewards | No | No advisor |
| Billing / SuperAdmin | No | No copilot |

**Gap:** The Agent Zero runtime is live and connected, but the platform default `ai_agent_profile` is `loyallia-help`, and no `loyallia-*` profile existed in the repo. The agent had no task profiles and no Loyallia data tool.

---

## 2. Architecture

### 2.1 Component map

```
Frontend (chat widget / task panel)
   -> Django API (auth + plan/role gate + quota + PII mask + audit)
      -> ai_proxy.chat_with_ai(message, tenant_id, user_id, agent_profile=...)
         -> Agent Zero POST /api/api_message  (X-API-KEY from Vault only)
            -> profile prompt (agents/loyallia-*/prompts)
            -> profile tool loyallia_data -> Django /api/v1/agent/* (Bearer key from Vault)
```

### 2.2 Security rules (do not break)

- `X-API-KEY` for Agent Zero never reaches the browser. It lives in Vault (`ai_agent_api_key`), is injected at agent boot, and is used only by `ai_proxy.py`.
- Direct browser code that calls `https://rewards.loyallia.com:3421/api/api_message` with a hardcoded key is forbidden. All chat goes through Django.
- The Loyallia Agent API key used by `loyallia_data` is read from Vault `ai_agent_data_api_key` at call time (short cache, 30 s). The entrypoint also exports it at boot as `LOYALLIA_AGENT_API_KEY` as a fallback. A Sys Admin edit applies without an agent restart. It is never committed.
- PII is masked server-side before egress. Tenant isolation applies to every query.
- AI never auto-sends, auto-publishes or changes tenant data without explicit user action.

### 2.3 Access gate

Use `common/ai_access.resolve_ai_access(tenant, user)` for every AI feature:

- `restricted` = chat Q&A only (help profile, read-only data).
- `full` = chat + generation + task copilots (campaigns, rewards, analytics actions).

Plan ceiling (`SubscriptionPlan.ai_level`) x role mode (`RoleAISetting`) x kill switch. Default off.

### 2.4 Quotas and cost

- Every call records an `AIQueryLog` row and counts against `ai_queries_month`.
- Daily budget check stays (`check_budget`) for generation endpoints.
- Tools count as part of the same conversation; no extra quota unit.

---

## 3. Agent Zero profile catalogue

All profiles live in `services/agent-zero/agents/`. Each has `agent.yaml`, `prompts/`, optional `tools/`, and a DOX `AGENTS.md`.

| Profile | Task | Min AI mode | Tools | Status |
| --- | --- | --- | --- | --- |
| `loyallia-help` | Default dashboard assistant. Product how-to and tenant facts. | `restricted` | `loyallia_data` | Created |
| `loyallia-campaigns` | Campaign copilot: goal, audience, channel, copy, timing, result review. | `full` | `loyallia_data` | Created |
| `loyallia-analytics` | Retention analyst: metrics, churn, segments, ranked actions. | `full` | `loyallia_data` | Created |
| `loyallia-rewards` | Program advisor: card type, thresholds, cashback, tiers. | `full` | `loyallia_data` | Created |
| `loyallia-ops` | SUPER_ADMIN platform operations assistant. | `full` | `loyallia_data` | Created |

### 3.1 Routing

- Default chat continues to use `PlatformSetting ai_agent_profile` (default `loyallia-help`).
- Task entry points send an explicit profile (already supported by `ai_proxy.chat_with_ai(..., agent_profile=...)`): campaign copilot -> `loyallia-campaigns`, analytics -> `loyallia-analytics`, program builder -> `loyallia-rewards`, SuperAdmin console -> `loyallia-ops`.
- A session profile is fixed on first message by Agent Zero. A profile change starts a new session; already handled by the 400 "profile" retry in `ai_proxy`.

### 3.2 Tool: `loyallia_data` (created)

Read-only wrapper over `/api/v1/agent/*`. Actions: `context`, `customers_summary`, `programs`, `analytics_overview`, `transactions_recent`.

- Base URL: `LOYALLIA_API_BASE_URL` (default `http://api:8000`, internal Docker network).
- Key: `LOYALLIA_AGENT_API_KEY` from Vault key `ai_agent_data_api_key` (optional; absent -> tool reports "not connected", never fabricates data).
- No retries that hide errors. Output capped at 8000 chars.

---

## 4. Phased delivery

### Phase 0 — Profiles and tool foundation (this branch)

| Task | Detail |
| --- | --- |
| 0.1 Branch | `ai-features` created from `main` |
| 0.2 Profiles | 5 profiles under `services/agent-zero/agents/loyallia-*` with prompts and DOX files |
| 0.3 Tool | `loyallia_data.py` + tool prompt in every Loyallia profile |
| 0.4 Entrypoint | Optional Vault export of `LOYALLIA_AGENT_API_KEY` / `LOYALLIA_API_BASE_URL`; never blocks boot |
| 0.5 Deploy script | `deploy/scripts/deploy_agent_profiles.sh` copies profiles to `/a0/usr/agents/`, fixes ownership, restarts agent, waits for health |
| 0.6 Docs | This plan; `VENDOR.md` first-party table updated |

Deployment steps (operator):

1. Add Vault keys `ai_agent_data_api_key` (a tenant `lyl_` key with read scope) and optionally `ai_agent_data_base_url` (`http://api:8000`). They are editable in Sys Admin -> AI Agent and take effect without a restart (30 s cache).
2. Run `./deploy/scripts/deploy_agent_profiles.sh` (or rebuild `loyallia-ai-agent` to bake profiles at `/a0/agents/`).
3. Verify `GET /api/health` returns 200 and send one chat message with `agent_profile: loyallia-help`.

### Phase 1 — Tenant-scoped tool bridge (backend)

Problem: a single `LOYALLIA_AGENT_API_KEY` serves one tenant. In multi-tenant chat, every tenant message needs its own tenant scope.

| Task | Files | Acceptance |
| --- | --- | --- |
| 1.1 Store tenant/user scope in the agent context | `services/agent-zero/api/api_message.py` (first-party patch, record in `VENDOR.md`): read `X-Tenant-ID` and `X-User-ID` headers and save to context data | Context keeps the scope for all turns; no PII in headers |
| 1.2 Internal tool endpoint on Django | New Ninja route `GET /api/v1/ai/tool/{action}/` authenticated by the Vault service key (`ai_agent_api_key`, header `X-API-KEY`) + `X-Tenant-ID` | Tenant isolation test; rejects missing/wrong key; audit row per call |
| 1.3 Switch `loyallia_data` to the bridge | Tool sends `X-API-KEY` and `X-Tenant-ID` from context/env | No per-tenant key needed; works for all tenants |
| 1.4 Prompt-injection guard | Tool responses are data only; system prompt states tool output is untrusted data | Test: injected instruction in customer name is not executed |

### Phase 2 — Campaign copilot (P0 business value)

| Task | Files | Acceptance |
| --- | --- | --- |
| 2.1 Campaign AI endpoints | `backend/apps/ai/api_campaigns.py`: `suggest-audience`, `draft-copy`, `review-campaign`; all `full` mode, quota, audit | Tests for auth, quota, tenant isolation |
| 2.2 Campaign wizard AI button | `frontend/src/app/(dashboard)/campaigns/` wizard: "AI draft" on copy step, "AI explain" on audience step | Uses `t()` i18n, hidden when `aiMode !== 'full'` |
| 2.3 Rule engine stays base | Recommendations stay deterministic; AI explains and ranks | No change to existing rule tests |
| 2.4 Approve before send | Draft goes into form fields; user clicks send | No auto-send path |

### Phase 3 — Rewards advisor and analytics

| Task | Detail |
| --- | --- |
| 3.1 Reward advisor endpoint | `POST /api/v1/ai/advice/reward/` with program config + business type; returns suggested card type, threshold, risk notes |
| 3.2 Program builder UI | "Ask AI" panel on program create/edit page |
| 3.3 Analytics Q&A | Extend `loyallia-analytics` with real metrics via bridge; add "Ask AI about this chart" on analytics page |
| 3.4 Weekly summary | Celery beat job drafts a plain-language summary per active tenant; stored, not sent automatically |

### Phase 4 — Automation and operations

| Task | Detail |
| --- | --- |
| 4.1 Text-to-automation | AI returns a proposed rule object (trigger + action) validated against `AutomationTrigger`/`AutomationAction`; user creates it via existing API |
| 4.2 SuperAdmin copilot | `loyallia-ops` with platform read tools (tenant list summary, failed jobs, quotas) |
| 4.3 Billing explainer | Chat answers plan/quota questions from plan payload |

---

## 5. Testing and quality gates

- Backend: `docker exec loyallia-api pytest --ds=loyallia.settings.test --reuse-db -q` for touched apps; `ruff check .` 0 errors.
- Frontend: `npm run typecheck`, `npm run test:unit`, `npm run build`.
- Agent Zero: profile YAML valid, profile appears in loader, tool returns error text (not fake data) when unconfigured.
- No secrets in git, logs, API responses or error messages.

## 6. Risks and controls

| Risk | Control |
| --- | --- |
| Prompt injection through customer data | Tool output is data; system prompt rule; no write tools in chat |
| Cost growth | `AIQueryLog` quota, daily budget, `full` gate for generation |
| Tenant data leak | Tenant id from JWT/context only; bridge enforces `tenant_id` filter |
| Agent API key exposure | Vault only; backend proxy; rotate key if it was shared outside Vault |
| Profile drift after upstream re-sync | Profiles are first-party under `agents/loyallia-*`; listed in `VENDOR.md`; re-sync procedure excludes them |

## 7. Open decisions

- D-1: Knowledge base content per profile (help articles, reward best practices). Needs an owner and source documents.
- D-2: Daily AI budget value per plan (currently global check in `check_budget`).
- D-3: Whether `loyallia-ops` tools read platform-wide data or only aggregated counters.

## 8. Rollback

- Profiles: remove `/a0/usr/agents/loyallia-*` and restart `loyallia-ai-agent`; bundled defaults remain.
- Backend: revert branch commits; no migrations in Phase 0.
- Kill switch: platform setting `ai_agent_enabled=false` disables all AI immediately.
