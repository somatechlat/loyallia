"""
CPN-03 — Post-redemption linked card issuance.

When a coupon configured with a ``linked_card_id`` (see
``Card.validate_linked_card_config``) is redeemed, the configured card is
issued to the redeeming customer: one CustomerPass per (customer, card), an
Enrollment recording the ``coupon_redemption`` method, and a two-sided link
between the issuance and the redemption (``Transaction.transaction_data`` on
the coupon side, ``pass_data.issued_from`` on the issued side). The issued
pass gets its QR generated and the wallet enroll notification follows the
same program opt-in + customer-consent rules as QR self-enrollment.

Platform constraint (honest scope): Apple Wallet and Google Wallet passes
cannot transform into a different pass in place. "Converting" the coupon
therefore means the customer ends up holding the linked card's own pass
(QR + wallet links + notification) while the coupon pass reflects its used
state.

Concurrency and idempotency:
 - every write runs inside the redemption's atomic block, so the redemption
   and the issuance commit together;
 - ``CustomerPass`` has a unique ``(customer, card)`` constraint, so
   ``get_or_create`` is race-safe and one pass exists per customer per card
   no matter how many redemptions or retries;
 - gateway idempotency replays never reach this module.
"""

import logging

from django.db import transaction as db_transaction

logger = logging.getLogger(__name__)

#: ``Enrollment.enrollment_method`` value for issuance via coupon redemption.
ISSUANCE_ENROLLMENT_METHOD = "coupon_redemption"


def issue_linked_card_for_redemption(coupon_card, customer_pass, txn) -> dict | None:
    """Issue the coupon's linked card to the redeeming customer.

    Returns the link record for ``Transaction.transaction_data`` (also
    mirrored into the mutation), or ``None`` when no issuance applies: no
    linked card configured, or the configured card is missing, inactive or
    belongs to another tenant (never breaks the redemption). An
    already-enrolled customer gets no new rows — the link is still recorded
    against their existing pass.

    Must be called inside the redemption's transaction.
    """
    metadata = coupon_card.metadata or {}
    linked_id = metadata.get("linked_card_id")
    if not linked_id:
        return None

    from apps.cards.models import Card
    from apps.customers.models import CustomerPass
    from apps.transactions.models import Enrollment

    linked = Card.objects.filter(pk=linked_id, tenant=coupon_card.tenant, is_active=True).first()
    if linked is None:
        logger.warning(
            "Linked-card issuance skipped: card %s is missing, inactive or not owned by tenant %s (coupon card %s)",
            linked_id,
            coupon_card.tenant_id,
            coupon_card.pk,
        )
        return None

    customer = customer_pass.customer
    issued_pass, created = CustomerPass.objects.get_or_create(
        customer=customer,
        card=linked,
        defaults={"is_active": True},
    )

    if created:
        Enrollment.objects.create(
            tenant=coupon_card.tenant,
            customer=customer,
            card=linked,
            enrollment_method=ISSUANCE_ENROLLMENT_METHOD,
        )

        # Notification consent travels with the customer across the
        # conversion: only the coupon pass's consent may authorize the
        # wallet enroll notification for the issued pass.
        consented = bool(customer_pass.pass_data.get("notification_consent"))
        seed: dict = {
            "issued_from": {
                "coupon_pass_id": str(customer_pass.id),
                "coupon_card_id": str(coupon_card.id),
                "transaction_id": str(txn.id) if txn is not None else None,
            },
        }
        if consented:
            seed["notification_consent"] = True
        issued_pass.update_pass_data(seed)

        db_transaction.on_commit(lambda: _enqueue_qr_generation(issued_pass))
        # Registers its own on_commit for the wallet notify (public_enroll pattern).
        _schedule_wallet_enroll_notification(issued_pass, opted_in=consented)

    return {
        "card_id": str(linked.id),
        "card_name": linked.name,
        "card_type": linked.card_type,
        "pass_id": str(issued_pass.id),
    }


def _enqueue_qr_generation(issued_pass) -> None:
    """Queue scannable QR generation for the issued pass (same as enrollment)."""
    from apps.customers.tasks import generate_qr_for_pass

    try:
        task_fn = generate_qr_for_pass
        task_fn.delay(str(issued_pass.id))
    except Exception as exc:
        logger.warning(
            "Could not queue QR generation task for pass %s: %s",
            str(issued_pass.id),
            exc,
            exc_info=True,
        )


def _schedule_wallet_enroll_notification(issued_pass, *, opted_in: bool) -> None:
    """Schedule the wallet enroll notification, honoring program + customer opt-in.

    ``_schedule_enroll_notification`` registers the actual wallet push on
    commit; call this inside the issuance transaction like ``public_enroll``.
    """
    from apps.customers.services import _schedule_enroll_notification

    try:
        _schedule_enroll_notification(issued_pass, opted_in=opted_in)
    except Exception as exc:
        logger.warning(
            "Could not schedule enroll notification for pass %s: %s",
            str(issued_pass.id),
            exc,
            exc_info=True,
        )
