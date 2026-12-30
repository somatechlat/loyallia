# Loyallia — API Reference

Owner: backend · Version: 1.2 · Review: 2026-12-09 · Classification: internal

Generated from the live OpenAPI schema (`/api/v1/openapi.json`) — every
endpoint below is registered in code. Base URL: `/api/v1` unless the path
shown starts with `/wallet/` (Apple Wallet Web Service).

Totals: **226 operations** across **190 paths**, **157 schemas**.

## Contents

- [Agent API](#agent-api) (8)
- [Analytics](#analytics) (14)
- [Audit](#audit) (3)
- [Authentication](#authentication) (19)
- [Automation](#automation) (9)
- [Backup & Restore](#backup-&-restore) (9)
- [Billing](#billing) (7)
- [Billing - Payments](#billing---payments) (7)
- [Customer Export](#customer-export) (1)
- [Customer Portal](#customer-portal) (9)
- [Customer Segments](#customer-segments) (4)
- [Customers](#customers) (12)
- [Loyalty Programs](#loyalty-programs) (17)
- [Push Notifications](#push-notifications) (17)
- [Scanner](#scanner) (3)
- [Scanner V2](#scanner-v2) (2)
- [Super Admin](#super-admin) (34)
- [System](#system) (3)
- [Tenant Privacy](#tenant-privacy) (3)
- [Tenants](#tenants) (18)
- [Transactions](#transactions) (3)
- [Uploads](#uploads) (2)
- [Wallet](#wallet) (7)
- [Wallet Templates](#wallet-templates) (6)
- [Webhooks](#webhooks) (1)
- [WhatsApp](#whatsapp) (8)

## Agent API

### `GET /api/v1/agent/analytics/overview/`

Analíticas generales

- **Auth**: AgentAPIKeyAuth
- **Operation ID**: `apps_agent_api_api_get_analytics_overview`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `AnalyticsOverviewSchema` |

### `GET /api/v1/agent/context/`

Contexto del negocio

- **Auth**: AgentAPIKeyAuth
- **Operation ID**: `apps_agent_api_api_get_context`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `ContextResponseSchema` |

### `GET /api/v1/agent/customers/summary/`

Resumen de clientes (agregado)

- **Auth**: AgentAPIKeyAuth
- **Operation ID**: `apps_agent_api_api_get_customers_summary`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `CustomersSummarySchema` |

### `GET /api/v1/agent/keys/`

Claves API de agente

- **Auth**: JWTAuth
- **Operation ID**: `apps_agent_api_api_list_agent_keys`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `AgentKeyOut`[] |

### `POST /api/v1/agent/keys/`

Crear clave API de agente

- **Auth**: JWTAuth
- **Operation ID**: `apps_agent_api_api_create_agent_key`
- **Body** (`application/json`): `AgentKeyCreateIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `AgentKeyCreateOut` |

### `DELETE /api/v1/agent/keys/{key_id}/`

Revocar clave API de agente

- **Auth**: JWTAuth
- **Operation ID**: `apps_agent_api_api_revoke_agent_key`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `key_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `MessageOut` |

### `GET /api/v1/agent/programs/`

Programas de fidelización

- **Auth**: AgentAPIKeyAuth
- **Operation ID**: `apps_agent_api_api_get_programs`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `ProgramsResponseSchema` |

### `GET /api/v1/agent/transactions/recent/`

Transacciones recientes (anonimizadas)

- **Auth**: AgentAPIKeyAuth
- **Operation ID**: `apps_agent_api_api_get_recent_transactions`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `TransactionsResponseSchema` |

## Analytics

### `GET /api/v1/analytics/by-program-type/`

Get metrics by program type

- **Auth**: JWTAuth
- **Operation ID**: `apps_analytics_advanced_api_get_by_program_type`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `days` | query | integer |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/analytics/customers/`

Get customer analytics

- **Auth**: JWTAuth
- **Operation ID**: `apps_analytics_api_get_customer_analytics`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `segment` | query | ? |  |
| `limit` | query | integer |  |
| `offset` | query | integer |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/analytics/customers/{customer_id}/`

Get individual customer analytics

- **Auth**: JWTAuth
- **Operation ID**: `apps_analytics_api_get_customer_detail_analytics`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `customer_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/analytics/demographics/`

Get customer demographics

- **Auth**: JWTAuth
- **Operation ID**: `apps_analytics_advanced_api_get_demographics`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `POST /api/v1/analytics/notify-top-buyers/`

Send notification to top buyers

- **Auth**: JWTAuth
- **Operation ID**: `apps_analytics_advanced_api_notify_top_buyers`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/analytics/overview/`

Get business overview analytics

- **Auth**: JWTAuth
- **Operation ID**: `apps_analytics_api_get_overview_analytics`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `days` | query | integer |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/analytics/programs/`

Get program analytics

- **Auth**: JWTAuth
- **Operation ID**: `apps_analytics_api_get_program_analytics`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `limit` | query | integer |  |
| `offset` | query | integer |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/analytics/programs/{program_id}/`

Get program detail analytics

- **Auth**: JWTAuth
- **Operation ID**: `apps_analytics_api_get_program_detail_analytics`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `program_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/analytics/revenue-breakdown/`

Get revenue breakdown by source

- **Auth**: JWTAuth
- **Operation ID**: `apps_analytics_advanced_api_get_revenue_breakdown`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `days` | query | integer |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/analytics/rfm/`

Analisis RFM de clientes

- **Auth**: JWTAuth
- **Operation ID**: `apps_analytics_api_get_rfm_analysis`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `lookback_days` | query | integer |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/analytics/segments/`

Get customer segmentation analytics

- **Auth**: JWTAuth
- **Operation ID**: `apps_analytics_api_get_segmentation_analytics`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/analytics/top-buyers/`

Get top buyers

- **Auth**: JWTAuth
- **Operation ID**: `apps_analytics_advanced_api_get_top_buyers`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `limit` | query | integer |  |
| `days` | query | integer |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/analytics/trends/`

Get time series analytics

- **Auth**: JWTAuth
- **Operation ID**: `apps_analytics_api_get_trends_analytics`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `days` | query | integer |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/analytics/visits/`

Get visit metrics

- **Auth**: JWTAuth
- **Operation ID**: `apps_analytics_advanced_api_get_visit_metrics`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `days` | query | integer |  |
| `program_id` | query | ? |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

## Audit

### `GET /api/v1/admin/audit/`

Listar registros de auditoría

- **Auth**: JWTAuth
- **Operation ID**: `apps_audit_api_list_audit_logs`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `limit` | query | integer |  |
| `offset` | query | integer |  |
| `action` | query | string |  |
| `resource_type` | query | string |  |
| `actor_email` | query | string |  |
| `tenant_id` | query | string |  |
| `status` | query | string |  |
| `date_from` | query | string |  |
| `date_to` | query | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `AuditListResponseSchema` |

### `GET /api/v1/admin/audit/stats/`

Estadísticas de auditoría

- **Auth**: JWTAuth
- **Operation ID**: `apps_audit_api_audit_stats`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `AuditStatsSchema` |

### `GET /api/v1/admin/audit/{entry_id}/`

Detalle de entrada de auditoría

- **Auth**: JWTAuth
- **Operation ID**: `apps_audit_api_get_audit_entry`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `entry_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `AuditEntryDetailSchema` |

## Authentication

### `POST /api/v1/auth/forgot-password/`

Solicitar restablecimiento de contrasena

- **Auth**: public
- **Operation ID**: `apps_authentication_api_forgot_password`
- **Body** (`application/json`): `ForgotPasswordIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `MessageOut` |

### `GET /api/v1/auth/google/config/`

Obtener configuración de Google OAuth

- **Auth**: public
- **Operation ID**: `apps_authentication_api_google_oauth_config`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `POST /api/v1/auth/google/login/`

Iniciar sesión con Google

- **Auth**: public
- **Operation ID**: `apps_authentication_api_google_login`
- **Body** (`application/json`): `GoogleTokenIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `TokenOut` |

### `POST /api/v1/auth/login/`

Iniciar sesion

- **Auth**: public
- **Operation ID**: `apps_authentication_api_login`
- **Body** (`application/json`): `LoginIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `TokenOut` |

### `POST /api/v1/auth/logout/`

Cerrar sesion

- **Auth**: JWTAuth
- **Operation ID**: `apps_authentication_api_logout`
- **Body** (`application/json`): `LogoutIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `MessageOut` |

### `POST /api/v1/auth/phone/verify-phone/check/`

Verificar código de teléfono

- **Auth**: public
- **Operation ID**: `apps_authentication_api_phone_verify_verify_phone_check`
- **Body** (`application/json`): `PhoneVerifyCheckIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `PhoneVerifyCheckOut` |

### `POST /api/v1/auth/phone/verify-phone/start/`

Iniciar verificación de teléfono

- **Auth**: public
- **Operation ID**: `apps_authentication_api_phone_verify_verify_phone_start`
- **Body** (`application/json`): `PhoneVerifyStartIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `PhoneVerifyStartOut` |

### `POST /api/v1/auth/refresh/`

Renovar token de acceso

- **Auth**: public
- **Operation ID**: `apps_authentication_api_refresh_token`
- **Body** (`application/json`): `RefreshIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `RefreshOut` |

### `POST /api/v1/auth/register/`

Registrar nuevo negocio

- **Auth**: public
- **Operation ID**: `apps_authentication_api_register`
- **Body** (`application/json`): `RegisterIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `RegisterOut` |

### `POST /api/v1/auth/reset-password/`

Confirmar restablecimiento de contrasena

- **Auth**: public
- **Operation ID**: `apps_authentication_api_reset_password`
- **Body** (`application/json`): `ResetPasswordIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `MessageOut` |

### `POST /api/v1/auth/users/change-password/`

Cambiar contrasena

- **Auth**: JWTAuth
- **Operation ID**: `apps_authentication_users_api_change_password`
- **Body** (`application/json`): `ChangePasswordIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `MessageOut` |

### `POST /api/v1/auth/users/invite/`

Invitar usuario al equipo

- **Auth**: JWTAuth
- **Operation ID**: `apps_authentication_users_api_invite_user`
- **Body** (`application/json`): `InviteIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `MessageOut` |

### `GET /api/v1/auth/users/me/`

Perfil del usuario actual

- **Auth**: JWTAuth
- **Operation ID**: `apps_authentication_users_api_me`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `POST /api/v1/auth/users/phone/verify/confirm/`

Confirmar verificación de teléfono

- **Auth**: JWTAuth
- **Operation ID**: `apps_authentication_users_api_phone_verify_confirm`
- **Body** (`application/json`): `PhoneVerifyConfirmIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `PhoneVerifyCheckOut` |

### `POST /api/v1/auth/users/phone/verify/request/`

Solicitar verificación de teléfono

- **Auth**: JWTAuth
- **Operation ID**: `apps_authentication_users_api_phone_verify_request`
- **Body** (`application/json`): `PhoneVerifyRequestIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `PhoneVerifyStartOut` |

### `PUT /api/v1/auth/users/profile/`

Actualizar perfil

- **Auth**: JWTAuth
- **Operation ID**: `apps_authentication_users_api_update_profile`
- **Body** (`application/json`): `ProfileUpdateIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `MessageOut` |

### `GET /api/v1/auth/users/users/`

Listar usuarios del negocio

- **Auth**: JWTAuth
- **Operation ID**: `apps_authentication_users_api_list_users`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `UserOut`[] |

### `DELETE /api/v1/auth/users/users/{user_id}/`

Desactivar usuario del equipo

- **Auth**: JWTAuth
- **Operation ID**: `apps_authentication_users_api_deactivate_user`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `user_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `MessageOut` |

### `POST /api/v1/auth/verify-email/`

Verificar correo electronico

- **Auth**: public
- **Operation ID**: `apps_authentication_api_verify_email`
- **Body** (`application/json`): `VerifyEmailIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `MessageOut` |

## Automation

### `GET /api/v1/automation/`

List automations

- **Auth**: JWTAuth
- **Operation ID**: `apps_automation_api_list_automations`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `active_only` | query | boolean |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `POST /api/v1/automation/`

Create automation

- **Auth**: JWTAuth
- **Operation ID**: `apps_automation_api_create_automation`
- **Body** (`application/json`): `CreateAutomationSchema`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/automation/stats/`

Get automation statistics

- **Auth**: JWTAuth
- **Operation ID**: `apps_automation_api_get_automation_stats`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `DELETE /api/v1/automation/{automation_id}/`

Delete automation

- **Auth**: JWTAuth
- **Operation ID**: `apps_automation_api_delete_automation`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `automation_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/automation/{automation_id}/`

Get automation details

- **Auth**: JWTAuth
- **Operation ID**: `apps_automation_api_get_automation`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `automation_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `PUT /api/v1/automation/{automation_id}/`

Update automation

- **Auth**: JWTAuth
- **Operation ID**: `apps_automation_api_update_automation`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `automation_id` | path | string |  |

- **Body** (`application/json`): `UpdateAutomationSchema`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `POST /api/v1/automation/{automation_id}/execute/`

Execute automation manually

- **Auth**: JWTAuth
- **Operation ID**: `apps_automation_api_execute_automation_manually`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `automation_id` | path | string |  |
| `customer_id` | query | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `POST /api/v1/automation/{automation_id}/toggle/`

Toggle automation active status

- **Auth**: JWTAuth
- **Operation ID**: `apps_automation_api_toggle_automation`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `automation_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/automations/`

List Automations

- **Auth**: JWTAuth
- **Operation ID**: `apps_automation_api_list_automations`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `active_only` | query | boolean |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

## Backup & Restore

### `GET /api/v1/admin/backups/`

List backup history

- **Auth**: JWTAuth
- **Operation ID**: `apps_backup_api_jobs_list_backups`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `limit` | query | integer |  |
| `offset` | query | integer |  |
| `status` | query | string |  |
| `backup_type` | query | string |  |
| `verification_status` | query | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `BackupListOut` |

### `POST /api/v1/admin/backups/cleanup/`

Run backup cleanup

- **Auth**: JWTAuth
- **Operation ID**: `apps_backup_api_jobs_run_cleanup`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `BackupActionOut` |

### `GET /api/v1/admin/backups/settings/`

Get backup settings

- **Auth**: JWTAuth
- **Operation ID**: `apps_backup_api_settings_get_backup_settings`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `BackupSettingsOut` |

### `PUT /api/v1/admin/backups/settings/`

Update backup settings

- **Auth**: JWTAuth
- **Operation ID**: `apps_backup_api_settings_update_backup_settings`
- **Body** (`application/json`): `BackupSettingsOut`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `BackupSettingsOut` |

### `GET /api/v1/admin/backups/status/`

Get latest backup status

- **Auth**: JWTAuth
- **Operation ID**: `apps_backup_api_jobs_get_backup_status`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `BackupStatusOut` |

### `POST /api/v1/admin/backups/trigger/`

Trigger a manual backup

- **Auth**: JWTAuth
- **Operation ID**: `apps_backup_api_jobs_trigger_manual_backup`
- **Body** (`application/json`): `TriggerBackupIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `BackupActionOut` |

### `GET /api/v1/admin/backups/{backup_id}/`

Get backup job detail

- **Auth**: JWTAuth
- **Operation ID**: `apps_backup_api_jobs_get_backup_detail`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `backup_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `BackupJobOut` |

### `POST /api/v1/admin/backups/{backup_id}/restore/`

Restore from backup

- **Auth**: JWTAuth
- **Operation ID**: `apps_backup_api_jobs_restore_from_backup`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `backup_id` | path | string |  |

- **Body** (`application/json`): `RestoreFromBackupIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `BackupActionOut` |

### `POST /api/v1/admin/backups/{backup_id}/verify/`

Verify a backup

- **Auth**: JWTAuth
- **Operation ID**: `apps_backup_api_jobs_verify_backup_endpoint`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `backup_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `BackupVerifyOut` |

## Billing

### `GET /api/v1/billing/plans/`

Planes disponibles

- **Auth**: public
- **Operation ID**: `apps_billing_api_list_plans`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `POST /api/v1/billing/subscribe/`

Suscribirse a un plan

- **Auth**: JWTAuth
- **Operation ID**: `apps_billing_api_subscribe`
- **Body** (`application/json`): `SubscribeSchema`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/billing/subscription/`

Obtener suscripción actual

- **Auth**: JWTAuth
- **Operation ID**: `apps_billing_api_get_subscription`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `PUT /api/v1/billing/subscription/`

Actualizar suscripción

- **Auth**: JWTAuth
- **Operation ID**: `apps_billing_api_update_subscription`
- **Body** (`application/json`): `UpdateSubscriptionSchema`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `POST /api/v1/billing/subscription/cancel/`

Cancelar suscripción

- **Auth**: JWTAuth
- **Operation ID**: `apps_billing_api_cancel_subscription`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `POST /api/v1/billing/subscription/reactivate/`

Reactivar suscripción

- **Auth**: JWTAuth
- **Operation ID**: `apps_billing_api_reactivate_subscription`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/billing/usage/`

Uso actual del plan

- **Auth**: JWTAuth
- **Operation ID**: `apps_billing_api_get_usage`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

## Billing - Payments

### `GET /api/v1/billing/payments/invoices/`

Listar facturas

- **Auth**: JWTAuth
- **Operation ID**: `apps_billing_payment_api_list_invoices`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `limit` | query | integer |  |
| `offset` | query | integer |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/billing/payments/invoices/{invoice_id}/`

Detalle de factura

- **Auth**: JWTAuth
- **Operation ID**: `apps_billing_payment_api_get_invoice`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `invoice_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/billing/payments/payment-methods/`

Listar metodos de pago

- **Auth**: JWTAuth
- **Operation ID**: `apps_billing_payment_api_list_payment_methods`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `POST /api/v1/billing/payments/payment-methods/`

Agregar metodo de pago

- **Auth**: JWTAuth
- **Operation ID**: `apps_billing_payment_api_add_payment_method`
- **Body** (`application/json`): `AddPaymentMethodSchema`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `DELETE /api/v1/billing/payments/payment-methods/{payment_method_id}/`

Eliminar metodo de pago

- **Auth**: JWTAuth
- **Operation ID**: `apps_billing_payment_api_remove_payment_method`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `payment_method_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `POST /api/v1/billing/payments/payment-methods/{payment_method_id}/default/`

Establecer metodo predeterminado

- **Auth**: JWTAuth
- **Operation ID**: `apps_billing_payment_api_set_default_payment_method`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `payment_method_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `POST /api/v1/billing/payments/webhook/`

Payment Gateway Webhook

- **Auth**: public
- **Operation ID**: `apps_billing_payment_api_payment_webhook`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

## Customer Export

### `GET /api/v1/customers/export/`

Exportar clientes a CSV

- **Auth**: JWTAuth
- **Operation ID**: `apps_customers_export_api_export_customers`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

## Customer Portal

### `POST /api/v1/portal/_e2e-setup-account/`

[E2E] Setup portal account with known password

- **Auth**: public
- **Operation ID**: `apps_customers_portal_api_e2e_setup_portal_account`
- **Body** (`application/json`): `E2EPortalSetupIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `E2EPortalSetupOut` |

### `POST /api/v1/portal/delete-account/`

Eliminar mi cuenta

- **Auth**: CustomerJWTAuth
- **Operation ID**: `apps_customers_portal_api_delete_my_account`
- **Body** (`application/json`): `PortalDeleteAccountIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `PortalDeleteAccountOut` |

### `POST /api/v1/portal/delete-data/`

Eliminar mis datos personales

- **Auth**: CustomerJWTAuth
- **Operation ID**: `apps_customers_portal_api_delete_my_data`
- **Body** (`application/json`): `PortalDeleteDataIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `PortalDeleteDataOut` |

### `GET /api/v1/portal/export-data/`

Descargar mis datos

- **Auth**: CustomerJWTAuth
- **Operation ID**: `apps_customers_portal_api_export_my_data`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `PortalExportOut` |

### `POST /api/v1/portal/generate-password/`

Generar contraseña de portal

- **Auth**: public
- **Operation ID**: `apps_customers_portal_api_generate_portal_password`
- **Body** (`application/json`): `GeneratePasswordIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `GeneratePasswordOut` |

### `POST /api/v1/portal/login/`

Iniciar sesión en portal

- **Auth**: public
- **Operation ID**: `apps_customers_portal_api_portal_login`
- **Body** (`application/json`): `PortalLoginIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `PortalLoginOut` |

### `GET /api/v1/portal/my-data/`

¿Dónde están mis datos?

- **Auth**: CustomerJWTAuth
- **Operation ID**: `apps_customers_portal_api_get_my_data`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `MyDataOut` |

### `GET /api/v1/portal/passes/`

Mis tarjetas

- **Auth**: CustomerJWTAuth
- **Operation ID**: `apps_customers_portal_api_list_my_passes`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `PortalPassListOut` |

### `DELETE /api/v1/portal/passes/{pass_id}/`

Salir del programa

- **Auth**: CustomerJWTAuth
- **Operation ID**: `apps_customers_portal_api_disenroll_from_pass`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `pass_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `PortalDisenrollOut` |

## Customer Segments

### `GET /api/v1/customers/segments/`

Listar segmentos de clientes

- **Auth**: JWTAuth
- **Operation ID**: `apps_customers_segment_api_list_segments`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `POST /api/v1/customers/segments/`

Crear segmento personalizado

- **Auth**: JWTAuth
- **Operation ID**: `apps_customers_segment_api_create_segment`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/customers/segments/{segment_id}/export/`

Exportar segmento a CSV

- **Auth**: JWTAuth
- **Operation ID**: `apps_customers_segment_api_export_segment`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `segment_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/customers/segments/{segment_id}/members/`

Miembros del segmento

- **Auth**: JWTAuth
- **Operation ID**: `apps_customers_segment_api_segment_members`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `segment_id` | path | string |  |
| `limit` | query | integer |  |
| `offset` | query | integer |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

## Customers

### `GET /api/v1/customers/`

Listar clientes

- **Auth**: JWTAuth
- **Operation ID**: `apps_customers_api_list_customers`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `search` | query | ? |  |
| `limit` | query | integer |  |
| `offset` | query | integer |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `CustomerListOut` |

### `POST /api/v1/customers/`

Crear cliente

- **Auth**: JWTAuth
- **Operation ID**: `apps_customers_api_create_customer`
- **Body** (`application/json`): `CustomerCreateIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `CustomerOut` |

### `POST /api/v1/customers/enroll/`

Auto-inscripcion de cliente

- **Auth**: public
- **Operation ID**: `apps_customers_api_enroll_customer_public`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `card_id` | query | string |  |

- **Body** (`application/json`): `CustomerCreateIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `CustomerPassOut` |

### `POST /api/v1/customers/import/`

Importar clientes desde archivo (XLSX, CSV)

- **Auth**: JWTAuth
- **Operation ID**: `apps_customers_api_import_customers`
- **Body** (`multipart/form-data`): `"object"`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `POST /api/v1/customers/resend-pass/`

Reenviar pase por email

- **Auth**: public
- **Operation ID**: `apps_customers_api_resend_pass_email`
- **Body** (`application/json`): `ResendPassIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `MessageOut` |

### `GET /api/v1/customers/search/`

Buscar clientes filtrados

- **Auth**: JWTAuth
- **Operation ID**: `apps_customers_api_search_customers`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `query` | query | ? |  |
| `program_ids` | query | ? |  |
| `device_type` | query | ? |  |
| `wallet_platform` | query | ? |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `CustomerSearchOut`[] |

### `DELETE /api/v1/customers/{customer_id}/`

Eliminar cliente permanentemente

- **Auth**: JWTAuth
- **Operation ID**: `apps_customers_api_delete_customer`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `customer_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/customers/{customer_id}/`

Perfil del cliente

- **Auth**: JWTAuth
- **Operation ID**: `apps_customers_api_get_customer`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `customer_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `CustomerOut` |

### `PATCH /api/v1/customers/{customer_id}/`

Actualizar cliente

- **Auth**: JWTAuth
- **Operation ID**: `apps_customers_api_update_customer`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `customer_id` | path | string |  |

- **Body** (`application/json`): `CustomerUpdateIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `CustomerOut` |

### `PUT /api/v1/customers/{customer_id}/`

Actualizar cliente

- **Auth**: JWTAuth
- **Operation ID**: `apps_customers_api_replace_customer`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `customer_id` | path | string |  |

- **Body** (`application/json`): `CustomerUpdateIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `CustomerOut` |

### `POST /api/v1/customers/{customer_id}/enroll/`

Inscribir cliente en programa

- **Auth**: JWTAuth
- **Operation ID**: `apps_customers_api_enroll_customer`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `customer_id` | path | string |  |
| `card_id` | query | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `CustomerPassOut` |

### `GET /api/v1/customers/{customer_id}/passes/`

Pases del cliente

- **Auth**: JWTAuth
- **Operation ID**: `apps_customers_api_get_customer_passes`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `customer_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `CustomerPassOut`[] |

## Loyalty Programs

### `GET /api/v1/cards/`

List Programs

- **Auth**: JWTAuth
- **Operation ID**: `apps_cards_api_list_programs`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `CardListOut` |

### `POST /api/v1/cards/`

Create Program

- **Auth**: JWTAuth
- **Operation ID**: `apps_cards_api_create_program`
- **Body** (`application/json`): `CardCreateIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `CardOut` |

### `GET /api/v1/cards/{program_id}/`

Get Program

- **Auth**: JWTAuth
- **Operation ID**: `apps_cards_api_get_program`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `program_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `CardOut` |

### `GET /api/v1/programs/`

Listar programas de fidelización

- **Auth**: JWTAuth
- **Operation ID**: `apps_cards_api_list_programs`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `CardListOut` |

### `POST /api/v1/programs/`

Crear programa de fidelización

- **Auth**: JWTAuth
- **Operation ID**: `apps_cards_api_create_program`
- **Body** (`application/json`): `CardCreateIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `CardOut` |

### `GET /api/v1/programs/member-counts/bulk/`

Contar miembros de todos los programas en una llamada

- **Auth**: JWTAuth
- **Operation ID**: `apps_cards_api_program_member_counts_bulk`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `MemberCountBulkOut` |

### `DELETE /api/v1/programs/{program_id}/`

Eliminar programa permanentemente

- **Auth**: JWTAuth
- **Operation ID**: `apps_cards_api_delete_program`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `program_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `MessageOut` |

### `GET /api/v1/programs/{program_id}/`

Detalle de programa

- **Auth**: JWTAuth
- **Operation ID**: `apps_cards_api_get_program`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `program_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `CardOut` |

### `PATCH /api/v1/programs/{program_id}/`

Actualizar programa

- **Auth**: JWTAuth
- **Operation ID**: `apps_cards_api_update_program`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `program_id` | path | string |  |

- **Body** (`application/json`): `CardUpdateIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `CardOut` |

### `GET /api/v1/programs/{program_id}/member-count/`

Contar miembros del programa

- **Auth**: JWTAuth
- **Operation ID**: `apps_cards_api_program_member_count`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `program_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/programs/{program_id}/members/`

Miembros del programa

- **Auth**: JWTAuth
- **Operation ID**: `apps_cards_api_program_members`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `program_id` | path | string |  |
| `search` | query | ? |  |
| `limit` | query | integer |  |
| `offset` | query | integer |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `object` |

### `POST /api/v1/programs/{program_id}/publish/`

Publicar programa

- **Auth**: JWTAuth
- **Operation ID**: `apps_cards_api_publish_program`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `program_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `CardOut` |

### `GET /api/v1/programs/{program_id}/segment-counts/`

Contar segmentos del programa

- **Auth**: JWTAuth
- **Operation ID**: `apps_cards_api_program_segment_counts`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `program_id` | path | string |  |
| `wallet_platform` | query | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/programs/{program_id}/stats/`

Estadísticas del programa

- **Auth**: JWTAuth
- **Operation ID**: `apps_cards_api_program_stats`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `program_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `POST /api/v1/programs/{program_id}/suspend/`

Suspender programa

- **Auth**: JWTAuth
- **Operation ID**: `apps_cards_api_suspend_program`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `program_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `MessageOut` |

### `GET /api/v1/programs/{program_id}/transactions/`

Transacciones del programa

- **Auth**: JWTAuth
- **Operation ID**: `apps_cards_api_program_transactions`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `program_id` | path | string |  |
| `limit` | query | integer |  |
| `offset` | query | integer |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `object` |

### `GET /api/v1/programs/{slug}/public/`

Info pública del programa (para enrollment)

- **Auth**: public
- **Operation ID**: `apps_cards_api_public_program`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `slug` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

## Push Notifications

### `GET /api/v1/notifications/`

Get notification inbox

- **Auth**: JWTAuth
- **Operation ID**: `apps_notifications_api_inbox_list_notifications`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `limit` | query | integer |  |
| `offset` | query | integer |  |
| `unread_only` | query | boolean |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/notifications/campaigns/`

Listar campañas

- **Auth**: JWTAuth
- **Operation ID**: `apps_notifications_api_campaigns_list_campaigns`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `object` |

### `POST /api/v1/notifications/campaigns/`

Crear campaña

- **Auth**: JWTAuth
- **Operation ID**: `apps_notifications_api_campaigns_create_campaign`
- **Body** (`application/json`): `CampaignCreateIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `object` |

### `GET /api/v1/notifications/campaigns/recommendations/`

Recomendar audiencia para campaña

- **Auth**: JWTAuth
- **Operation ID**: `apps_notifications_api_campaigns_campaign_recommendations`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `channel` | query | string |  |
| `program_id` | query | ? |  |
| `rules` | query | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `object` |

### `GET /api/v1/notifications/campaigns/runs/`

Listar ejecuciones de campañas

- **Auth**: JWTAuth
- **Operation ID**: `apps_notifications_api_analytics_list_campaign_runs`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `CampaignRunListOut`[] |

### `GET /api/v1/notifications/campaigns/{campaign_run_id}/export/`

Exportar resultados CSV

- **Auth**: JWTAuth
- **Operation ID**: `apps_notifications_api_analytics_export_campaign_results`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `campaign_run_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/notifications/campaigns/{campaign_run_id}/recipients/`

Detalle de destinatarios

- **Auth**: JWTAuth
- **Operation ID**: `apps_notifications_api_analytics_get_campaign_recipients`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `campaign_run_id` | path | string |  |
| `status` | query | ? |  |
| `page` | query | integer |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `RecipientListOut` |

### `GET /api/v1/notifications/campaigns/{campaign_run_id}/results/`

Resultados de campaña

- **Auth**: JWTAuth
- **Operation ID**: `apps_notifications_api_analytics_get_campaign_results`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `campaign_run_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `CampaignResultsOut` |

### `GET /api/v1/notifications/devices/`

List registered devices

- **Auth**: JWTAuth
- **Operation ID**: `apps_notifications_api_push_list_devices`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `POST /api/v1/notifications/devices/register/`

Register device for push notifications

- **Auth**: JWTAuth
- **Operation ID**: `apps_notifications_api_push_register_device`
- **Body** (`application/json`): `PushDeviceSchema`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `DELETE /api/v1/notifications/devices/{device_id}/`

Unregister device

- **Auth**: JWTAuth
- **Operation ID**: `apps_notifications_api_push_unregister_device`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `device_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/notifications/inbox/`

Get notification inbox

- **Auth**: JWTAuth
- **Operation ID**: `apps_notifications_api_inbox_get_notifications`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `limit` | query | integer |  |
| `offset` | query | integer |  |
| `unread_only` | query | boolean |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `DELETE /api/v1/notifications/notifications/{notification_id}/`

Delete notification

- **Auth**: JWTAuth
- **Operation ID**: `apps_notifications_api_inbox_delete_notification`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `notification_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `POST /api/v1/notifications/notifications/{notification_id}/click/`

Mark notification as clicked

- **Auth**: JWTAuth
- **Operation ID**: `apps_notifications_api_inbox_mark_notification_clicked`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `notification_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `POST /api/v1/notifications/notifications/{notification_id}/read/`

Mark notification as read

- **Auth**: JWTAuth
- **Operation ID**: `apps_notifications_api_inbox_mark_notification_read`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `notification_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `POST /api/v1/notifications/send/`

Send notification to customer

- **Auth**: JWTAuth
- **Operation ID**: `apps_notifications_api_misc_send_notification`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `customer_id` | query | string |  |

- **Body** (`application/json`): `SendNotificationSchema`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/notifications/stats/`

Get notification statistics

- **Auth**: JWTAuth
- **Operation ID**: `apps_notifications_api_misc_get_notification_stats`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

## Scanner

### `GET /api/v1/scanner/customer/search/`

Buscar cliente por email o teléfono

- **Auth**: JWTAuth
- **Operation ID**: `apps_transactions_api_search_customer`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `query` | query | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `POST /api/v1/scanner/transact/`

Registrar transacción

- **Auth**: JWTAuth
- **Operation ID**: `apps_transactions_api_transact`
- **Body** (`application/json`): `ScanTransactIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `POST /api/v1/scanner/validate/`

Validar código QR del pase

- **Auth**: JWTAuth
- **Operation ID**: `apps_transactions_api_validate_qr`
- **Body** (`application/json`): `ScanValidateIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

## Scanner V2

### `POST /api/v1/scanner/v2/transact/`

Registrar transacción (v2)

- **Auth**: JWTAuth
- **Operation ID**: `apps_redemption_api_transact_v2`
- **Body** (`application/json`): `ScanTransactIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `RedemptionOut` |

### `POST /api/v1/scanner/v2/validate/`

Validar código QR (v2)

- **Auth**: JWTAuth
- **Operation ID**: `apps_redemption_api_validate_qr_v2`
- **Body** (`application/json`): `ScanValidateIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

## Super Admin

### `POST /api/v1/admin/billing/confirm-payment/{invoice_id}/`

Confirm Manual Payment

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_billing_confirm_manual_payment`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `invoice_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `MessageOut` |

### `POST /api/v1/admin/impersonation/revoke`

Revoke Impersonation

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_impersonation_revoke_impersonation`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/admin/plans/`

List Plans

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_platform_plans_list_plans`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `PlanOut`[] |

### `POST /api/v1/admin/plans/`

Create Plan

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_platform_plans_create_plan`
- **Body** (`application/json`): `PlanCreateIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `PlanOut` |

### `DELETE /api/v1/admin/plans/{plan_id}/`

Delete Plan

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_platform_plans_delete_plan`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `plan_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `MessageOut` |

### `PATCH /api/v1/admin/plans/{plan_id}/`

Update Plan

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_platform_plans_update_plan`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `plan_id` | path | string |  |

- **Body** (`application/json`): `PlanUpdateIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `PlanOut` |

### `GET /api/v1/admin/platform/integrations/`

Platform Integrations

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_platform_platform_integrations`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `PlatformIntegrationOut`[] |

### `PUT /api/v1/admin/platform/integrations/{integration_key}/secret/`

Update Integration Secret

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_platform_update_integration_secret`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `integration_key` | path | string |  |

- **Body** (`application/json`): `VaultSecretUpdateIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `MessageOut` |

### `GET /api/v1/admin/platform/locations/`

All Platform Locations

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_platform_all_platform_locations`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `array` |

### `GET /api/v1/admin/platform/metrics/`

Platform Metrics

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_platform_platform_metrics`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `PlatformMetricsOut` |

### `GET /api/v1/admin/platform/mode/`

Get Platform Mode

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_platform_get_platform_mode`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `PlatformModeOut` |

### `POST /api/v1/admin/platform/mode/toggle/`

Toggle Platform Mode

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_platform_toggle_platform_mode`
- **Body** (`application/json`): `PlatformModeToggleIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `PlatformModeOut` |

### `GET /api/v1/admin/platform/settings/`

List Platform Settings

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_platform_list_platform_settings`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `PlatformSettingOut`[] |

### `POST /api/v1/admin/platform/settings/bulk-update/`

Bulk Update Platform Settings

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_platform_bulk_update_platform_settings`
- **Body** (`application/json`): `PlatformSettingsBulkUpdateIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `PlatformSettingsBulkUpdateOut` |

### `POST /api/v1/admin/platform/settings/refresh-cache/`

Refresh Platform Settings Cache

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_platform_refresh_platform_settings_cache`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `PlatformSettingsRefreshCacheOut` |

### `GET /api/v1/admin/platform/settings/{key}/`

Get Platform Setting

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_platform_get_platform_setting`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `key` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `PlatformSettingOut` |

### `PUT /api/v1/admin/platform/settings/{key}/`

Update Platform Setting

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_platform_update_platform_setting`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `key` | path | string |  |

- **Body** (`application/json`): `PlatformSettingUpdateIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `MessageOut` |

### `POST /api/v1/admin/reset/platform/factory-reset/confirm/`

Confirmar restauración de fábrica con código OTP

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_platform_reset_factory_reset_confirm`
- **Body** (`application/json`): `FactoryResetConfirmIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `MessageOut` |

### `POST /api/v1/admin/reset/platform/factory-reset/request/`

Solicitar código para restaurar de fábrica

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_platform_reset_factory_reset_request`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `MessageOut` |

### `POST /api/v1/admin/reset/platform/seed-demo-data/`

Cargar datos de demostración

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_platform_reset_seed_demo_data`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `SeedDemoDataOut` |

### `GET /api/v1/admin/tenants/`

[SuperAdmin] Listar todos los negocios

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_tenants_list_all_tenants`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `plan` | query | ? |  |
| `is_active` | query | ? |  |
| `limit` | query | integer |  |
| `offset` | query | integer |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `TenantAdminOut`[] |

### `POST /api/v1/admin/tenants/`

[SuperAdmin] Crear negocio (Wizard completo)

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_tenants_create_tenant`
- **Body** (`application/json`): `CreateTenantWizardIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `CreateTenantOut` |

### `POST /api/v1/admin/tenants/reset-owner-password/`

Restablecer contraseña del propietario

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_tenants_reset_owner_password`
- **Body** (`application/json`): `ResetOwnerPasswordIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `MessageOut` |

### `DELETE /api/v1/admin/tenants/{tenant_id}/`

Delete Tenant

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_tenants_delete_tenant`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `tenant_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `MessageOut` |

### `GET /api/v1/admin/tenants/{tenant_id}/`

[SuperAdmin] Detalle de negocio

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_tenants_get_tenant_detail`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `tenant_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `TenantAdminOut` |

### `PATCH /api/v1/admin/tenants/{tenant_id}/`

[SuperAdmin] Actualizar negocio

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_tenants_update_tenant_admin`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `tenant_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `TenantAdminOut` |

### `POST /api/v1/admin/tenants/{tenant_id}/extend-trial/`

Extend Trial

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_tenants_extend_trial`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `tenant_id` | path | string |  |

- **Body** (`application/json`): `ExtendTrialIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `MessageOut` |

### `POST /api/v1/admin/tenants/{tenant_id}/impersonate/`

Impersonate Tenant

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_impersonation_impersonate_tenant`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `tenant_id` | path | string |  |

- **Body** (`application/json`): `ImpersonateIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `ImpersonateOut` |

### `GET /api/v1/admin/tenants/{tenant_id}/invoices/`

[SuperAdmin] Facturas de un negocio

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_tenants_list_tenant_invoices`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `tenant_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `InvoiceOut`[] |

### `GET /api/v1/admin/tenants/{tenant_id}/locations/`

[SuperAdmin] Ubicaciones de un negocio

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_tenants_list_tenant_locations`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `tenant_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `LocationOut`[] |

### `POST /api/v1/admin/tenants/{tenant_id}/locations/`

[SuperAdmin] Agregar ubicacion a un negocio

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_tenants_add_tenant_location`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `tenant_id` | path | string |  |

- **Body** (`application/json`): `LocationIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `LocationOut` |

### `POST /api/v1/admin/tenants/{tenant_id}/reactivate/`

Reactivate Tenant

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_tenants_reactivate_tenant`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `tenant_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `MessageOut` |

### `POST /api/v1/admin/tenants/{tenant_id}/suspend/`

Suspend Tenant

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_tenants_suspend_tenant`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `tenant_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `MessageOut` |

### `PATCH /api/v1/admin/tenants/{tenant_id}/whatsapp-override/`

[SuperAdmin] Override WA daily limit para un negocio

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_super_admin_api_tenants_set_whatsapp_override`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `tenant_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `MessageOut` |

## System

### `GET /api/v1/health/`

Health Check

- **Auth**: public
- **Operation ID**: `apps_api_router_health_check`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/health/celery/`

Celery Health

- **Auth**: public
- **Operation ID**: `apps_api_router_celery_health`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/health/ready/`

Readiness Check

- **Auth**: public
- **Operation ID**: `apps_api_router_readiness_check`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

## Tenant Privacy

### `GET /api/v1/tenants/privacy/data-export/`

Exportar todos los datos del negocio (LOPDP Art. 17/20)

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_security_privacy_api_export_tenant_data`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `POST /api/v1/tenants/privacy/delete-account/`

Eliminar cuenta permanentemente (LOPDP Art. 18)

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_security_privacy_api_delete_account`
- **Body** (`application/json`): `DeleteAccountIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `POST /api/v1/tenants/privacy/security-pin/`

Establecer PIN de seguridad (OWNER)

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_security_privacy_api_set_security_pin`
- **Body** (`application/json`): `SecurityPinIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `object` |

## Tenants

### `GET /api/v1/tenants/locations/`

Listar ubicaciones del negocio

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_api_list_locations`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `LocationOut`[] |

### `POST /api/v1/tenants/locations/`

Crear ubicación

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_api_create_location`
- **Body** (`application/json`): `LocationCreateIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `LocationOut` |

### `DELETE /api/v1/tenants/locations/{location_id}/`

Eliminar ubicación

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_api_delete_location`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `location_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `MessageOut` |

### `PATCH /api/v1/tenants/locations/{location_id}/`

Actualizar ubicación

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_api_update_location`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `location_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `LocationOut` |

### `GET /api/v1/tenants/me/`

Perfil del negocio actual

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_api_get_tenant`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `TenantOut` |

### `PATCH /api/v1/tenants/me/`

Actualizar perfil del negocio

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_api_update_tenant`
- **Body** (`application/json`): `TenantUpdateIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `TenantOut` |

### `POST /api/v1/tenants/me/ai-chat/`

Proxy to AI Agent via Vault

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_api_ai_chat_proxy`
- **Body** (`application/json`): `AIChatIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `POST /api/v1/tenants/me/ai-chat/end/`

Finalizar la conversación de IA

- **Auth**: JWTAuth
- **Operation ID**: `apps_ai_chat_api_end_ai_chat_session`
- **Body** (`application/json`): `""`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `AIChatEndOut` |

### `GET /api/v1/tenants/me/ai-chat/session/`

Sesión de chat de IA activa

- **Auth**: JWTAuth
- **Operation ID**: `apps_ai_chat_api_get_ai_chat_session`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `AIChatSessionOut` |
| 204 | No Content | — |

### `GET /api/v1/tenants/me/ai-settings/`

Configuración de IA por rol

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_api_get_ai_settings`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `RoleAISettingsOut` |

### `PUT /api/v1/tenants/me/ai-settings/`

Configurar el modo de IA por rol

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_api_update_ai_settings`
- **Body** (`application/json`): `RoleAISettingsUpdateIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `RoleAISettingsOut` |

### `GET /api/v1/tenants/me/plan-features/`

Features y límites del plan actual

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_api_get_plan_features`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/tenants/settings/`

Configuración del negocio

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_api_get_tenant_settings`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `TenantOut` |

### `PUT /api/v1/tenants/settings/`

Actualizar configuración del negocio

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_api_update_tenant_settings`
- **Body** (`application/json`): `TenantUpdateIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `TenantOut` |

### `GET /api/v1/tenants/team/`

Listar miembros del equipo

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_api_list_team`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `TeamMemberOut`[] |

### `POST /api/v1/tenants/team/`

Agregar miembro al equipo

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_api_add_team_member`
- **Body** (`application/json`): `TeamMemberCreateIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `object` |

### `DELETE /api/v1/tenants/team/{user_id}/`

Eliminar miembro del equipo

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_api_delete_team_member`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `user_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `object` |

### `PATCH /api/v1/tenants/team/{user_id}/`

Actualizar miembro del equipo

- **Auth**: JWTAuth
- **Operation ID**: `apps_tenants_api_update_team_member`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `user_id` | path | string |  |

- **Body** (`application/json`): `TeamMemberUpdateIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `object` |

## Transactions

### `GET /api/v1/transactions/`

Listar transacciones

- **Auth**: JWTAuth
- **Operation ID**: `apps_transactions_api_list_transactions`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `limit` | query | integer |  |
| `offset` | query | integer |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `POST /api/v1/transactions/remote-issue/`

Emitir recompensa de forma remota

- **Auth**: JWTAuth
- **Operation ID**: `apps_transactions_api_remote_issue`
- **Body** (`application/json`): `RemoteIssueIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/transactions/{transaction_id}/`

Detalle de transacción

- **Auth**: JWTAuth
- **Operation ID**: `apps_transactions_api_get_transaction`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `transaction_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

## Uploads

### `POST /api/v1/upload/`

Subir imagen

- **Auth**: JWTAuth
- **Operation ID**: `apps_api_upload_api_upload_file`
- **Body** (`multipart/form-data`): `"object"`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/upload/assets/`

Listar imágenes subidas

- **Auth**: JWTAuth
- **Operation ID**: `apps_api_upload_api_list_assets`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `AssetListOut` |

## Wallet

### `GET /api/v1/cards/public/{card_id}/`

Información pública de tarjeta

- **Auth**: public
- **Operation ID**: `apps_customers_wallet_api_get_public_card`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `card_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `PublicCardOut` |

### `GET /api/v1/pass/public/{pass_id}/`

Información pública del pase

- **Auth**: public
- **Operation ID**: `apps_customers_wallet_api_get_public_pass`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `pass_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `PublicPassOut` |

### `GET /api/v1/wallet/apple/{pass_id}/`

Descargar pase de Apple Wallet (.pkpass)

- **Auth**: public
- **Operation ID**: `apps_customers_wallet_api_download_apple_pass`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `pass_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/wallet/google/{pass_id}/`

URL para agregar a Google Wallet

- **Auth**: public
- **Operation ID**: `apps_customers_wallet_api_get_google_wallet_url`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `pass_id` | path | string |  |
| `redirect` | query | boolean |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `GoogleWalletOut` |
| 302 | Found | — |

### `POST /api/v1/wallet/preview/`

Generar pase de preview desde Studio

- **Auth**: JWTAuth
- **Operation ID**: `apps_customers_wallet_api_studio_preview_export`
- **Body** (`application/json`): `StudioPreviewIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `StudioPreviewOut` |

### `GET /api/v1/wallet/preview/download/apple/{pass_id}/`

Descargar pase de preview de Apple Wallet

- **Auth**: public
- **Operation ID**: `apps_customers_wallet_api_studio_preview_download_apple`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `pass_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/wallet/status/{pass_id}/`

Estado de disponibilidad de wallet

- **Auth**: public
- **Operation ID**: `apps_customers_wallet_api_get_wallet_status`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `pass_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `WalletStatusOut` |

## Wallet Templates

### `GET /api/v1/wallet/templates/`

List Templates

- **Auth**: JWTAuth
- **Operation ID**: `apps_wallet_api_list_templates`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `WalletTemplateOut`[] |

### `POST /api/v1/wallet/templates/`

Create Template

- **Auth**: JWTAuth
- **Operation ID**: `apps_wallet_api_create_template`
- **Body** (`application/json`): `WalletTemplateIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `WalletTemplateOut` |

### `DELETE /api/v1/wallet/templates/{template_id}/`

Delete Template

- **Auth**: JWTAuth
- **Operation ID**: `apps_wallet_api_delete_template`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `template_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `GET /api/v1/wallet/templates/{template_id}/`

Get Template

- **Auth**: JWTAuth
- **Operation ID**: `apps_wallet_api_get_template`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `template_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `WalletTemplateDetailOut` |

### `PATCH /api/v1/wallet/templates/{template_id}/`

Update Template

- **Auth**: JWTAuth
- **Operation ID**: `apps_wallet_api_update_template`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `template_id` | path | string |  |

- **Body** (`application/json`): `WalletTemplateUpdateIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `WalletTemplateOut` |

### `POST /api/v1/wallet/templates/{template_id}/use/`

Use Template

- **Auth**: JWTAuth
- **Operation ID**: `apps_wallet_api_use_template`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `template_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `WalletTemplateOut` |

## Webhooks

### `POST /api/v1/webhooks/mailjet/`

Mailjet Event API delivery callback (`sent`, `open`, `click`, `bounce`, `spam`, `blocked`, `unsub`).

- **Auth**: no JWT — HTTP Basic credentials embedded in the URL registered with Mailjet (username `mailjet`, password Vault `mailjet_webhook_secret`). Mailjet's native callback scheme; it sends no signature header.
- **Operation ID**: `apps_notifications_api_webhooks_mailjet_webhook`
- **Body** (`application/json`): one event object (Mailjet Version 1) or an array of events (Version 2, grouped ≤ 1/s)

| Status | Description | Response |
|---|---|---|
| 200 | Accepted; matching `CampaignDeliveryLog` rows updated | `{"success": true, "processed": int}` |
| 400 | Malformed JSON payload | `{"success": false, "error": str}` |
| 401 | Missing or invalid Basic credentials | `{"success": false, "error": str}` |
| 503 | `mailjet_webhook_secret` missing from Vault | `{"success": false, "error": str}` |

## WhatsApp

### `GET /api/v1/whatsapp/sessions/`

List Sessions

- **Auth**: JWTAuth
- **Operation ID**: `apps_notifications_whatsapp_api_list_sessions`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `SessionListOut` |

### `POST /api/v1/whatsapp/sessions/`

Create Session

- **Auth**: JWTAuth
- **Operation ID**: `apps_notifications_whatsapp_api_create_session`
- **Body** (`application/json`): `SessionCreateIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | `SessionCreateOut` |

### `DELETE /api/v1/whatsapp/sessions/{session_id}/`

Unlink Session

- **Auth**: JWTAuth
- **Operation ID**: `apps_notifications_whatsapp_api_unlink_session`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `session_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `MessageOut` |

### `GET /api/v1/whatsapp/sessions/{session_id}/`

Get Session

- **Auth**: JWTAuth
- **Operation ID**: `apps_notifications_whatsapp_api_get_session`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `session_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `SessionOut` |

### `POST /api/v1/whatsapp/sessions/{session_id}/disconnect/`

Disconnect Session

- **Auth**: JWTAuth
- **Operation ID**: `apps_notifications_whatsapp_api_disconnect_session`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `session_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `MessageOut` |

### `GET /api/v1/whatsapp/sessions/{session_id}/qr/`

Get Session Qr

- **Auth**: JWTAuth
- **Operation ID**: `apps_notifications_whatsapp_api_get_session_qr`
- **Parameters**:

| Name | In | Type | Description |
|---|---|---|---|
| `session_id` | path | string |  |


| Status | Description | Schema |
|---|---|---|
| 200 | OK | `SessionQROut` |

### `POST /api/v1/whatsapp/webhook/delivery/`

Delivery Webhook

- **Auth**: public
- **Operation ID**: `apps_notifications_whatsapp_api_delivery_webhook`
- **Body** (`application/json`): `DeliveryWebhookIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

### `POST /api/v1/whatsapp/webhook/session/`

Session Webhook

- **Auth**: public
- **Operation ID**: `apps_notifications_whatsapp_api_session_webhook`
- **Body** (`application/json`): `SessionWebhookIn`

| Status | Description | Schema |
|---|---|---|
| 200 | OK | — |

