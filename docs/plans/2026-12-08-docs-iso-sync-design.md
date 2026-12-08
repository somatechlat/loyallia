# Docs & ISO Sync — Design (2026-12-08)

Owner: Loyallia maintainer · Status: approved · Scope: all Loyallia documentation

## Goal

Make the entire documentation set correct and perfectly in sync with the code,
and ISO compliant: **ISO 27001:2022** (security ISMS) and **ISO 9001:2015**
(quality management). Document depth: architecture + complete API reference +
data model. In-code docstrings stay as-is except where provably wrong.

## Decisions (confirmed)

1. Standards: ISO 27001 + ISO 9001.
2. Depth: architecture, full API endpoint reference, data model. No repo-wide
   docstring rewrite.
3. Stale/wrong docs are **hard deleted** — no archival of dead documents.
   Exception: `docs/plans/a2a/` is append-only coordination state and is never
   modified beyond appends; the client-requests + gap-analysis documents are
   the client record and are preserved.
4. Execution: code-truth first, then parallel cluster audits, then ISO layer.

## Phase 0 — Ground truth (code → facts)

Mechanical extraction from the repository and the live stack into
`.docs-audit/ground-truth.md` (working file, not committed):

- backend routes (every `urls.py` path → method/auth where visible)
- Django models: apps, models, key fields, relations, constraints
- Celery tasks + queues, management commands
- Vault keys used at runtime (`get_secret(...)`), settings split
  (base/development/production/test), rate-limit rules
- frontend route tree (`app/**/page.tsx`), i18n locales, E2E suite inventory
- container topology (compose services, ports, healthchecks) — Gunicorn +
  standalone Next as of SERVE-01 — and monitoring stack

No document survives with a claim contradicted by this file.

## Phase 1 — Cluster audits (parallel, one reviewer per cluster)

| Cluster | Scope | Actions |
|---|---|---|
| A | `01-start-here`, root `README/AGENTS/rules` | verify onboarding/quickstart against real commands |
| B | `02-architecture` | rewrite module architecture; **create API reference** (every endpoint) and **data model** doc |
| C | `03-guides` | verify every guide against actual UI/routes; fix or delete |
| D | `04-runbooks` | verify against real ops state (post-SERVE-01), backup/DR truth |
| E | `05-compliance` | ISO layer (Phase 2 owner — see below) |
| F | `06-planning`, `07-reviews`, `08-references` | delete stale, fix current, keep client record |
| G | `09-archive` | hard delete (content is superseded by definition) |
| H | `docs/LOYALLIA-DOC-00-INDEX.md` | rebuild last, after all clusters settle |

## Phase 2 — ISO layer

**ISO 27001:2022** (sync + extend `docs/05-compliance/iso27001/`):
ISMS scope, risk assessment against real assets (Vault, wallet certificates,
prod box), Statement of Applicability covering all 93 Annex A controls,
access control mapped to actual roles, incident management, BCP/DR updated to
the Gunicorn/standalone stack, and the missing pieces: supplier security,
secure development, logging & monitoring (reflecting the deployed
Loki/Grafana/Prometheus stack).

**ISO 9001:2015** (new set in `docs/05-compliance/iso9001/`):
quality policy, process map (development → release → support),
documented-information control procedure (this tree: owner, version, review
date, classification per controlled doc), nonconformity & corrective-action
log, management review record, internal audit procedure + checklist.

## Phase 3 — Consistency & verification

- Every controlled doc carries the ISO header: owner, version, last review,
  next review, classification.
- Index rebuilt: one line per document, status, description.
- Link check across the tree; no orphans; naming convention
  `LOYALLIA-DOC-<NN>-<NAME>.md` consistent.
- Claim verification: endpoints/models/configs referenced in docs are
  grep-verified against code.

## Constraints

- Docs in English; Spanish only in UI strings.
- No secrets, no production IP, no `certs/` content in docs.
- `docs/plans/a2a/` append-only. Never touch other repositories.
- Commits in the maintainer's voice; per-cluster commits; push to
  `somatechlat/loyallia`; A2A ledger entry at close.
