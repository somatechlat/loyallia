"""
Loyallia Card Models (Loyalty Programs)
Core models for all 10 card types with shared base properties and type-specific metadata.
"""

from datetime import date, datetime
from decimal import Decimal
from zoneinfo import ZoneInfo

from django.db import models

from apps.tenants.models import Tenant
from common.models import TimestampedModel


class CardType(models.TextChoices):
    """The 10 supported loyalty card types."""

    STAMP = "stamp", "Tarjeta de Sellos"
    CASHBACK = "cashback", "Tarjeta de Cashback"
    COUPON = "coupon", "Tarjeta de Cupón"
    AFFILIATE = "affiliate", "Tarjeta de Afiliación"
    DISCOUNT = "discount", "Tarjeta de Descuento"
    GIFT_CERTIFICATE = "gift_certificate", "Certificado de Regalo"
    VIP_MEMBERSHIP = "vip_membership", "Membresía VIP"
    CORPORATE_DISCOUNT = "corporate_discount", "Descuento Corporativo"
    REFERRAL_PASS = "referral_pass", "Programa de Referidos"
    MULTIPASS = "multipass", "Multipase"


class BarcodeType(models.TextChoices):
    """Barcode types supported by Apple Wallet and Google Wallet passes."""

    QR_CODE = "qr_code", "Código QR"
    AZTEC = "aztec", "Aztec"
    CODE_128 = "code_128", "Code 128"
    PDF_417 = "pdf417", "PDF417"
    DATA_MATRIX = "data_matrix", "Data Matrix"


def _parse_meta_date(value: object, field: str) -> date | None:
    """Parse a metadata date value (``YYYY-MM-DD``); ``None`` when absent.

    Used by the coupon date rules so malformed values fail with a clear
    field-specific error instead of slipping through string comparisons.
    """
    if value is None:
        return None
    text = str(value).strip()
    if not text:
        return None
    try:
        return date.fromisoformat(text)
    except ValueError:
        raise ValueError(f"{field} must be a valid YYYY-MM-DD date") from None


def coerce_int(value: object) -> int | None:
    """Coerce int-like values (``3``, ``3.0``, ``"3"``) to ``int``; else ``None``.

    JSON round-trips and API payloads commonly deliver whole numbers as
    floats or strings; validators must not reject those while the redemption
    engine happily consumes them (or vice versa).
    """
    if isinstance(value, bool):
        return None
    if isinstance(value, int):
        return value
    if isinstance(value, float):
        return int(value) if value.is_integer() else None
    if isinstance(value, Decimal):
        return int(value) if value == value.to_integral_value() else None
    if isinstance(value, str):
        try:
            return int(value.strip())
        except ValueError:
            return None
    return None


def configured_usage_limit(*sources) -> object | None:
    """Return the raw first-configured usage-limit value (or ``None``).

    Scans *sources* in order for ``usage_limit_per_customer`` (or the legacy
    metadata key ``usage_limit``). Kept separate from
    :func:`resolve_usage_limit_per_customer` so validators can distinguish an
    explicit ``0`` (valid "no uses allowed") from an unparseable value after
    the fail-closed collapsing below.
    """
    for source in sources:
        if not source:
            continue
        raw = source.get("usage_limit_per_customer")
        if raw is None:
            raw = source.get("usage_limit")
        if raw is not None:
            return raw
    return None


def resolve_usage_limit_per_customer(*sources) -> int | None:
    """Resolve the per-customer usage limit from ordered config sources.

    Canonical source shared by ``Card.validate_coupon_config`` and the
    redemption engine so configuration validation and enforcement can never
    disagree again (the validator historically read ``metadata`` while
    enforcement only read ``redemption_rules``).

    The first source that configures ``usage_limit_per_customer`` (or the
    legacy metadata key ``usage_limit``) wins. Returns:

    * ``int >= 1`` — the effective per-customer limit;
    * ``0`` — the configured value is invalid (negative or unparseable) or an
      explicit ``0``: every use is denied (fail closed) instead of silently
      becoming unlimited;
    * ``None`` — nothing configured anywhere: unlimited.
    """
    raw = configured_usage_limit(*sources)
    if raw is None:
        return None
    limit = coerce_int(raw)
    return limit if limit is not None and limit >= 1 else 0


class Card(TimestampedModel):
    """
    Base loyalty program configuration.
    Every card type shares these properties.
    """

    tenant = models.ForeignKey(
        Tenant,
        on_delete=models.CASCADE,
        related_name="cards",
        verbose_name="Negocio",
        help_text="The business this record belongs to.",
    )
    card_type = models.CharField(
        max_length=20,
        choices=CardType.choices,
        verbose_name="Tipo de tarjeta",
        help_text="Type of loyalty program.",
    )
    name = models.CharField(
        max_length=100,
        verbose_name="Nombre del programa",
        help_text="Name of this record.",
    )
    description = models.TextField(
        blank=True,
        default="",
        verbose_name="Descripción",
        help_text="Description of this record.",
    )
    internal_name = models.CharField(
        max_length=100,
        blank=True,
        default="",
        verbose_name="Nombre interno",
        help_text="Merchant-only program name. Never shown to customers.",
    )

    # Branding
    logo_url = models.URLField(
        blank=True,
        default="",
        max_length=2000,
        verbose_name="URL del logo",
        help_text="URL of the logo image.",
    )
    background_color = models.CharField(
        max_length=7,
        default="#1a1a2e",
        verbose_name="Color de fondo (HEX)",
        help_text="Background color in HEX format.",
    )
    text_color = models.CharField(
        max_length=7,
        default="#ffffff",
        verbose_name="Color del texto (HEX)",
        help_text="Text color in HEX format.",
    )
    strip_image_url = models.URLField(
        blank=True,
        default="",
        max_length=2000,
        verbose_name="Imagen de tira",
        help_text="URL of the strip image.",
    )
    icon_url = models.URLField(
        blank=True,
        default="",
        max_length=2000,
        verbose_name="URL del ícono",
        help_text="URL of the icon image.",
    )
    barcode_type = models.CharField(
        max_length=20,
        choices=BarcodeType.choices,
        default=BarcodeType.QR_CODE,
        verbose_name="Tipo de código de barras",
        help_text="Type of barcode used for passes.",
    )

    # Status
    is_active = models.BooleanField(
        default=True,
        verbose_name="Programa activo",
        help_text="Whether this record is currently active.",
    )
    is_published = models.BooleanField(
        default=False,
        verbose_name="Programa publicado",
        help_text="Whether this program is publicly visible.",
    )
    google_class_synced = models.BooleanField(
        default=False,
        verbose_name="Clase de Google Wallet sincronizada",
        help_text=(
            "Whether this program's Google Wallet class has been pushed to "
            "Google. Save JWTs embed the full class only while this is False — "
            "Google rejects re-sending an existing class."
        ),
    )

    # Type-specific configuration (Typed columns for core metrics)
    stamps_required = models.PositiveSmallIntegerField(
        null=True,
        blank=True,
        verbose_name="Sellos requeridos",
        help_text="Number of stamps required for a reward.",
    )
    cashback_percentage = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        null=True,
        blank=True,
        verbose_name="Porcentaje cashback",
        help_text="Percentage of purchase returned as cashback.",
    )
    minimum_purchase = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        null=True,
        blank=True,
        verbose_name="Compra mínima",
        help_text="Minimum purchase amount required.",
    )
    credit_expiry_days = models.PositiveIntegerField(
        default=365,
        null=True,
        blank=True,
        verbose_name="Días de expiración de crédito",
        help_text="Days until earned credit expires.",
    )

    # Type-specific configuration stored as JSONB (Legacy/Dynamic)
    metadata = models.JSONField(
        default=dict,
        verbose_name="Configuración específica",
        help_text="Additional configuration stored as JSON.",
    )

    # Geofencing Locations (Array of dicts: {"lat": float, "lng": float, "name": str})
    locations = models.JSONField(
        default=list,
        blank=True,
        verbose_name="Ubicaciones (Geofencing)",
        help_text="Geographic locations stored as JSON.",
    )

    # NEW: Structured redemption rules (replaces loose metadata for rules)
    redemption_rules = models.JSONField(
        default=dict,
        verbose_name="Reglas de canje",
        help_text="JSON schema: {usage_limit, time_window, location, min_purchase, cooldown_hours, allowed_staff_roles, allowed_segments, stacking_allowed}",  # noqa: E501
    )

    # Audit
    created_by = models.UUIDField(
        null=True,
        blank=True,
        verbose_name="Creado por",
        help_text="ID of the user who created this record.",
    )
    updated_by = models.UUIDField(
        null=True,
        blank=True,
        verbose_name="Actualizado por",
        help_text="ID of the user who last updated this record.",
    )

    class Meta:  # pyright: ignore[reportIncompatibleVariableOverride]
        """Model metadata and database configuration."""

        db_table = "loyallia_cards"
        verbose_name = "Programa de fidelización"
        verbose_name_plural = "Programas de fidelización"
        ordering = ["-created_at"]
        unique_together = [
            "tenant",
            "name",
        ]  # Prevent duplicate program names per tenant
        indexes = [
            models.Index(fields=["tenant", "is_active"]),
            models.Index(fields=["tenant", "card_type"]),
        ]

    def __repr__(self) -> str:
        """Return a developer-friendly representation of the card."""
        card_type_label = dict(CardType.choices).get(self.card_type, self.card_type)
        return f"<Card: {self.name} ({card_type_label}) - {self.tenant.name}>"

    def __str__(self) -> str:
        """Return a human-readable string representation of the card."""
        card_type_label = dict(CardType.choices).get(self.card_type, self.card_type)
        return f"{self.name} ({card_type_label}) - {self.tenant.name}"

    def get_metadata_field(self, key: str, default=None):
        """Helper to safely get metadata fields."""
        return self.metadata.get(key, default)

    def set_metadata_field(self, key: str, value) -> None:
        """Helper to safely set metadata fields."""
        self.metadata[key] = value
        self.save(update_fields=["metadata", "updated_at"])

    def usage_limit_per_customer(self) -> int | None:
        """Canonical per-customer usage limit for this card.

        Delegates to :func:`resolve_usage_limit_per_customer` with
        ``redemption_rules`` first (the storage the redemption engine
        historically enforced) and the legacy ``metadata`` keys second, so
        config validation and enforcement resolve the exact same value.
        """
        return resolve_usage_limit_per_customer(self.redemption_rules, self.metadata)

    # Card-type specific validation and helpers
    def validate_stamp_config(self) -> None:
        """Validate stamp card configuration."""
        stamps_required = self.stamps_required or self.get_metadata_field("stamps_required", 10)
        if not isinstance(stamps_required, int) or stamps_required < 1 or stamps_required > 99:
            raise ValueError("stamps_required must be integer 1-99")

        reward_description = self.get_metadata_field("reward_description", "")
        if not reward_description:
            raise ValueError("reward_description is required for stamp cards")

    def validate_cashback_config(self) -> None:
        """Validate cashback card configuration."""
        percentage = self.cashback_percentage or self.get_metadata_field("cashback_percentage", 0)
        if not isinstance(percentage, int | float | Decimal) or percentage <= 0 or percentage > 99.99:
            raise ValueError("cashback_percentage must be decimal 0.01-99.99")

        min_purchase = (
            self.minimum_purchase
            if self.minimum_purchase is not None
            else self.get_metadata_field("minimum_purchase", 0)
        )
        if not isinstance(min_purchase, int | float | Decimal) or min_purchase < 0:
            raise ValueError("minimum_purchase must be non-negative decimal")

        # Credit expiry (CBK-01): rows may carry an explicit 'credit_expiry_mode'
        # ('unlimited' | 'defined_period' | 'defined_at_issue') next to
        # 'credit_expiry_days'. 'unlimited' persists days as 0 and
        # 'defined_at_issue' keeps days meaning "days after issuance". Legacy
        # rows have no mode and map: days 0 => unlimited, days > 0 => defined_period.
        expiry_days = self.get_metadata_field("credit_expiry_days")
        if expiry_days is None:
            expiry_days = 365 if self.credit_expiry_days is None else self.credit_expiry_days
        mode = self.get_metadata_field("credit_expiry_mode")
        if mode is None:
            mode = "unlimited" if expiry_days == 0 else "defined_period"
        elif mode not in ("unlimited", "defined_period", "defined_at_issue"):
            raise ValueError("credit_expiry_mode must be 'unlimited', 'defined_period' or 'defined_at_issue'")
        # Validate the EFFECTIVE day count (metadata first, typed column as
        # fallback) instead of the metadata entry alone, so a row whose days
        # live only in the typed column cannot claim 'unlimited'. Int-like
        # floats (e.g. 30.0 from a JSON round-trip) coerce instead of being
        # rejected by an isinstance(int) check.
        effective_days = coerce_int(expiry_days)
        if mode == "unlimited":
            if effective_days != 0:
                raise ValueError("credit_expiry_days must be 0 when credit_expiry_mode is 'unlimited'")
        elif effective_days is None or effective_days < 1:
            raise ValueError("credit_expiry_days must be positive integer")

        # CBK-02/03/04: points lifetime, happy hours and the cashback tier
        # ladder live in the same metadata block. Kept in apps/cards/rewards.py
        # so the rules are unit-testable without a model instance.
        from apps.cards.rewards import validate_rewards_config

        validate_rewards_config(self.metadata)

    def validate_coupon_config(self) -> None:
        """Validate coupon card configuration."""
        discount_type = self.get_metadata_field("discount_type")
        if discount_type not in ["percentage", "fixed_amount", "special_promo"]:
            raise ValueError("discount_type must be 'percentage', 'fixed_amount', or 'special_promo'")

        if discount_type == "special_promo":
            promo_text = self.get_metadata_field("promo_text", "")
            if not promo_text or len(str(promo_text)) > 100:
                raise ValueError("special_promo requires promo_text (max 100 characters)")
        else:
            discount_value = self.get_metadata_field("discount_value", 0)
            if not isinstance(discount_value, int | float | Decimal) or discount_value <= 0:
                raise ValueError("discount_value must be positive")

            if discount_type == "percentage" and discount_value > 100:
                raise ValueError("percentage discount cannot exceed 100%")

        # Canonical limit source shared with the redemption engine
        # (redemption_rules first, legacy metadata keys second) so a limit that
        # passes validation is exactly the value enforcement will apply. A
        # configured value must be a non-negative integer; 0 is valid and means
        # "no uses allowed" (enforced fail-closed, like
        # UsageLimitValidator has always done for redemption_rules).
        raw_limit = configured_usage_limit(self.redemption_rules, self.metadata)
        if raw_limit is not None:
            limit = coerce_int(raw_limit)
            if limit is None or limit < 0:
                raise ValueError("usage_limit_per_customer must be a non-negative integer")

        # Date validation (gap §12): end_date may not be before start_date
        # (same-day ranges are valid) and a date that is new or changed cannot
        # be in the past. Unchanged stored values pass so already-running or
        # expired coupons stay editable.
        coupon_start = self.get_metadata_field("coupon_start_date")
        coupon_end = self.get_metadata_field("coupon_end_date")
        start_date = _parse_meta_date(coupon_start, "coupon_start_date")
        end_date = _parse_meta_date(coupon_end, "coupon_end_date")
        if start_date and end_date and end_date < start_date:
            raise ValueError("coupon_end_date must be on or after coupon_start_date")

        stored_meta: dict = {}
        if self.pk:
            row = Card.objects.filter(pk=self.pk).values("metadata").first()
            stored_meta = (row or {}).get("metadata") or {}
        tz_name = getattr(self.tenant, "timezone", None) or "America/Guayaquil"
        try:
            tz = ZoneInfo(tz_name)
        except Exception:
            tz = ZoneInfo("UTC")
        today = datetime.now(tz).date()
        for field, raw, parsed in (
            ("coupon_start_date", coupon_start, start_date),
            ("coupon_end_date", coupon_end, end_date),
        ):
            if parsed is None or not str(raw).strip():
                continue
            old = stored_meta.get(field)
            if old is not None and str(old).strip() == str(raw).strip():
                continue  # unchanged stored value
            if parsed < today:
                raise ValueError(f"{field} cannot be in the past")

        self.validate_linked_card_config()

    def validate_linked_card_config(self) -> None:
        """Validate CPN-03/04: the card this coupon converts into when redeemed.

        The merchant picks an existing card of the business (``linked_card_id``)
        and the UI snapshots its name and type for the "Type — Name" display
        convention, so every review surface renders the same label without a
        join. All three keys are written together or not at all.
        """
        import uuid

        linked_id = self.get_metadata_field("linked_card_id")
        linked_name = self.get_metadata_field("linked_card_name")
        linked_type = self.get_metadata_field("linked_card_type")

        if linked_id is None and linked_name is None and linked_type is None:
            return

        if not isinstance(linked_id, str) or not linked_id:
            raise ValueError("linked_card_id is required when a linked card is configured")
        try:
            target_pk = uuid.UUID(linked_id)
        except (ValueError, TypeError, AttributeError):
            raise ValueError("linked_card_id must be a UUID") from None

        if not isinstance(linked_name, str) or not linked_name.strip() or len(linked_name.strip()) > 100:
            raise ValueError("linked_card_name must be 1-100 characters")

        if linked_type not in CardType.values:
            raise ValueError("linked_card_type must be a valid card type")

        target = type(self).objects.filter(tenant_id=self.tenant_id, id=target_pk).first()
        if target is None:
            raise ValueError("linked_card_id must reference an existing card of this business")
        if self.pk and target.pk == self.pk:
            raise ValueError("a card cannot be linked to itself")

    def validate_discount_config(self) -> None:
        """Validate discount card configuration."""
        tiers = self.get_metadata_field("tiers", [])
        if not isinstance(tiers, list) or len(tiers) == 0 or len(tiers) > 5:
            raise ValueError("tiers must be list of 1-5 tier objects")

        for i, tier in enumerate(tiers):
            if not isinstance(tier, dict):
                raise ValueError(f"tier {i} must be a dictionary")
            required_fields = ["tier_name", "threshold", "discount_percentage"]
            for field in required_fields:
                if field not in tier:
                    raise ValueError(f"tier {i} missing required field: {field}")

            if not isinstance(tier["discount_percentage"], int | float | Decimal):
                raise ValueError(f"tier {i} discount_percentage must be numeric")

    def validate_gift_certificate_config(self) -> None:
        """Validate gift certificate configuration."""
        denominations = self.get_metadata_field("denominations", [])
        if not isinstance(denominations, list) or len(denominations) == 0:
            raise ValueError("denominations must be non-empty list of amounts")

        for amount in denominations:
            if not isinstance(amount, int | float | Decimal) or amount <= 0:
                raise ValueError("all denomination amounts must be positive")

        expiry_days = self.get_metadata_field("expiry_days", 365)
        if not isinstance(expiry_days, int) or expiry_days < 1:
            raise ValueError("expiry_days must be positive integer")

    def validate_vip_membership_config(self) -> None:
        """Validate VIP membership configuration."""
        membership_name = self.get_metadata_field("membership_name", "")
        if not membership_name:
            raise ValueError("membership_name is required")

        monthly_fee = self.get_metadata_field("monthly_fee", 0)
        annual_fee = self.get_metadata_field("annual_fee", 0)
        if monthly_fee <= 0 and annual_fee <= 0:
            raise ValueError("at least one of monthly_fee or annual_fee must be positive")

        validity_period = self.get_metadata_field("validity_period", "monthly")
        if validity_period not in ["monthly", "quarterly", "annual", "lifetime"]:
            raise ValueError("validity_period must be one of: monthly, quarterly, annual, lifetime")

    def validate_corporate_discount_config(self) -> None:
        """Validate corporate discount configuration.

        Corporate discounts are managed per-customer (not per-card), so no
        card-level validation is required. This method exists for API
        consistency and is intentionally a no-op.
        """
        return

    def validate_referral_config(self) -> None:
        """Validate referral program configuration."""
        referrer_reward = self.get_metadata_field("referrer_reward")
        referee_reward = self.get_metadata_field("referee_reward")
        if not referrer_reward or not referee_reward:
            raise ValueError("both referrer_reward and referee_reward are required")

        max_referrals = self.get_metadata_field("max_referrals_per_customer", 0)
        if not isinstance(max_referrals, int) or max_referrals < 0:
            raise ValueError("max_referrals_per_customer must be non-negative integer")

    def validate_multipass_config(self) -> None:
        """Validate multipass configuration."""
        bundle_size = self.get_metadata_field("bundle_size", 10)
        if not isinstance(bundle_size, int) or bundle_size < 1:
            raise ValueError("bundle_size must be positive integer")

        bundle_price = self.get_metadata_field("bundle_price", 0)
        if not isinstance(bundle_price, int | float | Decimal) or bundle_price <= 0:
            raise ValueError("bundle_price must be positive")

    def clean(self) -> None:
        """Validate card configuration based on type."""
        if self.card_type == CardType.STAMP:
            self.validate_stamp_config()
        elif self.card_type == CardType.CASHBACK:
            self.validate_cashback_config()
        elif self.card_type == CardType.COUPON:
            self.validate_coupon_config()
        elif self.card_type == CardType.DISCOUNT:
            self.validate_discount_config()
        elif self.card_type == CardType.GIFT_CERTIFICATE:
            self.validate_gift_certificate_config()
        elif self.card_type == CardType.VIP_MEMBERSHIP:
            self.validate_vip_membership_config()
        elif self.card_type == CardType.CORPORATE_DISCOUNT:
            self.validate_corporate_discount_config()
        elif self.card_type == CardType.REFERRAL_PASS:
            self.validate_referral_config()
        elif self.card_type == CardType.MULTIPASS:
            self.validate_multipass_config()

    def save(self, *args, **kwargs) -> None:
        """Override save to validate configuration.

        Validation only runs on full saves (user-driven creation/update).
        Internal saves with update_fields (e.g., set_metadata_field) skip
        validation to avoid rejecting partial configurations during editing.
        Throwaway records (e.g. the wallet studio preview card) can pass
        skip_validation=True: they are never published nor enrolled and their
        metadata shape does not follow the program schema.
        """
        from common.models import get_current_user_id

        skip_validation = kwargs.pop("skip_validation", False)
        user_id = get_current_user_id()
        if user_id and not self.created_by:
            self.created_by = user_id
        if user_id:
            self.updated_by = user_id
        if not kwargs.get("update_fields") and not skip_validation:
            self.clean()
        super().save(*args, **kwargs)
