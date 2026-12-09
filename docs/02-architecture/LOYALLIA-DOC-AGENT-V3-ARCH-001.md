---
title: "LOYALLIA — Agent Architecture: Agent Zero Integration, Plan Binding, Conversation Lifecycle, Tenant Isolation & Scale"
document_id: "LOYALLIA-DOC-AGENT-V3-ARCH-001"
version: "2.0"
status: "draft"
last_updated: "2026-12-08"
author: "Engineering Lead"
owner: "Engineering Lead"
approver: "Product Owner"
classification: "Internal Use"
confidentiality: "Internal — Restricted to Engineering and Product teams"
review_cycle: "Upon each major release, or annually (whichever comes first)"
standard: "ISO/IEC 27001:2022, ISO 9001:2015, ISO/IEC 42010:2011"
parent_document: "LOYALLIA-DOC-ARCHITECTURE"
---

## DOCUMENT CONTROL

| Field | Details |
|-------|---------|
| **Document ID** | LOYALLIA-DOC-AGENT-V3-ARCH-001 |
| **Title** | LOYALLIA — Agent Architecture: Agent Zero Integration, Plan Binding, Conversation Lifecycle, Tenant Isolation & Scale |
| **Version** | 2.0 |
| **Date** | 2026-12-08 |
| **Author** | Engineering Lead |
| **Approver** | Product Owner |
| **Owner** | Engineering Lead |
| **Classification** | Internal Use |
| **Confidentiality** | Internal — Restricted to Engineering and Product teams |
| **Review Cycle** | Upon each major release, or annually (whichever comes first) |
| **Status** | draft |
| **Standard** | ISO/IEC 27001:2022, ISO 9001:2015, ISO/IEC 42010:2011 |
| **Parent Document** | LOYALLIA-DOC-ARCHITECTURE |
| **Supersedes** | LOYALLIA-DOC-AGENT_ARCHITECTURE (V1/V2 as-built) — merged into this document and hard-deleted 2026-12-08 |
| **Language** | English |
| **Format** | Markdown (.md) |
| **Location** | `docs/02-architecture/LOYALLIA-DOC-AGENT-V3-ARCH-001.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 2.1 | 2026-12-08 | Engineering Lead | Conversation lifecycle made **login-mirrored**: the session is kept open while the user stays logged in and cleared when the login ends (logout, password reset, supersession by a new conversation, daily sweep of sessions whose owner holds no valid refresh token). `resolve_for_tenant()` now scopes contexts per (tenant, user) — R-LC-02/04/07 and the invariant updated; R-API-02 lifetime clamp changed from `1…168` (default 24) to the refresh-token window `1…720` (default 720). The daily sweep's schedule is seeded into the django-celery-beat table (`apps.ai.schedule` / `apps.ai.apps`) after a baseline restore was found to have dropped it, silently stopping cleanup. |
| 2.0 | 2026-12-08 | Engineering Lead | Merged the predecessor LOYALLIA-DOC-AGENT_ARCHITECTURE into this document (plan binding matrix, enforcement rules, profile catalogue, defect register D-01…D-16, live production evidence) and hard-deleted it as a duplicate. Verified the whole document against code on 2026-12-08: corrected the `project_name` claims (the field is **not** yet forwarded by `ai_proxy`), clarified that `ended_at`/`end_reason` are V3 target fields not present in the current `AIChatSession` model, and confirmed the 8000-char edge cap, the `ai_agent_context_lifetime_hours` clamp (1…168, default 24), the `api_message`/`api_terminate_chat` contract and the pinned vendor SHA against `services/agent-zero/VENDOR.md`. |
| 1.0 | 2026-10-16 | Engineering Lead | Initial release (Agent V3 program baseline: vendored Agent Zero, contract, lifecycle, `project = tenant` targets, scale architecture). |

### Distribution List

| Recipient | Role | Purpose |
|-----------|------|---------|
| Engineering Lead | Author / Owner | Maintains document |
| Product Owner | Approver | Architecture, plan/feature matrix validation |
| Security Officer | Reviewer | Trust boundaries, tenant isolation and secret handling validation |
| QA Lead | Reviewer | Requirement traceability and test coverage validation (feeds LOYALLIA-DOC-AGENT-V3-TEST-001) |

### Related Documents

| Document ID | Title | Relationship |
|-------------|-------|-------------|
| LOYALLIA-DOC-ARCHITECTURE | System Architecture | Parent |
| LOYALLIA-DOC-AGENT_ARCHITECTURE | AI Agent Architecture (V1/V2 as-built) | Superseded — content merged here (§8, §12, §13, §14) and file deleted |
| LOYALLIA-DOC-SRS-007-AI-INTEGRATION | Wallet Studio AI Integration SRS (Groq API) | Reference (design-endpoint AI surface) |
| LOYALLIA-DOC-MAINT-PLAN-001 | Software Maintenance Plan | Reference (release gates, vendor-sync of the Agent Zero fork) |
| LOYALLIA-DOC-AGENT-V3-TEST-001 | Agent Test & Verification Plan | Verification |
| LOYALLIA-RULES-001 | Loyallia Agent Rules And Coding Standards | Reference |
| LOYALLIA-AGENTS-001 | Loyallia Agent Instructions | Reference |
| LOYALLIA-DOC-API-REFERENCE | API Reference (generated from OpenAPI) | Subject (HTTP surface) |
| LOYALLIA-DOC-BE-AGENT-API-001 | Agent API (backend/apps/agent_api/README.md) | Subject |
| LOYALLIA-DOC-BE-AI-001 | AI App (backend/apps/ai/README.md) | Subject |

### Change Control Process

1. All changes to this document MUST be recorded in the Revision History table above.
2. Status transitions: `draft` → `review` → `approved` → `active` → `deprecated` → `archived`.
3. Changes after `approved` status require a new version number and re-approval.
4. Minor corrections (typos, formatting) increment the minor version (e.g., 1.0 → 1.1).
5. Major changes (new requirements, scope changes) increment the major version (e.g., 1.0 → 2.0).
6. Deprecated documents are hard-deleted; git history is the audit trail.
7. All dates in this document use ISO 8601 format (`YYYY-MM-DD`).

## DOCUMENT APPROVAL

| Role | Name | Signature | Date | Decision |
|------|------|-----------|------|----------|
| Engineering Lead | — | — | 2026-12-08 | Submitted |
| Product Owner | — | — | — | Pending Review |
| Security Officer | — | — | — | Pending Review |
| QA Lead | — | — | — | Pending Review |

### Document Lifecycle

| State | Date | Actor | Notes |
|-------|------|-------|-------|
| Draft | 2026-10-16 | Engineering Lead | Initial Agent V3 architecture drafted from code, Agent Zero source and as-built evidence |
| Draft | 2026-12-08 | Engineering Lead | v2.0 — predecessor merged, claims re-verified against code |

### Next Review Date

| Trigger | Date | Notes |
|---------|------|-------|
| Annual review | 2026-12-31 | End of year review cycle |
| Major release | — | Triggered by major platform release or Agent V3 phase gate |

---

# LOYALLIA — Agent Architecture: Agent Zero Integration, Plan Binding, Conversation Lifecycle, Tenant Isolation & Scale

Owner: backend · Version: 1.0 · Review: 2026-12-08 · Classification: internal

> **Documento generado por agentes de IA con supervisión del equipo SomaTech LLC — sujeto a revisión y aprobación.**

## Table of Contents

1. [Purpose & Scope](#1-purpose--scope)
2. [AI Surface Inventory](#2-ai-surface-inventory)
3. [Component Architecture & Trust Boundaries](#3-component-architecture--trust-boundaries)
4. [Agent Zero Integration Contract](#4-agent-zero-integration-contract)
5. [Conversation Lifecycle State Machine](#5-conversation-lifecycle-state-machine)
6. [Context Binding Model](#6-context-binding-model)
7. [Tenant Isolation Model — `project = tenant`](#7-tenant-isolation-model--project--tenant)
8. [Plan Binding & Quota Enforcement](#8-plan-binding--quota-enforcement)
9. [Scale Architecture (Millions of Transactions)](#9-scale-architecture-millions-of-transactions)
10. [Data Flows](#10-data-flows)
11. [Configuration, Secrets & Vendor Pinning](#11-configuration-secrets--vendor-pinning)
12. [Defect Register (D-01…D-16)](#12-defect-register-d-01d-16)
13. [Failure Modes & Degradation](#13-failure-modes--degradation)
14. [Operational Resilience & Live Evidence](#14-operational-resilience--live-evidence)
15. [Acceptance Criteria](#15-acceptance-criteria)
16. [References](#16-references)

## 1. Purpose & Scope

This document is the single architecture baseline for the **agent layer of
Loyallia** (the Agent Zero integration). It defines:

- the vendored Agent Zero runtime and its integration contract with Django (`ai_proxy`);
- **plan binding** — how agent capability is gated by the tenant's subscription plan and platform settings — and quota enforcement;
- the **conversation lifecycle state machine** (active → idle-expired → ended) and its context binding;
- the **`project = tenant` isolation model** (per-tenant projects, per-tenant keys, per-tenant quotas);
- the **scale architecture** targeting millions of transactions per period;
- the as-built **defect register** (D-01…D-16) and live production evidence.

Out of scope: LLM prompt content and wallet-studio design prompts (see `LOYALLIA-DOC-SRS-007-AI-INTEGRATION`), infrastructure provisioning (see `LOYALLIA-DOC-ARCHITECTURE` / `LOYALLIA-DOC-BOOTSTRAP_ARCHITECTURE`).

**Status convention.** Columns marked *Implemented* reflect code verified on
2026-12-08 (and earlier live evidence of 2026-10-15, §14). Columns marked
*V3 target* are requirements of this program and MUST be verified per
`LOYALLIA-DOC-AGENT-V3-TEST-001` before status `approved`.

## 2. AI Surface Inventory

Every AI-facing surface of the platform, its trust zone and its authorization gate. Any new surface MUST be registered here before implementation.

| ID | Surface | Entry point (code path) | Consumer | Auth gate | Trust zone | Status |
|----|---------|------------------------|----------|-----------|-----------|--------|
| S1 | Dashboard chatbot | `frontend/src/components/chat/Chatbot.tsx` → `frontend/src/app/api/chat/route.ts` → `/api/v1/tenants/me/ai-chat/` | Tenant users (MANAGER+) | JWT Bearer + `ai_assistant` feature + `ai_queries_month` quota | Untrusted (browser) → Edge → Trusted | Implemented |
| S2 | Design endpoints (Loyallia Designer Engine) | `backend/apps/ai/urls.py`: `generate-template/`, `suggest-colors/`, `critique-design/`, `suggest-stamp-icons/`, `suggest-layout/` (`/api/v1/ai/…`) | Wallet Studio | JWT + tenant + plan quota (`AIQueryLog` per call) | Trusted (Django) → external OpenAI-compatible provider | Implemented |
| S3 | Agent data plane | `backend/apps/agent_api/` — 5 read-only GETs (`/agent/context/`, `/agent/customers/summary/`, `/agent/programs/`, `/agent/analytics/overview/`, `/agent/transactions/recent/`) | External AI agents | `AgentAPIKeyAuth` (per-tenant API key, `agent_api` feature, `api_calls_day` quota) | Trusted, API-key gated | Implemented |
| S4 | Agent key management | `backend/apps/agent_api/` — `GET/POST /agent/keys/`, `DELETE /agent/keys/{id}/` | Tenant OWNER / SUPER_ADMIN | JWT + OWNER role | Trusted | Implemented |
| S5 | Agent control plane (Django → Agent Zero) | `backend/apps/tenants/services/ai_proxy.py` → agent HTTP API (`api_message`, `api_terminate_chat`, `agent_profiles`) | Platform only (never client-direct) | Vault `ai_agent_api_key` (`X-API-KEY`) | Isolated network | `api_message` + `api_terminate_chat` Implemented; `agent_profiles` **V3 target** |
| S6 | Agent Zero UI | Container `loyallia-agent`, loopback only `127.0.0.1:34200` | Operators | Host loopback binding + agent web auth | Isolated network | Implemented |
| S7 | AI chat session lifecycle | `backend/apps/ai/chat_api.py` — `POST /me/ai-chat/session/`, `POST /me/ai-chat/end/` | Tenant users (MANAGER+) | JWT + session ownership | Trusted | Implemented |

## 3. Component Architecture & Trust Boundaries

### 3.1 Components

| # | Component | Location | Trust zone | Responsibility |
|---|-----------|----------|-----------|----------------|
| C1 | Dashboard chatbot | `frontend/src/components/chat/Chatbot.tsx` | Untrusted (browser) | Builds screen context, advisory PII mask, renders answer. **Never trusted for identity.** |
| C2 | Next.js chat proxy | `frontend/src/app/api/chat/route.ts` | Edge | Per-IP rate limit (30/min), sanitisation, size cap (≤ 8000 chars), forwards `Authorization` |
| C3 | Django AI chat endpoint | `backend/apps/tenants/api.py` → `/api/v1/tenants/me/ai-chat/` (+ `backend/apps/ai/chat_api.py` lifecycle routes) | Trusted | AuthZ (MANAGER+), plan/quota enforcement, session binding, usage metering, audit |
| C4 | AI proxy service | `backend/apps/tenants/services/ai_proxy.py` | Trusted | Vault secret injection, agent transport, server-side PII re-mask, retry, error normalisation |
| C5 | Agent Zero runtime (vendored) | `services/agent-zero/` (MIT, pinned SHA — §11) → container `loyallia-agent`, internal **:80** | Isolated network | Profile execution, tools, knowledge, memory, conversation contexts |
| C6 | HashiCorp Vault | container `loyallia-vault`, KV v2 `secret/data/loyallia/production` | Secrets authority | `ai_agent_api_key`, `ai_agent_base_url` (per-tenant `lyl_`-prefixed keys are a V3 target — §7) |
| C7 | Plan enforcement | `backend/common/plan_enforcement.py` | Trusted | Feature gates + quota limits |
| C8 | Agent data API | `backend/apps/agent_api/` | Trusted, API-key gated | Tenant-scoped read surface + key lifecycle |
| C9 | Async ingress / workers | Celery 5 (queues `pass_generation`, `push_delivery`, `default,email,billing,whatsapp_delivery,sms_delivery`), `loyallia-celery-*` | Trusted | Non-blocking agent ingress, rollup jobs (§9) |
| C10 | Context store | PostgreSQL 17.4 (`loyallia_ai_chat_sessions`, `ai_query_log`) + Agent Zero `usr/chats/ctx-<context_id>/` | Trusted / isolated | Conversation state, binding, usage ledger |

### 3.2 Trust boundaries (ASCII)

```
┌── UNTRUSTED (browser) ──────────────────────────────────────────────┐
│  C1 Chatbot (Chatbot.tsx)                                          │
└───────────────┬────────────────────────────────────────────────────┘
                │ HTTPS + JWT (Authorization: Bearer)
┌── EDGE ───────▼─────────────────────────────────────────────────────┐
│  nginx (exact-match /api/chat) → C2 Next.js route (rate limit, cap) │
└───────────────┬────────────────────────────────────────────────────┘
                │ HTTPS + JWT forwarded
┌── TRUSTED (backend-net) ────────────────────────────────────────────┐
│  C3 Django ai-chat ──► C7 plan_enforcement ──► C10 context store    │
│        │                                                            │
│        ▼                                                            │
│  C4 ai_proxy ── Vault (C6) key injection + PII re-mask              │
│        │  X-API-KEY + X-Tenant-ID + X-User-ID                       │
└────────┼───────────────────────────────────────────────────────────┘
         │ internal DNS http://ai-agent  (no public egress)
┌── ISOLATED (agent zone) ────────────────────────────────────────────┐
│  C5 Agent Zero (services/agent-zero, pinned)  :80                   │
│      project = tenant (§7) · profiles · knowledge/ · memory/        │
│      chats/ · tools · searxng · [V3: replicas + sticky routing]     │
└─────────────────────────────────────────────────────────────────────┘
```

Network boundary (as-built): C3/C4/C9/C10 sit on `backend-net`; C5 is
attached with DNS alias `ai-agent` and has **no public ingress** except the
loopback UI port `127.0.0.1:34200` (S6).

## 4. Agent Zero Integration Contract

Django talks to Agent Zero exclusively through `backend/apps/tenants/services/ai_proxy.py`. The contract below is derived from Agent Zero source (`api/api_message.py`, `helpers/api.py`) and MUST be re-verified on every vendor-sync (LOYALLIA-DOC-MAINT-PLAN-001 §6).

| Endpoint | Method | Purpose | Auth | Request (key fields) | Response | Status |
|----------|--------|---------|------|----------------------|----------|--------|
| `/api/api_message` | POST | Send a user message into a conversation context | `X-API-KEY` = Vault `ai_agent_api_key` (compared to `settings.mcp_server_token`; missing → `401 API key required`, wrong → `401 Invalid API key`) | `context_id?`, `message`, `attachments[]`, `lifetime_hours` (> 0, default 24) | `{context_id, response}` | Implemented |
| `/api/api_terminate_chat` | POST | Explicitly end a conversation context (state `ENDED`, §5) | `X-API-KEY` | `user`, `context_id` | acknowledgement; unknown context → 404 (idempotent: treated as terminated) | Implemented |
| `/api/agent_profiles` | GET | List available agent profiles for server-side selection and audit | `X-API-KEY` | — | profile catalogue (`loyallia-help`, `loyallia-campaigns`, …) | **V3 target** (§7.3) |

Contract rules (binding):

| ID | Rule |
|----|------|
| R-API-01 | The API key never reaches the frontend; C4 injects it from Vault. Only `key_prefix` may be logged (`agent_api/auth.py` pattern). |
| R-API-02 | `lifetime_hours` MUST be > 0; Loyallia clamps it to `1 … 720` (the refresh-token window) via `ai_agent_context_lifetime_hours` (default `JWT_REFRESH_TOKEN_LIFETIME_DAYS * 24`) — `backend/apps/tenants/api.py`. The conversation mirrors the login session: kept open while the user stays logged in, cleared when the login ends (§5). |
| R-API-03 | A context keeps the `agent_profile` it was created with; profile changes on an existing context are rejected by the agent and MUST NOT be attempted (see R-LC-04). |
| R-API-04 | On `404 unknown context`, C4 retries **once** without `context_id` (transparent fresh session) instead of failing the user. |
| R-API-05 | Transport failures normalise to HTTP 503 `AI_ASSISTANT_UNAVAILABLE`; the platform never fabricates an answer. |
| R-API-06 | Upstream bodies are logged truncated (≤ 200 chars); prompt fragments never land whole in the log pipeline. |

## 5. Conversation Lifecycle State Machine

### 5.1 States

| State | Meaning | Persistence | Entry condition |
|-------|---------|-------------|-----------------|
| **ACTIVE** | Conversation bound and resumable | `AIChatSession` row (`is_active=True`, `expires_at > now`) + agent-side `usr/chats/ctx-<context_id>/` | First successful `api_message` response issued a `context_id` and C3 bound it (`AIChatSession.bind()`) |
| **IDLE-EXPIRED** | Idle beyond `lifetime_hours`; context no longer resumable | Row remains for audit (`expires_at <= now`); agent-side context purged by agent lifetime | `expires_at` passes without a message (idle expiry) |
| **ENDED** | Explicitly terminated before expiry | `is_active=False` (`ended_at` / `end_reason` are **V3 target fields** — not yet in the model) + agent-side `api_terminate_chat` | `POST /me/ai-chat/end/`; **logout** or **password reset** (the login ends → its conversations end); a new conversation **superseding** this one; the daily sweep once the owner holds no valid refresh token; tenant deactivation; security kill |

### 5.2 Transitions

```
                 (bind on first message)
        ┌────────────────────────────────────┐
        │                                    ▼
   [ unbound ]                          [ ACTIVE ] ──── api_terminate_chat / deactivate ───▶ [ ENDED ]
                                          │   ▲                                            ▲
                       idle ≥ lifetime_hours   └── message while ACTIVE (expiry refresh)    │
                                          ▼                                                │
                                  [ IDLE-EXPIRED ] ── new message: fresh context ──────────┘ (old context never revived)
```

| ID | From | To | Trigger | Guard | Enforcement point |
|----|------|----|---------|-------|-------------------|
| R-LC-01 | unbound | ACTIVE | First `api_message` reply carries `context_id` | Reply `context_id` not already bound to a foreign tenant | `AIChatSession.bind()` — `backend/apps/ai/models.py` |
| R-LC-02 | ACTIVE | ACTIVE | Message while `expires_at > now` | `resolve_for_tenant()` passes (tenant + user + active + unexpired) | `AIChatSession.resolve_for_tenant()`; `expires_at` refreshed on each message (`bind()` refresh path) |
| R-LC-03 | ACTIVE | IDLE-EXPIRED | `expires_at <= now` (idle ≥ `lifetime_hours`) | Automatic (time) | `resolve_for_tenant()` filters `expires_at__gt=now` → expired context transparently starts a new session |
| R-LC-04 | ACTIVE | ENDED | `api_terminate_chat` (via `POST /me/ai-chat/end/`, logout / password reset — `apps.ai.services.session_lifecycle`), supersession by a new conversation, and the `apps.ai.tasks` daily sweep (expired, or owner holds no valid refresh token), tenant deactivation, admin kill switch | Caller authorised (owner of the context) | C3 terminate → C4 `terminate_context()` → agent; row sets `is_active=False` |
| R-LC-05 | IDLE-EXPIRED | — (terminal) | — | — | Old `context_id` is **never revived**; a new message creates a new context |
| R-LC-06 | ENDED | — (terminal) | — | — | `is_active=False` sessions are never resumed (`resolve_for_tenant()` filter) |
| R-LC-07 | any | fresh session | Client presents a `context_id` failing tenant/user/active/expiry checks | — | `resolve_for_tenant()` returns `None` → **no existence disclosure** (identical UX to "no context") |

Invariant: **a `context_id` never crosses tenants or users, never outlives `expires_at` in a resumable state, and never outlives its owner's login.** All three are enforced server-side (D-04 remediation, verified 2026-10-15; login mirroring verified 2026-12-08).

## 6. Context Binding Model

`AIChatSession` (`backend/apps/ai/models.py`, table `loyallia_ai_chat_sessions`, migration `ai.0004`) is the **single source of truth** for conversation binding.

| Field | Type | Binding semantics |
|-------|------|-------------------|
| `tenant` | FK → `tenants.Tenant` | Owner. Every resolution filters on it. |
| `context_id` | `CharField(128)`, **unique** | Agent-issued identifier; server-issued only — never minted by a client. |
| `agent_profile` | `CharField(64)` | Profile fixed at creation; re-sent every message (R-API-03). |
| `created_by_id` | UUID, nullable | Auditing only; not an authorization input. |
| `message_count` / `last_message_at` | counter / timestamp | Activity tracking; drives idle analysis and rollups (§9). |
| `is_active` | bool | `False` = ENDED; sessions with `is_active=False` are never resumed. |
| `expires_at` | datetime, indexed | Mirrors agent-side `lifetime_hours`; drives IDLE-EXPIRED. |

Binding rules:

| ID | Requirement | Enforcement |
|----|-------------|-------------|
| R-BD-01 | Every agent call carries the bound `context_id` **and** `X-Tenant-ID` / `X-User-ID` (opaque IDs only) | `ai_proxy.chat_with_ai()` / `terminate_context()` |
| R-BD-02 | Client-supplied `context_id` MUST resolve via `resolve_for_tenant()` before forwarding; foreign/expired/inactive → `None` → fresh session | `AIChatSession.resolve_for_tenant()` |
| R-BD-03 | Concurrent first-bind of the same `context_id` adopts the winner row; adoption by a **different** tenant is refused and logged as a security anomaly | `AIChatSession.bind()` `IntegrityError` path |
| R-BD-04 | Chat content never enters the usage log — metadata only (`message_chars`, `agent_profile`) | `CostTracker.record_cost(request_data=…)` |
| R-BD-05 | Profile selection is server-derived (bound session or `PlatformSetting` `ai_agent_profile`); the request body can never choose a profile | `tenants/api.py:ai_chat_proxy` |

## 7. Tenant Isolation Model — `project = tenant`

Agent Zero's native isolation primitive is the **project**. The target model binds it one-to-one to the tenant: **`project = tenant`**. Nothing agent-side should be shared across tenants.

### 7.1 Isolation layers

| Layer | Mechanism | Keying | Current (as-built, verified 2026-12-08) | V3 target |
|-------|-----------|--------|------------------------------------------|-----------|
| Conversation | `AIChatSession` tenant binding | `context_id` unique + tenant FK | Implemented | — |
| Project | Agent Zero `project_name` set to the tenant slug on every `api_message` | `project_name = tenant.slug` | **Not yet wired** — `ai_proxy` does not currently forward `project_name` (the agent runs in its default project scope) | Forward + enforce server-side; agent rejects cross-project context access |
| Files & memory | Per-tenant `knowledge/`, `memory/`, `chats/` directories | `usr/<tenant-slug>/…` | Per-tenant directories (R-ISO-05) | Physical per-tenant root + deny-by-default path traversal guard |
| Secrets | Per-tenant keys in Vault KV v2 | `lyl_<tenant-slug>_<purpose>` | Platform-level `ai_agent_api_key` only | Per-tenant keys allowlisted; `put_secret` SUPER_ADMIN-only, audited (`common.vault.put_secret`) |
| Data plane | `agent_api` read surface | `require_tenant()` on all routes | Implemented (5 GETs) | Rollup-backed analytics (§9) |
| Quotas | Plan limits | `ai_queries_month`, `api_calls_day` per tenant | Implemented (`check_plan_limit`) | Per-project agent-side quotas mirrored from plan |

> Note: the `lyl_` prefix today identifies **AgentAPIKey raw keys** (`lyl_<token>`,
> `backend/apps/agent_api/models.py`); the per-tenant Vault `lyl_<tenant>_<purpose>`
> naming above is the V3 target keying and is not yet in use.

### 7.2 Isolation invariants

| ID | Invariant | Verification (see LOYALLIA-DOC-AGENT-V3-TEST-001 T4) |
|----|-----------|------|
| R-TI-01 | Two tenants presenting the same `context_id` each resolve only their own binding | `resolve_for_tenant()` tenant filter; E2E T4 |
| R-TI-02 | A `project_name` for tenant A can never read tenant B's knowledge/memory/chats | Per-tenant project roots; integration tests |
| R-TI-03 | Per-tenant keys are only readable by their owning tenant's runtime path | Vault policy + allowlist; security review |
| R-TI-04 | Quota exhaustion of tenant A never throttles tenant B | Per-tenant counters; load test §9 |
| R-TI-05 | Agent-side logs/traces contain tenant opaque IDs, never tenant names or PII | Log review; PII re-mask in C4 |

### 7.3 Profile → plan gating

Profiles are selected server-side (R-BD-05) from the plan matrix of §8
(Trial → `loyallia-help`; Enterprise → full catalogue; Starter/Professional →
denied until D-14 is decided). V3 adds `GET /api/agent_profiles` so C3 can
validate the configured `ai_agent_profile` against the catalogue at startup
and fail closed on unknown profiles (role→profile gating is E2E case T5).

**Profile catalogue:**

| Profile | Purpose | Plan tier |
|---------|---------|-----------|
| `loyallia` | Platform expert (architecture, APIs, schema) | Internal / Enterprise |
| `loyallia-developer` | Code, tests, deployment | Internal only |
| `loyallia-help` | Dashboard assistant, screen context | Trial, Enterprise |
| `loyallia-support` | First-line customer support | Trial, Enterprise |
| `loyallia-campaigns` | Objectives, audience, copy, channels | Enterprise |
| `loyallia-analytics` | Metrics explanation, anomalies | Enterprise |
| `loyallia-onboarding` | Product tour, public campaigns | Enterprise |
| `loyallia-builder` | Wallet/program creation wizard guidance | Enterprise |

## 8. Plan Binding & Quota Enforcement

Agent capability is bound to the tenant's subscription plan. Authoritative
source: `backend/apps/billing/fixtures/subscription_plans.json` (verified
2026-12-08).

| Plan | `ai_assistant` | `agent_api` | `ai_queries_month` | `api_calls_day` | Agent profile | Net capability |
|------|----------------|-------------|--------------------|-----------------|---------------|----------------|
| Trial | ✅ | ✅ | 999999 | 999999 | `loyallia-help` | Chat assistant |
| Starter | ❌ | ❌ | **0** | **0** | — (denied) | No agent access |
| Professional | ❌ | ❌ | 500 | 100 | — (denied by flag) | **Conflict — see §8.1** |
| Enterprise | ✅ | ✅ | 2000 | 500 | `loyallia-help`, `loyallia-campaigns`, `loyallia-analytics`, `loyallia-onboarding` | Full catalogue |

### 8.1 Open conflict (requires Product Owner decision)

`Professional` allocates a **500/month AI quota and 100/day API quota** yet **does not carry the `ai_assistant` feature flag**. Because `ai_chat_proxy` gates on `check_feature_access(tenant, "ai_assistant")`, Professional tenants are denied at the feature gate while holding an unused quota.

Two coherent resolutions (do **not** change silently — pricing decision):

- **Option A:** add `ai_assistant` to Professional features → quota becomes reachable (recommended if Professional was meant to include AI).
- **Option B:** set Professional `max_ai_queries_month = 0` and `max_api_calls_day = 0` → intent becomes "no AI on Professional", consistent with Starter.

Status: **Pending Product Owner decision** (defect D-14). Until decided, code preserves current behaviour (feature gate wins) so no entitlement changes without approval.

### 8.2 Enforcement rules

| Rule | Statement | Enforcement point |
|------|-----------|-------------------|
| R-PLAN-01 | No agent call without the `ai_assistant` feature | `check_feature_access()` before transport |
| R-PLAN-02 | No agent call beyond `ai_queries_month` | `plan_limit_guard(tenant, "ai_queries_month")` / `check_plan_limit(..., write=True)` before transport |
| R-PLAN-03 | Every successful agent call increments `AIQueryLog` for its tenant | `AIQueryLog.objects.create(tenant=..., endpoint=chat)` after transport |
| R-PLAN-04 | `max_ai_queries_month <= 0` means feature unavailable | `check_plan_limit()` raises 403 when `limit <= 0` |
| R-PLAN-05 | Platform settings may only **tighten**, never widen, plan limits | Settings precedence §11 |
| R-PLAN-06 | External agent keys (`AgentAPIKeyAuth`) are gated by the `agent_api` feature and the `api_calls_day` quota, counted via `AgentAPICallLog` | `backend/apps/agent_api/auth.py`, `common/plan_enforcement.py` |

## 9. Scale Architecture (Millions of Transactions)

Target: sustained **millions of transactions per billing period** across all tenants, with analytics reads that do not degrade with raw transaction volume.

### 9.1 Scale mechanisms

| # | Mechanism | Description | Current (as-built) | V3 target |
|---|-----------|-------------|--------------------|-----------|
| K1 | **Context store** | Conversation state in PostgreSQL (`loyallia_ai_chat_sessions`) as system of record; agent-side `ctx-<id>` artefacts treated as ephemeral cache with TTL = `lifetime_hours` | Implemented (DB binding) | Context store partitioned by `tenant_id`; purge job for IDLE-EXPIRED artefacts |
| K2 | **Async ingress** | Agent traffic accepted synchronously for latency, but metering, audit fan-out, rollups and termination sweeps run through Celery queues so request threads never block on analytics | Partial (audit + cost tracking inline) | Metering/rollup offloaded to Celery; bounded ingest queue with backpressure (429 at edge) |
| K3 | **Rollup-backed analytics** | `agent_api` analytics endpoints read pre-aggregated rollup tables (hourly/daily per tenant) instead of scanning raw `transactions` | Raw queries over recent data | Rollup tables + refresh cadence (≤ 15 min staleness); raw only for "recent 50" drill-down |
| K4 | **Sticky routing** | Requests for an existing `context_id` route to the replica holding its warm context: `hash(context_id) % replicas` at the edge/proxy; bind-time affinity for new contexts | Single container | Consistent-hash sticky routing across agent replicas; documented cache-miss fallback (context reload from K1) |
| K5 | **Horizontal replicas** | N `loyallia-agent` replicas behind the internal DNS name; stateless C3/C4 replicas already scale horizontally | 1 agent container | ≥ 2 replicas; health-gated rollout; per-replica context warm-up budget |

### 9.2 Capacity & service targets (to be ratified at Phase 1 gate)

| Metric | Target | Measurement |
|--------|--------|-------------|
| Chat message latency (P50 / P95) | ≤ 2.5 s / ≤ 8 s | k6 + server timings |
| Ingest throughput | ≥ 50 msg/s sustained platform-wide | k6 ramp-arrival-rate |
| Analytics endpoint (rollup-backed) P95 | ≤ 500 ms at 10⁶ transactions/tenant | k6 + seeded data |
| Context isolation violations | **0** | T4 suite + audit log |
| Quota accuracy | 100% of calls metered exactly once (no TOCTOU double-charge) | integration + load |
| Availability of chat path (degraded agent excluded) | 99.5% monthly | Prometheus/Loki + Alertmanager |

### 9.3 Scaling data flow (mermaid)

```mermaid
flowchart LR
  subgraph Edge
    NG[nginx exact-match /api/chat]
    NX[Next.js route C2]
  end
  subgraph Trusted["backend-net"]
    DJ[C3 Django ai-chat]
    PX[C4 ai_proxy]
    Q[(Celery queues K2)]
    DB[(Context store K1\nPostgreSQL)]
    RU[(Rollup tables K3)]
  end
  subgraph AgentZone["Isolated agent zone"]
    R1[agent replica 1]
    R2[agent replica 2]
    RN[agent replica N]
  end
  NG --> NX --> DJ
  DJ --> DB
  DJ --> Q
  DJ --> PX
  PX -->|"hash(context_id) sticky K4"| R1
  PX --> R2
  PX --> RN
  Q --> RU
```

## 10. Data Flows

### 10.1 Chat message (as-built + V3 annotations)

```mermaid
sequenceDiagram
  participant B as Browser (C1)
  participant E as Next.js (C2)
  participant D as Django (C3)
  participant P as ai_proxy (C4)
  participant V as Vault (C6)
  participant A as Agent Zero (C5)
  B->>E: POST /api/chat {message, context_id}
  E->>E: rate limit 30/min, sanitise, ≤8000 chars
  E->>D: POST /api/v1/tenants/me/ai-chat/ (JWT)
  D->>D: MANAGER+ → feature ai_assistant → quota ai_queries_month (atomic w/ meter)
  D->>D: resolve_for_tenant(context_id) → bind or fresh
  D->>P: chat_with_ai(message, context_id, agent_profile)
  P->>V: get_secret(ai_agent_api_key / ai_agent_base_url)
  P->>P: server-side PII re-mask
  P->>A: POST /api/api_message (X-API-KEY, X-Tenant-ID, X-User-ID)
  Note right of P: [V3 target] project_name=tenant on this call — not yet forwarded
  A-->>P: {context_id, response}
  P-->>D: result (404-context → one fresh-session retry)
  D->>D: AIChatSession.bind() + finalize AIQueryLog + audit
  D-->>B: {response, context_id}
  Note over D,A: ENDED path (implemented): D->>P->>A api_terminate_chat(context_id)
```

### 10.2 Data classification along the flow

| Data | Where it flows | Control |
|------|----------------|---------|
| User message content | C1 → C2 → C3 → C4 → C5 | Advisory mask C1; authoritative re-mask C4; never in usage logs (R-BD-04) |
| `context_id` | C3 ↔ C5 | Server-issued, tenant-bound, unique |
| Tenant/user identity | C3 → C5 headers | Opaque IDs only (no names, no PII) |
| `ai_agent_api_key` | C6 → C4 memory | Never logged, never returned, derived at agent side |
| Usage/cost records | C3 → `ai_query_log` | Metadata only; per-tenant indexes |

## 11. Configuration, Secrets & Vendor Pinning

### 11.1 Configuration precedence

Resolution order (highest wins):

1. **Vault secrets** (`ai_agent_api_key`, `ai_agent_base_url`) — secret material never in `.env`, code, or Git.
2. **`PlatformSetting`** runtime overrides — SUPER_ADMIN only, audited, allowlisted.
3. **Django settings** (`AI_AGENT_BASE_URL` fallback) — safe defaults only.
4. **Compiled defaults** in code.

Hard constraints (AGENTS.md absolute rules):

- `ai_agent_base_url` MUST be an internal DNS name on `backend-net` (no public URL unless explicitly designed and approved).
- Model identifiers are settings, never hardcoded literals.
- Agent Zero `settings.mcp_server_token` MUST equal Vault `ai_agent_api_key`; provisioning reads Vault, values are never hand-typed or logged.

**Key synchronisation (implemented):** Agent Zero's `mcp_server_token` is *derived*, not stored — `urlsafe_b64(sha256(runtime_id:auth_login:auth_password))[:16]`, regenerated on every settings normalisation and never persisted into `settings.json`. The only correct sync direction is therefore **agent → Vault**: `deploy/scripts/sync_agent_config.sh` reads the derived token through the agent's own interpreter, writes it to Vault `ai_agent_api_key` via `common.vault.put_secret` (allowlisted key, idempotent compare-before-write, stdin-only transport, api/celery restart on change). Vault `ai_agent_base_url` changes only through the audited SUPER_ADMIN integrations endpoint (`PUT /api/v1/admin/platform/integrations/ai_agent/secret/`), which allowlists the key and validates `http(s)://host[:port]` format.

**Write-path fallback (implemented):** the `loyallia-app` Vault policy grants `["read","create","update"]` but not `patch`. `put_secret` therefore treats a PATCH `403` (alongside 404/405/415) as "patch unsupported" and falls back to read-merge-write POST using the `update` capability; a genuine lack of write permission still fails closed and returns `False`. Covered by `backend/tests/test_vault_put_secret.py`.

**Bootstrap safety (implemented):** `deploy/vault/init.sh` seeds non-destructively — when the secret document already exists it patches only *missing* keys instead of replacing the document, so operator/Sys Admin configuration survives a Vault container recreation (host reboot, `compose up`). Proven live: a full `vault-init` re-run preserved `ai_agent_base_url` and `ai_agent_api_key` unchanged (2026-10-15, §14).

### 11.2 Vendored Agent Zero

| Item | Value |
|------|-------|
| Upstream | `agent0ai/agent-zero` |
| License | MIT (license text preserved at `services/agent-zero/LICENSE`) |
| Vendor location | `services/agent-zero/` |
| Pinned upstream release | tag `v2.14`, commit `ff2a5b9c9c4e490ba38dd7c313e779510bb2071a` (recorded in `services/agent-zero/VENDOR.md`) |
| Loyallia fork delta | Loyallia patches recorded as a patch series in `VENDOR.md` (`project` isolation, profile catalogue, contract endpoints) |
| Sync procedure | LOYALLIA-DOC-MAINT-PLAN-001 §6 (vendor-sync); contract re-verification required after every sync (§4) |
| Derived API key | `mcp_server_token` = `urlsafe_b64(sha256(runtime_id:auth_login:auth_password))[:16]`, never persisted; synced agent → Vault by `deploy/scripts/sync_agent_config.sh` |

## 12. Defect Register (D-01…D-16)

Merged from the predecessor as-built document. Status values: **Fixed**
(remediated + verified, see §14), **Partial** (applied in config, container
pending), **Open**. Original detection evidence is preserved in the doc
history (v1.1 of LOYALLIA-DOC-AGENT_ARCHITECTURE).

| ID | Defect | Severity | Status |
|----|--------|----------|--------|
| D-01 | Agent `mcp_server_token` empty → every call `401` | Critical | **Fixed** — token derived + synced to Vault `ai_agent_api_key` (§11.1); live call with Vault key → 200 |
| D-02 | Transport URL omitted `/api/` prefix → `404` | Critical | **Fixed** — `AGENTS_API_PATH = "/api/api_message"`; live → 200 |
| D-03 | `ai_agent_base_url` unresolvable / wrong port | Critical | **Fixed** — set to `http://ai-agent` via audited SUPER_ADMIN integrations PUT; survives vault-init re-runs (§11.1) |
| D-04 | `context_id` never validated against tenant | Critical | **Fixed** — `AIChatSession.resolve_for_tenant()` tenant+expiry binding (migration `ai.0004`) |
| D-05 | No tenant identity sent to agent | High | **Fixed** — `X-Tenant-ID` / `X-User-ID` opaque headers in `ai_proxy` |
| D-06 | `ai_queries_month` quota not enforced on chat path | High | **Fixed** — `plan_limit_guard(tenant, "ai_queries_month")` before transport |
| D-07 | No `AIQueryLog` written for chat → usage never counted | High | **Fixed** — `AIQueryLog(endpoint=chat)` persisted per call |
| D-08 | `AIQueryLog.Endpoint` had no `chat` choice | Medium | **Fixed** — migration `ai.0004` adds `chat` endpoint + `AIChatSession` |
| D-09 | nginx routed `/api/` to Django → Next.js `/api/chat` 404 | Critical | **Fixed** — exact-match locations for `/api/chat` **and** `/api/chat/` (trailing-slash 308); live `POST /api/chat/` → 200 |
| D-10 | Chatbot omitted `Authorization` header → `401` | Critical | **Fixed** — JWT Bearer header; verified in deployed bundle |
| D-11 | PII masking client-side only | Medium | **Fixed** — server-side re-mask in C4 before egress |
| D-12 | `token[:12]` logged instead of `key_prefix` | Medium | **Fixed** — `key_prefix` only |
| D-13 | Vault healthcheck treated sealed as healthy | High | **Partial** — `sealedcode=200` removed (`uninitcode=200` deliberately kept to avoid first-boot deadlock); Alertmanager rule pending |
| D-14 | Professional feature/quota conflict (§8.1) | Medium | **Open** — pending Product Owner decision |
| D-15 | `put_secret` 403 on policies granting `update` but not `patch` | Critical | **Fixed** — 403 joins the merge-write fallback (fails closed if write truly denied); `backend/tests/test_vault_put_secret.py` |
| D-16 | `vault-init` re-seed replaced the whole secret document → operator config reverted on Vault recreation | Critical | **Fixed** — `seed_secrets()` patches only missing keys when the document exists |

## 13. Failure Modes & Degradation

| Failure | Detection | User-visible behaviour | Mitigation |
|---------|-----------|------------------------|------------|
| Agent unreachable / timeout | `httpx` transport error or `HTTP_TIMEOUT_AI_PROXY` (settings/constants.py, default 30s) | 503 `AI_ASSISTANT_UNAVAILABLE` (verified live 2026-10-15) | Normalised error; never fabricate an answer; retry budget is 1 fresh-session retry only |
| Vault sealed / key missing | `AIProxyConfigError` | 503 `AI_ASSISTANT_NOT_CONFIGURED` | Healthcheck + Alertmanager (D-13 partial); non-destructive `vault-init` seeding (D-16) |
| Quota exhausted | `check_plan_limit` / `plan_limit_guard` | 403 `PLAN_LIMIT_EXCEEDED` | Atomic meter (no TOCTOU); `discard_cost` on failed upstream calls |
| Context dropped by agent (404) | Agent response | Transparent fresh session (R-API-04) | One retry without `context_id` |
| Cross-tenant context attempt | `resolve_for_tenant()` / `bind()` refusal | Fresh session; no existence disclosure (R-LC-07) | Security anomaly logged (R-BD-03) |
| Replica cache miss (V3) | Sticky route lands on cold replica | Latency blip only | Reload context from K1 store; warm-up budget per replica |
| Ingest queue backlog (V3) | Celery queue depth alert | Edge 429 under sustained overload | Backpressure at C2; scale K5 replicas |

## 14. Operational Resilience & Live Evidence

### 14.1 Resilience controls

| Control | Requirement | Status |
|---------|-------------|--------|
| Vault seal visibility | Healthcheck MUST report an initialized-but-**sealed** vault as unhealthy (`sealedcode=200` removed). `uninitcode=200` MUST be **kept**: `vault-init` depends on `condition: service_healthy`, so removing it deadlocks first-time bootstrap. Plus Alertmanager rule | **Partial** — compose updated; applies on next Vault container recreation; Alertmanager rule pending |
| Boot recovery | Vault MUST be unsealed after host reboot via approved mechanism (systemd oneshot with root-only `0600` key material, or KMS auto-unseal) — pending Security Officer decision | **Open** — manual unseal via `vault-init` key material (exercised during 2026-10-15 incident recovery) |
| Startup ordering | `api` MUST depend on `vault: condition: service_healthy` in addition to postgres/redis/pgbouncer/vault-init | **Done** — applied and exercised live |
| Healthchecks | Required on every `loyallia-*` container | **Partial** — `loyallia-agent`, `loyallia-grafana`, `loyallia-prometheus` covered |
| Failure mode | If the agent is unreachable, return a normalised 503 via `get_message("AI_ASSISTANT_UNAVAILABLE")`; never fabricate an answer | **Verified live** (2026-10-15) |
| Config-change propagation | Agent config changes via Sys Admin must reach all api workers within the Vault secret cache TTL (5 min) without restart | **Verified** (2026-10-15) |
| Bootstrap idempotency | Re-running `vault-init` MUST NOT revert operator configuration | **Done** — non-destructive seeding (§11.1, D-16) |

### 14.2 Live production evidence (2026-10-15)

All results from real HTTP calls against `https://rewards.loyallia.com` and the
internal agent — no mocks. Sanctioned E2E credentials were used and never
printed.

| # | Check | Result |
|---|-------|--------|
| 1 | `POST /api/api_message` without key / with wrong key | **401** `API key required` / **401** `Invalid API key` |
| 2 | `POST http://ai-agent/api/api_message` with Vault key | **200** `{"context_id":"…","response":"OK"}` |
| 3 | `POST /api/v1/auth/login/` (e2e-superadmin) | **200**, role `SUPER_ADMIN` |
| 4 | `PUT /api/v1/admin/platform/integrations/ai_agent/secret/` → `ai_agent_base_url = http://ai-agent` | **200** (exercises fixed `put_secret` fallback, D-15) |
| 5 | `GET /api/v1/admin/platform/integrations/` readback | **200**, `ai_agent: enabled=true, configured=true` |
| 6 | `POST /api/v1/tenants/me/ai-chat/` as OWNER (Enterprise tenant) | **200** `{"response":"OK","context_id":"…"}` |
| 7 | `POST /api/chat/` full edge chain (nginx → Next route → Django → agent) | **200** with real conversational replies |
| 8 | Same chat as SUPER_ADMIN (no tenant) | **402** plan gate — enforcement working |
| 9 | Agent unreachable window (Vault recreation) | **503** `AI_ASSISTANT_UNAVAILABLE` — normalised failure |
| 10 | `vault-init` full re-run after operator config changes | exit **0**; both agent values unchanged (D-16 regression proof) |
| 11 | Backend quality gates | ruff **0 errors**; pytest **983 passed / 0 failed / 4 skipped** |
| 12 | Frontend quality gates | typecheck **0 errors**; vitest **798 passed**; `npm run build` **exit 0** |
| 13 | Deployed web bundle contains Chatbot `Authorization` header | verified in `loyallia-web` static chunk |
| 14 | All `loyallia-*` containers | **healthy**; `/` → 200, `/api/v1/health/` → 200 |

## 15. Acceptance Criteria

1. Two tenants presenting the same `context_id` → each resolves only its own binding; a context outside the caller's tenant is never disclosed or returned (transparent fresh session, no cross-tenant content).
2. Exceeding `ai_queries_month` → 403 `PLAN_LIMIT_EXCEEDED`; quota counter increments per call; failed upstream calls are not charged.
3. Professional behaviour matches the approved §8.1 decision.
4. `POST /api/api_message` with correct key → 200; with no key → 401; with wrong key → 401.
5. Agent-side memory/knowledge/chats are separated per tenant.
6. Lifecycle: an expired context never resumes; a terminated context never resumes; both behave identically to "no context" from the client's view.
7. `project = tenant`: per-tenant projects, per-tenant keys and quotas verified with zero violations (V3 gate).
8. Role→profile gating: the profile a session runs under is derived server-side and matches the plan matrix (§8).
9. Scale targets of §9.2 met in the load environment at 10⁶ seeded transactions (V3 gate).
10. E2E chat test passes in production with `--workers=1`.

## 16. References

**Documents**

| ID | Relevance |
|----|-----------|
| LOYALLIA-DOC-ARCHITECTURE | Platform architecture parent document |
| LOYALLIA-DOC-AGENT_ARCHITECTURE | Superseded predecessor (V1/V2 as-built); content merged into §8/§12/§14 of this document |
| LOYALLIA-DOC-SRS-007-AI-INTEGRATION | Designer Engine design-endpoint surface (S2) |
| LOYALLIA-DOC-MAINT-PLAN-001 | Maintenance plan: vendor-sync, release gates, defect workflow |
| LOYALLIA-DOC-AGENT-V3-TEST-001 | Test & verification plan for this architecture |
| LOYALLIA-DOC-BE-AGENT-API-001 | Agent data plane (S3/S4) |
| LOYALLIA-DOC-BE-AI-001 | AI app (S2), `AIQueryLog`, `AIChatSession` |
| LOYALLIA-DOC-API-REFERENCE | Generated HTTP surface reference |
| LOYALLIA-DOC-04-ACCESS-CONTROL-POLICY | Access control policy (ISO 27001 control set) |
| LOYALLIA-AGENTS-001 / LOYALLIA-RULES-001 | Mandatory engineering rules referenced throughout |

**Code**

| Path | Relevance |
|------|-----------|
| `services/agent-zero/` | Vendored Agent Zero runtime (MIT, pinned SHA, `VENDOR.md`) |
| `backend/apps/tenants/services/ai_proxy.py` | Agent transport, Vault injection, PII re-mask, retry |
| `backend/apps/tenants/api.py` (`/me/ai-chat/`) | Chat pipeline: gates, quota, binding, metering, audit |
| `backend/apps/ai/chat_api.py` | Session lifecycle (`/me/ai-chat/session/`, `/me/ai-chat/end/`) |
| `backend/apps/ai/models.py` | `AIQueryLog`, `AIChatSession` (`resolve_for_tenant`, `bind`) |
| `backend/apps/ai/` (`services/designer_engine.py`, `urls.py`) | Design endpoints (S2) |
| `backend/apps/agent_api/` | Agent data plane + key management (S3/S4) |
| `backend/apps/billing/fixtures/subscription_plans.json` | Plan binding matrix (§8) |
| `backend/common/plan_enforcement.py`, `backend/common/vault.py` | Quotas, feature gates, secret access |
| `frontend/src/components/chat/Chatbot.tsx`, `frontend/src/app/api/chat/route.ts` | S1 chatbot + edge proxy |
| `deploy/scripts/sync_agent_config.sh`, `deploy/vault/init.sh` | Derived-key sync, non-destructive Vault seeding |
