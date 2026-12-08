---
title: "Loyallia — Feature Requests (Requested, Not Built)"
document_id: "LOYALLIA-DOC-FEATURE-REQUESTS-001"
version: "1.0"
status: "approved"
last_updated: "2026-12-08"
author: "Engineering Lead"
owner: "Product Owner"
approver: "Product Owner"
classification: "Internal Use"
confidentiality: "Internal — Restricted to Engineering and Product teams"
review_cycle: "Upon each major release, or annually (whichever comes first)"
standard: "ISO/IEC 27001:2022, ISO 9001:2015"
parent_document: "N/A"
---

Owner: product · Version: 1.0 · Review: 2026-12-08 · Classification: internal

## Purpose

Single controlled record of **requested features that are deliberately not
built yet**. The repository contains only code and documentation of what
actually works; this document preserves the intent of parked requests so
nothing is lost when they are revisited. Anything listed here has **no working
implementation** beyond what each entry states.

## 1. Payment Add-on ("$10 per additional location")

| Field | Details |
|-------|---------|
| **Status** | 🔮 FUTURE FEATURE REQUEST — NOT SCHEDULED |
| **Decision** | Product owner, 2026-12-06: deferred until a payment provider is chosen |
| **Source** | `docs/08-references/client-requests/LOYALLIA-DOC-GAP-ANALYSIS-001.md` §29 |

Client request: a paid option to exceed the plan's location limit at
**$10 per extra location**, auto-activated after payment. No payment flow
exists today (billing covers plan subscriptions only); reaching the limit
routes to plan upgrade. When a decision lands, the enforcement seam is
`check_plan_limit` + the `LocationPlanNotice` CTA. Open commercial questions:
recurring vs. one-off per location, proration, and how `max_locations`
interacts with purchased extras. Nothing in the code assumes the add-on.

## 2. Odoo CRM Integration

| Field | Details |
|-------|---------|
| **Status** | 🔮 REQUESTED — NOT BUILT (only the SuperAdmin integration config card and Vault keys exist) |
| **Source specs** | `LOYALLIA-SRS-ODOO-CRM-001/002/003` (hard-deleted 2026-12-08 per document-control policy; git history is the audit trail) |
| **What exists** | `backend/apps/tenants/super_admin_api/integration_config.py` — settings CRUD + validation for `odoo_crm_*` keys (instance URL, database, API user/password, webhook secret). No sync engine, no Odoo API client, no webhooks fire. |

Preserved intent: connect **Odoo CRM (v16+)** as an external CRM —
bidirectional sync of customers/transactions, module-by-module mapping across
all 13 Loyallia platform modules (the addendum's recommendation set), and the
integration hook points already verified in `automation/engine.py`,
`customers/models.py` and `redemption/strategies/base.py`. Functional,
non-functional, security and API requirements lived in the deleted SRS set.

## 3. Boomerangme Feature Parity

| Field | Details |
|-------|---------|
| **Status** | 🔮 WISHLIST — NOT SCHEDULED |
| **Source spec** | `LOYALLIA-SRS-BOOMERANG-001` (Loyallia vs Boomerangme — Feature Parity SRS, draft; hard-deleted 2026-12-08) |

Pending gap items (G2 RFM is partially implemented —
`backend/apps/analytics/rfm.py`; G10–G12 are covered by existing features):

| Gap | Feature | Size |
|-----|---------|------|
| G1 | Prepaid punch cards (new CardType) | Medium |
| G3 | Feedback collection (Google Reviews) | Medium |
| G4 | POS integrations (Clover, Square, Toast) | Large |
| G5 | Leaderboard / competitive analytics | Small |
| G6 | Public ROI calculator | Small |
| G7 | Reseller dashboard | Medium |
| G8 | Franchise dashboard | Medium |
| G9 | Prospecting tool | Large |

The deleted spec's roadmap sequenced Phase 3 (feedback collection) and
Phase 4 (prepaid punch cards) first.

## Document Control

| Field | Details |
|-------|---------|
| **Document ID** | LOYALLIA-DOC-FEATURE-REQUESTS-001 |
| **Version** | 1.0 |
| **Date** | 2026-12-08 |
| **Status** | approved |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-12-08 | Engineering Lead | Initial release: consolidated the parked payment add-on decision (GAP-ANALYSIS §29), the Odoo CRM integration (SRS-ODOO-CRM-001/002/003) and the Boomerangme parity wishlist (SRS-BOOMERANG-001) into one record; the three SRS documents were hard-deleted (git history is the audit trail). |
