"""
Loyallia Super Admin API Schemas (Pydantic models)
Used by all super_admin_api endpoint modules.
"""

from datetime import datetime

from pydantic import BaseModel, EmailStr, Field, field_validator

from apps.authentication.models import User
from apps.billing.models import PlanFeature, SubscriptionPlan
from apps.tenants.models import Location, Tenant
from common.schemas import MessageOut  # noqa: F401 -- re-exported for other modules

# TENANT SCHEMAS


class TenantAdminOut(BaseModel):
    """Tenant summary exposed in the SuperAdmin tenant list and detail views."""

    id: str
    name: str
    slug: str
    plan: str
    is_active: bool
    trial_days_remaining: int
    country: str
    ruc: str
    cedula: str
    entity_type: str
    legal_name: str
    industry: str
    province: str
    city: str
    email: str
    phone: str
    created_at: datetime
    user_count: int
    location_count: int

    @classmethod
    def from_tenant(cls, t: Tenant) -> "TenantAdminOut":
        """Build a TenantAdminOut from a Tenant ORM instance."""
        subscription = getattr(t, "subscription", None)
        plan = (
            subscription.subscription_plan.slug
            if subscription is not None and subscription.subscription_plan
            else t.effective_plan
        )
        return cls(
            id=str(t.id),
            name=t.name,
            slug=t.slug,
            plan=plan,  #
            is_active=t.is_active,
            trial_days_remaining=t.trial_days_remaining,
            country=t.country,
            ruc=t.ruc,
            cedula=getattr(t, "cedula", ""),
            entity_type=getattr(t, "entity_type", "juridica"),
            legal_name=t.legal_name,
            industry=t.industry,
            province=t.province,
            city=t.city,
            email=t.email,
            phone=t.phone,
            created_at=t.created_at,
            user_count=User.objects.filter(tenant=t).count(),
            location_count=Location.objects.filter(tenant=t).count(),
        )


class LocationIn(BaseModel):
    """Input schema for creating or updating a tenant location."""

    name: str
    address: str = ""
    city: str = ""
    latitude: float | None = None
    longitude: float | None = None
    is_primary: bool = False

    @field_validator("latitude", mode="before")
    @classmethod
    def validate_latitude(cls, v):
        """Coerce and validate latitude bounds."""
        if v is None or v == "":
            return None
        try:
            f = float(v)
        except (ValueError, TypeError):
            raise ValueError("La latitud debe ser un número válido")
        if not -90 <= f <= 90:
            raise ValueError("La latitud debe estar entre -90 y 90")
        return f

    @field_validator("longitude", mode="before")
    @classmethod
    def validate_longitude(cls, v):
        """Coerce and validate longitude bounds."""
        if v is None or v == "":
            return None
        try:
            f = float(v)
        except (ValueError, TypeError):
            raise ValueError("La longitud debe ser un número válido")
        if not -180 <= f <= 180:
            raise ValueError("La longitud debe estar entre -180 y 180")
        return f


class LocationOut(BaseModel):
    """Serialized tenant location for SuperAdmin responses."""

    id: str
    name: str
    address: str
    city: str
    latitude: float | None
    longitude: float | None
    is_primary: bool
    is_active: bool

    @classmethod
    def from_location(cls, loc: Location) -> "LocationOut":
        """Build a LocationOut from a Location ORM instance."""
        return cls(
            id=str(loc.id),
            name=loc.name,
            address=loc.address,
            city=loc.city,
            latitude=float(loc.latitude) if loc.latitude else None,
            longitude=float(loc.longitude) if loc.longitude else None,
            is_primary=loc.is_primary,
            is_active=loc.is_active,
        )


class CreateTenantWizardIn(BaseModel):
    """Full 4-step wizard payload for creating a tenant."""

    # Step 1 Entity Type + Company Data
    entity_type: str = "juridica"
    name: str
    legal_name: str = ""
    ruc: str = ""
    cedula: str = ""
    industry: str = "other"
    province: str = ""
    city: str = ""
    address: str = ""
    phone: str = ""
    # Corporate email is OPTIONAL in the wizard (the UI never requires it):
    # absent/blank must pass validation, a provided value must be a real email.
    email: EmailStr | None = None
    website: str = ""
    # Step 2 Owner
    owner_email: EmailStr
    owner_first_name: str
    owner_last_name: str
    owner_cedula: str = ""
    # Step 3 Locations
    locations: list[LocationIn] = []
    # Step 4 Plan
    plan_slug: str = "starter"
    billing_cycle: str = "monthly"

    @field_validator("email", mode="before")
    @classmethod
    def blank_email_is_absent(cls, v):
        """Treat "" (what the wizard sends for an untouched optional field) as absent."""
        return None if v == "" else v


class TenantAdminUpdateIn(BaseModel):
    """Partial update payload for a tenant from the SuperAdmin dashboard."""

    name: str | None = None
    legal_name: str | None = None
    ruc: str | None = None
    industry: str | None = None
    province: str | None = None
    city: str | None = None
    address: str | None = None
    phone: str | None = None
    email: str | None = None
    website: str | None = None
    #
    is_active: bool | None = None


# COMMON SCHEMAS


class CreateTenantOut(BaseModel):
    """Response payload after creating a tenant via the SuperAdmin wizard."""

    success: bool
    message: str
    tenant_id: str
    owner_id: str
    owner_email: str = ""
    # SEC: temporary credential. Returned empty when PlatformSetting
    # 'super_admin_expose_temp_password' is disabled (see tenants.py
    # _expose_temp_password). The password is always emailed to the owner.
    temp_password: str = ""
    # Whether the owner welcome email (carrying the temporary password) was
    # accepted by the transport. False means delivery failed and the operator
    # must re-send it — the API never fails silently on email delivery.
    email_sent: bool = False


class ResetOwnerPasswordOut(BaseModel):
    """Response payload after a SUPER_ADMIN owner password reset."""

    success: bool
    message: str
    # Whether the re-issued credential email was accepted by the transport.
    email_sent: bool = False


class PlatformMetricsOut(BaseModel):
    """High-level platform metrics for the SuperAdmin dashboard."""

    total_tenants: int
    active_tenants: int
    trial_tenants: int
    suspended_tenants: int
    total_users: int
    total_locations: int
    total_customers: int
    mrr: float
    recent_tenants: list


class PlatformIntegrationOut(BaseModel):
    """Integration status summary for the SuperAdmin platform health panel."""

    key: str
    name: str
    enabled: bool
    configured: bool
    status: str
    detail: str
    diagnostics: dict = Field(default_factory=dict)
    preview_values: dict = Field(default_factory=dict)


class ExtendTrialIn(BaseModel):
    """Payload for extending a tenant's trial period."""

    days: int


class ImpersonateIn(BaseModel):
    """Payload for SuperAdmin impersonation of a tenant owner."""

    owner_pin: str
    justification: str = Field(..., min_length=10)


class ImpersonateOut(BaseModel):
    """JWT and metadata returned after successful impersonation."""

    access_token: str
    token_type: str = "bearer"
    impersonated_tenant_id: str
    impersonated_user_id: str


class InvoiceOut(BaseModel):
    """Serialized invoice for SuperAdmin tenant billing views."""

    id: str
    invoice_number: str
    subtotal: float
    tax_amount: float
    total: float
    status: str
    period_start: datetime
    period_end: datetime
    paid_at: datetime | None = None
    created_at: datetime


# PLAN SCHEMAS


class PlanOut(BaseModel):
    """Subscription plan exposed in SuperAdmin plan management."""

    id: str
    name: str
    slug: str
    description: str
    price_monthly: float
    price_annual: float
    max_locations: int
    max_users: int
    max_customers: int
    max_programs: int
    max_notifications_month: int
    max_transactions_month: int
    max_whatsapp_accounts: int
    max_whatsapp_day: int
    max_emails_month: int
    max_sms_day: int
    max_wallet_pushes_month: int
    max_automations: int
    max_automation_executions_day: int
    max_ai_queries_month: int
    max_api_calls_day: int
    max_exports_month: int
    ai_level: str
    features: list
    is_active: bool
    is_featured: bool
    status: str
    trial_days: int
    sort_order: int

    @classmethod
    def from_plan(cls, p: SubscriptionPlan) -> "PlanOut":
        """Build a PlanOut from a SubscriptionPlan ORM instance."""
        return cls(
            id=str(p.id),
            name=p.name,
            slug=p.slug,
            description=p.description,
            price_monthly=float(p.price_monthly),
            price_annual=float(p.price_annual),
            max_locations=p.max_locations,
            max_users=p.max_users,
            max_customers=p.max_customers,
            max_programs=p.max_programs,
            max_notifications_month=p.max_notifications_month,
            max_transactions_month=p.max_transactions_month,
            max_whatsapp_accounts=p.max_whatsapp_accounts,
            max_whatsapp_day=p.max_whatsapp_day,
            max_emails_month=p.max_emails_month,
            max_sms_day=p.max_sms_day,
            max_wallet_pushes_month=p.max_wallet_pushes_month,
            max_automations=p.max_automations,
            max_automation_executions_day=p.max_automation_executions_day,
            max_ai_queries_month=p.max_ai_queries_month,
            max_api_calls_day=p.max_api_calls_day,
            max_exports_month=p.max_exports_month,
            ai_level=p.ai_level,
            features=p.features if isinstance(p.features, list) else [],
            is_active=p.is_active,
            is_featured=p.is_featured,
            status=p.status,
            trial_days=p.trial_days,
            sort_order=p.sort_order,
        )


class PlanCreateIn(BaseModel):
    """Payload for creating a new subscription plan."""

    name: str
    slug: str
    description: str = ""
    price_monthly: float = 0
    price_annual: float = 0
    max_locations: int = 1
    max_users: int = 3
    max_customers: int = 500
    max_programs: int = 1
    max_notifications_month: int = 1000
    max_transactions_month: int = 5000
    max_whatsapp_accounts: int = 1
    max_whatsapp_day: int = 0
    max_emails_month: int = 0
    max_sms_day: int = 0
    max_wallet_pushes_month: int = 0
    max_automations: int = 0
    max_automation_executions_day: int = 0
    max_ai_queries_month: int = 0
    max_api_calls_day: int = 0
    max_exports_month: int = 0
    ai_level: str = "off"
    features: list[str] = Field(default_factory=list)
    status: str = "published"
    is_featured: bool = False
    trial_days: int = 14
    sort_order: int = 0

    @field_validator("features")
    @classmethod
    def features_must_be_known(cls, value: list[str]) -> list[str]:
        """Reject unknown feature flags during plan creation."""
        allowed = set(PlanFeature.ALL_FEATURES)
        unknown = sorted(set(value) - allowed)
        if unknown:
            raise ValueError(f"Unknown plan feature(s): {', '.join(unknown)}")
        return list(dict.fromkeys(value))

    @field_validator("ai_level")
    @classmethod
    def ai_level_must_be_known(cls, value: str) -> str:
        """Reject unknown AI ceiling values during plan creation."""
        if value not in SubscriptionPlan.AILevel.values:
            raise ValueError(f"Invalid ai_level: {value}")
        return value


class PlanUpdateIn(BaseModel):
    """Partial update payload for an existing subscription plan."""

    name: str | None = None
    description: str | None = None
    price_monthly: float | None = None
    price_annual: float | None = None
    max_locations: int | None = None
    max_users: int | None = None
    max_customers: int | None = None
    max_programs: int | None = None
    max_notifications_month: int | None = None
    max_transactions_month: int | None = None
    max_whatsapp_accounts: int | None = None
    max_whatsapp_day: int | None = None
    max_emails_month: int | None = None
    max_sms_day: int | None = None
    max_wallet_pushes_month: int | None = None
    max_automations: int | None = None
    max_automation_executions_day: int | None = None
    max_ai_queries_month: int | None = None
    max_api_calls_day: int | None = None
    max_exports_month: int | None = None
    ai_level: str | None = None
    features: list[str] | None = None
    status: str | None = None
    is_featured: bool | None = None
    is_active: bool | None = None
    trial_days: int | None = None
    sort_order: int | None = None

    @field_validator("features")
    @classmethod
    def features_must_be_known(cls, value: list[str] | None) -> list[str] | None:
        """Reject unknown feature flags during plan updates (allows None)."""
        if value is None:
            return None
        allowed = set(PlanFeature.ALL_FEATURES)
        unknown = sorted(set(value) - allowed)
        if unknown:
            raise ValueError(f"Unknown plan feature(s): {', '.join(unknown)}")
        return list(dict.fromkeys(value))

    @field_validator("ai_level")
    @classmethod
    def ai_level_must_be_known(cls, value: str | None) -> str | None:
        """Reject unknown AI ceiling values during plan updates (allows None)."""
        if value is None:
            return None
        if value not in SubscriptionPlan.AILevel.values:
            raise ValueError(f"Invalid ai_level: {value}")
        return value


# WHATSAPP OVERRIDE


class WhatsAppOverrideIn(BaseModel):
    """WA daily limit override. 0 = use plan default.

    When session_id is set the override applies to that single WhatsApp
    session; otherwise it applies to every session of the tenant.
    """

    daily_limit_override: int = 0
    session_id: str | None = None


class VaultSecretUpdateIn(BaseModel):
    """Update a secret in HashiCorp Vault. Only SUPER_ADMIN can use this."""

    key: str
    value: str


# PLATFORM SETTINGS Runtime configuration without restart


class PlatformSettingOut(BaseModel):
    """A single platform setting exposed to the SuperAdmin UI."""

    key: str
    value: str
    description: str
    category: str
    requires_restart: bool
    updated_at: datetime


class PlatformSettingUpdateIn(BaseModel):
    """Update a platform setting value. Only SUPER_ADMIN can use this."""

    value: str


class PlatformSettingsBulkUpdateItem(BaseModel):
    """Single setting update item for bulk update."""

    key: str
    value: str


class PlatformSettingsBulkUpdateIn(BaseModel):
    """Bulk update multiple platform settings at once."""

    settings: list[PlatformSettingsBulkUpdateItem]


class PlatformSettingsBulkUpdateOut(BaseModel):
    """Response from a bulk update operation."""

    success: bool
    message: str
    updated: int
    skipped: int
    errors: list[str] = Field(default_factory=list)


class PlatformSettingsRefreshCacheOut(BaseModel):
    """Response from cache refresh operation."""

    success: bool
    message: str
    refreshed: int
    failed: int
    total: int


# PLATFORM MODE ()


class PlatformModeOut(BaseModel):
    """Current platform mode (development / production)."""

    mode: str
    updated_at: datetime | None = None


class PlatformModeToggleIn(BaseModel):
    """Toggle platform mode. Must be development or production."""

    mode: str

    @field_validator("mode")
    @classmethod
    def mode_must_be_valid(cls, value: str) -> str:
        """Ensure platform mode is either development or production."""
        if value not in ("development", "production"):
            raise ValueError("mode must be 'development' or 'production'")
        return value


# SYSADMIN OPERATIONS


class FactoryResetConfirmIn(BaseModel):
    """OTP confirmation for factory reset. IRREVERSIBLE.

    The operator must first call /factory-reset/request/ to receive
    the 6-digit OTP via email+SMS, then submit it here.
    """

    otp: str = Field(..., min_length=6, max_length=6)


class SeedDemoDataOut(BaseModel):
    """Response from the seed demo data endpoint."""

    success: bool
    message: str
    output: str = ""
