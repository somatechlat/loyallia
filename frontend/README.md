# Loyallia Frontend

Next.js 14 web application — the administrative dashboard for loyalty programs, customers, campaigns, analytics, automation, billing, and the wallet pass designer, plus public surfaces (enrollment, pass page, customer portal, QR scanner, legal pages).

## Tech stack

| Technology | Version |
|------------|---------|
| Next.js (App Router) | 14.2.x |
| React | 18.3.x |
| TypeScript (strict) | 5.6.x |
| Tailwind CSS | 3.4.14 |
| Node.js | 22 (Docker base image `node:22-alpine`) |
| Playwright / Vitest | 1.59.x / 2.1.x |

## Prerequisites

- Node.js 22 LTS + npm 10+ (or Docker 24+)
- A running Loyallia backend API (local compose: `http://localhost:33905`; web on `http://localhost:33906`)

## Installation

```bash
cd frontend
npm install --legacy-peer-deps
npm run dev    # dev server on port 3000
```

### Environment variables (`.env.local`)

| Variable | Purpose |
|----------|---------|
| `NEXT_PUBLIC_API_URL` | Public API base URL (browser + SSR fetch) |
| `NEXT_PUBLIC_APP_URL` | Public app base URL |
| `NEXT_INTERNAL_API_URL` | Internal API URL for server-side fetch (e.g. `http://api:8000` in Docker) |
| `NEXT_PUBLIC_NOMINATIM_URL` / `NEXT_PUBLIC_NOMINATIM_REVERSE_URL` | Forward/reverse geocoding for maps |
| `NEXT_PUBLIC_LEAFLET_ICON_URL` | Leaflet marker icon CDN prefix |
| `NEXT_PUBLIC_QR_SERVICE_URL` | QR image service (default `https://quickchart.io`) |
| `NEXT_PUBLIC_WHATSAPP_SHARE_URL` | WhatsApp share link base (default `https://wa.me`) |
| `ALLOWED_ORIGINS` | Server-side origin allowlist (comma-separated) |

`NEXT_PUBLIC_*` variables are inlined at build time. The three map variables are validated at module load by `src/lib/constants.ts`; when one is missing, map components render a configuration notice instead of a map.

## Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` / `build` / `start` | Dev server / standalone production build / serve (ports 3000) |
| `npm run lint` / `npm run typecheck` | ESLint / `tsc --noEmit` |
| `npm run test:unit` | Vitest unit tests (`tests/unit/`) |
| `npm run test:e2e` | Full Playwright suite (`tests/e2e/`, `testDir` from `playwright.config.ts`) |
| `npm run test:e2e:fast` / `:smoke` / `:ci` | Reduced subsets (skip `@slow`/phone / smoke / CI) |
| `npm run test:e2e:chatbot` | AI chatbot characterization suite (`e2e/`, own config) |
| `npm run test:all` | typecheck + unit + build + E2E |

## Testing

- **Playwright (main suite)** — specs live in `tests/e2e/suite/` (numbered `01-`–`52-`, covering auth, programs, customers, team, locations, analytics, automation, campaigns, billing, scanner, superadmin, WhatsApp, designer/studio, portal, enrollment, full journeys, …) with shared helpers in `tests/e2e/helpers/`. `playwright.config.ts` defines 27 named projects (plus a `setup` project) — run one with `--project=<name>`.
- **Auth state** — `auth.setup.ts` logs in all roles through the real API; pre-authenticated state and the git-ignored `.auth/e2e-credentials.json` (written by `python manage.py provision_development_rbac_test_users --generate` in the backend) avoid hard-coded credentials.
- **Chatbot suite** — `frontend/e2e/` is a separate characterization suite (real browser traffic, no mocks) documented in `e2e/README.md`.
- **Vitest** — `tests/unit/`, `node` environment, `@/*` → `./src` aliases.

## Build and deployment

`npm run build` produces a standalone bundle (`.next/standalone/`, `output: 'standalone'` in `next.config.js`). The multi-stage `Dockerfile` (deps → builder → runner, non-root `nextjs` user) bakes `NEXT_PUBLIC_*` build args into the image. `trailingSlash: true` is enforced, and security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-DNS-Prefetch-Control`) are injected in `next.config.js`. `experimental.optimizePackageImports` tree-shakes `recharts`.

## Project structure

```
src/
├── app/            # (auth)/, (dashboard)/, api/chat/, enroll/, pass/, portal/, scanner/, legal/
├── components/     # ui/, dashboard/, programs/, wallet/studio/, chat/, ...
├── context/        # PlanContext (subscription features/limits/usage)
├── hooks/          # usePlan ...
├── lib/            # api.ts (Axios + typed modules), auth.tsx, token-manager.ts,
│                   # theme.tsx, i18n/ (locales: en.json, es.json), constants.ts, validations.ts
├── types/          # shared TS types
└── middleware.ts   # route guards
tests/              # e2e/suite + e2e/helpers, unit/
e2e/                # chatbot characterization suite (own playwright config)
```

## Key conventions

- **Routing** — route groups `(auth)` / `(dashboard)`; `src/middleware.ts` guards routes: unauthenticated users on protected routes (`/dashboard`, `/programs`, `/customers`, `/scanner`, `/superadmin`, …) are redirected to `/login?redirect=…`; authenticated users on auth routes go to `/`. Role rules: STAFF → `/scanner/scan`, SUPER_ADMIN → `/superadmin` (scanner stays reachable); `/campaigns`, `/billing`, `/settings`, `/automation` are OWNER/SUPER_ADMIN only. `/`, `/portal/*`, `/enroll/*`, `/pass/*`, `/legal/*` are public.
- **Auth** — JWT access/refresh tokens in secure same-site `strict` cookies (`js-cookie`); `TokenManager` refreshes proactively (~5 min before expiry) and reactively on 401. Super Admin impersonation backs up the admin token in `sessionStorage` and auto-expires after 1 hour.
- **i18n** — dependency-free React context (`lib/i18n/`); locales **es** and **en** only (Spanish fallback), `{var}` interpolation, preference in `localStorage`.
- **API proxy** — `next.config.js` rewrites `/api/:path*/` to the backend API URL, so the browser talks same-origin (used by `app/api/chat/route.ts` as well).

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
