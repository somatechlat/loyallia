"""
Loyallia Billing Models (REQ-PAY-001, REQ-PLAN-001)
Subscription management with pluggable payment gateway.
All payment operations route through the generic gateway abstraction.
"""

from __future__ import annotations

from decimal import Decimal

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator
from django.db import models
from django.utils import timezone

from common.models import TimestampedModel

from .constants import TRIAL_LIMITS, PlanFeature  # noqa: F401
from .enums import SubscriptionStatus  # noqa: F401

# SUBSCRIPTION PLAN (DB-driven, managed by SUPER_ADMIN)


class SubscriptionPlan(TimestampedModel):
    """
    Configurable SaaS pricing plan. Managed by SUPER_ADMIN.
    Supports Starter, Professional, Enterprise, and custom tiers.
    Plans are created via the Super Admin wizard with selectable features.
    """

    name = models.CharField(max_length=100, verbose_name="Nombre del plan", help_text="Name of this record.")
    slug = models.SlugField(max_length=50, unique=True, help_text="URL-friendly unique identifier.")
    description = models.TextField(
        blank=True,
        default="",
        verbose_name="Descripción",
        help_text="Description of this record.",
    )

    # Pricing (monthly AND annual REQ-PLAN-001)
    price_monthly = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal("0.00"),
        validators=[MinValueValidator(0)],
        verbose_name="Precio mensual (USD)",
        help_text="Monthly price in USD.",
    )
    price_annual = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal("0.00"),
        validators=[MinValueValidator(0)],
        verbose_name="Precio anual (USD)",
        help_text="Annual price in USD.",
    )

    # Usage Limits (enforced by plan_enforcement.py)
    max_locations = models.PositiveIntegerField(
        default=1,
        verbose_name="Máx. sucursales",
        help_text="Maximum allowed locations.",
    )
    max_users = models.PositiveIntegerField(default=3, verbose_name="Máx. usuarios", help_text="Maximum allowed users.")
    max_customers = models.PositiveIntegerField(
        default=500,
        verbose_name="Máx. clientes",
        help_text="Maximum allowed customers.",
    )
    max_programs = models.PositiveIntegerField(
        default=1, verbose_name="Máx. programas", help_text="Maximum allowed programs."
    )
    max_notifications_month = models.PositiveIntegerField(
        default=1000,
        verbose_name="Máx. notificaciones/mes",
        help_text="Maximum notifications per month.",
    )
    max_transactions_month = models.PositiveIntegerField(
        default=5000,
        verbose_name="Máx. transacciones/mes",
        help_text="Maximum transactions per month.",
    )

    # Messaging channel quotas
    # 0 = disabled (channel not available for this plan)
    max_whatsapp_accounts = models.PositiveIntegerField(
        default=1,
        verbose_name="Máx. cuentas WhatsApp",
        help_text=(
            "How many WhatsApp numbers can be linked to this business. "
            "Each number is paired via QR by a user. Anti-ban ceiling 200/day per number."
        ),
    )
    max_whatsapp_day = models.PositiveIntegerField(
        default=0,
        verbose_name="Máx. WhatsApp/día",
        help_text=(
            "Daily WhatsApp message POOL for the whole business (all linked accounts). "
            "0=disabled. Safe ceiling: 200 per number × accounts."
        ),
    )
    max_emails_month = models.PositiveIntegerField(
        default=0,
        verbose_name="Máx. emails/mes",
        help_text="Monthly email campaign quota via Mailjet. 0=disabled.",
    )
    max_sms_day = models.PositiveIntegerField(
        default=0,
        verbose_name="Máx. SMS/día",
        help_text="Daily SMS quota via Twilio. 0=disabled.",
    )
    max_wallet_pushes_month = models.PositiveIntegerField(
        default=0,
        verbose_name="Máx. wallet pushes/mes",
        help_text="Monthly Google/Apple Wallet push notifications. 0=disabled. Protects shared issuer quota.",
    )

    # Feature-specific rate limits
    # These cap the USAGE of features that have real cost drivers or abuse vectors.
    max_automations = models.PositiveIntegerField(
        default=3,
        verbose_name="Máx. automatizaciones",
        help_text="Max automation rules a tenant can create.",
    )
    max_automation_executions_day = models.PositiveIntegerField(
        default=100,
        verbose_name="Máx. ejecuciones automatización/día",
        help_text="Global daily cap for all automation rule executions per tenant.",
    )
    max_ai_queries_month = models.PositiveIntegerField(
        default=0,
        verbose_name="Máx. consultas IA/mes",
        help_text="Monthly AI assistant query quota. 0=disabled. Highest cost feature (LLM tokens).",
    )
    max_api_calls_day = models.PositiveIntegerField(
        default=0,
        verbose_name="Máx. llamadas API/día",
        help_text="Daily Agent API call quota. 0=disabled. Enterprise feature.",
    )
    max_exports_month = models.PositiveIntegerField(
        default=5,
        verbose_name="Máx. exportaciones/mes",
        help_text="Monthly data export quota. CPU-intensive Celery task.",
    )
    max_wallet_templates = models.PositiveIntegerField(
        default=0,
        verbose_name="Máx. plantillas wallet",
        help_text="Maximum wallet pass templates a tenant can create. 0=disabled.",
    )
    max_wallet_pass_updates_month = models.PositiveIntegerField(
        default=0,
        verbose_name="Máx. actualizaciones wallet/mes",
        help_text="Monthly wallet pass update quota. 0=disabled.",
    )

    # Feature Flags (selectable in admin REQ-PLAN-003)
    features = models.JSONField(
        default=list,
        verbose_name="Características incluidas",
        help_text="List of PlanFeature flags: geo_fencing, automation, ai_assistant, etc.",
    )

    # AI ceiling (owner decision 2026-12-08): the maximum AI mode any role on
    # this plan may be granted. Resolution: common/ai_access.py.
    class AILevel(models.TextChoices):
        OFF = "off", "Sin IA"
        RESTRICTED = "restricted", "IA restringida"
        FULL = "full", "IA completa"

    ai_level = models.CharField(
        max_length=16,
        choices=AILevel.choices,
        default=AILevel.OFF,
        verbose_name="Nivel de IA del plan",
        help_text=(
            "Ceiling for the per-role AI mode: no role may be granted a mode above "
            "this level. 'restricted' = chat assistant only; 'full' = chat + "
            "generation tools + agent_api (where included)."
        ),
    )

    # Status workflow
    class Status(models.TextChoices):
        DRAFT = "draft", "Borrador"
        PUBLISHED = "published", "Publicado"
        ARCHIVED = "archived", "Archivado"

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PUBLISHED,
        verbose_name="Estado",
        help_text="draft=Borrador (solo visible en SuperAdmin), published=Publicado (visible para todos), archived=Archivado (oculto)",  # noqa: E501
    )
    is_active = models.BooleanField(
        default=True,
        verbose_name="Activo",
        help_text="Whether this record is currently active.",
    )
    is_featured = models.BooleanField(
        default=False,
        verbose_name="Plan recomendado",
        help_text="Whether this plan is highlighted as recommended.",
    )
    trial_days = models.PositiveIntegerField(
        default=5,
        verbose_name="Días de prueba",
        help_text="Number of days in the trial period.",
    )
    sort_order = models.PositiveSmallIntegerField(default=0, verbose_name="Orden", help_text="Display order.")

    class Meta:  # pyright: ignore[reportIncompatibleVariableOverride]
        """Model metadata and database configuration."""

        db_table = "loyallia_subscription_plans"
        verbose_name = "Plan de Suscripción"
        verbose_name_plural = "Planes de Suscripción"
        ordering = ["sort_order", "price_monthly"]
        indexes = [
            models.Index(fields=["is_active", "status"]),
        ]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(price_monthly__gte=0),
                name="check_plan_price_monthly_non_negative",
            ),
            models.CheckConstraint(
                condition=models.Q(price_annual__gte=0),
                name="check_plan_price_annual_non_negative",
            ),
        ]

    @classmethod
    def published_catalog(cls):
        """Single source of truth for consumer plan catalogs: published +
        active only, ordered by sort_order. Draft/archived are SuperAdmin-only."""
        return cls.objects.filter(status=cls.Status.PUBLISHED, is_active=True).order_by("sort_order", "price_monthly")

    @classmethod
    def is_trial_like(cls, slug: str, price_monthly: Decimal) -> bool:
        """Canonical 'trial' slug or zero-price plan."""
        return slug == "trial" or price_monthly == 0

    def __repr__(self) -> str:
        return f"<SubscriptionPlan: {self.name} ${self.price_monthly}/mes>"

    def __str__(self) -> str:
        """Return a human-readable string representation."""
        return f"{self.name}  ${self.price_monthly}/mes"

    def clean(self) -> None:
        """Validate subscription plan data."""
        super().clean()
        if self.price_monthly < 0:
            raise ValueError("price_monthly must be non-negative")
        if self.price_annual < 0:
            raise ValueError("price_annual must be non-negative")
        self._validate_single_published_trial_plan()

    def _validate_single_published_trial_plan(self) -> None:
        """At most one published 'trial'-like plan (see is_trial_like).
        Non-breaking: runs only under full_clean()/admin; API create paths
        that skip full_clean() are unaffected (--check reports duplicates)."""
        trial_like = self.is_trial_like(self.slug, self.price_monthly)
        if not trial_like or self.status != self.Status.PUBLISHED or not self.is_active:
            return
        if (
            SubscriptionPlan.objects.filter(
                models.Q(slug="trial") | models.Q(price_monthly=0),
                status=self.Status.PUBLISHED,
                is_active=True,
            )
            .exclude(pk=self.pk)
            .exists()
        ):
            raise ValidationError("Solo puede existir un plan 'trial' publicado y activo a la vez.")

    @property
    def price_monthly_with_tax(self) -> Decimal:
        """Monthly price including Ecuador IVA tax."""
        from apps.tenants.models import PlatformSetting

        tax_rate = Decimal(
            str(PlatformSetting.get_float("TAX_RATE_ECUADOR", getattr(settings, "TAX_RATE_ECUADOR", 0.15)))
        )
        return (self.price_monthly * (1 + tax_rate)).quantize(Decimal("0.01"))

    @property
    def price_annual_with_tax(self) -> Decimal:
        """Annual price including Ecuador IVA tax."""
        from apps.tenants.models import PlatformSetting

        tax_rate = Decimal(
            str(PlatformSetting.get_float("TAX_RATE_ECUADOR", getattr(settings, "TAX_RATE_ECUADOR", 0.15)))
        )
        return (self.price_annual * (1 + tax_rate)).quantize(Decimal("0.01"))

    def has_feature(self, feature: str) -> bool:
        """Check if this plan includes a specific feature."""
        return feature in (self.features or [])

    @property
    def limits(self) -> dict:
        """Return all resource limits for this plan as a single dict.

        This is the single source of truth for plan limit mapping.
        """
        return {
            "customers": self.max_customers,
            "programs": self.max_programs,
            "locations": self.max_locations,
            "users": self.max_users,
            "notifications_month": self.max_notifications_month,
            "transactions_month": self.max_transactions_month,
            "whatsapp_day": self.max_whatsapp_day,
            "whatsapp_accounts": self.max_whatsapp_accounts,
            "emails_month": self.max_emails_month,
            "sms_day": self.max_sms_day,
            "wallet_pushes_month": self.max_wallet_pushes_month,
            "automations": self.max_automations,
            "automation_executions_day": self.max_automation_executions_day,
            "ai_queries_month": self.max_ai_queries_month,
            "api_calls_day": self.max_api_calls_day,
            "exports_month": self.max_exports_month,
            "wallet_templates": self.max_wallet_templates,
            "wallet_pass_updates_month": self.max_wallet_pass_updates_month,
        }


# SUBSCRIPTION


class Subscription(TimestampedModel):
    """
    Tenant subscription to the Loyallia platform.
    Linked to a SubscriptionPlan for dynamic limits and pricing.
    Payment processing via pluggable gateway (settings.PAYMENT_GATEWAY_PROVIDER).
    """

    tenant = models.OneToOneField(
        "tenants.Tenant",
        on_delete=models.CASCADE,
        related_name="subscription",
        verbose_name="Negocio",
        help_text="The business this record belongs to.",
    )

    # Plan reference (FK to SubscriptionPlan for dynamic limits)
    subscription_plan = models.ForeignKey(
        SubscriptionPlan,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="subscriptions",
        verbose_name="Plan de suscripción",
        help_text="The subscription plan defining limits and pricing.",
    )

    # Legacy plan field (kept for migration compatibility)
    plan = models.CharField(
        max_length=20,
        default="trial",
        verbose_name="Plan (legacy)",
        help_text="Subscription or pricing plan.",
    )
    billing_cycle = models.CharField(
        max_length=10,
        choices=[("monthly", "Mensual"), ("annual", "Anual")],
        default="monthly",
        verbose_name="Ciclo de facturación",
        help_text="Billing frequency (monthly or annual).",
    )

    # Status
    status = models.CharField(
        max_length=20,
        choices=SubscriptionStatus.choices,
        default=SubscriptionStatus.TRIALING,
        verbose_name="Estado",
        help_text="Current status of this record.",
    )

    # Payment gateway identifiers (generic REQ-PAY-001)
    gateway_subscription_id = models.CharField(
        max_length=100,
        blank=True,
        default="",
        verbose_name="ID de suscripción (gateway)",
        help_text="Subscription ID from the payment gateway.",
    )
    gateway_customer_id = models.CharField(
        max_length=100,
        blank=True,
        default="",
        verbose_name="ID de cliente (gateway)",
        help_text="Customer ID from the payment gateway.",
    )

    # Dates
    trial_start = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name="Inicio del trial",
        help_text="Trial start.",
    )
    trial_end = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name="Fin del trial",
        help_text="End date of the trial period.",
    )
    current_period_start = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name="Inicio del período actual",
        help_text="Start of the current billing period.",
    )
    current_period_end = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name="Fin del período actual",
        help_text="End of the current billing period.",
    )
    cancel_at_period_end = models.BooleanField(
        default=False,
        verbose_name="Cancelar al final del período",
        help_text="Whether to cancel at the end of the period.",
    )
    canceled_at = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name="Cancelado en",
        help_text="When the subscription was canceled.",
    )
    trial_extended_count = models.SmallIntegerField(
        default=0,
        verbose_name="Extensiones de trial",
        help_text="Count or tally.",
    )

    # Payment failure tracking
    failed_payment_count = models.SmallIntegerField(
        default=0,
        verbose_name="Intentos de pago fallidos",
        help_text="Number of failed payment attempts.",
    )
    last_payment_error = models.TextField(
        blank=True,
        default="",
        verbose_name="Último error de pago",
        help_text="Details of the last payment failure.",
    )
    last_payment_at = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name="Último pago exitoso",
        help_text="Timestamp of the last successful payment.",
    )

    class Meta:  # pyright: ignore[reportIncompatibleVariableOverride]
        """Model metadata and database configuration."""

        db_table = "loyallia_subscriptions"
        verbose_name = "Suscripción"
        verbose_name_plural = "Suscripciones"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status"]),
            models.Index(fields=["tenant"]),
        ]

    def __repr__(self) -> str:
        plan_name = self.subscription_plan.name if self.subscription_plan else self.plan
        return f"<Subscription: {self.tenant.name}  {plan_name} ({self.status})>"

    def __str__(self) -> str:
        """Return a human-readable string representation."""
        plan_name = self.subscription_plan.name if self.subscription_plan else self.plan
        return f"{self.tenant.name}  {plan_name} ({self.status})"

    @property
    def is_trial_active(self) -> bool:
        """Check if the subscription is in an active trial period."""
        if self.status != SubscriptionStatus.TRIALING:
            return False
        if not self.trial_end:
            return False
        return timezone.now() < self.trial_end

    @property
    def days_until_trial_end(self) -> int:
        """Number of days remaining in the trial period. Returns 0 if expired."""
        if not self.trial_end:
            return 0
        delta = self.trial_end - timezone.now()
        return max(0, delta.days)

    @property
    def is_access_allowed(self) -> bool:
        """True if tenant may use the platform (trial active OR paid active)."""
        if self.status == SubscriptionStatus.TRIALING:
            return self.is_trial_active
        return self.status == SubscriptionStatus.ACTIVE

    @property
    def effective_plan(self) -> SubscriptionPlan | None:
        """Return the SubscriptionPlan object for this subscription."""
        return self.subscription_plan

    def get_limit(self, resource: str) -> int:
        """Get the plan limit for a resource.

        Trial plan = generous finite limits (C4/H4 fix) during trial period.
        Paid plans = from SubscriptionPlan model, even during trial.

        Raises:
            ValueError: if ``resource`` is not a known plan resource. The
                previous silent 0 made "unknown resource" indistinguishable
                from "not allowed" (audit MEDIUM-3).
        """
        plan = self.subscription_plan
        known_resources = set(TRIAL_LIMITS) | (set(plan.limits) if plan else set())
        if resource not in known_resources:
            raise ValueError(f"Unknown plan resource: {resource!r}")

        is_trial_plan = (plan.slug == "trial") if plan else (self.plan == "trial")

        if self.status == SubscriptionStatus.TRIALING and self.is_trial_active and is_trial_plan:
            return TRIAL_LIMITS[resource]

        if not plan:
            return 0  # No plan = no access

        return plan.limits[resource]

    def has_feature(self, feature: str) -> bool:
        """Check if current plan includes a feature."""
        plan = self.subscription_plan
        is_trial_plan = (plan.slug == "trial") if plan else (self.plan == "trial")

        if self.status == SubscriptionStatus.TRIALING and self.is_trial_active and is_trial_plan:
            return True  # Only the 'trial' plan gets all features during trial

        if not plan:
            return False
        return plan.has_feature(feature)

    def activate_trial(self) -> None:
        """Set trial period. Called on tenant registration."""
        from datetime import timedelta

        from apps.tenants.models import PlatformSetting

        trial_days = PlatformSetting.get_int("TRIAL_DAYS", getattr(settings, "TRIAL_DAYS", 5))

        # Enforce trial extension limits
        if self.trial_start is not None:
            if self.trial_extended_count >= 1:
                raise ValueError("Trial cannot be extended more than once.")
            self.trial_extended_count += 1

            # Extend from current trial_end or from now if already expired
            base_date = self.trial_end if (self.trial_end and self.trial_end > timezone.now()) else timezone.now()
            self.trial_end = base_date + timedelta(days=trial_days)
            self.status = SubscriptionStatus.TRIALING
            self.save(
                update_fields=[
                    "status",
                    "trial_end",
                    "trial_extended_count",
                    "updated_at",
                ]
            )
            return

        self.plan = "trial"
        self.status = SubscriptionStatus.TRIALING
        self.trial_start = timezone.now()
        self.trial_end = timezone.now() + timedelta(days=trial_days)
        self.save(
            update_fields=[
                "plan",
                "status",
                "trial_start",
                "trial_end",
                "updated_at",
            ]
        )

    def activate_paid(self, gateway_subscription_id: str = "") -> None:
        """Transition from trial/suspended to active paid subscription."""
        from datetime import timedelta

        self.plan = self.subscription_plan.slug if self.subscription_plan else "paid"
        self.status = SubscriptionStatus.ACTIVE
        self.gateway_subscription_id = gateway_subscription_id
        self.current_period_start = timezone.now()
        if self.billing_cycle == "annual":
            self.current_period_end = timezone.now() + timedelta(days=365)
        else:
            self.current_period_end = timezone.now() + timedelta(days=30)
        self.failed_payment_count = 0
        self.last_payment_error = ""
        self.last_payment_at = timezone.now()
        self.save()

    def record_payment_failure(self, error_message: str) -> None:
        """Record a failed payment attempt. Suspend after 3 failures."""
        self.failed_payment_count += 1
        self.last_payment_error = error_message
        if self.failed_payment_count >= 3:
            self.status = SubscriptionStatus.SUSPENDED
        else:
            self.status = SubscriptionStatus.PAST_DUE
        self.save(
            update_fields=[
                "failed_payment_count",
                "last_payment_error",
                "status",
                "updated_at",
            ]
        )

    def cancel(self) -> None:
        """Mark subscription for cancellation at period end."""
        self.cancel_at_period_end = True
        self.save(update_fields=["cancel_at_period_end", "updated_at"])

    def execute_cancellation(self) -> None:
        """Actually cancel the subscription (called when period ends)."""
        self.status = SubscriptionStatus.CANCELED
        self.canceled_at = timezone.now()
        self.cancel_at_period_end = False
        self.save(
            update_fields=[
                "status",
                "canceled_at",
                "cancel_at_period_end",
                "updated_at",
            ]
        )


# Re-export payment models so consumers can import everything from apps.billing.models.

from apps.billing.payment_models import Invoice, PaymentMethod  # noqa: E402, F401
