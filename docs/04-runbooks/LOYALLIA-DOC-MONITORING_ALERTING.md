---
title: "Loyallia Monitoring & Alerting Runbook"
document_id: "LOYALLIA-DOC-MONITORING_ALERTING.MD"
version: "1.0"
status: "approved"
last_updated: "2026-12-08"
author: "ops"
owner: "ops"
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
| **Document ID** | LOYALLIA-DOC-MONITORING_ALERTING.MD |
| **Title** | Loyallia Monitoring & Alerting Runbook |
| **Version** | 1.0 |
| **Date** | 2026-12-08 |
| **Author** | ops |
| **Approver** | Product Owner |
| **Owner** | ops |
| **Classification** | Internal Use |
| **Status** | approved |
| **Location** | `docs/04-runbooks/LOYALLIA-DOC-MONITORING_ALERTING.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-12-08 | ops | Created by documentation audit: consolidated Prometheus, Grafana, Loki and Alertmanager reality (ports, configs, alert inventory, triage) and documented the known scrape/ingest gaps. Supersedes the component notes `LOYALLIA-DOC-ALERTS.md`, `LOYALLIA-DOC-ALERTMANAGER.md`, `LOYALLIA-DOC-GRAFANA.md`. |

### Distribution List

| Recipient | Role | Purpose |
|-----------|------|---------|
| ops | Author / Owner | Maintains document |
| Engineering Lead | Reviewer | Alert thresholds |
| Product Owner | Approver | Business validation |

### Related Documents

| Document ID | Title | Relationship |
|-------------|-------|-------------|
| LOYALLIA-DOC-INCIDENT_ROLLBACK | Incident & Rollback Runbook | What to do when an alert fires |
| LOYALLIA-DOC-ESCALATION | On-Call Escalation Matrix | Severity and contacts |
| LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK | Backup & Restore Runbook | BackupAgeStale alert |

### Change Control Process

1. All changes to this document MUST be recorded in the Revision History table above.
2. Status transitions: `draft` → `review` → `approved` → `active` → `deprecated` → `archived`.
3. Major changes increment the major version; minor corrections increment the minor version.
4. Deprecated documents are hard-deleted; git history is the audit trail.
5. All dates use ISO 8601 format (`YYYY-MM-DD`).

## DOCUMENT APPROVAL

| Role | Name | Signature | Date | Decision |
|------|------|-----------|------|----------|
| ops | — | — | 2026-12-08 | Approved |
| Product Owner | — | — | — | Pending Review |

# Loyallia Monitoring & Alerting Runbook

> Owner: ops · Version: 1.0 · Review: 2026-12-08 · Classification: internal

## 1. Stack

| Component | Container | Version | Host port | Config in repo |
|-----------|-----------|---------|-----------|----------------|
| Prometheus | `loyallia-prometheus` | 3.3.0 | 33909 | `deploy/prometheus.yml`, `deploy/alerts/` |
| Grafana | `loyallia-grafana` | 12.0.0 | 33910 | `deploy/grafana/provisioning/` |
| Loki | `loyallia-loki` | 3.5.0 | 33912 | `deploy/loki-config.yml` |
| Alertmanager | `loyallia-alertmanager` | 0.28.0 | 9093 (via `DOCKER_BIND_HOST`, default 127.0.0.1) | `deploy/alertmanager/alertmanager.yml` |

All are on the `monitoring-net` Docker network (Prometheus and Alertmanager also
on `backend-net` to reach the API). Every service binds to `127.0.0.1` on the
host except Alertmanager/redis-sentinel, which honour `DOCKER_BIND_HOST`.
Monitoring UIs are not exposed through nginx — reach them over SSH tunnel or
host-local access.

## 2. Prometheus

- Scrapes every 15 s; loads rules from `/etc/prometheus/alerts/*.yml`
  (mounted read-only from `deploy/alerts/`). Sends alerts to
  `alertmanager:9093`.
- **Targets defined** (`deploy/prometheus.yml`):
  | Job | Target | Status on this stack |
  |-----|--------|----------------------|
  | `postgres` | `postgres-exporter:9187` | **Gap:** no exporter container is deployed |
  | `redis` | `redis-exporter:9121` | **Gap:** no exporter container is deployed |
  | `node` | `node-exporter:9100` | **Gap:** no exporter container is deployed |
  | `api` | `api:8000/api/v1/metrics/` | **Gap:** the Django API does not serve `/api/v1/metrics/` |
  | `loki` | `loki:3100` | Works |

  Consequence: rules fed by the missing metrics (disk, CPU, memory,
  PostgreSQL/Redis health, queue depth) cannot fire from real data today, and
  `ContainerDown` fires for the unreachable targets. Check current state at
  `http://127.0.0.1:33909/targets`. Health checks of the containers themselves
  (`docker compose ps`) and the API health endpoints remain the reliable
  signals until the gaps are closed.

### Alert rules (`deploy/alerts/loyallia.yml`)

Group `loyallia_infrastructure`:
`DiskSpaceLow`, `DiskSpaceCritical`, `ContainerDown`, `HighCpuUsage`,
`HighMemoryUsage`.
Group `loyallia_application`:
`HighApiErrorRate`, `SlowApiResponse`, `PostgreSQLDown`,
`PostgreSQLHighConnections`, `RedisDown`, `RedisHighMemory`,
`CeleryQueueBacklog`, `BackupAgeStale` (fires when no successful backup in
48 h — see `LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK.md`).

`deploy/alerts/loyallia-core.yml` is a minimal legacy set kept for backward
compatibility; `deploy/alertmanager/alerts.yml` is a legacy copy kept for
reference only.

### Validate / apply rule changes

```bash
docker exec loyallia-prometheus promtool check rules /etc/prometheus/alerts/loyallia.yml
docker compose restart prometheus      # no --web.enable-lifecycle: restart, do not POST /-/reload
curl -s http://127.0.0.1:33909/rules | head -40
```

## 3. Alertmanager

`deploy/alertmanager/alertmanager.yml`:

- **Routing:** grouped by `alertname, severity`; `group_wait` 30 s,
  `group_interval` 5 m, `repeat_interval` 4 h. `severity: critical` → receiver
  `critical`, `severity: warning` → receiver `warning`, default receiver
  `default`.
- **Receivers:** all three are email to `admin@loyallia.com`
  (`send_resolved: true`; critical adds a `[CRITICAL]` subject prefix).
  There are **no** Slack/PagerDuty receivers configured — email is the only
  notification channel today.
- **Inhibition:** warnings with the same `alertname` are suppressed while a
  critical is firing.
- **SMTP caveat (gap):** `smtp_smarthost: 'localhost:587'` with empty
  credentials — alert email only flows if a working SMTP relay answers on that
  address as seen from the Alertmanager container. Verify delivery with a test
  alert before relying on paging.

```bash
docker exec loyallia-alertmanager amtool check-config /etc/alertmanager/alertmanager.yml
# UI / API
curl -s http://127.0.0.1:9093/api/v2/alerts | head
```

Silence a noisy alert during maintenance:

```bash
docker exec loyallia-alertmanager amtool silence add alertname=<Name> \
  --comment="maintenance YYYY-MM-DD" --duration=2h
```

## 4. Grafana

- **Access:** `http://127.0.0.1:33910`, user `admin`. The admin password comes
  from Vault runtime file `grafana_admin_password`
  (`GF_SECURITY_ADMIN_PASSWORD__FILE=/run/loyallia-vault/grafana_admin_password`)
  — read it from Vault (never documented); rotate per `LOYALLIA-DOC-VAULT.md`.
- **Datasources** (auto-provisioned from
  `deploy/grafana/provisioning/datasources/loki.yml`): Prometheus
  (`http://prometheus:9090`, default) and Loki (`http://loki:3100`).
- **Alert rules** (Grafana-managed) from
  `deploy/grafana/provisioning/alerting/rules.yml`: service health (API,
  PostgreSQL, Redis), infrastructure (disk/CPU/memory), application (error
  rate, latency), database (connections, replication lag), Celery backlog,
  backup age. Same caveat as §2: rules bound to missing exporters have no data.
- **Dashboards:** no dashboard provisioning directory is configured — dashboards
  are UI-managed and stored in the `grafana_data` volume.

```bash
docker compose logs --tail=100 grafana
curl -s http://127.0.0.1:33910/api/health
```

## 5. Loki

- Config `deploy/loki-config.yml`, data in volume `loki_data`; ready endpoint
  `http://127.0.0.1:33912/ready`.
- **Ingest gap:** no log-shipper (Promtail/Alloy) container is defined in
  `docker-compose.yml` — verify that log data actually arrives (Grafana →
  Explore → Loki) before depending on log queries or log-based alerts.
- Query logs in Grafana Explore, e.g. `{container="loyallia-api"} |= "ERROR"`.

## 6. Daily / Weekly Ops

```bash
cd /opt/loyallia
docker compose ps                      # monitoring containers healthy
curl -s http://127.0.0.1:33909/-/ready          # Prometheus TSDB ready
curl -s http://127.0.0.1:33910/api/health       # Grafana
curl -s http://127.0.0.1:33912/ready            # Loki
curl -s http://127.0.0.1:9093/-/healthy         # Alertmanager
curl -s http://127.0.0.1:9093/api/v2/alerts     # firing alerts
```

Weekly: walk the Grafana alert rules page, confirm the backup-age rule has
fresh data, and check `loyallia-backup.timer` output
(`LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK.md`).

## 7. Alert Triage

| Alert | Severity | First actions |
|-------|----------|---------------|
| `ContainerDown` | critical | `docker compose ps`; if the target is one of the missing exporters (§2) it is a known gap, silence it; otherwise `LOYALLIA-DOC-INCIDENT_ROLLBACK.md` §5 |
| `PostgreSQLDown` / `PostgreSQLHighConnections` | critical / warning | `INCIDENT_ROLLBACK` §5.3; PgBouncer stats (`LOYALLIA-DOC-PGBOUNCER.md`) |
| `RedisDown` / `RedisHighMemory` | critical / warning | `INCIDENT_ROLLBACK` §5.5 |
| `HighApiErrorRate` / `SlowApiResponse` | critical / warning | `INCIDENT_ROLLBACK` §2–§3 (recent release? roll back) |
| `DiskSpaceLow` / `DiskSpaceCritical` | warning / critical | `df -h`; prune images `docker system prune`, old backups per retention |
| `HighCpuUsage` / `HighMemoryUsage` | warning | `docker stats`; check Celery and api workers |
| `CeleryQueueBacklog` | warning | Flower `http://127.0.0.1:33907`; `INCIDENT_ROLLBACK` §5.6 |
| `BackupAgeStale` | warning | `LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK.md` §4.2 |

Severity → escalation mapping: `LOYALLIA-DOC-ESCALATION.md`.

## 8. Known Gaps (as of 2026-12-08)

1. `postgres-exporter`, `redis-exporter`, `node-exporter` targets are configured
   in `deploy/prometheus.yml` but no such containers exist in
   `docker-compose.yml`.
2. The `api` scrape job targets `/api/v1/metrics/`, which the Django API does
   not serve.
3. No log shipper feeds Loki.
4. Alertmanager SMTP points at `localhost:587` with empty credentials; delivery
   depends on an external relay not part of the compose stack.

These are documented deliberately: alerting that depends on the missing metrics
is currently non-functional, and operator vigilance (health endpoints,
`docker compose ps`, backup verification) covers the difference.
