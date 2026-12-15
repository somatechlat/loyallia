"""
Loyallia Wallet API (Public Endpoints)
Serves Apple Wallet .pkpass files and Google Wallet save URLs.
These endpoints are PUBLIC (no auth)  customers call them after enrollment.

Endpoints:
  GET /api/v1/wallet/apple/{pass_id}/  → Download .pkpass file
  GET /api/v1/wallet/google/{pass_id}/ → JSON with Google Wallet save URL
  GET /api/v1/wallet/status/{pass_id}/ → Check wallet availability
  GET /api/v1/cards/public/{card_id}/  → Public card info for enrollment page
"""

import logging
import os
import time
import uuid

from django.conf import settings
from django.http import HttpResponse
from ninja import Router, Schema
from ninja.errors import HttpError

from apps.cards.rewards import build_rewards_payload
from common.messages import get_message
from common.permissions import jwt_auth
from common.platform_config import get_platform_config

logger = logging.getLogger(__name__)

router = Router(tags=["wallet"])


# SCHEMAS


class PublicCardOut(Schema):
    """Public card info for enrollment page  no sensitive data."""

    id: str
    name: str
    description: str
    card_type: str
    tenant_name: str
    background_color: str
    text_color: str
    logo_url: str
    strip_image_url: str
    metadata: dict


class WalletStatusOut(Schema):
    """Wallet configuration status."""

    pass_id: str
    apple_wallet_available: bool
    google_wallet_available: bool
    apple_url: str
    google_url: str


class GoogleWalletOut(Schema):
    """Google Wallet save URL response."""

    save_url: str


def _wallet_provider_mode(card) -> str:
    """Return the card wallet provider mode from metadata.

    Existing cards default to both providers to preserve current production behavior.
    New cards created by the wizard store either "apple" or "google".
    """
    metadata = card.metadata if isinstance(card.metadata, dict) else {}
    mode = metadata.get("wallet_provider") or metadata.get("wallet_platform") or "both"
    if mode not in {"apple", "google", "both"}:
        return "both"
    return mode


def _validate_pass_is_accessible(customer_pass):
    """Verify the pass belongs to an active customer and an active tenant.

    SEC: Prevents random UUID probing from consuming CPU for .pkpass
    generation or Google JWT signing.
    """
    if not customer_pass.card.tenant.is_active:
        raise HttpError(404, get_message("PASS_NOT_FOUND_INACTIVE"))
    if not customer_pass.customer.is_active:
        raise HttpError(404, get_message("PASS_NOT_FOUND_INACTIVE"))
    if not customer_pass.is_active:
        raise HttpError(404, get_message("PASS_NOT_FOUND_INACTIVE"))


def _wallet_error_code(prefix: str) -> str:
    """Build a traceable error code shared by the API `detail` field and the logs.

    The user-facing message stays generic; the code lets support correlate the
    exact failure with the matching ERROR log entry (which carries the Google
    API response body + HTTP status).
    """
    return f"GGL-WALLET-{prefix}-{uuid.uuid4().hex[:8].upper()}"


# PUBLIC CARD INFO


@router.get(
    "/cards/public/{card_id}/",
    response=PublicCardOut,
    summary="Información pública de tarjeta",
    auth=None,
)
def get_public_card(request, card_id: str):
    """
    Public endpoint  returns card info for the customer enrollment page.
    No authentication required.
    """
    from apps.cards.models import Card

    try:
        card = Card.objects.select_related("tenant").get(
            id=uuid.UUID(card_id),
            is_active=True,
            is_published=True,
        )
    except (Card.DoesNotExist, ValueError):
        raise HttpError(404, get_message("PROGRAM_NOT_FOUND"))

    return PublicCardOut(
        id=str(card.id),
        name=card.name,
        description=card.description,
        card_type=card.card_type,
        tenant_name=card.tenant.name,
        background_color=card.background_color or "#1A1A2E",
        text_color=card.text_color or "#FFFFFF",
        logo_url=card.logo_url or "",
        strip_image_url=card.strip_image_url or "",
        metadata=card.metadata if isinstance(card.metadata, dict) else {},
    )


# APPLE WALLET (PKPASS DOWNLOAD)


@router.get(
    "/wallet/apple/{pass_id}/",
    summary="Descargar pase de Apple Wallet (.pkpass)",
    auth=None,
)
def download_apple_pass(request, pass_id: str):
    """
    Generate and serve a .pkpass file for Apple Wallet.
    Content-Type: application/vnd.apple.pkpass
    The file auto-opens in iOS Wallet app when downloaded on an iPhone.
    """
    from apps.customers.models import CustomerPass
    from apps.customers.pass_engine.apple_pass import (
        generate_pkpass,
        is_apple_wallet_configured,
    )

    try:
        customer_pass = CustomerPass.objects.select_related("customer", "card", "card__tenant").get(
            id=uuid.UUID(pass_id)
        )
    except (CustomerPass.DoesNotExist, ValueError):
        raise HttpError(404, get_message("PASS_NOT_FOUND"))

    _validate_pass_is_accessible(customer_pass)

    if not is_apple_wallet_configured():
        raise HttpError(503, get_message("PASS_APPLE_NOT_CONFIGURED"))

    # Cache the heavily CPU/Network bound .pkpass generation
    from django.core.cache import cache

    cache_key = f"pkpass:{pass_id}:{customer_pass.last_updated.timestamp()}"
    pkpass_bytes = cache.get(cache_key)

    if not pkpass_bytes:
        pkpass_bytes = generate_pkpass(customer_pass)
        if pkpass_bytes is None:
            raise HttpError(500, get_message("PASS_APPLE_GEN_ERROR"))
        # Cache for 24 hours (it will auto-invalidate if last_updated changes)
        cache.set(cache_key, pkpass_bytes, timeout=settings.CACHE_TTL_PKPASS)

    # Mark this pass as having an Apple Wallet version
    if not customer_pass.apple_pass_id:
        customer_pass.apple_pass_id = str(customer_pass.id)
        customer_pass.save(update_fields=["apple_pass_id"])

    import re as _re

    response = HttpResponse(
        pkpass_bytes,
        content_type="application/vnd.apple.pkpass",
    )
    # Sanitize filename to ASCII-only — non-ASCII chars cause Safari on iOS
    # to fail parsing Content-Disposition (RFC 2047 Q-encoding not supported).
    safe_name = _re.sub(r"[^a-zA-Z0-9 _-]", "", customer_pass.card.name).strip() or "Loyallia"
    response["Content-Disposition"] = f'attachment; filename="{safe_name}.pkpass"'
    return response


# GOOGLE WALLET (SAVE URL)


@router.get(
    "/wallet/google/{pass_id}/",
    response={200: GoogleWalletOut, 302: None},
    summary="URL para agregar a Google Wallet",
    auth=None,
)
def get_google_wallet_url(request, pass_id: str, redirect: bool = False):
    """
    Generate a Google Wallet "Save to Google Pay" URL.
    - If redirect=False: Returns JSON with save_url.
    - If redirect=True: Issues a 302 redirect to Google.
    """
    from django.shortcuts import redirect as django_redirect

    from apps.customers.models import CustomerPass
    from apps.customers.pass_engine.google_pass import (
        generate_google_wallet_url,
        is_google_wallet_configured,
    )

    try:
        customer_pass = CustomerPass.objects.select_related("customer", "card", "card__tenant").get(
            id=uuid.UUID(pass_id)
        )
    except (CustomerPass.DoesNotExist, ValueError):
        raise HttpError(404, get_message("PASS_NOT_FOUND"))

    _validate_pass_is_accessible(customer_pass)

    if not is_google_wallet_configured():
        error_code = _wallet_error_code("NOT_CONFIGURED")
        logger.error(
            "Google Wallet save URL %s: wallet is not configured (pass %s)",
            error_code,
            pass_id,
        )
        raise HttpError(
            503,
            {
                "message": get_message("PASS_GOOGLE_NOT_CONFIGURED"),
                "detail": {"error_code": error_code},
            },
        )

    base_url = get_platform_config(
        "public_base_url", getattr(settings, "PUBLIC_BASE_URL", "")
    ) or request.build_absolute_uri("/").rstrip("/")
    save_url = generate_google_wallet_url(customer_pass, base_url=base_url)
    if save_url is None:
        error_code = _wallet_error_code("URL_GEN")
        # The Google-layer detail (API response body + HTTP status, Vault
        # failures, JWT errors) is already logged at ERROR by
        # apps.customers.pass_engine.google_pass; log the traceable code here
        # so the API response and the logs correlate.
        logger.error(
            "Google Wallet save URL %s: generation failed for pass %s (card %s)",
            error_code,
            pass_id,
            customer_pass.card_id,
        )
        raise HttpError(
            500,
            {
                "message": get_message("PASS_GOOGLE_GEN_ERROR"),
                "detail": {"error_code": error_code},
            },
        )

    if redirect:
        return django_redirect(save_url)

    return GoogleWalletOut(save_url=save_url)


# WALLET STATUS (CHECK AVAILABILITY)


@router.get(
    "/wallet/status/{pass_id}/",
    response=WalletStatusOut,
    summary="Estado de disponibilidad de wallet",
    auth=None,
)
def get_wallet_status(request, pass_id: str):
    """
    Check which wallet providers are available for a given pass.
    Used by the enrollment success page to decide which buttons to show.
    """
    from apps.customers.models import CustomerPass
    from apps.customers.pass_engine.apple_pass import is_apple_wallet_configured
    from apps.customers.pass_engine.google_pass import is_google_wallet_configured

    try:
        customer_pass = CustomerPass.objects.select_related("customer", "card", "card__tenant").get(
            id=uuid.UUID(pass_id)
        )
    except (CustomerPass.DoesNotExist, ValueError):
        raise HttpError(404, get_message("PASS_NOT_FOUND"))

    _validate_pass_is_accessible(customer_pass)

    # Public enrollment: always show both wallets if system is configured.
    # Device-specific button filtering happens on the frontend.
    apple_available = is_apple_wallet_configured()
    google_available = is_google_wallet_configured()

    return WalletStatusOut(
        pass_id=str(customer_pass.id),
        apple_wallet_available=apple_available,
        google_wallet_available=google_available,
        apple_url=f"/api/v1/wallet/apple/{pass_id}/" if apple_available else "",
        google_url=f"/api/v1/wallet/google/{pass_id}/" if google_available else "",
    )


class StudioPreviewIn(Schema):
    """Request body for studio preview export."""

    platform: str  # 'apple' or 'google'
    program_id: str | None = None
    studio_state: dict | None = None


class StudioPreviewOut(Schema):
    """Response for studio preview export."""

    download_url: str = ""
    save_url: str = ""
    pass_id: str = ""
    message: str = ""
    error_code: str = ""


class PublicPassOut(Schema):
    """Public pass info for existing members to view/add to wallet."""

    pass_id: str
    program_name: str
    tenant_name: str
    card_type: str
    background_color: str
    text_color: str
    logo_url: str
    strip_image_url: str
    qr_code: str
    member_name: str
    wallet_urls: dict
    # Rewards display block (CBK-02/03/04): merchant config + accumulated
    # spend. Empty when the program has no rewards configured. Rendering and
    # progress maths stay on the client — see apps/cards/rewards.py.
    rewards: dict = {}


@router.get(
    "/pass/public/{pass_id}/",
    response=PublicPassOut,
    summary="Información pública del pase",
    auth=None,
)
def get_public_pass(request, pass_id: str):
    """
    Public endpoint for existing members to retrieve their pass info.
    Used to re-display QR code and add to wallet after enrollment.
    No authentication required  pass_id is a UUID.
    """
    from apps.customers.models import CustomerPass
    from apps.customers.pass_engine.apple_pass import is_apple_wallet_configured
    from apps.customers.pass_engine.google_pass import is_google_wallet_configured

    try:
        customer_pass = CustomerPass.objects.select_related("customer", "card", "card__tenant").get(
            id=uuid.UUID(pass_id)
        )
    except (CustomerPass.DoesNotExist, ValueError):
        raise HttpError(404, get_message("PASS_NOT_FOUND"))

    _validate_pass_is_accessible(customer_pass)

    card = customer_pass.card
    customer = customer_pass.customer

    # Public enrollment: always show both wallets if system is configured.
    # Device-specific button filtering happens on the frontend.
    apple_available = is_apple_wallet_configured()
    google_available = is_google_wallet_configured()

    return PublicPassOut(
        pass_id=str(customer_pass.id),
        program_name=card.name,
        tenant_name=card.tenant.name,
        card_type=card.card_type,
        background_color=card.background_color or "#1A1A2E",
        text_color=card.text_color or "#FFFFFF",
        logo_url=card.logo_url or "",
        strip_image_url=card.strip_image_url or "",
        qr_code=customer_pass.qr_code,
        member_name=f"{customer.first_name} {customer.last_name}".strip(),
        # Tier progress is measured against the customer's accumulated spend
        # at the business (Customer.total_spent), which every redemption keeps
        # up to date. Per-program spend tracking belongs to the accrual epic.
        rewards=build_rewards_payload(card.metadata, accumulated_spend=customer.total_spent),
        wallet_urls={
            "apple": f"/api/v1/wallet/apple/{pass_id}/" if apple_available else "",
            "google": f"/api/v1/wallet/google/{pass_id}/" if google_available else "",
            "status": f"/api/v1/wallet/status/{pass_id}/",
        },
    )


# STUDIO PREVIEW EXPORT

_PREVIEW_ULID_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"  # Crockford base32


def _preview_ulid() -> str:
    """Return a ULID: 48-bit millisecond timestamp + 80 random bits, Crockford base32.

    Temporary preview rows are named ``Preview-{ulid}`` so they are unique,
    self-identifying throwaways that can never collide with a real program
    name (e.g. a program literally named "Preview").
    """
    value = (int(time.time() * 1000) << 80) | int.from_bytes(os.urandom(10), "big")
    return "".join(_PREVIEW_ULID_ALPHABET[(value >> shift) & 0x1F] for shift in range(125, -5, -5))


@router.post(
    "/wallet/preview/",
    response=StudioPreviewOut,
    summary="Generar pase de preview desde Studio",
    auth=jwt_auth,
)
def studio_preview_export(request, payload: StudioPreviewIn):
    """
    Generate a preview wallet pass from the Wallet Studio design state.

    - If `program_id` is provided: uses the existing program card.
    - If `studio_state` is provided: creates a temporary preview card
      named `Preview-{ulid}` (deleted after generation).

    The temporary card and the temporary pass created for the render are
    deleted after generation (or on any failure). The shared per-user preview
    customer is retained: deleting it would cascade the passes other previews
    created on it.

    Returns a download URL for Apple (.pkpass) or a save URL for Google.
    """
    from apps.cards.models import Card
    from apps.customers.models import Customer, CustomerPass
    from apps.customers.pass_engine.apple_pass import (
        generate_pkpass,
        is_apple_wallet_configured,
    )
    from apps.customers.pass_engine.google_pass import (
        generate_google_wallet_url,
        is_google_wallet_configured,
    )

    user = request.user
    tenant = getattr(request, "tenant", None) or getattr(user, "tenant", None)
    if not tenant:
        raise HttpError(403, get_message("AUTH_PERMISSION_DENIED"))

    platform = payload.platform.lower()
    if platform not in ("apple", "google"):
        raise HttpError(
            400,
            get_message("VALIDATION_ERROR", detail="platform must be 'apple' or 'google'"),
        )

    card = None
    temp_card = None
    temp_pass = None

    # Temporary preview rows are created and destroyed inside one try/finally
    # so a failure anywhere between creation and generation cannot leak them.
    # Only rows created by this request are deleted: the preview Customer is
    # shared per user (other previews hold passes on it) and real program rows
    # are never touched.
    try:
        if payload.studio_state:
            # Create a temporary preview card from live studio state.
            # Takes precedence over program_id so unsaved canvas edits export.
            # studio_state is the full metadata object { wallet_studio: {...}, wallet_provider: ... }
            metadata = payload.studio_state
            studio = metadata.get("wallet_studio") or metadata
            colors = studio.get("colors") or {}
            images = studio.get("images") or {}
            card_type = studio.get("cardType") or "stamp"
            # Temp preview card: only a vehicle for pass rendering, deleted
            # right after generation (see the finally block below). The studio
            # state nests its type config under wallet_studio and may be
            # mid-edit, so per-type business validation (Card.clean) must not
            # reject it. The unique `Preview-{ulid}` name marks the row as a
            # throwaway and can never collide with a real program name (e.g. a
            # program literally called "Preview").
            card = Card(
                tenant=tenant,
                card_type=card_type,
                name=f"Preview-{_preview_ulid()}",
                description=studio.get("description") or "",
                background_color=colors.get("background") or "#1A1A2E",
                text_color=colors.get("foreground") or "#FFFFFF",
                logo_url=images.get("logo", {}).get("url") or "",
                strip_image_url=images.get("strip", {}).get("url") or images.get("heroImage", {}).get("url") or "",
                icon_url=images.get("icon", {}).get("url") or "",
                barcode_type=studio.get("barcode", {}).get("format") or "qr_code",
                metadata=(metadata if isinstance(metadata, dict) else {"wallet_studio": studio}),
                is_active=True,
                is_published=False,
            )
            card.save(skip_validation=True)
            temp_card = card
        elif payload.program_id:
            try:
                card = Card.objects.get(id=uuid.UUID(payload.program_id), tenant=tenant, is_active=True)
            except (Card.DoesNotExist, ValueError):
                raise HttpError(404, get_message("PROGRAM_NOT_FOUND"))
        else:
            raise HttpError(
                400,
                get_message("VALIDATION_ERROR", detail="Provide program_id or studio_state"),
            )

        # Preview customer for this user/tenant, shared across previews. It is
        # kept after generation: deleting it would cascade the passes other
        # previews created on it.
        preview_email = f"preview+{user.id}@{tenant.slug or 'loyallia.local'}"
        customer, _ = Customer.objects.get_or_create(
            tenant=tenant,
            email=preview_email,
            defaults={
                "first_name": user.first_name or "Preview",
                "last_name": user.last_name or "User",
                "phone": "",
                "is_active": True,
            },
        )

        # Preview pass for the render. Created inside the try so a failure
        # after creation cannot leak it.
        pass_obj, created = CustomerPass.objects.get_or_create(
            customer=customer,
            card=card,
            defaults={
                "tenant": tenant,
                "qr_code": f"PREVIEW-{_preview_ulid()}",
                "is_active": True,
            },
        )
        if created:
            # Only rows created by this request are cleaned up below; a
            # pre-existing pass (e.g. a real enrollment) is never deleted.
            temp_pass = pass_obj
            # Design-time sample semantics (frozen-hero fix): a preview export
            # renders the design's SAMPLE value (cardTypeConfig.stampsAtIssue)
            # through the same live-count binding used for issued passes — the
            # temp pass is seeded with the sample so the exported hero reads
            # exactly like the preview canvas. A pre-existing pass keeps its
            # own live count.
            design = studio if payload.studio_state else ((card.metadata or {}).get("wallet_studio") or {})
            sample_cfg = design.get("cardTypeConfig") or {}
            try:
                sample_stamps = int(sample_cfg.get("stampsAtIssue") or 0)
            except (TypeError, ValueError):
                sample_stamps = 0
            if sample_stamps > 0:
                pass_obj.stamp_count = sample_stamps
                pass_obj.save(update_fields=["stamp_count"])

        result = StudioPreviewOut(pass_id=str(pass_obj.id))

        if platform == "apple":
            if not is_apple_wallet_configured():
                result.message = get_message("PASS_APPLE_NOT_CONFIGURED")
                return result
            pkpass_bytes = generate_pkpass(pass_obj)
            if pkpass_bytes is None:
                result.message = get_message("PASS_APPLE_GEN_ERROR")
                return result
            # Store in cache for 5 minutes so the download endpoint can retrieve it
            from django.core.cache import cache

            cache_key = f"studio_preview:apple:{pass_obj.id}"
            cache.set(cache_key, pkpass_bytes, timeout=settings.CACHE_TTL_PKPASS_ERROR)
            result.download_url = f"/api/v1/wallet/preview/download/apple/{pass_obj.id}/"
            result.message = get_message("ENROLLMENT_PASS_READY")
        else:
            if not is_google_wallet_configured():
                result.message = get_message("PASS_GOOGLE_NOT_CONFIGURED")
                return result
            base_url = get_platform_config(
                "public_base_url", getattr(settings, "PUBLIC_BASE_URL", "")
            ) or request.build_absolute_uri("/").rstrip("/")
            save_url = generate_google_wallet_url(pass_obj, base_url=base_url)
            if save_url is None:
                result.error_code = _wallet_error_code("URL_GEN")
                logger.error(
                    "Google Wallet save URL %s: studio preview generation failed for pass %s",
                    result.error_code,
                    pass_obj.id,
                )
                result.message = get_message("PASS_GOOGLE_GEN_ERROR")
                return result
            result.save_url = save_url
            result.message = get_message("ENROLLMENT_PASS_READY")
    finally:
        # Delete only the rows this request created — never the shared
        # preview Customer (its deletion cascades other previews' passes) and
        # never real program rows.
        from contextlib import suppress

        if temp_pass is not None:
            with suppress(Exception):
                temp_pass.delete()
        if temp_card is not None:
            with suppress(Exception):
                temp_card.delete()

    return result


@router.get(
    "/wallet/preview/download/apple/{pass_id}/",
    summary="Descargar pase de preview de Apple Wallet",
    auth=None,
)
def studio_preview_download_apple(request, pass_id: str):
    """Download a cached Apple preview .pkpass file."""
    from django.core.cache import cache

    cache_key = f"studio_preview:apple:{pass_id}"
    pkpass_bytes = cache.get(cache_key)
    if not pkpass_bytes:
        raise HttpError(404, get_message("PASS_NOT_FOUND"))

    response = HttpResponse(pkpass_bytes, content_type="application/vnd.apple.pkpass")
    response["Content-Disposition"] = 'attachment; filename="preview.pkpass"'
    return response
