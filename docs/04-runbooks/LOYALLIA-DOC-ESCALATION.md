---
title: "Loyallia On-Call Escalation Matrix"
document_id: "LOYALLIA-DOC-ESCALATION.MD"
version: "1.2"
status: "approved"
last_updated: "2026-12-09"
author: "Engineering Lead"
owner: "Engineering Lead"
approver: "Product Owner"
classification: "Internal Use"
confidentiality: "Internal — Restricted to Engineering and Product teams"
review_cycle: "Upon each major release, or annually (whichever comes first)"
standard: "ISO/IEC 27001:2022, ISO 9001:2015, ISO/IEC 42010:2011"
parent_document: "N/A"
---

## DOCUMENT CONTROL

| Field | Details |
|-------|---------|
| **Document ID** | LOYALLIA-DOC-ESCALATION.MD |
| **Title** | Loyallia On-Call Escalation Matrix |
| **Version** | 1.2 |
| **Date** | 2026-12-09 |
| **Author** | Engineering Lead |
| **Approver** | Product Owner |
| **Owner** | Engineering Lead |
| **Classification** | Internal Use |
| **Confidentiality** | Internal — Restricted to Engineering and Product teams |
| **Review Cycle** | Upon each major release, or annually (whichever comes first) |
| **Status** | approved |
| **Standard** | ISO/IEC 27001:2022, ISO 9001:2015, ISO/IEC 42010:2011|
| **Parent Document** | N/A |
| **Supersedes** | N/A |
| **Language** | English |
| **Format** | Markdown (.md) |
| **Location** | `docs/04-runbooks/LOYALLIA-DOC-ESCALATION.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-09-16 | Engineering Lead | Added ISO-compliant document controls |
| 1.1 | 2026-12-08 | ops | Documentation audit fixes: contact channels aligned with the configured Alertmanager receivers (email), runbook links corrected, removed unconfigured paging services. |
| 1.2 | 2026-12-09 | ops | Reconciled to single backup method; runbook links re-verified — the Disaster Recovery Playbook and Backup Operations Runbook links stand, no offsite/shell-toolkit references remained. |

### Distribution List

| Recipient | Role | Purpose |
|-----------|------|---------|
| Engineering Lead | Author / Owner | Maintains document |
| Product Owner | Approver | Business validation |
| Security Officer | Reviewer | Security requirements validation |
| QA Lead | Reviewer | Quality assurance validation |

### Related Documents

| Document ID | Title | Relationship |
|-------------|-------|-------------|
| LOYALLIA-RULES-001 | Loyallia Agent Rules And Coding Standards | Reference |
| LOYALLIA-AGENTS-001 | Loyallia Agent Instructions | Reference |
| LOYALLIA-DOC-ARCHITECTURE.MD | Loyallia Architecture, Sequence & Flowchart Diagrams | Reference |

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
| Engineering Lead | — | — | 2026-09-16 | Approved |
| Product Owner | — | — | 2026-09-16 | Approved |
| Security Officer | — | — | — | Pending Review |

### Document Lifecycle

| State | Date | Actor | Notes |
|-------|------|-------|-------|
| Draft | 2026-09-16 | Engineering Lead | Initial ISO controls added |
| Approved | 2026-09-16 | Engineering Lead | Document approved for use |

### Next Review Date

| Trigger | Date | Notes |
|---------|------|-------|
| Annual review | 2026-12-31 | End of year review cycle |
| Major release | — | Triggered by major platform release |

# Loyallia On-Call Escalation Matrix

> Owner: ops · Version: 1.1 · Review: 2026-12-08 · Classification: internal

## Severity Levels & Response Times

| Severity | Name | Response Time | Resolution Target | Escalation |
|----------|------|--------------|-------------------|------------|
| **P1** | Critical | 15 minutes | 2 hours | Auto-escalate to engineering lead after 30 min |
| **P2** | High | 30 minutes | 4 hours | Escalate to engineering lead after 1 hour |
| **P3** | Medium | 4 hours | 24 hours | Escalate to engineering lead after 8 hours |
| **P4** | Low | 24 hours | 72 hours | Escalate at next business day |

## Escalation Chain

```
L1 On-Call Engineer (primary)
    |
    |-- 30 min (P1) / 1 hour (P2) / 8 hours (P3)
    v
L2 Engineering Lead
    |
    |-- 1 hour (P1) / 2 hours (P2)
    v
L3 Engineering Manager
    |
    |-- 2 hours (P1)
    v
L4 CTO / VP Engineering
```

## Contact Procedures

### Primary Contact — automated alerts
Prometheus alerts are routed by Alertmanager (receivers `default`, `critical`,
`warning`) and delivered by **email to `admin@loyallia.com`** — this is the only
notification channel configured in `deploy/alertmanager/alertmanager.yml`.
Verify delivery during onboarding (see
`LOYALLIA-DOC-MONITORING_ALERTING.md` §3 for the SMTP caveat).

### Secondary Contact
- Direct phone call for P1/P2 if the email channel does not produce an ack
  within the response time.
- WhatsApp group: "Loyallia On-Call Escalation".

### Tertiary Contact
- Email to `oncall-escalation@loyallia.com` (always CC'd).

No external paging service (PagerDuty/OpsGenie) is configured today; if one is
added, update this section and `deploy/alertmanager/alertmanager.yml` together.

## Alert Routing

| Alert Type | Severity | Receiver | Action |
|------------|----------|----------|--------|
| Service Down (API, DB, Redis) | P1 | critical | Immediate page |
| High Error Rate | P1 | critical | Immediate page |
| Disk Space Critical | P1 | critical | Immediate page |
| Disk Space Low | P2 | warning | Slack + email |
| Backup Failed | P2 | warning | Slack + email |
| High CPU/Memory | P3 | warning | Email only |
| Celery Queue Backlog | P2 | warning | Slack + email |

## Runbooks

- [Incident & Rollback Runbook](LOYALLIA-DOC-INCIDENT_ROLLBACK.md)
- [Disaster Recovery Playbook](LOYALLIA-DOC-DISASTER_RECOVERY_PLAYBOOK.md)
- [Backup Operations Runbook](LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK.md)
- [Monitoring & Alerting Runbook](LOYALLIA-DOC-MONITORING_ALERTING.md)
- [Factory Reset](LOYALLIA-DOC-FACTORY_RESET.md) (disposable environments only)
