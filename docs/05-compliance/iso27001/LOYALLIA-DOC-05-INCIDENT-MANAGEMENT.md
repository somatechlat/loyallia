---
title: "Incident Management Procedure"
document_id: "LOYALLIA-DOC-05-INCIDENT-MANAGEMENT.MD"
version: "1.3"
status: "approved"
last_updated: "2026-12-09"
author: "compliance"
owner: "compliance"
approver: "Product Owner"
classification: "Internal Use"
confidentiality: "Internal — Restricted to Engineering and Product teams"
review_cycle: "Upon each major release, or annually (whichever comes first)"
standard: "ISO/IEC 27001:2022, ISO 9001:2015, ISO/IEC 42010:2011"
parent_document: "N/A"
---

Owner: compliance · Version: 1.3 · Review: 2026-12-09 · Classification: internal

## DOCUMENT CONTROL

| Field | Details |
|-------|---------|
| **Document ID** | LOYALLIA-DOC-05-INCIDENT-MANAGEMENT.MD |
| **Title** | Incident Management Procedure |
| **Version** | 1.3 |
| **Date** | 2026-12-09 |
| **Author** | compliance |
| **Approver** | Product Owner |
| **Owner** | compliance |
| **Classification** | Internal Use |
| **Confidentiality** | Internal — Restricted to Engineering and Product teams |
| **Review Cycle** | Upon each major release, or annually (whichever comes first) |
| **Status** | approved |
| **Standard** | ISO/IEC 27001:2022, ISO 9001:2015, ISO/IEC 42010:2011|
| **Parent Document** | N/A |
| **Supersedes** | N/A |
| **Language** | English |
| **Format** | Markdown (.md) |
| **Location** | `docs/05-compliance/iso27001/LOYALLIA-DOC-05-INCIDENT-MANAGEMENT.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-09-16 | Engineering Lead | Added ISO-compliant document controls |
| 1.1 | 2026-09-30 | Engineering Lead | Removed marketing filler wording; tightened technical prose |
| 1.2 | 2026-12-08 | compliance | Re-baseline: replaced stale tooling narrative (Slack, PagerDuty, Jira, Signal, Zoom) with the real operational stack (Alertmanager routing, email/phone, WhatsApp bridge, Prometheus/Grafana/Loki, documented incident register); corrected PCI DSS scope (tokenized payments only); fixed stale `deploy/alerting/` path references; added controlled-document header |
| 1.3 | 2026-12-09 | compliance | Aligned backup/DR statements with the single-method reality; recorded on-server-only backup as a documented risk. |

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

# Incident Management Procedure

## ISO/IEC 27001:2022 — Information Security Incident Management

---

## Document Control

| Field | Details |
|-------|---------|
| **Document ID** | LOY-SEC-005 |
| **Title** | Incident Management Procedure |
| **Version** | 1.0 |
| **Date** | 2026-06-03 |
| **Author** | Information Security Officer |
| **Approver** | Chief Executive Officer |
| **Classification** | Internal Use — Restricted |
| **Review Cycle** | Annually or after each major security incident |
| **Status** | Approved |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-06-03 | Information Security Officer | Initial release |

---

## Table of Contents

1. [Purpose and Scope](#1-purpose-and-scope)
2. [Normative References](#2-normative-references)
3. [Terms and Definitions](#3-terms-and-definitions)
4. [Incident Classification](#4-incident-classification)
5. [Incident Response Team](#5-incident-response-team)
6. [Detection and Reporting](#6-detection-and-reporting)
7. [Response Workflow](#7-response-workflow)
8. [Communication Plan](#8-communication-plan)
9. [Evidence Preservation](#9-evidence-preservation)
10. [Post-Incident Review](#10-post-incident-review)
11. [Escalation Matrix](#11-escalation-matrix)
12. [Metrics and KPIs](#12-metrics-and-kpis)
13. [Related Documents](#13-related-documents)
14. [Approval](#14-approval)

---

## 1. Purpose and Scope

### 1.1 Purpose

This document establishes the **Incident Management Procedure** for Loyallia, defining a structured approach to detect, report, assess, respond to, and recover from information security incidents. The procedure ensures timely and effective handling of security events, minimizes business impact, preserves evidence for forensic analysis, and drives continuous improvement through lessons learned.

### 1.2 Scope

This procedure applies to all information security incidents affecting:

- The Loyallia SaaS platform (production, staging, and development environments)
- Customer personal data and transactional information
- Payment tokens and billing state (raw card data is never stored; the payment processor's cardholder data environment is out of Loyallia's scope)
- Infrastructure components (servers, databases, networks, containers)
- Third-party integrations and supplier services
- Physical and logical access control systems
- All personnel, contractors, and authorized third parties with access to in-scope assets

### 1.3 Objectives

| Objective | Description |
|-----------|-------------|
| **Detect** | Identify security events through automated monitoring, manual reporting, and threat intelligence |
| **Contain** | Limit the scope and impact of incidents to prevent further damage |
| **Eradicate** | Remove the root cause and eliminate threat actor presence |
| **Recover** | Restore affected systems and services to normal operations securely |
| **Learn** | Analyze incidents to identify systemic weaknesses and implement corrective actions |

---

## 2. Normative References

This procedure is aligned with the following standards and controls:

| Standard / Control | Title | Relevance |
|--------------------|-------|-----------|
| **ISO/IEC 27001:2022 A.5.24** | Information security incident management planning and preparation | Planning, resources, and procedures for incident response |
| **ISO/IEC 27001:2022 A.5.25** | Assessment and decision on information security events | Criteria for classifying and prioritizing security events |
| **ISO/IEC 27001:2022 A.5.26** | Response to information security incidents | Execution of response actions and coordination |
| **ISO/IEC 27001:2022 A.5.27** | Learning from information security incidents | Post-incident analysis and improvement |
| **ISO/IEC 27035** | Information security incident management | International best-practice framework |
| **LOPDP (Ecuador)** | Ley Orgánica de Protección de Datos Personales | Breach notification obligations |
| **PCI DSS v4.0** | Requirement 12.10 | Reference good practice. Loyallia stores payment tokens only and is not a cardholder data environment; the processor's CDE carries PCI scope. |

---

## 3. Terms and Definitions

| Term | Definition |
|------|------------|
| **Information Security Event** | An identified occurrence of a system, service, or network state indicating a possible breach of information security policy or failure of safeguards |
| **Information Security Incident** | A single or series of unwanted or unexpected information security events that have a significant probability of compromising business operations and threatening information security |
| **Incident Response Team (IRT)** | The cross-functional team responsible for managing security incidents from detection to closure |
| **Mean Time to Detect (MTTD)** | The average time elapsed between the start of an incident and its detection |
| **Mean Time to Respond (MTTR)** | The average time elapsed between detection and successful containment of an incident |
| **Root Cause** | The underlying reason that, if removed, would prevent the incident from recurring |
| **Chain of Custody** | A documented trail showing the seizure, custody, control, transfer, analysis, and disposition of physical or electronic evidence |

---

## 4. Incident Classification

### 4.1 Severity Levels

All incidents are classified according to the following severity matrix based on **business impact** and **data sensitivity**:

| Severity | Criteria | Response Time | Notification |
|----------|----------|---------------|--------------|
| **Critical** | Active data breach; complete service outage; unauthorized access to production infrastructure; ransomware; confirmed exfiltration of customer data or payment tokens | Immediate (< 15 min) | CEO, Legal, DPO within 1 hour |
| **High** | Partial service degradation; backup failure with no immediate recovery path; suspected unauthorized access; exposure of sensitive configuration data | < 1 hour | C-Level, DPO within 4 hours |
| **Medium** | Isolated feature malfunction; non-critical system failure; policy violation without data exposure; failed login anomalies | < 4 hours | Department head, ISO within 1 business day |
| **Low** | Minor configuration drift; isolated phishing attempt (not clicked); false-positive alert; documentation error | < 24 hours | ISO, relevant team lead |

### 4.2 Incident Categories

| Category | Description | Examples |
|----------|-------------|----------|
| **Data Breach** | Unauthorized access, disclosure, alteration, or destruction of personal or confidential data | Exposed database, misconfigured S3 bucket, insider data exfiltration |
| **Service Outage** | Unavailability or severe degradation of production services | Container crash, database failure, DDoS attack, network partition |
| **Backup Failure** | Failure of scheduled backup jobs or corruption of backup data | `BackupAgeStale` alert, failed `pg_dump`, corrupted RDB snapshot |
| **Unauthorized Access** | Unapproved access to systems, accounts, or data | Privilege escalation, compromised credentials, brute-force success |
| **Malware / Ransomware** | Presence of malicious software or encryption of systems by threat actors | Ransomware deployment, trojan infection, cryptominer |
| **Insider Threat** | Malicious or negligent actions by authorized personnel | Unauthorized data export, policy violation, credential sharing |
| **Physical Security** | Unauthorized physical access to facilities or equipment | Theft of equipment, unauthorized data center entry |
| **Third-Party Incident** | Security incident at a critical vendor or supplier affecting Loyallia | Cloud provider breach, payment processor outage, API key compromise |

### 4.3 Classification Decision Tree

```
START: Security Event Detected
│
├─ Is there evidence of unauthorized data exfiltration?
│  ├─ YES → CRITICAL (Data Breach)
│  └─ NO
│     ├─ Is production platform fully unavailable?
│     ├─ YES → CRITICAL (Service Outage)
│     └─ NO
│        ├─ Is there confirmed unauthorized access to production?
│        ├─ YES → CRITICAL (Unauthorized Access)
│        └─ NO
│           ├─ Is backup integrity compromised or >48h stale?
│           ├─ YES → HIGH (Backup Failure)
│           └─ NO
│              ├─ Is service degraded or partial data exposed?
│              ├─ YES → HIGH
│              └─ NO
│                 ├─ Isolated system or non-production issue?
│                 ├─ YES → MEDIUM
│                 └─ NO → LOW
```

---

## 5. Incident Response Team

### 5.1 Roles and Responsibilities

| Role | Primary Responsibility | Secondary Responsibility |
|------|------------------------|--------------------------|
| **Incident Commander (IC)** | Overall incident ownership; strategic decisions; interested-party communication | Post-incident review facilitation |
| **Information Security Officer (ISO)** | Technical direction; forensic analysis; evidence preservation; containment strategy | Incident classification; threat intelligence |
| **Lead Platform Engineer** | System recovery; infrastructure containment; service restoration | Root cause technical analysis |
| **Data Protection Officer (DPO)** | Regulatory assessment; breach notification decisions; data subject communication | Evidence privacy compliance |
| **Legal Counsel** | Regulatory reporting; contractual obligations; liability assessment; law enforcement liaison | Communication approval |
| **Communications Lead** | External messaging; customer notifications; media statements (if applicable) | Internal status updates |
| **On-Call Engineer** | First response; initial triage; alert acknowledgment; containment execution | War-room facilitation |

### 5.2 Contact Matrix

| Role | Primary Channel | Escalation Channel |
|------|-----------------|--------------------|
| Incident Commander | On-call rotation (Alertmanager routing) | Phone (CEO direct line) |
| Information Security Officer | Email (security@loyallia.com) + direct message | WhatsApp bridge emergency channel |
| Lead Platform Engineer | On-call rotation | Phone (CTO direct line) |
| Data Protection Officer | Email | Phone |
| Legal Counsel | Email (legal@loyallia.com) | Phone |
| Communications Lead | Email distribution list | Phone |

### 5.3 Team Assembly

Upon declaration of a **Critical** or **High** severity incident, the Incident Commander convenes the IRT within 30 minutes via:

1. A dedicated incident bridge (voice/video conference) for synchronous coordination
2. The shared incident channel (email thread with the IRT distribution list) as the written record
3. WhatsApp bridge emergency group (for SMS/WhatsApp fallback notifications)

For **Medium** and **Low** incidents, the On-Call Engineer coordinates with the ISO through the incident register and the on-call rotation.

---

## 6. Detection and Reporting

### 6.1 Detection Channels

| Channel | Technology / Method | Coverage | Severity Detected |
|---------|---------------------|----------|-------------------|
| **Infrastructure Monitoring** | Prometheus + Grafana | CPU, memory, disk, container health | Warning → Critical |
| **Application Monitoring** | Prometheus rules (`deploy/alerts/loyallia.yml`, `deploy/alerts/loyallia-core.yml`) | API error rates, response times, queue backlog | Warning → Critical |
| **Database Monitoring** | PostgreSQL + Redis exporters | Connection counts, replication lag, memory usage | Warning → Critical |
| **Log Aggregation** | Loki + Grafana | Application logs, access logs, error traces | All levels |
| **Alert Routing** | Alertmanager | Alert deduplication, grouping, routing to on-call | All levels |
| **Audit Logging** | `backend/apps/audit/` — immutable audit trail | Authentication events, data access, administrative actions | Medium → Critical |
| **Backup Monitoring** | `loyallia_last_backup_timestamp_seconds` metric | Backup age, verification failures | High → Critical |
| **Manual Reporting** | Email security@loyallia.com, WhatsApp bridge emergency line | Employee reports, customer reports, third-party notifications | All levels |
| **Threat Intelligence** | External feeds, vendor advisories | CVEs, IOCs, sector-specific threats | Low → High |

### 6.2 Alert-to-Incident Mapping

| Alert Name (Prometheus) | Incident Category | Default Severity | Auto-Page? |
|-------------------------|-------------------|------------------|------------|
| `ContainerDown` | Service Outage | Critical | Yes |
| `DiskSpaceCritical` | Service Outage | Critical | Yes |
| `HighApiErrorRate` | Service Outage | Critical | Yes |
| `PostgreSQLDown` | Service Outage | Critical | Yes |
| `RedisDown` | Service Outage | Critical | Yes |
| `BackupAgeStale` | Backup Failure | Critical | Yes |
| `DiskSpaceLow` | Service Outage | High | No (business hours) |
| `HighCpuUsage` | Service Outage | Medium | No |
| `SlowApiResponse` | Service Outage | Medium | No |
| `CeleryQueueBacklog` | Service Outage | Medium | No |

> Note: Prometheus alert rule names are defined in `deploy/alerts/`. Verify the exact rule names against the live Prometheus configuration before relying on this mapping.

### 6.3 Reporting Procedures

#### 6.3.1 Automated Detection

```
Prometheus Alert Fires
    ↓
Alertmanager Receives Alert
    ↓
Alertmanager Routes Based on Severity Label
    ├─ severity: critical → WhatsApp bridge / phone → On-Call Engineer
    ├─ severity: warning → Email + Grafana/Loki dashboard
    └─ severity: info → Loki dashboard only
    ↓
On-Call Engineer Acknowledges within SLA
    ↓
Triage Decision:
    ├─ False Positive → Silence alert; document reason
    ├─ Non-Security Event → Route to operations team
    └─ Security Incident → Declare incident; assign severity
```

#### 6.3.2 Manual Reporting

Any employee, contractor, customer, or third party may report a suspected security incident through:

1. **Email**: `security@loyallia.com` (monitored with a 30-minute response SLA during staffed hours)
2. **Phone**: On-call engineer (urgent, outside business hours)
3. **WhatsApp**: WhatsApp bridge business emergency line (for tenant administrators)

Reports are recorded in the incident register maintained by the Information Security Officer.

Required information for manual reports:
- Date and time of observation
- Description of the event
- Systems, data, or users affected (if known)
- Steps already taken (if any)
- Contact details for follow-up

### 6.4 Initial Triage

Upon receipt of an alert or report, the On-Call Engineer performs triage within the response time SLA:

| Triage Step | Action | Tool / Source |
|-------------|--------|---------------|
| Verify | Confirm the event is genuine and not a false positive | Grafana dashboards, Loki logs |
| Scope | Identify affected systems, data, and users | Prometheus labels, audit logs |
| Classify | Assign severity level per Section 4.1 | Classification decision tree |
| Assign | Designate an Incident Commander and IRT members | On-call roster |
| Log | Create incident record in the tracking system | Incident register (maintained by the ISO) |
| Notify | Alert interested parties per escalation matrix | Email, Alertmanager routing, WhatsApp bridge |

---

## 7. Response Workflow

### 7.1 Overview

The response workflow follows the **NIST SP 800-61** phases adapted for Loyallia's operational context: **Prepare → Detect → Contain → Eradicate → Recover → Learn**.

### 7.2 Phase 1: Preparation

Pre-incident readiness activities include:

- Maintaining current on-call rotations and contact directories
- Quarterly tabletop exercises simulating data breach and ransomware scenarios
- Annual review of this procedure and associated runbooks
- Pre-staged forensic tooling (read-only access to production logs, snapshot capabilities)
- Encrypted out-of-band communication channel for IRT senior members
- Pre-approved holding statements for customer and regulatory communication

### 7.3 Phase 2: Detection & Analysis

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  Alert / Report │────→│  Triage &       │────→│  Evidence       │
│  Received       │     │  Verification   │     │  Collection     │
└─────────────────┘     └─────────────────┘     └─────────────────┘
         │                       │                       │
         ▼                       ▼                       ▼
   Timestamp logged      Severity assigned        Snapshots, logs,
   Incident ID created   IRT notified             audit records preserved
```

**Analysis activities:**
- Review Prometheus metrics and Loki logs for the affected time window
- Query `backend/apps/audit/` audit trail for affected actor IDs, IPs, and actions
- Correlate events across systems (e.g., failed logins → successful login → data export)
- Capture disk snapshots of affected VMs/containers before any remediation
- Document timeline of observed events in incident ticket

### 7.4 Phase 3: Containment

Containment actions depend on incident category and must balance speed against evidence preservation.

| Category | Short-Term Containment | Long-Term Containment |
|----------|------------------------|------------------------|
| **Data Breach** | Revoke exposed credentials; isolate affected database; block egress IPs | Rotate all secrets; enforce MFA re-enrollment; restrict API scopes |
| **Service Outage** | Restart/replace failed containers; failover to DR site if needed | Capacity planning; infrastructure hardening; dependency review |
| **Backup Failure** | Halt dependent maintenance; trigger manual backup; verify backup integrity | Root cause analysis of backup pipeline; test restore procedure |
| **Unauthorized Access** | Disable compromised accounts; revoke sessions; block source IP | Review access controls; implement additional monitoring; credential rotation |

**Containment checklist:**
- [ ] Evidence captured (snapshots, memory dumps, logs)
- [ ] Affected systems isolated or segmented
- [ ] Attacker egress paths blocked (firewall, WAF, API gateway)
- [ ] Compromised credentials revoked and rotated
- [ ] Audit trail preserved (immutable `AuditLog` entries in PostgreSQL)
- [ ] Business interested parties notified of containment status

### 7.5 Phase 4: Eradication

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  Remove Root    │────→│  Eliminate      │────→│  Validate       │
│  Cause          │     │  Threat Actor   │     │  Clean State    │
└─────────────────┘     └─────────────────┘     └─────────────────┘
         │                       │                       │
         ▼                       ▼                       ▼
   Patch vulnerability     Delete malware /         Re-scan systems;
   Fix misconfiguration    backdoors              verify no IOCs remain
```

**Eradication activities:**
- Apply security patches or configuration fixes
- Rebuild compromised containers from clean base images
- Remove unauthorized user accounts, SSH keys, or API tokens
- Scan affected systems with updated threat signatures
- Validate that attacker persistence mechanisms (cron jobs, web shells, shadow admins) are removed

### 7.6 Phase 5: Recovery

Recovery restores normal operations using validated, clean systems.

| System | Recovery Procedure | Responsible Role |
|--------|--------------------|------------------|
| **PostgreSQL** | Restore from the latest `verified` backup archive (SUPER_ADMIN API `POST /api/v1/admin/backups/{id}/restore/`) or documented manual break-glass restore; or failover to the streaming replica | Lead Platform Engineer |
| **Redis** | Restore Redis from the backup archive via the restore API (or break-glass procedure) or reconstruct from application caches | Lead Platform Engineer |
| **MinIO / Object Storage** | Restore media from the backup archive via the restore API (or break-glass procedure). No off-site mirror exists — archives are stored on the same server (documented risk, `LOYALLIA-DOC-02-RISK-ASSESSMENT.md` R-07) | Lead Platform Engineer |
| **Vault** | Unseal from the age-encrypted rescue material captured at provisioning (`.agents/`), then restore KV secrets from the backup archive (`vault.json`) via the restore API | Lead Platform Engineer + ISO |
| **Application Containers** | Redeploy from verified CI/CD pipeline with rotated secrets | On-Call Engineer |
| **Full Stack DR** | Rebuild the host per the deployment guide, unseal Vault from the `.agents/` rescue material, then restore the latest `verified` backup archive (`docs/04-runbooks/LOYALLIA-DOC-DISASTER_RECOVERY_PLAYBOOK.md`) | Lead Platform Engineer |

**Recovery checklist:**
- [ ] All systems restored from known-good backups or clean builds
- [ ] Secrets rotated (database passwords, API keys, TLS certificates)
- [ ] Services pass health checks (`/api/v1/health/`)
- [ ] Monitoring and alerting re-enabled and verified
- [ ] Audit logging confirmed operational (`backend/apps/audit/`)
- [ ] Gradual traffic restoration (canary if applicable)
- [ ] IRT approval to resume normal operations

### 7.7 Response Workflow Diagram

```
┌──────────┐   ┌──────────┐   ┌──────────┐   ┌──────────┐   ┌──────────┐   ┌──────────┐
|  DETECT  |──→|  Triage  |──→| CONTAIN  |──→| ERADICATE|──→| RECOVER  |──→|   LEARN  |
|          |   |  & Classify   |          |   |          |   |          |   |          |
└──────────┘   └──────────┘   └──────────┘   └──────────┘   └──────────┘   └──────────┘
     │               │               │               │               │               │
     ▼               ▼               ▼               ▼               ▼               ▼
  Alert fire    Severity &     Evidence       Remove root    Restore from    Post-incident
  Log review    IRT assign     preservation   cause; clean   backup /        review;
  Audit query   Notify         Isolate        systems        rebuild         CAPA; update
                interested    systems                                       procedure
```

---

## 8. Communication Plan

### 8.1 Communication Principles

- **Timeliness**: Internal notifications within response SLA; external notifications within regulatory deadlines
- **Accuracy**: All external communications reviewed by Legal Counsel and DPO
- **Consistency**: Single spokesperson model for external communication
- **Confidentiality**: Incident details shared on a need-to-know basis

### 8.2 Internal Communication

| Audience | Timing | Channel | Content |
|----------|--------|---------|---------|
| **IRT Members** | Immediate | Incident bridge + shared email thread | Technical details, timeline, actions taken |
| **C-Level / Board** | Within 1 hour (Critical) | Secure call + email summary | Business impact, regulatory exposure, containment status |
| **All Staff** | Within 4 hours (Critical/High) | Email all-staff distribution | High-level awareness, reporting instructions, no speculation |
| **Affected Teams** | As needed | Direct call / meeting | Operational impact, recovery ETA, workarounds |

### 8.3 External Communication

| Audience | Timing | Channel | Owner | Content |
|----------|--------|---------|-------|---------|
| **Affected Customers** | Within 24 hours (High+); immediate if outage | Email + in-app banner | Communications Lead | Impact description, affected data, recommended actions, contact info |
| **Regulators (Ecuador)** | Within 72 hours of breach confirmation (LOPDP) | Official filing via DPO | DPO + Legal | Breach nature, data subjects affected, measures taken |
| **Payment Processors** | Within 24 hours if payment token flows are affected | Secure vendor portal | ISO + Legal | Incident scope, forensic status, containment evidence |
| **Law Enforcement** | When criminal activity confirmed | Formal report via Legal | Legal Counsel | Evidence package, timeline, legal basis |
| **Media** | Only if public interest demands | Approved statement only | CEO + Communications | Factual summary, remediation commitment, contact |
| **Third-Party Suppliers** | If incident originated from or affects them | Direct vendor contact | ISO + Procurement | Technical indicators, containment coordination |

### 8.4 Communication Templates

Pre-approved communication templates are maintained as controlled documents by the Communications Lead (customer breach notification, regulatory breach notification for Ecuador, internal incident update, and media holding statement):
- Customer breach notification
- Regulatory breach notification (Ecuador)
- Internal incident update
- Holding statement for media

All external communications must be reviewed and approved by the Incident Commander, DPO, and Legal Counsel before distribution.

---

## 9. Evidence Preservation

### 9.1 Evidence Types

| Type | Source | Retention Period | Storage Location |
|------|--------|------------------|------------------|
| **System Snapshots** | Affected VMs, containers, volumes | 7 years | MinIO object storage on the production host (`forensics/`); no off-site copy (documented gap) |
| **Audit Logs** | `backend/apps/audit/` (immutable PostgreSQL records) | 7 years | Production PostgreSQL + annual encrypted archive |
| **Application Logs** | Loki aggregated logs | 1 year active, 7 years archive | MinIO object storage |
| **Network Logs** | Nginx access logs, firewall logs | 1 year | Log aggregation system |
| **Alert History** | Prometheus / Alertmanager | 1 year | Prometheus TSDB |
| **Communications** | Email threads, meeting recordings | 7 years | Encrypted archive |
| **Forensic Images** | Disk images, memory dumps | 7 years | Encrypted archive storage (on-server only; no off-site copy — documented gap) |

### 9.2 Chain of Custody

All evidence must maintain a documented chain of custody:

1. **Collection**: Timestamped by the collecting engineer; cryptographic hash (SHA-256) computed
2. **Transfer**: Logged with sender, receiver, date, time, and hash verification
3. **Storage**: Encrypted at rest (AES-256); access restricted to ISO and Legal Counsel
4. **Analysis**: Documented in incident ticket; copies used for analysis; originals preserved
5. **Disposition**: Retained per retention schedule; secure deletion authorized by Legal after period

### 9.3 Audit Log Integrity

The `backend/apps/audit/` system enforces immutability at the application level:
- `AuditLog` entries cannot be modified or deleted (enforced in `models.py` `save()` and `delete()` methods)
- All entries include actor ID, email, role, action, resource, IP address, user agent, and timestamp
- 7-year retention satisfies LOPDP Art. 47 and GDPR Art. 30 requirements

---

## 10. Post-Incident Review

### 10.1 Review Trigger

A formal post-incident review is mandatory for:
- All **Critical** and **High** severity incidents
- All **Medium** incidents involving data exposure or policy violations
- Any incident requiring regulatory notification
- Any incident where the root cause remains unclear after response

### 10.2 Review Process

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  Close Incident │────→│  Schedule Review│────→│  Conduct Review │
│  Ticket         │     │  (within 5 days)│     │  Meeting        │
└─────────────────┘     └─────────────────┘     └─────────────────┘
         │                                               │
         ▼                                               ▼
   Recovery validated                          ┌─────────────────┐
   Services normalized                          │  Timeline       │
                                               │  Root Cause     │
                                               │  Impact Analysis│
                                               │  Response Eval  │
                                               │  CAPA           │
                                               └─────────────────┘
                                                        │
                                                        ▼
                                               ┌─────────────────┐
                                               │  Publish Report │
                                               │  Track CAPA     │
                                               │  Update Procedure│
                                               └─────────────────┘
```

### 10.3 Review Contents

| Section | Description |
|---------|-------------|
| **Executive Summary** | Incident classification, timeline, and business impact |
| **Timeline** | Chronological record of detection, containment, eradication, and recovery |
| **Root Cause Analysis** | Underlying technical, process, or human factors using 5 Whys or fault tree |
| **Impact Assessment** | Affected systems, data records, users, tenants, and regulatory implications |
| **Response Evaluation** | What worked well, what did not, deviations from procedure |
| **Corrective and Preventive Actions (CAPA)** | Specific, assigned, time-bound actions to prevent recurrence |
| **Lessons Learned** | Knowledge to share across teams; training or procedure updates needed |

### 10.4 Corrective and Preventive Actions (CAPA)

Each CAPA item must be:
- **Specific**: Clearly defined action and expected outcome
- **Measurable**: Defined criteria for completion
- **Assigned**: Named owner with accountability
- **Time-bound**: Due date based on risk (Critical: 7 days; High: 30 days; Medium: 60 days; Low: 90 days)
- **Verified**: ISO validates completion and effectiveness

CAPA tracking is maintained in the incident register (a controlled document owned by the ISO) with monthly review by the ISO.

---

## 11. Escalation Matrix

### 11.1 Time-Based Escalation

| Elapsed Time | Critical | High | Medium | Low |
|--------------|----------|------|--------|-----|
| **0–15 min** | On-Call Engineer responds | On-Call Engineer responds | — | — |
| **15 min** | Auto-escalate to ISO + Lead Platform Engineer | — | — | — |
| **30 min** | IRT assembly; CEO notified | ISO engaged | On-Call Engineer triages | — |
| **1 hour** | Legal + DPO engaged; regulatory clock starts | Lead Platform Engineer assigned | ISO notified if unresolved | On-Call Engineer reviews |
| **4 hours** | Board briefing prepared | Customer notification if needed | Team lead assigned | ISO notified if unresolved |
| **24 hours** | — | CAPA tracking initiated | Escalate to High if unresolved | Assign owner and target date |
| **72 hours** | Regulatory filing if applicable | Post-incident review scheduled | — | — |

### 11.2 Authority-Based Escalation

| Decision | Authority | Escalation To |
|----------|-----------|---------------|
| Declare Critical incident | On-Call Engineer | ISO + Incident Commander |
| Invoke disaster recovery | ISO | CTO + CEO |
| Notify regulators | DPO + Legal | CEO |
| Notify customers | Incident Commander | CEO + Communications Lead |
| Engage external forensics | ISO | CEO + Legal |
| Authorize system rebuild | Lead Platform Engineer | CTO |
| Approve external communication | Incident Commander + Legal | CEO |

---

## 12. Metrics and KPIs

### 12.1 Key Performance Indicators

| KPI | Definition | Target | Measurement Source |
|-----|------------|--------|--------------------|
| **MTTD** | Mean Time to Detect: time from incident start to alert creation | < 15 minutes | Prometheus alert timestamps vs. first event in Loki |
| **MTTR** | Mean Time to Respond: time from alert to containment | Critical: < 1 hour; High: < 4 hours; Medium: < 8 hours | Incident ticket timestamps |
| **MTTC** | Mean Time to Contain: time from detection to successful containment | Critical: < 2 hours; High: < 8 hours | Incident ticket timestamps |
| **Incident Count by Severity** | Total incidents per severity level per quarter | Trending down | Incident register reports |
| **False Positive Rate** | Alerts closed as false positive / total alerts | < 15% | Alertmanager + incident register |
| **CAPA Closure Rate** | CAPA items closed on time / total CAPA items | > 95% | Incident register (CAPA section) |
| **Backup Recovery RTO** | Time to restore from backup during incident | < 4 hours | DR exercise logs |
| **Backup Recovery RPO** | Maximum acceptable data loss during recovery | < 24 hours | Backup timestamps vs. incident time |
| **Regulatory Notification Compliance** | Incidents notified to regulators within LOPDP deadline / total breaches requiring notification | 100% | DPO tracking register |
| **Post-Incident Review Completion** | Reviews completed within 5 days / required reviews | 100% | Incident register |

### 12.2 Reporting Cadence

| Report | Frequency | Audience | Owner |
|--------|-----------|----------|-------|
| **Incident Dashboard** | Real-time | IRT, Operations | On-Call rotation |
| **Weekly Security Digest** | Weekly | ISO, C-Level | ISO |
| **Monthly Incident Report** | Monthly | Board, Management | ISO |
| **Quarterly Metrics Review** | Quarterly | Board, Audit Committee | ISO + DPO |
| **Annual Incident Trend Analysis** | Annually | Board, External Auditors | ISO |

---

## 13. Related Documents

| Document ID | Document Title | Relationship |
|-------------|----------------|--------------|
| LOYALLIA-DOC-01-ISMS-SCOPE | ISMS Scope Statement | Defines scope of incident management |
| LOYALLIA-DOC-02-RISK-ASSESSMENT | Risk Assessment and Risk Treatment Plan | Risk identification informing incident scenarios |
| LOYALLIA-DOC-03-STATEMENT-OF-APPLICABILITY | Statement of Applicability | Controls (A.5.24–A.5.28) selected for incident management |
| LOYALLIA-DOC-04-ACCESS-CONTROL-POLICY | Access Control Policy | Controls for unauthorized access incidents |
| LOYALLIA-DOC-06-BCP-DR-POLICY | Business Continuity and Disaster Recovery Policy | Continuity objectives and recovery procedures for the single backup/restore method |
| LOYALLIA-DOC-09-LOGGING-MONITORING-POLICY | Logging and Monitoring Policy | Detection, alert routing, and log retention |
| backend/apps/audit/ | Audit log (immutable) | Evidence preservation and 7-year retention |
| deploy/alerts/ | Prometheus alert rules | Alert names mapped in §6.2 |

---

## 14. Approval

This Incident Management Procedure has been reviewed and approved by the following authorized personnel:

| Role | Name | Signature | Date |
|------|------|-----------|------|
| Author | Information Security Officer | _________________________ | 2026-06-03 |
| Approver | Chief Executive Officer | _________________________ | 2026-06-03 |

---

*End of Document*
