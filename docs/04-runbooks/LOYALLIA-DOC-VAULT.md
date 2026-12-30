---
title: "Loyallia Vault & Secrets Runbook"
document_id: "LOYALLIA-DOC-VAULT.MD"
version: "1.1"
status: "approved"
last_updated: "2026-12-09"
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
| **Document ID** | LOYALLIA-DOC-VAULT.MD |
| **Title** | Loyallia Vault & Secrets Runbook |
| **Version** | 1.1 |
| **Date** | 2026-12-09 |
| **Author** | ops |
| **Approver** | Product Owner |
| **Owner** | ops |
| **Classification** | Internal Use |
| **Status** | approved |
| **Location** | `docs/04-runbooks/LOYALLIA-DOC-VAULT.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-12-08 | ops | Rewritten by documentation audit. Adds the full secret rotation procedure (script + manual composite-key steps, no secret values), runtime file injection model, live KV path (`secret/data/loyallia/development`, 52 keys), and the `certs/` seeding rule. Supersedes prior 1.x content. |
| 1.1 | 2026-12-09 | ops | Reconciled to single backup method; removed offsite/shell-toolkit references. |

### Distribution List

| Recipient | Role | Purpose |
|-----------|------|---------|
| ops | Author / Owner | Maintains document |
| Security Officer | Reviewer | Secrets handling validation |
| Engineering Lead | Reviewer | Rotation impact review |

### Related Documents

| Document ID | Title | Relationship |
|-------------|-------|-------------|
| LOYALLIA-DOC-DEPLOYMENT_GUIDE | Deployment & Release Runbook | Bootstrap and Vault init |
| LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK | Backup & Restore Runbook | Vault backups and rescue files |
| LOYALLIA-DOC-INCIDENT_ROLLBACK | Incident & Rollback Runbook | Vault outage response |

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
| Security Officer | — | — | — | Pending Review |

# Loyallia Vault & Secrets Runbook

> Owner: ops · Version: 1.0 · Review: 2026-12-08 · Classification: internal

> **Rule: never print, paste, or commit secret values.** Every command below
> shows only key names and status output. Retrieving a value is a terminal
> action, never a documentation action. Substitute names such as `<new_value>`
> or `<key_name>` in examples are instructions to fill in at run time — they
> are never literal values.

## 1. Deployment Model

| Piece | Detail |
|-------|--------|
| Containers | `loyallia-vault` (HashiCorp Vault 1.19, host port 33908, in-network `https://vault:8200`) and `loyallia-vault-init` (one-shot init/unseal/seed) |
| Data | Volume `loyallia_vault_data`; init output at `/vault/file/init.json` (root token + 5 unseal keys — **sensitive**; covered by rescue backups) |
| Runtime files | Volume `loyallia_vault_runtime` → `/vault/runtime`, mounted read-only in app containers at `/run/loyallia-vault` |
| Secret store | KV v2. The app reads `VAULT_SECRET_PATH` = **`secret/data/loyallia/development`** on this server (historical name, set in `/opt/loyallia/.env`; `deploy/vault/init.sh` defaults to `loyallia/production` for fresh installs) |
| App auth | App token at `/run/loyallia-vault/app-token`, policy `loyallia-app`; TLS CA at `/run/loyallia-vault/ca.crt` |
| App access | `common.vault.get_secret(key)`, 5-minute cache; call `clear_cache()` (or restart services) after Vault writes |
| Key inventory | 52 keys, including Apple wallet certificates (`apple_cert_pem`, `apple_cert_key_pem`, `apple_wwdr_cert_pem`) and the Google service account (`google_service_account_json` + `google_wallet_issuer_id`) |

The external, untracked `certs/` directory seeds Vault with TLS/wallet
certificate material. It must **never** be committed to git and **never**
deleted — it is the seed source for Vault restores.

## 2. Files (`deploy/vault/`)

| File | Purpose |
|------|---------|
| `init.sh` | Core init/unseal/seed script (POSIX, runs in `vault-init`) |
| `.env.example` | Documents every accepted bootstrap secret key (names only) |
| `generate-dev-certs.sh` | Self-signed Vault TLS certs for development only |
| `policies/app.hcl` | Reference read-only app policy |
| `policies/app-policy.hcl` | Reference elevated policy (admin tooling) |

## 3. Day-2 Operations

### 3.1 Status checks

```bash
docker compose exec vault vault status                 # sealed / initialized
docker compose exec vault vault token lookup           # current token validity
docker exec loyallia-api python manage.py check_vault_config
docker exec loyallia-api python manage.py check_vault_config --include-apple
docker exec loyallia-api python manage.py check_apple_wallet_config
```

`check_vault_config` validates that required keys exist in Vault (core,
payment, and — with `--include-apple` — Apple wallet groups). It prints key
names and status, never values.

### 3.2 Read a key (terminal only — output stays on your screen)

```bash
docker exec \
  -e VAULT_TOKEN="$(docker exec loyallia-api cat /run/loyallia-vault/app-token)" \
  -e VAULT_ADDR=https://127.0.0.1:8200 \
  -e VAULT_CACERT=/vault/certs/vault.crt \
  loyallia-vault vault kv get -mount=secret -field=<key_name> loyallia/development
```

Two gotchas (both verified 2026-12-29):

- With `-mount=secret`, the path argument is the path **within** the mount:
  pass `loyallia/development` (production: `loyallia/production`), never
  `secret/data/loyallia/…` — that resolves to `secret/data/secret/data/…`
  and fails with 404 / `permission denied`.
- The `VAULT_ADDR` / `VAULT_CACERT` overrides are mandatory: the vault
  container defaults to `VAULT_ADDR=https://0.0.0.0:8200`, but its TLS
  certificate is valid for `127.0.0.1`, so the CLI rejects the default
  address with an x509 hostname error.

### 3.3 Update a key

Preferred: the audited SUPER_ADMIN platform API (`put_secret` allowlist) — every
write is audit-logged. Emergency direct write:

```bash
docker exec \
  -e VAULT_TOKEN="$(docker exec loyallia-api cat /run/loyallia-vault/app-token)" \
  -e VAULT_ADDR=https://127.0.0.1:8200 \
  -e VAULT_CACERT=/vault/certs/vault.crt \
  loyallia-vault vault kv patch -mount=secret loyallia/development <key_name>=<new_value>

# Make the app pick it up (5-min cache otherwise)
docker compose restart api celery-default celery-push celery-pass celery-beat
```

Keys used in connection strings (`redis_url`, `celery_broker_url`,
`celery_result_backend`, `postgres_password`) require the matching service
restarts — see §4.

## 4. Secret Rotation

### 4.1 Scripted rotation

`deploy/scripts/rotate_secrets.sh` rotates values and restarts affected
services. Secrets are written as new random values by the script — nothing is
echoed to the documentation or to logs.

| Secret | Generator | Services restarted by the script |
|--------|-----------|----------------------------------|
| `secret_key` | Django `get_random_secret_key()` | api, celery-pass, celery-push, celery-default, celery-beat |
| `jwt_secret_key` | random 32 | api, celery-pass, celery-push, celery-default, celery-beat |
| `pass_hmac_secret` | random 32 | api, celery-pass |
| `postgres_password` | random 24 | warns: coordinated restart of ALL services required |
| `redis_password` | random 24 | redis, api, celery-pass, celery-push, celery-default, celery-beat, flower |
| `minio_root_password` | random 24 | minio, api |
| `flower_basic_auth` | random | flower |

```bash
cd /opt/loyallia
bash deploy/scripts/rotate_secrets.sh --dry-run          # preview
bash deploy/scripts/rotate_secrets.sh --secret jwt_secret_key
bash deploy/scripts/rotate_secrets.sh                    # full rotation
```

Precautions:

- Rotated values are backed up to `deploy/backups/secret-snapshots/` — this
  directory contains secret material. Keep it access-restricted and delete
  snapshots older than 30 days.
- `postgres_password` / `redis_password` rotation needs a maintenance window:
  the script only restarts a subset; PostgreSQL needs every consumer
  (`pgbouncer`, `postgres-replica`, `web` if applicable) re-pointed or
  restarted via `docker compose down && docker compose up -d`.
- **Composite-key limitation (real):** the script writes top-level
  `redis_password` / `minio_root_password`, but the application connects with
  `redis_url` (and `celery_broker_url`, `celery_result_backend`) and MinIO keys
  `minio_access_key` / `minio_secret_key`. After rotating those two, update the
  composite keys in Vault to match (values never go into this document):
  ```bash
  docker exec \
    -e VAULT_TOKEN="$(docker exec loyallia-api cat /run/loyallia-vault/app-token)" \
    -e VAULT_ADDR=https://127.0.0.1:8200 \
    -e VAULT_CACERT=/vault/certs/vault.crt \
    loyallia-vault vault kv patch -mount=secret loyallia/development \
    redis_url=<redis-url-with-new-password> \
    celery_broker_url=<broker-url-with-new-password> \
    celery_result_backend=<result-url-with-new-password>
  docker exec \
    -e VAULT_TOKEN="$(docker exec loyallia-api cat /run/loyallia-vault/app-token)" \
    -e VAULT_ADDR=https://127.0.0.1:8200 \
    -e VAULT_CACERT=/vault/certs/vault.crt \
    loyallia-vault vault kv patch -mount=secret loyallia/development \
    minio_access_key=<new-access-key> minio_secret_key=<new-secret-key>
  ```
  then restart `redis minio api celery-default celery-push celery-pass celery-beat flower`.

### 4.2 Agent API key mirror

`deploy/scripts/sync_agent_config.sh` re-publishes the Agent Zero derived API
key into Vault key `ai_agent_api_key` (the only supported direction; the agent
derives its token at runtime). The script never puts secrets on argv, disk or
logs; it is idempotent and restarts api/celery only when the value changed:

```bash
bash deploy/scripts/sync_agent_config.sh
```

### 4.3 Wallet certificate rotation (Apple / Google)

1. Obtain the new certificate material (Apple pass type cert + key + WWDR, or
   the Google service account JSON). Handle as secrets at all times.
2. Update Vault keys `apple_cert_pem`, `apple_cert_key_pem`,
   `apple_wwdr_cert_pem`, or `google_service_account_json` /
   `google_wallet_issuer_id` (§3.3).
3. Validate: `docker exec loyallia-api python manage.py check_apple_wallet_config`
   and `check_vault_config --include-apple`.
4. Restart `api` and `celery-pass`, then smoke-test pass generation
   (issue one test `.pkpass` / Google save URL).
5. If the untracked `certs/` directory is used as the Vault seed, refresh its
   contents so future Vault restores carry the new certificates.

### 4.4 Post-rotation verification

```bash
curl -sf http://127.0.0.1:33905/api/v1/health/ready/ && echo "API READY"
docker compose ps
docker exec loyallia-api python manage.py check_vault_config --include-apple
```

Then run one real user flow (login + one wallet operation). Log the rotation
(date, key names, operator) in the change record — never the values.

## 5. Unseal, Init and Recovery

- `vault-init` auto-unseals with 3 of the 5 unseal keys from
  `/vault/file/init.json`. Manual unseal:
  ```bash
  docker compose exec vault vault operator unseal <key-1>
  docker compose exec vault vault operator unseal <key-2>
  docker compose exec vault vault operator unseal <key-3>
  ```
  Keys come from `init.json` (or the decrypted `vault_init_rescue.json.age`) —
  never paste them into chat, tickets or docs.
- After bootstrap, revoke the root token and use the app token
  (`vault token revoke <root-token>`).
- Vault KV secrets restore is part of the single backup restore path
  (SUPER_ADMIN API `POST /api/v1/admin/backups/{backup_id}/restore/`, verified
  jobs only — see `LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK.md`). Unseal/root
  material (`init.json`) is NOT in the backup archive: after a host rebuild,
  unseal/re-key Vault from the bootstrap rescue-export
  (`.agents/vault_init_rescue.json.age`) before KV data can be read. Injection
  hook in `init.sh`: set `VAULT_RESCUE_INIT_JSON` to a previously saved
  `init.json`. Host-rebuild sequence: `LOYALLIA-DOC-DISASTER_RECOVERY_PLAYBOOK.md`.
- Seal status after restarts: if sealed, dependent services fail auth (login
  503) — unseal, then `docker compose restart api celery-default celery-push
  celery-pass celery-beat`.

## 6. Troubleshooting

| Issue | Fix |
|-------|-----|
| Login 503 after container restart | Vault sealed or `app-token` missing — check `vault status`, `docker compose logs vault-init`, then restart api/celery |
| `Missing required secret: ...` at boot | Seed file incomplete — compare key names against `deploy/vault/.env.example` and §1; `check_vault_config` lists missing keys |
| App sees stale secret after update | 5-minute cache — restart services or call `clear_cache()` |
| `vault-init` loops | `docker compose logs vault` and `vault-init`; ensure `certs/` material exists and `BOOTSTRAP_SECRETS_FILE` is mounted |
| Policy denied errors | Token used lacks the `loyallia-app` policy — re-create per `LOYALLIA-DOC-DEPLOYMENT_GUIDE.md` §8 |
| Certificate expiry (dev TLS) | Re-run `deploy/vault/generate-dev-certs.sh ./certs` and restart the Vault container |

## 7. Environment Paths (2026-12-26)

| Environment | KV path | Selected by |
|---|---|---|
| Production | `secret/data/loyallia/production` | `VAULT_SECRET_PATH` in `/opt/loyallia/.env` |
| Development (local) | `secret/data/loyallia/development` | default in `docker-compose.yml` |

- Both paths hold the same 60 business keys; values are copied
  production → development for keys that fit development (Mailjet, Apple,
  Google, payments, AI). Infrastructure/URL-owned values (offsite MinIO
  backup target, `ai_designer_base_url`, `postgres_password`, `redis_url`,
  `jwt_*`, `minio_*`, `system_mode`, `PUBLIC_BASE_URL`) stay per-environment.
- The `loyallia-app` policy grants `secret/data/loyallia/*` (read/create/
  update), so the app token covers **both** paths — no policy change needed
  when a new environment path is introduced.
- To promote a changed secret: write it to `secret/data/loyallia/production`
  first (production is the source of truth), then mirror the same value into
  `secret/data/loyallia/development`. Never write development values into
  the production path.
- `check_vault_config` validates required keys inside the active path:
  `docker compose exec api python manage.py check_vault_config`.
  Known accepted gap: `twilio_account_sid` / `twilio_auth_token` are empty
  by design (no SMS testing provisioned); the SMS client reads Vault at
  call time (5-min cache), so adding them later needs no restart.
