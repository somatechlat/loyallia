"""
Wallet image-effects treatment pipeline (Pillow).

Backend half of the wallet image-effects system specified in
``docs/08-references/wallet-platform-surfaces-and-image-effects.md`` §2. User
images are stored untouched; the treatments below are applied to *derived
copies* at pass-build time, before the bytes are embedded in a ``.pkpass``
archive (Apple) or published as derived content-addressed assets (Google).

Everything operates on PIL images in a single working space: **RGBA 8-bit**.
Inputs are EXIF-oriented (``ImageOps.exif_transpose``) and converted on the way
in and results are exported as PNG. Every helper is deterministic: same input
pixels and arguments always produce the same output pixels (no randomness, no
clock, no network).

Formulas (parity-pinned — the CSS mirror in
``frontend/src/components/wallet/image-effects.ts`` implements the identical
math):

``fade_edge`` paints an opaque image into a transparent RGBA canvas whose
per-row alpha ramps linearly to zero over the bottom ``fade_ratio`` of the
height. For a fade in the ``"bottom"`` direction, with ``H`` the image height::

    start = H * (1 - fade_ratio)
    end   = H
    out_alpha(y) = 255 * (1 - clamp01((y - start) / (end - start)))

evaluated at each row's **centre** coordinate ``y = row + 0.5`` (exactly how the
CSS mirror samples a gradient) and rounded half-up, so the ramp completes at
the image's bottom edge (``y = H``) and the last row lands within 3/255 of
fully faded at every spec role size. ``"top"`` mirrors the ramp about the
vertical axis. ``out_alpha(y) = 255`` at (and above) the start row and reaches
``0`` exactly at ``y = end``. When ``to_color`` is given the fade cross-fades
every channel, alpha included, toward the opaque target colour::

    out(y) = orig(y) * (1 - t) + (r, g, b, 255) * t,   t = clamp01((y - start) / (end - start))

``apply_scrim`` multiplies a face-coloured vertical scrim over the image. The
scrim alpha ramps linearly from 0 at ``top`` to ``a_max`` at the bottom edge,
evaluated at row centres as above::

    top    = H * top_frac
    bottom = H
    a(y) = a_max * clamp01((y - top) / (bottom - top))

An optional flat-black "global darken" pass is composited afterwards
(spec: 25% = ``0.25``), matching the preview's separate darken overlay.

**WCAG contrast (parity pin A).** Relative luminance uses the WCAG 2.1 sRGB
transfer function and coefficients exactly::

    c_lin = c / 12.92                when c <= 0.04045
    c_lin = ((c + 0.055) / 1.055)^2.4 otherwise     (c = channel / 255)
    L = 0.2126 * R + 0.7152 * G + 0.0722 * B
    contrast = (max(L1, L2) + 0.05) / (min(L1, L2) + 0.05)

A logo's luminance is the mean of ``L`` over its **opaque** pixels
(alpha >= 128), computed **after** ``trim_and_pad`` (transparent safe-area
padding therefore never dilutes the measurement). ``needs_glass_plate`` is
``contrast < 4.5``.

**Face classification (parity pin B).** ``dark_face = relative_luminance(face_color) < 0.5``,
with 0.5 exactly counting as light.

**Hex parsing (parity pin B).** ``parse_hex_colour`` accepts ONLY ``"#RGB"``,
``"#RGBA"``, ``"#RRGGBB"`` and ``"#RRGGBBAA"`` (leading ``#`` required); every
other input returns ``None``.

Public API: :func:`clamp01`, :func:`parse_hex_colour`, :func:`relative_luminance`,
:func:`trim_and_pad`, :func:`fade_edge`, :func:`apply_scrim`, :func:`glass_plate`,
:func:`round_corners`, :func:`effective_contrast`, :func:`needs_glass_plate`,
:func:`cover_crop`, :func:`normalize_to_role`.
"""

from __future__ import annotations

import math
from typing import Literal

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps

__all__ = [
    "apply_image_crop",
    "apply_scrim",
    "clamp01",
    "cover_crop",
    "effective_contrast",
    "fade_edge",
    "glass_plate",
    "needs_glass_plate",
    "normalize_to_role",
    "parse_hex_colour",
    "relative_luminance",
    "round_corners",
    "trim_and_pad",
]

FadeDirection = Literal["bottom", "top"]
Role = Literal["strip", "background", "hero", "logo", "thumbnail"]

# ─ Spec constants (docs/08-references/wallet-platform-surfaces-and-image-effects.md §2) ──

#: Bottom fade extent: strip 22% of the height, hero 18%.
FADE_RATIO_STRIP = 0.22
FADE_RATIO_HERO = 0.18

#: Scrim ramp: zero at 40% of the height, full strength at the bottom edge.
SCRIM_TOP_FRACTION = 0.40
SCRIM_A_MAX = 0.85

#: Flat-black global darken pass applied over the scrim (25%).
GLOBAL_DARKEN = 0.25

#: Glass plate chrome: 12px rounded rect, white 0.86 on dark faces, black 0.06 on light.
GLASS_RADIUS = 12
GLASS_PLATE_DARK_FACE = (255, 255, 255, 224)  # rgba(255,255,255,0.86) -> 0.86 * 255 = 224.1 -> 224
GLASS_PLATE_LIGHT_FACE = (0, 0, 0, 15)  # rgba(0,0,0,0.06) -> 0.06 * 255 = 15.3 -> 15

#: Contrast ratio below which a logo receives the glass plate.
GLASS_CONTRAST_MIN = 4.5

#: Detail/thumbnail chrome: 12px rounded alpha, 1px white 0.14 border on dark faces.
CORNER_RADIUS = 12
DETAIL_BORDER_DARK_FACE = (255, 255, 255, 36)  # rgba(255,255,255,0.14) -> 0.14 * 255 = 35.7 -> 36

#: Strip top highlight hairline: 1px white 0.12.
STRIP_TOP_HIGHLIGHT = (255, 255, 255, 31)  # rgba(255,255,255,0.12) -> 0.12 * 255 = 30.6 -> 31

#: Logo safe-area padding: 10% of the content size on every side.
LOGO_MARGIN_RATIO = 0.10

#: Background blur (optional role treatment).
BACKGROUND_BLUR_RADIUS = 6.0

#: Output pixel sizes per role (§2.3). Strip/hero/background/thumbnail are exact
#: cover-crop targets; the logo is contained inside its box keeping aspect.
ROLE_SIZES: dict[str, tuple[int, int]] = {
    "strip": (750, 196),
    "logo": (320, 100),
    "hero": (1032, 660),
    "background": (360, 440),
    "thumbnail": (180, 180),
}


def clamp01(value: float) -> float:
    """Clamp ``value`` to the closed unit interval ``[0.0, 1.0]``."""
    return max(0.0, min(1.0, float(value)))


# ── Colour helpers ──────────────────────────────────────────────────────────


def parse_hex_colour(value: str | None) -> tuple[int, int, int, int] | None:
    """
    Parse a CSS-style hex colour string into an RGBA tuple.

    Accepts ONLY ``"#RGB"``, ``"#RGBA"``, ``"#RRGGBB"`` and ``"#RRGGBBAA"``
    (leading ``#`` required — bare hex is rejected). Digit case is irrelevant.
    A 3- or 4-digit form expands each digit to a doubled byte and the omitted
    alpha defaults to 255.

    Returns:
        ``(r, g, b, a)`` with each component in ``0..255``, or ``None`` when the
        input is not one of the four accepted forms.
    """
    if not isinstance(value, str) or not value.startswith("#"):
        return None
    digits = value[1:]
    if not all(c in "0123456789abcdefABCDEF" for c in digits):
        return None
    if len(digits) in (3, 4):
        digits = "".join(ch * 2 for ch in digits)
    if len(digits) == 6:
        digits += "ff"
    if len(digits) != 8:
        return None
    return (int(digits[0:2], 16), int(digits[2:4], 16), int(digits[4:6], 16), int(digits[6:8], 16))


def relative_luminance(color: tuple[int, int, int] | tuple[int, int, int, int]) -> float:
    """
    WCAG 2.1 relative luminance of an RGB(A) colour; the alpha channel is ignored.

    ``c_lin = c/12.92`` for ``c <= 0.04045`` and ``((c + 0.055)/1.055)**2.4``
    otherwise, where ``c = channel / 255``; then
    ``L = 0.2126*R + 0.7152*G + 0.0722*B``. Result is in ``[0.0, 1.0]``.
    """
    channels = []
    for raw in color[:3]:
        c = raw / 255.0
        channels.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    r_lin, g_lin, b_lin = channels
    return 0.2126 * r_lin + 0.7152 * g_lin + 0.0722 * b_lin


# ── Geometry helpers ───────────────────────────────────────────────────────


def trim_and_pad(img: Image.Image, margin_ratio: float = 0.10) -> Image.Image:
    """
    Trim transparent (or uniform) margins, then pad to a centred safe-area square.

    The content bounding box is found on the alpha channel when the image has
    transparent pixels; otherwise uniform edge margins are trimmed like
    ``ImageOps.trim``. The content is then placed on a **transparent** square
    canvas whose side is ``ceil(max(w, h) / (1 - 2 * margin_ratio))`` — i.e. the
    content occupies ``(1 - 2 * margin_ratio)`` of the side and each edge carries
    a ``margin_ratio`` safe margin (10% by default); any rounding remainder
    lands on the right/bottom edge.

    Raises:
        ValueError: If ``margin_ratio`` is outside ``[0, 0.5)``.
    """
    if not 0 <= margin_ratio < 0.5:
        raise ValueError(f"margin_ratio must be in [0, 0.5), got {margin_ratio}")
    rgba = _to_rgba(img)
    alpha = rgba.getchannel("A")
    if alpha.getextrema()[0] < 255:
        bbox = alpha.getbbox()
    else:
        # Opaque image: trim uniform edge margins like ImageOps.trim. The
        # search mask must combine every channel — getbbox() on RGBA only
        # considers the alpha band, which is uniform here.
        bg = Image.new("RGBA", rgba.size, rgba.getpixel((0, 0)))
        diff = ImageChops.difference(rgba, bg)
        mask = diff.getchannel("A")
        for band in diff.split()[:3]:
            mask = ImageChops.lighter(mask, band)
        bbox = mask.point(lambda v: 255 if v else 0).getbbox()
    content = rgba.crop(bbox) if bbox else rgba
    w, h = content.size
    side = math.ceil(max(w, h) / (1.0 - 2.0 * margin_ratio))
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(content, ((side - w) // 2, (side - h) // 2))
    return canvas


def fade_edge(
    img: Image.Image,
    fade_ratio: float,
    direction: FadeDirection = "bottom",
    to_color: str | tuple[int, int, int] | tuple[int, int, int, int] | None = None,
) -> Image.Image:
    """
    Fade one edge of ``img`` toward transparency (or toward ``to_color``).

    Over the faded edge — the bottom (or top) ``fade_ratio`` of the height —
    the alpha ramps linearly to zero per the module formula::

        start = H * (1 - fade_ratio)
        end   = H
        out_alpha(y) = 255 * (1 - clamp01((y - start) / (end - start)))

    ``y`` is sampled at row centres (``y = row + 0.5``), exactly like the CSS
    mirror samples a gradient, so the ramp completes at the bottom edge and the
    last row lands within 3/255 of fully faded at spec role sizes. Rows above
    the ramp keep their original alpha. ``"top"`` mirrors the ramp about the
    vertical axis. With ``to_color`` the ramp cross-fades every channel toward
    the opaque target instead (``out = orig*(1-t) + target*t``, alpha
    included), keeping the image opaque.

    Raises:
        ValueError: If ``fade_ratio`` is outside ``[0, 1]``, ``direction`` is
            neither ``"bottom"`` nor ``"top"``, or ``to_color`` is an invalid
            hex string.
    """
    if not 0.0 <= float(fade_ratio) <= 1.0:
        raise ValueError(f"fade_ratio must be in [0, 1], got {fade_ratio}")
    if direction not in ("bottom", "top"):
        raise ValueError(f"direction must be 'bottom' or 'top', got {direction!r}")
    if float(fade_ratio) == 0.0:
        return _to_rgba(img)

    target: tuple[int, int, int, int] | None
    if to_color is None:
        target = None
    elif isinstance(to_color, str):
        target = parse_hex_colour(to_color)
        if target is None:
            raise ValueError(f"invalid hex colour: {to_color!r}")
    else:
        target = _coerce_rgba_tuple(to_color)

    rgba = _to_rgba(img)
    w, h = rgba.size
    if h == 0:
        return rgba

    float_ratio = float(fade_ratio)
    start = h * (1.0 - float_ratio)
    end = float(h)
    base = rgba.load()
    out = Image.new("RGBA", (w, h))
    out_px = out.load()
    for y in range(h):
        # Row centre (y + 0.5) exactly like the CSS mirror samples the gradient.
        # "top" mirrors the ramp about the vertical axis.
        row = (h - 1 - y) if direction == "top" else y
        t = clamp01(((row + 0.5) - start) / (end - start)) if end > start else 0.0
        for x in range(w):
            r, g, b, a = base[x, y]
            if target is None:
                out_px[x, y] = (r, g, b, _round_half_up(a * (1.0 - t)))
            else:
                inv = 1.0 - t
                tr, tg, tb, ta = target
                out_px[x, y] = (
                    _round_half_up(r * inv + tr * t),
                    _round_half_up(g * inv + tg * t),
                    _round_half_up(b * inv + tb * t),
                    _round_half_up(a * inv + ta * t),
                )
    return out


def apply_scrim(
    img: Image.Image,
    face_color: str | tuple[int, int, int] | tuple[int, int, int, int],
    a_max: float = SCRIM_A_MAX,
    top_frac: float = SCRIM_TOP_FRACTION,
    global_darken: float = GLOBAL_DARKEN,
) -> Image.Image:
    """
    Composite a face-coloured vertical scrim, then an optional flat-black pass.

    The scrim ramps from fully transparent at ``top = H * top_frac`` to
    ``a_max`` at the bottom edge ``bottom = H``, sampled at row centres
    (``y = row + 0.5``) exactly like the CSS mirror::

        a(y) = a_max * clamp01((y - top) / (bottom - top))

    The scrim colour is the opaque RGB of ``face_color`` (any alpha is dropped).
    Afterwards, when ``global_darken > 0``, a flat black layer of that alpha
    (spec: ``0.25``) is composited uniformly over the result — a constant pass,
    unlike the scrim's ramp.

    Raises:
        ValueError: Invalid hex string, or ``a_max``/``top_frac``/``global_darken``
            outside ``[0, 1]``.
    """
    for name, value in (("a_max", a_max), ("top_frac", top_frac), ("global_darken", global_darken)):
        if not 0.0 <= float(value) <= 1.0:
            raise ValueError(f"{name} must be in [0, 1], got {value}")
    if isinstance(face_color, str):
        parsed = parse_hex_colour(face_color)
        if parsed is None:
            raise ValueError(f"invalid hex colour: {face_color!r}")
        scrim_rgb = parsed[:3]
    else:
        scrim_rgb = _coerce_rgba_tuple(face_color)[:3]

    rgba = _to_rgba(img)
    w, h = rgba.size
    if h == 0:
        return rgba

    scrim = Image.new("RGBA", (w, h), (*scrim_rgb, 255))
    mask = Image.new("L", (w, h), 0)
    mask_px = mask.load()
    top = h * float(top_frac)
    bottom = float(h)
    for y in range(h):
        # Row centre (y + 0.5) exactly like the CSS mirror samples the gradient.
        row_alpha = (
            _round_half_up(float(a_max) * 255.0 * clamp01(((y + 0.5) - top) / (bottom - top))) if bottom > top else 0
        )
        for x in range(w):
            mask_px[x, y] = row_alpha
    scrim.putalpha(mask)
    out = Image.alpha_composite(rgba, scrim)

    if float(global_darken) > 0.0:
        black = Image.new("RGBA", (w, h), (0, 0, 0, _round_half_up(float(global_darken) * 255.0)))
        out = Image.alpha_composite(out, black)
    return out


def glass_plate(img: Image.Image, dark_face: bool) -> Image.Image:
    """
    Bake the spec glass plate behind a logo.

    A 12px rounded rectangle of ``rgba(255,255,255,0.86)`` (dark faces) or
    ``rgba(0,0,0,0.06)`` (light faces) is composited behind the logo. The logo
    itself is returned with its pixels unchanged: only previously transparent
    area is filled. In :func:`normalize_to_role` the plate fills the 320x100
    logo output box behind the contained mark, exactly like the preview chip.
    """
    rgba = _to_rgba(img)
    w, h = rgba.size
    plate_color = GLASS_PLATE_DARK_FACE if dark_face else GLASS_PLATE_LIGHT_FACE
    plate = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(plate)
    radius = min(GLASS_RADIUS, w // 2, h // 2)
    draw.rounded_rectangle((0, 0, w - 1, h - 1), radius=radius, fill=plate_color)
    return Image.alpha_composite(plate, rgba)


def round_corners(
    img: Image.Image,
    radius: int = CORNER_RADIUS,
    border_rgba: str | tuple[int, int, int] | tuple[int, int, int, int] | None = None,
) -> Image.Image:
    """
    Round the image corners with an alpha mask and optionally stroke a border.

    Outside the rounded rectangle the alpha is zero. The optional border is a
    single pixel-wide stroke drawn **inside** the image bounds (an outer stroke
    centred on the rounded-rectangle path clipped to the canvas).

    Raises:
        ValueError: If ``border_rgba`` is an invalid hex string or ``radius`` is
            negative.
    """
    if radius < 0:
        raise ValueError(f"radius must be >= 0, got {radius}")
    if border_rgba is None:
        border: tuple[int, int, int, int] | None = None
    elif isinstance(border_rgba, str):
        border = parse_hex_colour(border_rgba)
        if border is None:
            raise ValueError(f"invalid hex colour: {border_rgba!r}")
    else:
        border = _coerce_rgba_tuple(border_rgba)

    rgba = _to_rgba(img)
    w, h = rgba.size
    if w == 0 or h == 0:
        return rgba
    r = min(int(radius), w // 2, h // 2)
    mask = Image.new("L", (w, h), 0)
    draw = ImageDraw.Draw(mask)
    draw.rounded_rectangle((0, 0, w - 1, h - 1), radius=r, fill=255)
    out = _to_rgba(rgba)
    out.putalpha(ImageChops.multiply(out.getchannel("A"), mask))
    if border is not None:
        border_draw = ImageDraw.Draw(out)
        border_draw.rounded_rectangle((0, 0, w - 1, h - 1), radius=r, outline=border, width=1)
    return out


def effective_contrast(img: Image.Image, face_color: str | tuple[int, int, int] | tuple[int, int, int, int]) -> float:
    """
    WCAG contrast ratio between an image's opaque pixels and the card face.

    The image luminance is the mean WCAG luminance over its **opaque** pixels
    (alpha >= 128); transparent pixels are excluded entirely. The face side uses
    the RGB of ``face_color``. The ratio follows the WCAG 2.1 convention
    ``contrast = (max + 0.05) / (min + 0.05)`` over the two luminances.

    Returns:
        Contrast ratio >= 1.0, or ``1.0`` when the image has no opaque pixels.

    Raises:
        ValueError: If ``face_color`` is an invalid hex string.
    """
    if isinstance(face_color, str):
        parsed = parse_hex_colour(face_color)
        if parsed is None:
            raise ValueError(f"invalid hex colour: {face_color!r}")
        face = parsed[:3]
    else:
        face = _coerce_rgba_tuple(face_color)[:3]

    rgba = _to_rgba(img)
    total = 0.0
    count = 0
    for r, g, b, a in rgba.get_flattened_data():
        if a >= 128:
            total += relative_luminance((r, g, b))
            count += 1
    if count == 0:
        return 1.0

    l_img = total / count
    l_face = relative_luminance(face)
    high, low = max(l_img, l_face), min(l_img, l_face)
    return (high + 0.05) / (low + 0.05)


def needs_glass_plate(img: Image.Image, face_color: str | tuple[int, int, int] | tuple[int, int, int, int]) -> bool:
    """
    Decide whether a logo must receive the glass plate for legibility.

    The plate is required exactly when the WCAG contrast between the logo (mean
    luminance of its opaque pixels, after :func:`trim_and_pad`) and the face is
    below the parity-pinned threshold ``4.5:1``.

    Raises:
        ValueError: If ``face_color`` is an invalid hex string.
    """
    return effective_contrast(img, face_color) < GLASS_CONTRAST_MIN


def cover_crop(img: Image.Image, target_w: int, target_h: int) -> Image.Image:
    """
    Scale-and-crop ``img`` to exactly fill ``target_w x target_h`` (``object-fit: cover``).

    The image is scaled by ``max(target_w / w, target_h / h)`` — never distorted —
    then centre-cropped to the target box (rounding remainder crops from the
    right/bottom). If either target dimension is <= 0 the image is returned as
    a converted copy.
    """
    rgba = _to_rgba(img)
    if target_w <= 0 or target_h <= 0 or rgba.size[0] == 0 or rgba.size[1] == 0:
        return rgba
    w, h = rgba.size
    scale = max(target_w / w, target_h / h)
    scaled_w = max(target_w, int(math.ceil(w * scale)))
    scaled_h = max(target_h, int(math.ceil(h * scale)))
    scaled = rgba.resize((scaled_w, scaled_h), Image.LANCZOS)
    left = (scaled_w - target_w) // 2
    top = (scaled_h - target_h) // 2
    return scaled.crop((left, top, left + target_w, top + target_h))


def apply_image_crop(
    img: Image.Image,
    crop: dict | None,
    box_w: int,
    box_h: int,
    *,
    fit: str = "cover",
) -> Image.Image:
    """
    Bake an ``ImageAsset.crop`` transform into pixels — export parity with the
    CSS the previews render (``frontend/src/components/wallet/utils/crop-style.ts``,
    formula below).

    The crop semantics are resolution-independent: ``offsetX``/``offsetY`` are
    fractions of the box (``0`` centred, ``0.25`` a quarter-box right/down).
    The CSS composite ``translate(t) scale(±zoom, ±zoom) rotate(θ)`` (about the
    centre, positive angles clockwise in the y-down image space) is baked with
    one affine resample whose inverse map output→source is::

        p_src = A · (p_out − C − t) + C
        A = R(−θ) · diag(fx, fy) / zoom
        R(−θ) = [[cos, sin], [−sin, cos]]   fx = flipH ? −1 : 1, fy likewise

    with ``C`` the box centre and ``t = (offsetX · box_w, offsetY · box_h)``.
    Samples outside the source are transparent, exactly as the transformed
    ``<img>`` reveals the surface behind it in the preview.

    Args:
        crop: The stored crop dict (``zoom``/``offsetX``/``offsetY``/``rotate``/
            ``flipH``/``flipV``); missing keys default to the identity. ``None``
            or an identity crop returns the input pixels unchanged.
        fit: How the source fills the box before the transform — ``"cover"``
            (photo roles), ``"contain"`` (letterbox on transparency, logos) or
            ``"none"`` (the caller already produced a box-sized canvas).

    Raises:
        ValueError: Unknown ``fit``, or non-positive ``zoom``.
    """
    rgba = _to_rgba(img)
    if not crop:
        return rgba
    if fit not in ("cover", "contain", "none"):
        raise ValueError(f"unknown fit: {fit!r}")
    zoom = float(crop.get("zoom") if crop.get("zoom") is not None else 1.0)
    offset_x = float(crop.get("offsetX") or 0.0)
    offset_y = float(crop.get("offsetY") or 0.0)
    rotate = float(crop.get("rotate") or 0.0)
    flip_h = bool(crop.get("flipH"))
    flip_v = bool(crop.get("flipV"))
    if zoom <= 0:
        raise ValueError(f"invalid zoom: {zoom!r}")
    identity = (
        zoom == 1.0
        and offset_x == 0.0
        and offset_y == 0.0
        and rotate == 0.0
        and not flip_h
        and not flip_v
    )
    if identity:
        return rgba
    if box_w <= 0 or box_h <= 0:
        return rgba

    if fit == "cover":
        base = cover_crop(rgba, box_w, box_h)
    elif fit == "contain":
        base = Image.new("RGBA", (box_w, box_h), (0, 0, 0, 0))
        w, h = rgba.size
        if w > 0 and h > 0:
            scale = min(box_w / w, box_h / h)
            fitted_w = max(1, round(w * scale))
            fitted_h = max(1, round(h * scale))
            fitted = rgba.resize((fitted_w, fitted_h), Image.LANCZOS)
            base.paste(fitted, ((box_w - fitted_w) // 2, (box_h - fitted_h) // 2))
    else:  # "none" — caller-provided box canvas
        if rgba.size == (box_w, box_h):
            base = rgba
        else:
            base = Image.new("RGBA", (box_w, box_h), (0, 0, 0, 0))
            base.paste(rgba, (0, 0))

    theta = math.radians(rotate % 360.0)
    cos_t, sin_t = math.cos(theta), math.sin(theta)
    fx = -1.0 if flip_h else 1.0
    fy = -1.0 if flip_v else 1.0
    inv = 1.0 / zoom
    # A = R(−θ) · diag(fx, fy) / zoom, R(−θ) = [[cos, sin], [−sin, cos]]
    a = cos_t * fx * inv
    b = sin_t * fy * inv
    d = -sin_t * fx * inv
    e = cos_t * fy * inv
    cx = box_w / 2.0
    cy = box_h / 2.0
    tx = offset_x * box_w
    ty = offset_y * box_h
    c_off = cx - a * (cx + tx) - b * (cy + ty)
    e_off = cy - d * (cx + tx) - e * (cy + ty)
    return base.transform(
        (box_w, box_h),
        Image.Transform.AFFINE,
        (a, b, c_off, d, e, e_off),
        resample=Image.BICUBIC,
        fillcolor=(0, 0, 0, 0),
    )


def normalize_to_role(
    img: Image.Image,
    role: Role,
    face_color: str | tuple[int, int, int] | tuple[int, int, int, int],
    *,
    dark_face: bool | None = None,
    hero_bg_color: str | tuple[int, int, int] | tuple[int, int, int, int] | None = None,
    blur_radius: float = BACKGROUND_BLUR_RADIUS,
    global_darken: float = GLOBAL_DARKEN,
    top_highlight: bool = True,
    crop: dict | None = None,
) -> Image.Image:
    """
    Apply the full §2.1 treatment pipeline for one role and return its output.

    Pipelines (order fixed by spec), all producing the exact §2.3 output size:

    * ``"strip"`` (750x196): cover-crop, text protection via :func:`apply_scrim`
      with the face colour plus the flat-black global darken pass
      (``global_darken``, spec ``0.25``) — the same stack as ``"background"``,
      applied BEFORE the bottom 22% fade to transparent (78% opaque -> 100%
      transparent) so the fade's transparency stays authoritative, then the
      optional 1px top highlight ``rgba(255,255,255,0.12)`` (enabled by
      default; ``top_highlight=False`` omits it).
    * ``"background"`` (360x440): cover-crop, optional blur (``blur_radius``,
      spec 6px; ``0`` disables), then :func:`apply_scrim` with the face colour
      (``a_max=0.85``, ``top_frac=0.40``) plus the flat-black global darken
      pass (``global_darken``, spec ``0.25``).
    * ``"hero"`` (1032x660): cover-crop, bottom 18% fade to the hero background
      colour (82% opaque -> 100% face colour). ``hero_bg_color`` defaults to
      the opaque face colour (Google's ``hexBackgroundColor``).
    * ``"logo"`` (320x100): :func:`trim_and_pad` (10% safe margin), glass plate
      when contrast < 4.5:1. The treated safe square is contained in the
      320x100 box keeping its aspect (letterboxed on transparency, never
      upscaled past 2x of its natural size); the plate fills the box behind
      the logo, exactly like the preview's logo chip.
    * ``"thumbnail"`` (180x180): cover-crop, rounded 12px corners and, on dark
      faces only, a 1px ``rgba(255,255,255,0.14)`` border.

    When ``crop`` is given (the designer's ``ImageAsset.crop``), the crop
    transform is baked right after the role fit and before the treatments —
    the placement step the previews mirror with CSS (see
    :func:`apply_image_crop`). For the logo role the transform applies to the
    trimmed content placed in the box (chip-level placement).

    Args:
        dark_face: Face classification override; defaults to
            ``relative_luminance(face_color) < 0.5`` (parity pin B).
        crop: Optional ``ImageAsset.crop`` dict baked via
            :func:`apply_image_crop`; ``None`` (default) keeps every existing
            treatment byte-identical.

    Raises:
        ValueError: Unknown ``role``, or any invalid colour/value as documented
            on the individual helpers.
    """
    if role not in ROLE_SIZES:
        raise ValueError(f"unknown role: {role!r}")
    if isinstance(face_color, str):
        face_rgba = parse_hex_colour(face_color)
        if face_rgba is None:
            raise ValueError(f"invalid hex colour: {face_color!r}")
    else:
        face_rgba = _coerce_rgba_tuple(face_color)
    is_dark = relative_luminance(face_rgba) < 0.5 if dark_face is None else bool(dark_face)
    source = _to_rgba(ImageOps.exif_transpose(img))

    if role == "strip":
        out = cover_crop(source, *ROLE_SIZES["strip"])
        out = apply_image_crop(out, crop, *ROLE_SIZES["strip"], fit="none")
        # Text protection (legible-strip fix): the same scrim + flat global
        # darken stack as the "background" role, applied BEFORE the bottom
        # fade — a scrim composited after the fade would re-opaque the faded
        # rows. Parity pins: scrimOverlayCss / darkenOverlayCss in
        # frontend/src/components/wallet/image-effects.ts.
        #
        # The overlay stack may only darken what the crop revealed: transparent
        # crop gaps stay transparent (they reveal the pass surface behind the
        # image in the preview — apply_image_crop semantics), so the base alpha
        # is restored after the composites. Without this, a flat black pass over
        # a gap paints semi-opaque pixels (0.25 alpha) where nothing was.
        base_alpha = out.getchannel("A")
        out = apply_scrim(out, face_rgba, global_darken=float(global_darken))
        out.putalpha(base_alpha)
        out = fade_edge(out, FADE_RATIO_STRIP, "bottom")
        return _add_strip_highlight(out) if top_highlight else out

    if role == "background":
        out = cover_crop(source, *ROLE_SIZES["background"])
        out = apply_image_crop(out, crop, *ROLE_SIZES["background"], fit="none")
        if float(blur_radius) > 0:
            out = out.filter(ImageFilter.GaussianBlur(radius=float(blur_radius)))
        return apply_scrim(out, face_rgba, global_darken=float(global_darken))

    if role == "hero":
        out = cover_crop(source, *ROLE_SIZES["hero"])
        out = apply_image_crop(out, crop, *ROLE_SIZES["hero"], fit="none")
        if hero_bg_color is None:
            target: tuple[int, int, int, int] = (face_rgba[0], face_rgba[1], face_rgba[2], 255)
        elif isinstance(hero_bg_color, str):
            parsed = parse_hex_colour(hero_bg_color)
            if parsed is None:
                raise ValueError(f"invalid hex colour: {hero_bg_color!r}")
            target = (parsed[0], parsed[1], parsed[2], 255)
        else:
            coerced = _coerce_rgba_tuple(hero_bg_color)
            target = (coerced[0], coerced[1], coerced[2], 255)
        return fade_edge(out, FADE_RATIO_HERO, "bottom", to_color=target)

    if role == "logo":
        content = trim_and_pad(source, LOGO_MARGIN_RATIO)
        plate_needed = needs_glass_plate(content, face_rgba)
        box_w, box_h = ROLE_SIZES["logo"]
        canvas = Image.new("RGBA", (box_w, box_h), (0, 0, 0, 0))
        natural_w, natural_h = content.size
        scale = min(box_w / natural_w, box_h / natural_h, 2.0)
        fitted_w = max(1, round(natural_w * scale))
        fitted_h = max(1, round(natural_h * scale))
        fitted = content.resize((fitted_w, fitted_h), Image.LANCZOS) if (fitted_w, fitted_h) != content.size else content
        canvas.paste(fitted, ((box_w - fitted_w) // 2, (box_h - fitted_h) // 2))
        canvas = apply_image_crop(canvas, crop, box_w, box_h, fit="none")
        return glass_plate(canvas, is_dark) if plate_needed else canvas

    out = cover_crop(source, *ROLE_SIZES["thumbnail"])
    out = apply_image_crop(out, crop, *ROLE_SIZES["thumbnail"], fit="none")
    out = round_corners(out, CORNER_RADIUS, border_rgba=DETAIL_BORDER_DARK_FACE if is_dark else None)
    return out


# ── Internal helpers ────────────────────────────────────────────────────────


def _to_rgba(img: Image.Image) -> Image.Image:
    """Return ``img`` as an RGBA copy in the module working space."""
    return img.convert("RGBA") if img.mode != "RGBA" else img.copy()


def _coerce_rgba_tuple(
    color: tuple[int, int, int] | tuple[int, int, int, int],
) -> tuple[int, int, int, int]:
    """Expand an RGB(A) tuple to 4 components, defaulting alpha to 255."""
    if len(color) == 3:
        return (int(color[0]), int(color[1]), int(color[2]), 255)
    return (int(color[0]), int(color[1]), int(color[2]), int(color[3]))


def _round_half_up(value: float) -> int:
    """Round ``value`` half-up to the nearest integer (Python rounds halves to even)."""
    return int(math.floor(value + 0.5))


def _add_strip_highlight(img: Image.Image) -> Image.Image:
    """Paint the strip's 1px top hairline ``rgba(255,255,255,0.12)`` over row 0."""
    out = _to_rgba(img)
    w, h = out.size
    if h == 0:
        return out
    overlay = Image.new("RGBA", (w, 1), STRIP_TOP_HIGHLIGHT)
    out.paste(overlay, (0, 0))
    return out
