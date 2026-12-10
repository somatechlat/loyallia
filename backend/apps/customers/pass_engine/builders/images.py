"""
Image helpers for Google Wallet pass builders.

Build-time image effects (spec docs/08-references/wallet-platform-surfaces-and-image-effects.md §2):
class images (hero, wideLogo, imageModulesData) are treated with the shared
Pillow pipeline before Google sees them. Google consumes public URLs, so the
treated bytes are published as derived, content-addressed objects under
``uploads/{tenant}/image-effects/`` — stored originals are never modified and
repeated class builds are idempotent. On any fetch, treatment or upload failure
the payload falls back to the original URL: image effects can never break a
class build.
"""

import hashlib
import io
import json
import logging

from django.conf import settings
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage

from apps.customers.pass_engine.apple_image_utils import prepare_role_image
from apps.customers.pass_engine.image_effects import parse_hex_colour

from .base import (
    _get_v2_image_crop,
    _get_v2_image_url,
    _get_wallet_studio,
    _resolve_url,
)

logger = logging.getLogger(__name__)

#: Largest user upload accepted for build-time treatment (mirrors upload limits).
_MAX_SOURCE_BYTES = 5 * 1024 * 1024

#: HTTP budget when a source image lives outside our own object storage.
_FETCH_TIMEOUT_SECONDS = 10.0

#: Face colour fallback when the card carries no parseable hex colour.
_DEFAULT_FACE_COLOR = "#1A1A2E"


def _build_class_images(card, payload: dict, base_url: str = "") -> None:
    """Add heroImage, wideLogo, and imageModulesData to a class payload if available.

    Each image is treated for its role (hero fade, logo glass plate, rounded
    thumbnail) and the payload references the derived object; the original URL
    is used whenever the treatment could not be produced.
    """
    wallet_studio = _get_wallet_studio(card)
    v2_images = wallet_studio.get("images") or {}
    v2_colors = wallet_studio.get("colors") or {}
    google_cfg = wallet_studio.get("google") or {}
    face_color = (
        google_cfg.get("hexBackgroundColor") or v2_colors.get("background") or card.background_color or _DEFAULT_FACE_COLOR
    )

    hero_crop = _get_v2_image_crop(v2_images, "strip") or _get_v2_image_crop(v2_images, "strip2x")
    hero_url = _treated_class_url(
        card,
        "hero",
        _get_v2_image_url(v2_images, "strip") or _get_v2_image_url(v2_images, "strip2x") or card.strip_image_url,
        face_color,
        base_url,
        crop=hero_crop,
    )
    if hero_url:
        payload["heroImage"] = {
            "sourceUri": {"uri": hero_url},
            "contentDescription": {
                "defaultValue": {"language": "es", "value": f"Banner de {card.name}"},
            },
        }

    wide_logo_crop = _get_v2_image_crop(v2_images, "logo") or _get_v2_image_crop(v2_images, "logo2x")
    wide_logo_url = _treated_class_url(
        card,
        "logo",
        _get_v2_image_url(v2_images, "logo") or _get_v2_image_url(v2_images, "logo2x") or card.logo_url,
        face_color,
        base_url,
        crop=wide_logo_crop,
    )
    if wide_logo_url:
        payload["wideLogo"] = {
            "sourceUri": {"uri": wide_logo_url},
            "contentDescription": {
                "defaultValue": {"language": "es", "value": card.name},
            },
        }

    image_module_crop = (
        _get_v2_image_crop(v2_images, "thumbnail")
        or _get_v2_image_crop(v2_images, "thumbnail2x")
        or _get_v2_image_crop(v2_images, "icon")
    )
    image_module_url = _treated_class_url(
        card,
        "thumbnail",
        _get_v2_image_url(v2_images, "thumbnail")
        or _get_v2_image_url(v2_images, "thumbnail2x")
        or _get_v2_image_url(v2_images, "icon")
        or card.icon_url,
        face_color,
        base_url,
        crop=image_module_crop,
    )
    if image_module_url:
        payload["imageModulesData"] = [
            {
                "mainImage": {
                    "sourceUri": {"uri": image_module_url},
                    "contentDescription": {
                        "defaultValue": {
                            "language": "es",
                            "value": "Imagen de recompensa",
                        }
                    },
                },
                "id": "reward_image",
            }
        ]


def _treated_class_url(card, role: str, source_url: str, face_color: str, base_url: str = "", *, crop: dict | None = None) -> str:
    """
    Resolve the public URL for a treated class image, falling back to the original.

    Args:
        card: Loyalty card the image belongs to (scopes the derived object path).
        role: Image-effects role (``"hero"``, ``"logo"`` or ``"thumbnail"``).
        source_url: Original image URL as stored (relative ``/assets/...`` or absolute).
        face_color: Card face colour used by the treatment.
        base_url: Public base URL used to absolutise relative URLs for Google.

    Returns:
        Absolute URL of the derived treated object when it could be produced,
        otherwise the resolved original URL (possibly empty).
    """
    treated_url = _publish_treated_image(card, role, source_url, face_color, crop=crop)
    return _resolve_url(treated_url or source_url, base_url)


def _publish_treated_image(card, role: str, source_url: str, face_color: str, *, crop: dict | None = None) -> str:
    """
    Treat a user upload for its role and publish the derived PNG to storage.

    The derived object is content-addressed (SHA-256 of the source bytes and
    treatment parameters) under ``uploads/{tenant}/image-effects/`` so repeated
    builds reuse the same object and originals stay untouched.

    Returns:
        Public URL of the derived object (same scheme as the upload API), or
        ``""`` when the source cannot be fetched, treated or stored.
    """
    raw = _fetch_image_bytes(source_url)
    if raw is None:
        return ""

    face = face_color if parse_hex_colour(face_color) else _DEFAULT_FACE_COLOR
    treated = prepare_role_image(raw, role, face, crop=crop)
    if treated is None:
        return ""
    try:
        buf = io.BytesIO()
        treated.save(buf, format="PNG")
        # Content address covers the treatment inputs (crop included) so two
        # crops of the same upload can never collide on one derived object.
        cache_key = f"|{role}|{face}"
        if crop:
            cache_key += "|" + json.dumps(crop, sort_keys=True, separators=(",", ":"))
        digest = hashlib.sha256(raw + cache_key.encode()).hexdigest()[:32]
        tenant_dirname = str(card.tenant_id) if getattr(card, "tenant_id", None) else "platform"
        object_path = f"uploads/{tenant_dirname}/image-effects/{role}-{digest}.png"
        if not default_storage.exists(object_path):
            default_storage.save(object_path, ContentFile(buf.getvalue(), name=f"{role}-{digest}.png"))

        from common.platform_config import get_platform_config

        public_base = get_platform_config("public_base_url", getattr(settings, "PUBLIC_BASE_URL", "")).rstrip("/")
        return f"{public_base}/assets/{object_path}" if public_base else f"/assets/{object_path}"
    except Exception as exc:
        logger.warning("Failed to publish treated %s image for card %s: %s", role, getattr(card, "id", None), exc)
        return ""


def _fetch_image_bytes(url: str) -> bytes | None:
    """
    Fetch raw image bytes for build-time treatment (never raises).

    Relative ``/assets/...`` paths and URLs pointing into our own asset bucket
    are read straight from object storage; other HTTP(S) URLs are fetched
    externally with SSRF validation and a size cap.
    """
    if not url:
        return None
    try:
        if url.startswith("/"):
            key = url[len("/assets/") :] if url.startswith("/assets/") else url.lstrip("/")
            return _read_storage(key)
        if url.startswith("http://") or url.startswith("https://"):
            if "/assets/" in url:
                key = url.split("/assets/", 1)[1]
                data = _read_storage(key)
                if data is not None:
                    return data
            return _fetch_external(url)
    except Exception as exc:
        logger.warning("Failed to fetch image %s for treatment: %s", url, exc)
    return None


def _read_storage(key: str) -> bytes | None:
    """Read an object from the configured asset storage, size-capped."""
    with default_storage.open(key, "rb") as fh:
        data = fh.read(_MAX_SOURCE_BYTES + 1)
    if len(data) > _MAX_SOURCE_BYTES:
        logger.warning("Image too large for treatment: %s", key)
        return None
    return data


def _fetch_external(url: str) -> bytes | None:
    """Fetch an external HTTPS image with SSRF validation and a size cap."""
    from common.url_validator import SSRFError, validate_external_url

    try:
        validate_external_url(url, allow_http=False)
    except SSRFError as exc:
        logger.warning("SSRF blocked for image URL %s: %s", url, exc)
        return None

    try:
        import httpx

        resp = httpx.get(url, timeout=_FETCH_TIMEOUT_SECONDS, follow_redirects=False)
        if resp.status_code != 200:
            return None
        if len(resp.content) > _MAX_SOURCE_BYTES:
            logger.warning("Image too large for treatment: %s", url)
            return None
        return resp.content
    except Exception as exc:
        logger.warning("Failed to fetch external image %s: %s", url, exc)
        return None
