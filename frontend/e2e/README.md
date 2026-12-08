# Loyallia AI Chatbot E2E Characterization Suite

Human-style **characterization** of the Loyallia AI chatbot ("Chatea con AiGi") with Playwright: every scenario drives the real UI (login, floating chat button, chat input) and audits the **browser's real network traffic**. There are no mocks — responses come from the full stack (Next.js → Django → Agent Zero). UI assertions are written in Spanish (the product's default locale).

## Structure

```
frontend/e2e/
├── playwright.config.ts      # Suite-specific config (chromium by default)
├── helpers/
│   ├── human.ts              # Human primitives (typing, mouse, waits)
│   └── chatbot.ts            # Flows: login, open, send, network capture
└── tests/
    └── chatbot.spec.ts       # Scenarios T1–T5
```

## How to run

```bash
cd frontend
npm run test:e2e:chatbot
# or directly:
npx playwright test --config=e2e/playwright.config.ts
```

Requirements: local Docker cluster up (web at `127.0.0.1:33906`, API at `127.0.0.1:33905`, Agent Zero with alias `ai-agent` on `loyallia_backend-net`).

## Environment variables

| Variable | Required | Use |
|----------|----------|-----|
| `E2E_BASE_URL` | no | Frontend base URL (default `http://localhost:33906`; `PLAYWRIGHT_BASE_URL` also accepted). |
| `E2E_EMAIL` / `E2E_PASSWORD` | no | OWNER user credentials for T1–T4. |
| `E2E_AGENT_BASE_URL` | no | Agent Zero URL (e.g. `http://localhost:34200`); when set, T1a first verifies the agent responds. |
| `E2E_STAFF_EMAIL` / `E2E_STAFF_PASSWORD` | no | STAFF user for T5. |
| `E2E_SUPERADMIN_EMAIL` / `E2E_SUPERADMIN_PASSWORD` | no | SUPER_ADMIN user for T4 (second account). |
| `E2E_BROWSERS` | no | `chromium` (default) or a `chromium,webkit,firefox` list (extra browsers need `npx playwright install`). |

**No secrets in code.** When the variables are unset, credentials are read from the git-ignored `frontend/.auth/e2e-credentials.json`, written by the official dev seed:

```bash
python manage.py provision_development_rbac_test_users --generate
```

The seed creates tenant `e2e-development-tenant` and users `e2e-owner@loyallia.com`, `e2e-manager@loyallia.com`, `e2e-staff@loyallia.com`, `e2e-superadmin@loyallia.com`. That file is never committed.

## Scenarios

| # | Scenario | Key assertions (Spanish UI + real network) | Expected |
|---|----------|--------------------------------------------|----------|
| T1a | Continuity — two turns | First turn goes **without** `context_id`; second reuses the SAME `context_id`; 2 user bubbles + visible answers | PASS |
| T1b | Continuity — reload | After reload, "Continuar conversación" appears; continuing shows the resume message; next turn keeps the SAME `context_id` | PASS |
| T2a | Lifecycle — end | "Finalizar conversación" → `POST /api/v1/tenants/me/ai-chat/end/` with the active `context_id`, `success: true`; button disappears; next message goes **without** `context_id` | PASS |
| T2b | Lifecycle — no active session | End option not offered; "Nueva conversación" emits no `/end/` request and no errors | PASS |
| T3 | Robustness — ~3500-char message | Full message travels in `POST /api/chat` untruncated (current router cap: 8000 chars); transcript shows it fully | **KNOWN FAILURE** — the field is not truncated, but the payload loses the user's question: the `chatbot.context.*` i18n templates (es/en) lack the `{userMessage}`/`{pageLabel}` markers `Chatbot.tsx` interpolates. Marked `test.fail()`; fixing the templates will surface as an "unexpected failure". |
| T4 | Account/tenant isolation | Switching accounts in one browser: previous account's message not visible; request payload carries no foreign `context_id` | PASS |
| T5 | Roles — STAFF | The assistant is not mounted for STAFF (before or after the redirect) | PASS |

Network detail is audited on the browser's real stream:

- `POST /api/chat` → chat turn (Next.js route proxying to Django).
- `POST /api/v1/tenants/me/ai-chat/end/` → conversation teardown.
- `GET /api/v1/tenants/me/ai-chat/session/` → state restore on mount (204 when none).

## Human primitives (`helpers/human.ts`)

- `humanType` — character-by-character typing with 40–120 ms delays and "thinking" jitter; texts > 500 chars are typed briefly then pasted; returns the normalized text so the test can verify the field received it complete.
- `humanMove` — mouse travel through 2–4 intermediate points with variation (never teleporting).
- `waitForNetworkIdleAndBot` — waits on real state ("Pensando…" indicator, network idle, new stable bubble); no fixed sleeps > 2 s.

## Execution notes

- **Serial**: `workers: 1`, `fullyParallel: false` (chat is stateful and `/api/chat` is limited to 30 req/min per IP). `test.describe.configure({ mode: 'serial' })` is deliberately not used — a characterization run must report every scenario even if one fails.
- `retries: 1` locally to absorb dev-server recompilation; traces/screenshots only on failure (`e2e/test-results/`, `e2e/playwright-report/`). Target budget: < 10 minutes (agent latency is ~15–60 s per turn).

## Environment caveats (verified 2026-10-16)

- **Server-side chat route**: `src/app/api/chat/route.ts` fetches `NEXT_PUBLIC_API_URL`. Inside the `loyallia-web` container that value (`http://localhost:33905` in `docker-compose.yml`) points at the container itself → "Internal server error while contacting AI agent" (500). The product fix is to use `NEXT_INTERNAL_API_URL` (`http://api:8000`); until then, recreate the container with an out-of-repo env override setting `NEXT_PUBLIC_API_URL=http://api:8000`.
- **Context payload without the question**: the `chatbot.context.*` i18n templates (es/en) lack the `{userMessage}`/`{pageLabel}`/`{pathname}` markers that `Chatbot.tsx` interpolates, so the user's message never reaches the backend (T3 characterizes this as a known failure).
- **Agent latency**: Agent Zero answers typically take 15–60 s but sometimes exceed the Django proxy timeout (~35 s), returning 503 with the "Error al procesar" bubble. Flows retry a turn once before failing.

## Security constraints

- No credentials or secrets in code, reports, or version control.
- The suite does not mutate Vault, run factory reset, or seed demo data.
- Records created (AI conversations) are cleaned up via the "Nueva conversación" / "Finalizar conversación" flows and expire server-side.

## Change control

| Version | Date | Description of Changes |
|---------|------|------------------------|
| 2.0 | 2026-12-08 | Translated to English and rewritten against current code. |

1. All changes to this document MUST be recorded in the Revision History table above.
2. Status transitions: `draft` → `review` → `approved` → `active` → `deprecated` → `archived`.
3. Changes after `approved` status require a new version number and re-approval.
4. Minor corrections (typos, formatting) increment the minor version (e.g., 1.0 → 1.1).
5. Major changes (new requirements, scope changes) increment the major version (e.g., 1.0 → 2.0).
6. Deprecated documents are hard-deleted; git history is the audit trail.
7. All dates in this document use ISO 8601 format (`YYYY-MM-DD`).
