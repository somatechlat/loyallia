# Automation

Rule-based automation engine: `WHEN <trigger> THEN <action>` rules evaluated per customer, with execution logging, cooldowns, and plan limits.

## Models

- `Automation` — trigger + trigger config, action + action config, target programs/segments, schedule config, `max_executions_per_day`, `cooldown_hours`, counters.
- `AutomationExecution` — one row per run (customer, trigger event, context, success flag, timestamp).
- `AutomationTrigger` (choices): `customer_enrolled`, `transaction_completed`, `reward_earned`, `reward_ready`, `birthday_coming`, `inactive_reminder`, `milestone_reached`, `points_threshold`, `scheduled_time`.
- `AutomationAction` (choices): `send_notification`, `send_email`, `send_sms`, `send_whatsapp`, `issue_reward`, `update_segment`, `send_wallet`, `trigger_webhook`.

## API endpoints (Django Ninja, mounted at `/api/v1/automation/`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/automation/` | List automations |
| POST | `/api/v1/automation/` | Create automation |
| GET | `/api/v1/automation/{automation_id}/` | Automation detail |
| PUT | `/api/v1/automation/{automation_id}/` | Update automation |
| DELETE | `/api/v1/automation/{automation_id}/` | Delete automation |
| POST | `/api/v1/automation/{automation_id}/toggle/` | Enable/disable |
| POST | `/api/v1/automation/{automation_id}/execute/` | Manual trigger |
| GET | `/api/v1/automation/stats/` | Execution stats |

(Legacy alias: `GET /api/v1/automations/`.)

## Celery tasks (`tasks.py`)

- `evaluate_trigger_for_customer` — evaluates one customer against event-driven triggers (fired from transaction/redemption side effects).
- `evaluate_scheduled_automations` — beat daily 08:00.
- `evaluate_inactive_triggers` — beat daily 08:30 (`days_threshold=30`).
- `evaluate_birthday_triggers` — beat daily 06:00.
- `evaluate_points_threshold_triggers` — points milestone evaluation.

## Engine and services

- `engine.py` — trigger evaluation and action execution.
- `service.py` — CRUD/validation logic used by the API.
- `webhook_executor.py` — outbound webhooks (`trigger_webhook`, SSRF-hardened).
- `templates/` — message templates for notification actions.

Respects plan limits (`max_automations`, `max_automation_executions_day`) via `common/plan_enforcement.py`.

## How it connects

- `apps.customers` (Customer, CustomerPass), `apps.cards` (Card), `apps.notifications` (all delivery channels), `apps.transactions` (event source).
- Triggered by the dashboard automation builder and the Celery beat schedule.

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
