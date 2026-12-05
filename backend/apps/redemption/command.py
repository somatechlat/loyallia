"""
Loyallia Redemption Engine — Command Pattern
Immutable dataclass encapsulating redemption intent.
"""

from dataclasses import dataclass, field
from datetime import datetime
from decimal import Decimal
from typing import Literal

from django.utils import timezone

# Sanity bounds for redemption numeric inputs. The scanner API accepts
# untrusted JSON numbers; without bounds a single request could poison the
# F() aggregate updates (total_spent) or pin CPU in per-unit loops. These are
# safety rails, not product limits.
MAX_TRANSACTION_AMOUNT = Decimal("10000000")  # 10 million
MAX_TRANSACTION_QUANTITY = 10_000


def validate_redemption_inputs(amount: Decimal, quantity: int) -> None:
    """Reject non-finite/negative amounts and out-of-range quantities.

    Raises ``ValueError``. Applied at both the command and context layers so
    internal callers (e.g. the pass transaction service) cannot bypass the
    API-level bounds either.
    """
    try:
        value = amount if isinstance(amount, Decimal) else Decimal(str(amount))
    except (ValueError, ArithmeticError):
        raise ValueError(f"amount must be a finite value between 0 and {MAX_TRANSACTION_AMOUNT}") from None
    if not value.is_finite() or value < 0 or value > MAX_TRANSACTION_AMOUNT:
        raise ValueError(f"amount must be a finite value between 0 and {MAX_TRANSACTION_AMOUNT}")
    if not isinstance(quantity, int) or isinstance(quantity, bool) or not 1 <= quantity <= MAX_TRANSACTION_QUANTITY:
        raise ValueError(f"quantity must be an integer between 1 and {MAX_TRANSACTION_QUANTITY}")


@dataclass(frozen=True)
class RedemptionCommand:
    """Immutable command representing a redemption request.

    The frozen=True ensures the command cannot be mutated after creation,
    making idempotency key generation deterministic.
    """

    tenant_id: str
    qr_code: str
    intent: Literal["earn", "redeem", "auto"] = "auto"
    amount: Decimal = Decimal("0")
    quantity: int = 1
    staff_id: str | None = None
    location_id: str | None = None
    notes: str = ""
    idempotency_key: str = ""
    is_remote: bool = False
    scanned_at: datetime = field(default_factory=timezone.now)

    def __post_init__(self) -> None:
        """Validate numeric inputs at construction time."""
        validate_redemption_inputs(self.amount, self.quantity)

    def generate_idempotency_key(self) -> str:
        """Generate a unique key when the caller did not provide one.

        Empty key MUST NOT mean "dedupe identical scans for 24h". Two
        legitimate identical operations (same staff, same amount) are two
        transactions. Only an explicit client key is a replay key.
        """
        import uuid

        return f"auto-{uuid.uuid4().hex}"

    def resolved_key(self) -> str:
        """Return the explicit key, else a one-shot unique key (no silent dedupe)."""
        return self.idempotency_key or self.generate_idempotency_key()
