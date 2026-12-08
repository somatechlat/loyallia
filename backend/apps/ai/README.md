# AI

AI-powered features: design assistants for the wallet pass studio and the dashboard AI chat proxy. Also owns AI usage accounting and the AI rate-limit middleware.

## Models

- `AIQueryLog` — per-call log (endpoint, prompt/completion/total tokens, `cost_usd`, status, request/response data).
- `AIChatSession` — chat session keyed by `context_id` + `agent_profile`, with message count and expiry.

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

- `kimi_service.py` — LLM integration for design generation.
- `fallback_designer.py` — deterministic design fallback when AI is unavailable.
- `cost_tracker.py` — token/cost accounting into `AIQueryLog`.

## Tasks and middleware

- `tasks.py` → `cleanup_expired_ai_chat_sessions` (Celery, `default` queue).
- `middleware.py` → `AIRateLimitMiddleware` (hourly/daily AI endpoint limits on top of the global rate limiter).

## Configuration and quotas

- Vault keys: `ai_api_key`, `ai_api_base_url`, `ai_model`, `ai_cost_per_1k_tokens`, `AI_MAX_TOKENS`, `AI_TIMEOUT_SECONDS`, plus `ai_agent_api_key` / `ai_agent_base_url` for the Agent Zero proxy.
- Quotas: plan limit `ai_queries_month`; chat requires the `ai_assistant` plan feature and honors the `ai_agent_enabled` platform kill switch.

## Change control

| Version | Date | Description of Changes |
|---------|------|------------------------|
| 2.0 | 2026-12-08 | Rewritten against current code. |

1. All changes to this document MUST be recorded in the Revision History table above.
2. Status transitions: `draft` → `review` → `approved` → `active` → `deprecated` → `archived`.
3. Changes after `approved` status require a new version number and re-approval.
4. Minor corrections (typos, formatting) increment the minor version (e.g., 1.0 → 1.1).
5. Major changes (new requirements, scope changes) increment the major version (e.g., 1.0 → 2.0).
6. Deprecated documents are hard-deleted; git history is the audit trail.
7. All dates in this document use ISO 8601 format (`YYYY-MM-DD`).
