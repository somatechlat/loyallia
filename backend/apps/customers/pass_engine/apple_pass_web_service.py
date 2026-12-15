"""
Loyallia Apple Wallet Pass Web Service

Implements the 4 mandatory Apple PassKit web service endpoints required for
pass registration, unregistration, update checking, and pass re-download.

Apple calls these endpoints automatically when a user adds/removes a pass
from their Wallet, or when the device checks for updates after receiving
an empty APNs push notification.

Reference: https://developer.apple.com/documentation/walletpasses/adding-a-web-service-to-update-passes

Endpoints:
    POST   /v1/devices/{deviceId}/registrations/{passTypeId}/{serial}   Register device
    DELETE /v1/devices/{deviceId}/registrations/{passTypeId}/{serial}   Unregister device
    GET    /v1/devices/{deviceId}/registrations/{passTypeId}            List updated passes
    GET    /v1/passes/{passTypeId}/{serial}                            Download updated .pkpass

Authentication: Apple sends `Authorization: ApplePass <authenticationToken>`
where authenticationToken is the value we set in pass.json.
"""

import hmac
import logging
from datetime import UTC, datetime

from django.conf import settings
from django.http import HttpRequest, HttpResponse, JsonResponse
from ninja import Router

logger = logging.getLogger(__name__)

router = Router(tags=["Apple Wallet Web Service"])


# ---------------------------------------------------------------------------
# AUTH HELPERS
# ---------------------------------------------------------------------------


def _parse_since_tag(raw: str):
    """Parse a `passesUpdatedSince` tag, tolerating URL transport mangling.

    ``request.GET`` decodes ``+`` as a space (form encoding), so a tag we
    emitted as ``2026-09-30T13:00:00+00:00`` can arrive as
    ``2026-09-30T13:00:00 00:00``. A strict parse would fail and make every
    poll look like a cold start. Accept the ``Z`` form we emit, the literal
    ``+HH:MM`` form, and the space-mangled variant.
    """
    if not raw:
        return None
    from django.utils.dateparse import parse_datetime

    candidates = [raw, raw.replace(" ", "+")]
    for candidate in candidates:
        try:
            parsed = parse_datetime(candidate)
        except (ValueError, TypeError):
            parsed = None
        if parsed is not None:
            return parsed
    return None


def _last_updated_tag(newest, request_tag: str) -> str:
    """The ``lastUpdated`` tag for a list-updated response.

    Newest ``last_updated`` among the returned serials first; when that is
    falsy the request's own ``passesUpdatedSince`` is echoed back so the
    device keeps its cursor; failing both, the current time. Always a UTC ISO
    timestamp with a ``Z`` suffix: ``+00:00`` is not URL-safe (a client echoing
    it back unencoded gets ``+`` turned into a space and the tag stops
    parsing).
    """
    if newest:
        return newest.astimezone(UTC).isoformat().replace("+00:00", "Z")
    if request_tag:
        return request_tag
    return datetime.now(UTC).isoformat().replace("+00:00", "Z")


def _apple_token_matches(provided_token: str, customer_pass) -> bool:
    """Accept the stored web-service token and the legacy pass-UUID token.

    Older .pkpass files were issued with
    authenticationToken = str(id).replace("-", ""). Those tokens must keep
    working after we store a random apple_auth_token, otherwise already-added
    wallets can never refresh.
    """
    expected = (customer_pass.pass_data or {}).get("apple_auth_token") or ""
    legacy = str(customer_pass.id).replace("-", "")
    return any(candidate and hmac.compare_digest(provided_token, str(candidate)) for candidate in (expected, legacy))


def _validate_apple_auth(request: HttpRequest, serial_number: str) -> bool:
    """
    Validate the ApplePass authorization header.

    Apple sends: Authorization: ApplePass <authenticationToken>
    Token matches pass_data.apple_auth_token (or the legacy UUID form).
    """
    auth_header = request.META.get("HTTP_AUTHORIZATION", "")
    if not auth_header.startswith("ApplePass "):
        logger.warning("Apple Web Service: Missing or invalid Authorization header")
        return False

    provided_token = auth_header[len("ApplePass ") :].strip()
    from apps.customers.models import CustomerPass

    try:
        customer_pass = CustomerPass.objects.get(id=serial_number)
    except (CustomerPass.DoesNotExist, ValueError):
        logger.warning("Apple Web Service: Unknown pass serial")
        return False

    return _apple_token_matches(provided_token, customer_pass)


def _require_device_registered(device_library_id: str, serial_number: str) -> bool:
    """
    Verify the device is registered for the specific pass.
    """
    from apps.customers.models import ApplePassRegistration

    return ApplePassRegistration.objects.filter(
        device_library_id=device_library_id,
        customer_pass_id=serial_number,
    ).exists()


def _get_customer_pass(pass_type_id: str, serial_number: str):
    """
    Look up a CustomerPass by serial number (UUID) and validate pass type ID.
    Returns the CustomerPass or None.
    """
    from apps.customers.models import CustomerPass

    configured_pass_type = getattr(settings, "APPLE_PASS_TYPE_IDENTIFIER", "")
    if not configured_pass_type:
        logger.warning("Apple Web Service: Pass type identifier is not configured")
        return None
    if pass_type_id != configured_pass_type:
        logger.warning(
            "Apple Web Service: Pass type mismatch: expected %s, got %s",
            configured_pass_type,
            pass_type_id,
        )
        return None

    try:
        return CustomerPass.objects.select_related("card", "card__tenant", "customer").get(id=serial_number)
    except CustomerPass.DoesNotExist:
        logger.warning("Apple Web Service: Pass not found: serial=%s", serial_number)
        return None
    except Exception as exc:
        logger.error("Apple Web Service: Error looking up pass %s: %s", serial_number, exc)
        return None


# ---------------------------------------------------------------------------
# ENDPOINT 1: Register Device
# ---------------------------------------------------------------------------


@router.post(
    "/v1/devices/{device_library_id}/registrations/{pass_type_id}/{serial_number}",
    response={200: None, 201: None, 400: None, 401: None, 404: None, 410: None},
    summary="Register a device to receive push notifications for a pass",
)
def register_device(
    request: HttpRequest,
    device_library_id: str,
    pass_type_id: str,
    serial_number: str,
):
    """
    Called by Apple Wallet when a user adds a pass to their device.
    Stores the pushToken for sending update notifications later.

    Body: {"pushToken": "<hex string>"}
    Returns 201 (new registration) or 200 (already registered).
    """
    if not _validate_apple_auth(request, serial_number):
        return HttpResponse(status=401)

    customer_pass = _get_customer_pass(pass_type_id, serial_number)
    if customer_pass is None:
        return HttpResponse(status=404)

    if not customer_pass.is_active:
        logger.warning(
            "Apple Web Service: Cannot register inactive pass  serial=%s",
            serial_number,
        )
        return HttpResponse(status=410)

    import json

    try:
        body = json.loads(request.body)
    except (json.JSONDecodeError, ValueError):
        logger.warning("Apple Web Service: Invalid JSON body in register request")
        return HttpResponse(status=400)

    push_token = body.get("pushToken", "")
    if not push_token:
        logger.warning("Apple Web Service: Missing pushToken in register request")
        return HttpResponse(status=400)

    from apps.customers.models import ApplePassRegistration

    registration, created = ApplePassRegistration.objects.update_or_create(
        device_library_id=device_library_id,
        customer_pass=customer_pass,
        defaults={"push_token": push_token},
    )

    if created:
        logger.info(
            "Apple Web Service: Device registered  device=%s, pass=%s",
            device_library_id[-8:],
            serial_number,
        )
        return HttpResponse(status=201)
    else:
        logger.debug(
            "Apple Web Service: Device re-registered (token updated)  device=%s",
            device_library_id[-8:],
        )
        return HttpResponse(status=200)


# ---------------------------------------------------------------------------
# ENDPOINT 2: Unregister Device
# ---------------------------------------------------------------------------


@router.delete(
    "/v1/devices/{device_library_id}/registrations/{pass_type_id}/{serial_number}",
    response={200: None, 401: None},
    summary="Unregister a device from receiving push notifications for a pass",
)
def unregister_device(
    request: HttpRequest,
    device_library_id: str,
    pass_type_id: str,
    serial_number: str,
):
    """
    Called by Apple Wallet when a user removes a pass from their device.
    Removes the device registration so we stop sending pushes.
    """
    if not _validate_apple_auth(request, serial_number):
        return HttpResponse(status=401)

    # Verify device is registered for this pass before allowing unregistration
    if not _require_device_registered(device_library_id, serial_number):
        logger.warning(
            "Apple Web Service: Device not registered for pass  device=%s, pass=%s",
            device_library_id[-8:],
            serial_number,
        )
        return HttpResponse(status=401)

    from apps.customers.models import ApplePassRegistration

    deleted_count, _ = ApplePassRegistration.objects.filter(
        device_library_id=device_library_id,
        customer_pass_id=serial_number,
    ).delete()

    if deleted_count > 0:
        logger.info(
            "Apple Web Service: Device unregistered  device=%s, pass=%s",
            device_library_id[-8:],
            serial_number,
        )
    else:
        logger.debug(
            "Apple Web Service: Unregister called but no registration found  device=%s",
            device_library_id[-8:],
        )

    return HttpResponse(status=200)


# ---------------------------------------------------------------------------
# ENDPOINT 3: List Updated Passes for Device
# ---------------------------------------------------------------------------


@router.get(
    "/v1/devices/{device_library_id}/registrations/{pass_type_id}",
    response={200: dict, 204: None, 401: None},
    summary="List serial numbers of passes updated since a given tag",
)
def list_updated_passes(
    request: HttpRequest,
    device_library_id: str,
    pass_type_id: str,
):
    """
    Called by Apple Wallet to check which passes have been updated.
    Query param: ?passesUpdatedSince=<tag> (ISO timestamp)

    Returns: {"serialNumbers": ["uuid1", "uuid2"], "lastUpdated": "<tag>"}

    CONTRACT: the 200 body must carry the tag under the key Apple's PassKit
    Web Service defines — ``lastUpdated``. Any other key name is treated by
    devices as an omitted tag ("Response to 'What changed?' request included 1
    serial numbers but omitted a lastUpdated tag") and the update is skipped,
    freezing every installed pass on the device.

    SEC/CONTRACT: Apple's PassKit Web Service defines exactly three responses
    for this endpoint — 200 with the JSON body above when passes changed,
    204 No Content when nothing changed (including unknown devices and
    unknown pass types), and 401 when the ApplePass token is wrong.
    There is no 404 in that contract: returning one makes iOS stop polling,
    so installed passes silently stop refreshing. Every "nothing to report"
    path below therefore answers 204.
    """
    from apps.customers.models import ApplePassRegistration

    device_regs = ApplePassRegistration.objects.filter(device_library_id=device_library_id).select_related(
        "customer_pass"
    )

    # Validate ApplePass token when the device sends one. Some iOS pollers
    # omit the header on this endpoint; those requests are still gated by
    # device registration below (same behaviour as before this check existed).
    auth_header = request.META.get("HTTP_AUTHORIZATION", "")
    if auth_header.startswith("ApplePass "):
        provided_token = auth_header[len("ApplePass ") :].strip()
        token_ok = any(_apple_token_matches(provided_token, reg.customer_pass) for reg in device_regs)
        if not token_ok:
            logger.warning(
                "Apple Web Service: list_updated invalid token device=%s",
                device_library_id[-8:],
            )
            return HttpResponse(status=401)
    else:
        logger.info(
            "Apple Web Service: list_updated without ApplePass header device=%s",
            device_library_id[-8:],
        )

    if not device_regs.exists():
        logger.info(
            "Apple Web Service: Device not registered  device=%s",
            device_library_id[-8:],
        )
        # CONTRACT: 204, not 404. Unknown device == nothing to update.
        return HttpResponse(status=204)

    configured_pass_type = getattr(settings, "APPLE_PASS_TYPE_IDENTIFIER", "")
    if not configured_pass_type:
        logger.warning("Apple Web Service: APPLE_PASS_TYPE_IDENTIFIER not configured")
        return HttpResponse(status=204)
    if pass_type_id != configured_pass_type:
        # CONTRACT: 204. We simply have no passes of that type for this device.
        return HttpResponse(status=204)

    registrations = ApplePassRegistration.objects.filter(
        device_library_id=device_library_id,
    ).select_related("customer_pass")

    if not registrations.exists():
        return HttpResponse(status=204)

    # Parse the "passesUpdatedSince" query parameter
    updated_since_tag = request.GET.get("passesUpdatedSince", "")

    serial_numbers = []
    latest_update = None

    for reg in registrations:
        cp = reg.customer_pass
        if not cp.is_active:
            continue

        last_updated = cp.last_updated

        # Filter by update timestamp if tag provided
        if updated_since_tag:
            since_dt = _parse_since_tag(updated_since_tag)
            if since_dt and last_updated and last_updated <= since_dt:
                continue

        serial_numbers.append(str(cp.id))

        if latest_update is None or (last_updated and last_updated > latest_update):
            latest_update = last_updated

    if not serial_numbers:
        return HttpResponse(status=204)

    return JsonResponse(
        {
            "serialNumbers": serial_numbers,
            # CONTRACT: Apple reads the tag under the exact key `lastUpdated`;
            # the previous `lastUpdatedTag` key was ignored ("omitted a
            # lastUpdated tag"), so every poll looked like a cold start.
            "lastUpdated": _last_updated_tag(latest_update, updated_since_tag),
        }
    )


# ---------------------------------------------------------------------------
# ENDPOINT 4: Download Updated Pass
# ---------------------------------------------------------------------------


@router.get(
    "/v1/passes/{pass_type_id}/{serial_number}",
    response={200: bytes, 401: None, 404: None, 410: None, 500: None},
    summary="Download the latest version of a pass",
)
def get_updated_pass(
    request: HttpRequest,
    pass_type_id: str,
    serial_number: str,
):
    """
    Called by Apple Wallet to download the latest .pkpass after receiving a push.
    Returns the regenerated .pkpass file with Content-Type: application/vnd.apple.pkpass.
    """
    if not _validate_apple_auth(request, serial_number):
        return HttpResponse(status=401)

    customer_pass = _get_customer_pass(pass_type_id, serial_number)
    if customer_pass is None:
        return HttpResponse(status=404)

    if not customer_pass.is_active:
        logger.info(
            "Apple Web Service: Pass is inactive (410 Gone)  serial=%s",
            serial_number,
        )
        return HttpResponse(status=410)

    from apps.customers.pass_engine.apple_pass import generate_pkpass

    pkpass_bytes = generate_pkpass(customer_pass)
    if pkpass_bytes is None:
        logger.error(
            "Apple Web Service: Failed to generate .pkpass for serial=%s",
            serial_number,
        )
        return HttpResponse(status=500)

    # Mark this pass as having an Apple Wallet version
    if not customer_pass.apple_pass_id:
        customer_pass.apple_pass_id = serial_number
        customer_pass.save(update_fields=["apple_pass_id"])

    response = HttpResponse(
        pkpass_bytes,
        content_type="application/vnd.apple.pkpass",
        status=200,
    )
    response["Content-Disposition"] = f'attachment; filename="pass-{serial_number}.pkpass"'

    # Set Last-Modified header so Apple can use If-Modified-Since
    if customer_pass.last_updated:
        from django.utils.http import http_date

        response["Last-Modified"] = http_date(customer_pass.last_updated.timestamp())

    logger.info(
        "Apple Web Service: Pass downloaded  serial=%s, size=%d bytes",
        serial_number,
        len(pkpass_bytes),
    )
    return response


# ---------------------------------------------------------------------------
# ENDPOINT 5: Log Errors (Apple-required)
# ---------------------------------------------------------------------------


@router.post(
    "/v1/log",
    response={200: None},
    summary="Receive pass sync error logs from Apple Wallet",
)
def apple_log(request: HttpRequest):
    """Apple Wallet posts pass-update failures here.

    Body: {"logs": ["...", "..."]} per the PassKit Web Service reference.
    """
    try:
        import json

        body = json.loads(request.body or b"{}")
    except (ValueError, TypeError):
        body = {}

    logs = []
    if isinstance(body, dict):
        raw = body.get("logs") or []
        if isinstance(raw, list):
            logs = [str(item)[:500] for item in raw[:50]]
    elif isinstance(body, list):
        logs = [str(item)[:500] for item in body[:50]]

    if logs:
        logger.warning("Apple Web Service: device logs: %s", logs)

    return HttpResponse(status=200)
