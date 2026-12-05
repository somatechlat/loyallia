"""Loyallia Cards Service Layer.

Extracted business logic from cards API views.
"""

import logging
import uuid

from django.db import transaction
from django.db.models import Count, Q

from apps.cards.models import Card
from apps.customers.models import CustomerPass
from apps.transactions.models import Enrollment

logger = logging.getLogger(__name__)


def list_programs(tenant):
    """Return lightweight program rows + enrollment counts.

    Does NOT load metadata/locations JSONB (wallet_studio can be large).
    """
    cards = list(
        Card.objects.filter(tenant=tenant)
        .only(
            "id",
            "name",
            "description",
            "card_type",
            "logo_url",
            "background_color",
            "text_color",
            "is_active",
            "is_published",
        )
        .annotate(_enrollments_count=Count("passes", distinct=True))
        .order_by("-created_at")
    )
    return [(card, getattr(card, "_enrollments_count", 0)) for card in cards]


def create_program(tenant, data: dict) -> Card:
    """Create a new loyalty program."""
    if Card.objects.filter(tenant=tenant, name=data["name"]).exists():
        raise ValueError("PROGRAM_DUPLICATE_NAME")

    metadata = data.get("metadata", {})

    stamps_required = data.get("stamps_required")
    if stamps_required is not None:
        metadata["stamps_required"] = stamps_required

    reward_description = data.get("reward_description")
    if reward_description is not None:
        metadata["reward_description"] = reward_description

    provider = data.get("provider")
    if provider is not None:
        metadata["provider"] = provider

    card = Card.objects.create(
        tenant=tenant,
        card_type=data["card_type"],
        barcode_type=data.get("barcode_type", "qr_code"),
        name=data["name"],
        description=data.get("description", ""),
        internal_name=data.get("internal_name", "") or "",
        logo_url=data.get("logo_url", ""),
        background_color=data.get("background_color", "#1a1a2e"),
        text_color=data.get("text_color", "#ffffff"),
        strip_image_url=data.get("strip_image_url", ""),
        icon_url=data.get("icon_url", ""),
        stamps_required=stamps_required,
        metadata=metadata,
        locations=data.get("locations", []),
    )

    # Sync Google Wallet class so customers can add passes to Google Wallet
    try:
        from apps.customers.tasks import update_loyalty_class_async

        update_loyalty_class_async.delay(str(card.id))
    except Exception as e:
        logger.error("Failed to enqueue Google Wallet class creation for Card %s: %s", card.id, e)

    return card


def update_program(card: Card, data: dict, tenant) -> Card:
    """Update card fields and sync to Google Wallet if needed."""
    update_fields = []

    if data.get("name") is not None:
        if Card.objects.filter(tenant=tenant, name=data["name"]).exclude(id=card.id).exists():
            raise ValueError("PROGRAM_DUPLICATE_NAME")
        card.name = data["name"]
        update_fields.append("name")

    if data.get("description") is not None:
        card.description = data["description"]
        update_fields.append("description")

    if data.get("internal_name") is not None:
        card.internal_name = data["internal_name"]
        update_fields.append("internal_name")

    if data.get("logo_url") is not None:
        card.logo_url = data["logo_url"]
        update_fields.append("logo_url")

    if data.get("background_color") is not None:
        card.background_color = data["background_color"]
        update_fields.append("background_color")

    if data.get("text_color") is not None:
        card.text_color = data["text_color"]
        update_fields.append("text_color")

    if data.get("strip_image_url") is not None:
        card.strip_image_url = data["strip_image_url"]
        update_fields.append("strip_image_url")

    if data.get("icon_url") is not None:
        card.icon_url = data["icon_url"]
        update_fields.append("icon_url")

    if data.get("metadata") is not None:
        card.metadata = data["metadata"]
        update_fields.append("metadata")

    if data.get("locations") is not None:
        card.locations = data["locations"]
        update_fields.append("locations")

    if data.get("barcode_type") is not None:
        card.barcode_type = data["barcode_type"]
        update_fields.append("barcode_type")

    if data.get("is_active") is not None:
        card.is_active = data["is_active"]
        update_fields.append("is_active")

    if data.get("is_published") is not None:
        card.is_published = data["is_published"]
        update_fields.append("is_published")

    if data.get("stamps_required") is not None:
        card.stamps_required = data["stamps_required"]
        update_fields.append("stamps_required")
        if card.metadata is None:
            card.metadata = {}
        card.metadata["stamps_required"] = data["stamps_required"]

    if data.get("reward_description") is not None:
        if card.metadata is None:
            card.metadata = {}
        card.metadata["reward_description"] = data["reward_description"]
        if "metadata" not in update_fields:
            update_fields.append("metadata")

    if data.get("provider") is not None:
        if card.metadata is None:
            card.metadata = {}
        card.metadata["provider"] = data["provider"]
        if "metadata" not in update_fields:
            update_fields.append("metadata")

    if update_fields:
        try:
            from apps.customers.tasks import (
                redistribute_card_design,
                update_loyalty_class_async,
            )
        except Exception as e:
            logger.error(
                "Failed to enqueue Google Wallet sync for Card %s on update: %s",
                card.id,
                e,
            )
            update_loyalty_class_async = None
            redistribute_card_design = None

        try:
            # Saves with update_fields bypass Card.save() type-config
            # validation (audit MEDIUM-8): run the same clean() before writing
            # so an update can never persist an invalid card configuration.
            card.clean()
            with transaction.atomic():
                card.save(update_fields=update_fields + ["updated_at"])
                if update_loyalty_class_async is not None:
                    transaction.on_commit(lambda: update_loyalty_class_async.delay(str(card.id)))  # type: ignore[reportCallIssue]
                # Design edits must reach installed passes, not only the class.
                if redistribute_card_design is not None:
                    transaction.on_commit(lambda: redistribute_card_design.delay(str(card.id)))
        except ValueError as exc:
            raise ValueError(f"VALIDATION_ERROR:{exc}")

    return card


def _enqueue_design_redistribution(card: Card) -> None:
    """Enqueue per-pass wallet updates after a program lifecycle change."""
    try:
        from apps.customers.tasks import redistribute_card_design

        transaction.on_commit(lambda: redistribute_card_design.delay(str(card.id)))
    except Exception as e:
        logger.error("Failed to enqueue design redistribution for Card %s: %s", card.id, e)


def publish_program(card: Card) -> Card:
    """Publish a loyalty program so it becomes visible for enrollments."""
    card.is_published = True
    card.is_active = True
    card.save(update_fields=["is_published", "is_active", "updated_at"])
    _enqueue_design_redistribution(card)
    return card


def suspend_program(card: Card) -> Card:
    """Toggle the active status of a loyalty program."""
    card.is_active = not card.is_active
    card.save(update_fields=["is_active", "updated_at"])
    _enqueue_design_redistribution(card)
    return card


def delete_program(card: Card) -> dict:
    """Delete a loyalty program and all associated passes.

    Also enqueues Google Wallet class cleanup so orphaned classes/objects
    do not remain after a program is permanently removed.
    """
    pass_count = CustomerPass.objects.filter(card=card).count()
    active_pass_count = CustomerPass.objects.filter(card=card, is_active=True).count()
    google_ids = list(
        CustomerPass.objects.filter(card=card).exclude(google_pass_id="").values_list("google_pass_id", flat=True)
    )
    card_id = str(card.id)

    with transaction.atomic():
        CustomerPass.objects.filter(card=card).delete()
        card.delete()

    try:
        from django.conf import settings as django_settings

        from apps.customers.pass_engine.google_pass import (
            delete_wallet_class,
            delete_wallet_object,
        )

        # Best-effort remote cleanup; never block the DB delete.
        transaction.on_commit(
            lambda: _cleanup_google_wallet_after_program_delete(
                card_id, google_ids, delete_wallet_class, delete_wallet_object
            )
        )
        _ = django_settings  # keep import used if lambda path changes
    except Exception:
        logger.warning("Google wallet cleanup enqueue skipped for card %s", card_id)

    return {
        "deleted_passes": pass_count,
        "active_passes": active_pass_count,
    }


def _cleanup_google_wallet_after_program_delete(
    card_id: str,
    google_ids: list[str],
    delete_wallet_class_fn,
    delete_wallet_object_fn,
) -> None:
    """Remote cleanup after program hard-delete (class + remaining objects)."""
    # Objects must be deleted while the card row may already be gone —
    # delete_wallet_object only needs the google id.
    for gid in google_ids:
        try:
            delete_wallet_object_fn(str(gid))
        except Exception as exc:
            logger.warning("delete_wallet_object failed for %s: %s", gid, exc)
    try:
        # Recreate a minimal stub card-like object for class delete helper.
        class _Stub:
            id = card_id
            card_type = "stamp"

        delete_wallet_class_fn(_Stub())
    except Exception as exc:
        logger.warning("delete_wallet_class failed for %s: %s", card_id, exc)


def program_member_count(card: Card) -> dict:
    """Return total and active member counts for a program.

    `total` / `active_count` match the campaign AudienceSelector contract
    (frontend previously read `total` while this returned only `count`,
    so every program displayed as 0 enrolled).
    """
    qs = CustomerPass.objects.filter(card=card)
    total = qs.count()
    active = qs.filter(is_active=True).count()
    apple = qs.filter(is_active=True).exclude(apple_pass_id="").count()
    google = qs.filter(is_active=True).exclude(google_pass_id="").count()
    return {
        "count": total,
        "total": total,
        "active_count": active,
        "apple_wallet": apple,
        "google_wallet": google,
    }


def program_members(card: Card, search: str | None, limit: int, offset: int) -> dict:
    """Return paginated members of a program."""
    qs = CustomerPass.objects.filter(card=card).select_related("customer")

    if search:
        qs = qs.filter(
            Q(customer__first_name__icontains=search)
            | Q(customer__last_name__icontains=search)
            | Q(customer__email__icontains=search)
            | Q(customer__phone__icontains=search)
        )

    total = qs.count()
    passes = qs[offset : offset + limit]

    items = []
    for cp in passes:
        c = cp.customer
        items.append(
            {
                "id": str(c.id),
                "first_name": c.first_name,
                "last_name": c.last_name,
                "email": c.email,
                "phone": c.phone,
                "total_visits": c.total_visits,
                "total_spent": str(c.total_spent),
                "last_visit": c.last_visit.isoformat() if c.last_visit else None,
                "is_active": c.is_active,
                "enrolled_at": cp.enrolled_at.isoformat() if cp.enrolled_at else "",
                "pass_state": {
                    "stamp_count": cp.stamp_count_val,
                    "cashback_balance": str(cp.cashback_balance_val),
                    "coupon_used": cp.coupon_redemption_count > 0,
                    "gift_balance": str(cp.gift_balance_val),
                    "multipass_remaining": cp.multipass_remaining_val,
                },
            }
        )

    return {"items": items, "total": total}


def program_transactions(card: Card, limit: int, offset: int) -> dict:
    """Return paginated transactions for a program."""
    from apps.transactions.models import Transaction

    qs = Transaction.objects.filter(customer_pass__card=card).select_related("customer_pass__customer")
    total = qs.count()
    transactions = qs.order_by("-created_at")[offset : offset + limit]

    items = []
    for t in transactions:
        c = t.customer_pass.customer if t.customer_pass else None
        items.append(
            {
                "id": str(t.id),
                "customer_name": f"{c.first_name} {c.last_name}".strip() if c else "—",
                "amount": str(t.amount),
                "type": t.transaction_type,
                "created_at": t.created_at.isoformat() if t.created_at else "",
            }
        )

    return {"items": items, "total": total}


def program_stats(card: Card) -> dict:
    """Return program statistics."""
    from apps.transactions.models import Transaction

    enrollment_count = Enrollment.objects.filter(card=card).count()
    active_passes = CustomerPass.objects.filter(card=card, is_active=True).count()
    transaction_count = Transaction.objects.filter(customer_pass__card=card).count()

    return {
        "program_id": str(card.id),
        "program_name": card.name,
        "enrollments": enrollment_count,
        "active_passes": active_passes,
        "transactions": transaction_count,
        "card_type": card.card_type,
        "is_active": card.is_active,
    }


def public_program(slug: str) -> dict:
    """Public program info for the enrollment page."""
    try:
        card_uuid = uuid.UUID(slug)
    except ValueError:
        raise ValueError("PROGRAM_NOT_FOUND")

    try:
        card = Card.objects.select_related("tenant").get(
            id=card_uuid,
            is_active=True,
            is_published=True,
        )
    except Card.DoesNotExist:
        raise ValueError("PROGRAM_NOT_FOUND")

    tenant = card.tenant

    return {
        "program_id": str(card.id),
        "name": card.name,
        "description": card.description,
        "card_type": card.card_type,
        "logo_url": card.logo_url,
        "background_color": card.background_color,
        "text_color": card.text_color,
        "strip_image_url": card.strip_image_url,
        "metadata": card.metadata,
        "tenant": {
            "name": tenant.name,
            "logo_url": tenant.logo_url,
            "primary_color": tenant.primary_color,
            "secondary_color": tenant.secondary_color,
        },
    }
