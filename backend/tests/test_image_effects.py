"""
Pure unit tests for the wallet image-effects pipeline (Pillow).

Covers docs/08-references/wallet-platform-surfaces-and-image-effects.md §2:
the shared fade/scrim formulas, the WCAG contrast parity pin (A), the face /
hex-parity pin (B), the glass plate, corner/border chrome, cover-crop
geometry, and the exact §2.3 role output sizes. No network, no database.
"""

import pytest

from apps.customers.pass_engine.image_effects import (
    BACKGROUND_BLUR_RADIUS,
    CORNER_RADIUS,
    DETAIL_BORDER_DARK_FACE,
    FADE_RATIO_HERO,
    FADE_RATIO_STRIP,
    GLASS_CONTRAST_MIN,
    GLASS_PLATE_DARK_FACE,
    GLASS_PLATE_LIGHT_FACE,
    GLOBAL_DARKEN,
    LOGO_MARGIN_RATIO,
    ROLE_SIZES,
    SCRIM_A_MAX,
    SCRIM_TOP_FRACTION,
    STRIP_TOP_HIGHLIGHT,
    apply_image_crop,
    apply_scrim,
    clamp01,
    cover_crop,
    effective_contrast,
    fade_edge,
    glass_plate,
    needs_glass_plate,
    normalize_to_role,
    parse_hex_colour,
    relative_luminance,
    round_corners,
    trim_and_pad,
)

pytestmark = pytest.mark.unit

WHITE = (255, 255, 255, 255)
BLACK = (0, 0, 0, 255)
FACE_DARK = "#1A1A2E"
FACE_LIGHT = "#FFFFFF"


def _solid(w: int, h: int, rgba: tuple[int, int, int, int]):
    from PIL import Image

    return Image.new("RGBA", (w, h), rgba)


def _round_half_up(value: float) -> int:
    """Independent reference implementation of the pinned rounding rule."""
    import math

    return int(math.floor(value + 0.5))


# ── Parity pin B: hex parsing ───────────────────────────────────────────────


class TestParseHexColour:
    def test_accepts_all_four_pinned_forms(self):
        assert parse_hex_colour("#fff") == (255, 255, 255, 255)
        assert parse_hex_colour("#F0A") == (255, 0, 170, 255)
        assert parse_hex_colour("#ff80") == (255, 255, 136, 0)  # #RGBA: alpha digit 0
        assert parse_hex_colour("#fff8") == (255, 255, 255, 136)  # alpha digit 8 -> 0x88
        assert parse_hex_colour("#336699") == (51, 102, 153, 255)
        assert parse_hex_colour("#33669980") == (51, 102, 153, 128)
        assert parse_hex_colour("#AbCdEf") == (171, 205, 239, 255)

    @pytest.mark.parametrize(
        "value",
        ["", "fff", "336699", "#12345", "#1234567", "#123456789", "#xyzxyz", "#ggg", "rgb(0,0,0)", "#336699 ", " #336699"],
    )
    def test_rejects_everything_else(self, value):
        assert parse_hex_colour(value) is None

    def test_rejects_none_and_non_strings(self):
        assert parse_hex_colour(None) is None
        assert parse_hex_colour(12345) is None  # type: ignore[arg-type]


# ── Parity pin A: WCAG luminance & contrast ─────────────────────────────────


class TestContrastParity:
    def test_relative_luminance_endpoints(self):
        assert relative_luminance((0, 0, 0)) == pytest.approx(0.0)
        assert relative_luminance((255, 255, 255)) == pytest.approx(1.0)

    def test_relative_luminance_mid_grey_matches_wcag(self):
        # #808080 -> c = 128/255 -> ((c+0.055)/1.055)^2.4 -> ~0.2158
        assert relative_luminance((128, 128, 128)) == pytest.approx(0.2158, abs=1e-3)

    def test_black_on_white_contrast_is_21(self):
        img = _solid(10, 10, BLACK)
        assert effective_contrast(img, FACE_LIGHT) == pytest.approx(21.0)
        assert needs_glass_plate(img, FACE_LIGHT) is False

    def test_white_on_white_contrast_is_1(self):
        img = _solid(10, 10, WHITE)
        assert effective_contrast(img, FACE_LIGHT) == pytest.approx(1.0)
        assert needs_glass_plate(img, FACE_LIGHT) is True

    def test_only_opaque_pixels_measured(self):
        """Transparent pixels never dilute the logo's mean luminance."""
        from PIL import Image

        img = Image.new("RGBA", (20, 20), (0, 0, 0, 0))
        for x in range(10):
            for y in range(20):
                img.putpixel((x, y), BLACK)
        assert effective_contrast(img, FACE_LIGHT) == pytest.approx(21.0)

    def test_no_opaque_pixels_returns_neutral_ratio(self):
        img = _solid(10, 10, (0, 0, 0, 0))
        assert effective_contrast(img, FACE_LIGHT) == pytest.approx(1.0)

    def test_needs_glass_plate_threshold_is_strictly_below_4_5(self):
        assert GLASS_CONTRAST_MIN == 4.5
        # White mark vs grey faces around the 4.5:1 ratio.
        logo = _solid(4, 4, (255, 255, 255, 255))
        assert effective_contrast(logo, "#757575") >= 4.5  # no plate
        assert effective_contrast(logo, "#787878") < 4.5  # plate
        assert needs_glass_plate(logo, "#757575") is False
        assert needs_glass_plate(logo, "#787878") is True

    def test_dark_face_definition_is_luminance_below_half(self):
        assert relative_luminance(parse_hex_colour(FACE_DARK)[:3]) < 0.5
        assert relative_luminance(parse_hex_colour(FACE_LIGHT)[:3]) >= 0.5


# ── trim_and_pad ────────────────────────────────────────────────────────────


class TestTrimAndPad:
    def test_trims_transparent_margins_and_pads_safe_square(self):
        from PIL import Image

        img = Image.new("RGBA", (200, 100), (0, 0, 0, 0))
        for x in range(60, 140):
            for y in range(30, 70):
                img.putpixel((x, y), (255, 0, 0, 255))
        out = trim_and_pad(img, LOGO_MARGIN_RATIO)
        assert out.size == (100, 100)  # ceil(80 / (1 - 0.2))
        assert out.getpixel((0, 0))[3] == 0  # transparent safe padding
        assert out.getpixel((50, 50)) == (255, 0, 0, 255)  # content centred
        # Content fills exactly (1 - 2 * margin) of the square side.
        left = min(x for x in range(100) if out.getpixel((x, 50))[3] == 255)
        assert left == 10  # 10% of 100

    def test_trims_uniform_edge_margins_when_opaque(self):
        img = _solid(100, 100, WHITE)
        for x in range(30, 70):
            for y in range(30, 70):
                img.putpixel((x, y), BLACK)
        out = trim_and_pad(img, LOGO_MARGIN_RATIO)
        assert out.size == (50, 50)  # ceil(40 / 0.8)
        assert out.getpixel((25, 25)) == BLACK
        assert out.getpixel((0, 0))[3] == 0

    def test_is_deterministic(self):
        img = _solid(20, 10, (10, 20, 30, 255))
        assert list(trim_and_pad(img).get_flattened_data()) == list(trim_and_pad(img).get_flattened_data())

    @pytest.mark.parametrize("ratio", [-0.1, 0.5, 0.9])
    def test_rejects_out_of_range_margin(self, ratio):
        with pytest.raises(ValueError):
            trim_and_pad(_solid(4, 4, WHITE), ratio)


# ── fade_edge (spec §2.2 formula) ───────────────────────────────────────────


class TestFadeEdge:
    def _expected_alpha(self, y: int, h: int, ratio: float) -> int:
        start = h * (1.0 - ratio)
        end = float(h)
        t = clamp01(((y + 0.5) - start) / (end - start)) if end > start else 0.0
        return _round_half_up(255 * (1.0 - t))

    def test_alpha_matches_pinned_formula_at_every_row(self):
        h = 100
        out = fade_edge(_solid(4, h, WHITE), 0.25)
        for y in range(h):
            assert out.getpixel((1, y))[3] == self._expected_alpha(y, h, 0.25), f"row {y}"

    def test_alpha_monotonic_non_increasing_and_bottom_very_small(self):
        h = 196
        out = fade_edge(_solid(4, h, WHITE), FADE_RATIO_STRIP)
        alphas = [out.getpixel((1, y))[3] for y in range(h)]
        assert all(a >= b for a, b in zip(alphas, alphas[1:], strict=False))
        assert alphas[0] == 255  # rows above the ramp untouched
        assert alphas[-1] <= 3  # bottom row ≈ 0 at spec scale

    def test_top_direction_mirrors_bottom(self):
        h = 60
        bottom = fade_edge(_solid(2, h, WHITE), 0.5, "bottom")
        top = fade_edge(_solid(2, h, WHITE), 0.5, "top")
        for y in range(h):
            assert top.getpixel((0, y))[3] == bottom.getpixel((0, h - 1 - y))[3]

    def test_zero_ratio_is_identity(self):
        img = _solid(8, 8, (12, 34, 56, 200))
        out = fade_edge(img, 0.0)
        assert out.mode == "RGBA"
        assert list(out.get_flattened_data()) == list(img.convert("RGBA").get_flattened_data())

    def test_to_color_fades_to_opaque_target(self):
        target = (0x33, 0x66, 0x99)
        h = 660
        out = fade_edge(_solid(4, h, (200, 10, 10, 255)), FADE_RATIO_HERO, "bottom", to_color="#336699")
        r, g, b, a = out.getpixel((1, h - 1))
        assert a == 255  # cross-fade keeps the image opaque
        assert abs(r - target[0]) <= 3
        assert abs(g - target[1]) <= 3
        assert abs(b - target[2]) <= 3

    @pytest.mark.parametrize("ratio", [-0.5, 1.5])
    def test_rejects_out_of_range_ratio(self, ratio):
        with pytest.raises(ValueError):
            fade_edge(_solid(4, 4, WHITE), ratio)

    def test_rejects_bad_direction_and_bad_target(self):
        with pytest.raises(ValueError):
            fade_edge(_solid(4, 4, WHITE), 0.5, "left")
        with pytest.raises(ValueError):
            fade_edge(_solid(4, 4, WHITE), 0.5, "bottom", to_color="336699")


# ─ apply_scrim (spec §2.2 formula) ─────────────────────────────────────────


class TestApplyScrim:
    def _expected_row_alpha(self, y: int, h: int) -> int:
        top = h * SCRIM_TOP_FRACTION
        bottom = float(h)
        t = clamp01(((y + 0.5) - top) / (bottom - top))
        return _round_half_up(SCRIM_A_MAX * 255.0 * t)

    def test_scrim_matches_pinned_formula(self):
        h = 440
        face = (51, 102, 153)
        out = apply_scrim(_solid(4, h, (0, 0, 0, 0)), "#336699", global_darken=0.0)
        for y in (0, int(h * 0.40) - 1, int(h * 0.40), h // 2, h - 1):
            r, g, b, a = out.getpixel((1, y))
            assert a == self._expected_row_alpha(y, h), f"row {y}"
            if a:
                assert (r, g, b) == face  # scrim colour is the face colour

    def test_rows_above_ramp_are_untouched_by_scrim(self):
        img = _solid(4, 100, WHITE)
        out = apply_scrim(img, FACE_DARK, global_darken=0.0)
        for y in range(40):
            assert out.getpixel((1, y)) == WHITE

    def test_bottom_row_reaches_a_max(self):
        h = 440
        out = apply_scrim(_solid(4, h, (0, 0, 0, 0)), "#336699", global_darken=0.0)
        assert out.getpixel((1, h - 1))[3] / 255.0 == pytest.approx(SCRIM_A_MAX, abs=0.01)

    def test_global_darken_is_flat_black_pass(self):
        img = _solid(4, 10, WHITE)
        out = apply_scrim(img, FACE_DARK, a_max=0.0, top_frac=0.0, global_darken=GLOBAL_DARKEN)
        pixel = out.getpixel((1, 5))
        assert pixel[0] == pixel[1] == pixel[2]
        assert abs(pixel[0] - 191) <= 2  # 255 * (1 - 0.25) = 191
        assert pixel[3] == 255

    @pytest.mark.parametrize("kwargs", [{"a_max": 1.5}, {"top_frac": -0.2}, {"global_darken": 2.0}])
    def test_rejects_out_of_range_parameters(self, kwargs):
        with pytest.raises(ValueError):
            apply_scrim(_solid(4, 4, WHITE), FACE_DARK, **kwargs)

    def test_rejects_invalid_face_colour(self):
        with pytest.raises(ValueError):
            apply_scrim(_solid(4, 4, WHITE), "not-a-colour")


# ── glass_plate ─────────────────────────────────────────────────────────────


class TestGlassPlate:
    def _logo(self):
        from PIL import Image

        img = Image.new("RGBA", (60, 40), (0, 0, 0, 0))
        for x in range(15, 45):
            for y in range(10, 30):
                img.putpixel((x, y), (255, 0, 0, 255))
        return img

    def test_dark_face_plate_colour_and_logo_pixels_unchanged(self):
        out = glass_plate(self._logo(), dark_face=True)
        assert GLASS_PLATE_DARK_FACE == (255, 255, 255, 224)  # rgba(255,255,255,0.86)
        assert out.getpixel((30, 1)) == GLASS_PLATE_DARK_FACE  # edge midpoint inside the plate
        assert out.getpixel((0, 0))[3] == 0  # outside the rounded-12 corner
        assert out.getpixel((30, 20)) == (255, 0, 0, 255)  # logo never recoloured

    def test_light_face_plate_colour(self):
        out = glass_plate(self._logo(), dark_face=False)
        assert GLASS_PLATE_LIGHT_FACE == (0, 0, 0, 15)  # rgba(0,0,0,0.06)
        assert out.getpixel((30, 1)) == GLASS_PLATE_LIGHT_FACE
        assert out.getpixel((30, 20)) == (255, 0, 0, 255)

    def test_plate_fills_only_previously_transparent_pixels(self):
        logo = self._logo()
        out = glass_plate(logo, dark_face=True)
        for x in range(logo.width):
            for y in range(logo.height):
                if logo.getpixel((x, y))[3] == 255:
                    assert out.getpixel((x, y)) == logo.getpixel((x, y))
                elif out.getpixel((x, y))[3] != 0:  # filled by the plate
                    assert out.getpixel((x, y)) == GLASS_PLATE_DARK_FACE


# ── round_corners ───────────────────────────────────────────────────────────


class TestRoundCorners:
    def test_corners_transparent_centre_opaque(self):
        out = round_corners(_solid(100, 100, WHITE), CORNER_RADIUS)
        assert out.getpixel((0, 0))[3] == 0
        assert out.getpixel((99, 99))[3] == 0
        assert out.getpixel((50, 50)) == WHITE

    def test_border_is_one_pixel_of_pinned_colour_on_edges(self):
        out = round_corners(_solid(100, 100, WHITE), CORNER_RADIUS, border_rgba=DETAIL_BORDER_DARK_FACE)
        assert DETAIL_BORDER_DARK_FACE == (255, 255, 255, 36)  # rgba(255,255,255,0.14)
        assert out.getpixel((50, 0)) == DETAIL_BORDER_DARK_FACE
        assert out.getpixel((50, 1)) == WHITE  # exactly 1px thick
        assert out.getpixel((0, 50)) == DETAIL_BORDER_DARK_FACE

    def test_no_border_by_default(self):
        out = round_corners(_solid(50, 50, WHITE), 8)
        assert out.getpixel((25, 0)) == WHITE

    @pytest.mark.parametrize("radius", [-1])
    def test_rejects_negative_radius(self, radius):
        with pytest.raises(ValueError):
            round_corners(_solid(4, 4, WHITE), radius)

    def test_rejects_invalid_border_colour(self):
        with pytest.raises(ValueError):
            round_corners(_solid(4, 4, WHITE), 2, border_rgba="ffffff")


# ─ cover_crop ──────────────────────────────────────────────────────────────


class TestCoverCrop:
    def test_output_size_is_exact(self):
        out = cover_crop(_solid(100, 50, WHITE), 750, 196)
        assert out.size == (750, 196)

    def test_no_distortion_centres_content(self):
        from PIL import Image

        img = Image.new("RGBA", (100, 100), (255, 255, 255, 255))
        for x in range(45, 55):
            for y in range(45, 55):
                img.putpixel((x, y), (255, 0, 0, 255))
        out = cover_crop(img, 200, 100)  # scale 2x, then crop height
        xs = [x for x in range(200) if out.getpixel((x, 50))[0] > 200 and out.getpixel((x, 50))[1] < 100]
        ys = [y for y in range(100) if out.getpixel((100, y))[0] > 200 and out.getpixel((100, y))[1] < 100]
        width = max(xs) - min(xs) + 1
        height = max(ys) - min(ys) + 1
        assert width == height  # square stays square: never stretched
        assert 18 <= width <= 20  # 2x of the 10px square, Lanczos edges ±1px

    def test_preserves_aspect_ratio_by_cropping(self):
        out = cover_crop(_solid(300, 100, WHITE), 150, 150)  # tall target: scale by height
        assert out.size == (150, 150)


# ── normalize_to_role: sizes and role pipelines (§2.1 / §2.3) ────────────────


class TestNormalizeToRole:
    @pytest.mark.parametrize("role", ["strip", "logo", "hero", "background", "thumbnail"])
    def test_output_sizes_match_spec_exactly(self, role):
        expected = {
            "strip": (750, 196),
            "logo": (320, 100),
            "hero": (1032, 660),
            "background": (360, 440),
            "thumbnail": (180, 180),
        }
        out = normalize_to_role(_solid(300, 120, (120, 60, 200, 255)), role, FACE_DARK)
        assert out.size == expected[role]

    def test_strip_bottom_fades_and_top_highlight(self):
        out = normalize_to_role(_solid(600, 200, WHITE), "strip", FACE_DARK)
        alphas = [out.getpixel((300, y))[3] for y in range(196)]
        assert alphas[-1] <= 3  # bottom row ≈ 0 (78% opaque -> 100% transparent)
        assert alphas[-1] < alphas[-40]
        assert out.getpixel((300, 0)) == STRIP_TOP_HIGHLIGHT  # 1px hairline rgba(255,255,255,0.12)
        assert STRIP_TOP_HIGHLIGHT == (255, 255, 255, 31)  # rgba(255,255,255,0.12)
        assert out.getpixel((300, 1))[3] == 255  # only the first row

    def test_strip_applies_text_protection_scrim_and_global_darken(self):
        # Legible-strip fix: the strip carries the SAME text protection as the
        # background role — face-coloured scrim ramp (below 40% height) plus
        # the flat 0.25 global darken — so white field text stays readable on
        # light uploads. Parity pins: darkenOverlayCss / scrimOverlayCss in
        # frontend/src/components/wallet/image-effects.ts.
        out = normalize_to_role(_solid(600, 200, WHITE), "strip", FACE_DARK)

        # Global darken covers the whole strip, including rows above the
        # scrim ramp: white 255 * (1 - 64/255) = 191 exactly.
        top_row = out.getpixel((300, 10))
        assert top_row[3] == 255
        assert all(abs(top_row[c] - 191) <= 2 for c in range(3))

        # Mid-strip: scrim ramp + darken (rounding-tolerant parity value).
        mid = out.getpixel((300, 100))
        assert mid[3] == 255
        for channel, expected in zip(range(3), (163, 163, 166), strict=False):
            assert abs(mid[channel] - expected) <= 3

        # The scrim runs BEFORE the fade, so the faded bottom stays dark-tinted
        # and its transparency remains authoritative (a scrim composited after
        # the fade would re-opaque these rows).
        faded = out.getpixel((300, 176))
        assert abs(faded[3] - 115) <= 3
        for channel, expected in zip(range(3), (69, 69, 80), strict=False):
            assert abs(faded[channel] - expected) <= 3

    def test_strip_top_highlight_can_be_disabled(self):
        # REWRITE (legible-strip fix): the old pin asserted the untreated WHITE
        # source survived above the fade — that "no treatment above the fade"
        # behaviour WAS the bug. Without the highlight the row now shows the
        # treatment stack (scrim is still zero at the top, so the flat 0.25
        # darken pass alone applies): 255 * (1 - 64/255) = 191 exactly.
        out = normalize_to_role(_solid(600, 200, WHITE), "strip", FACE_DARK, top_highlight=False)
        top = out.getpixel((300, 0))
        assert top[3] == 255
        assert all(abs(top[c] - 191) <= 2 for c in range(3))

    def test_hero_bottom_lands_on_hero_bg_colour(self):
        out = normalize_to_role(_solid(1200, 800, (220, 30, 30, 255)), "hero", FACE_DARK, hero_bg_color="#336699")
        r, g, b, a = out.getpixel((516, 659))
        assert a == 255
        assert abs(r - 0x33) <= 3
        assert abs(g - 0x66) <= 3
        assert abs(b - 0x99) <= 3

    def test_hero_defaults_to_opaque_face_colour(self):
        out = normalize_to_role(_solid(1200, 800, (220, 30, 30, 255)), "hero", "#336699")
        r, g, b, _ = out.getpixel((516, 659))
        assert abs(r - 0x33) <= 3 and abs(g - 0x66) <= 3 and abs(b - 0x99) <= 3

    def test_background_gets_scrim_and_global_darken(self):
        assert BACKGROUND_BLUR_RADIUS == 6.0  # spec blur(6px) variant
        out = normalize_to_role(_solid(400, 500, WHITE), "background", "#336699")
        top = out.getpixel((180, 0))
        bottom = out.getpixel((180, 439))
        assert top == (191, 191, 191, 255) or abs(top[0] - 191) <= 2  # flat 0.25 darken pass
        assert bottom[0] < top[0]  # scrim pushes toward the darker face colour
        # Rows above the scrim top keep only the darken pass.
        assert abs(out.getpixel((180, 100))[0] - 191) <= 2

    def test_thumbnail_has_border_only_on_dark_faces(self):
        dark = normalize_to_role(_solid(200, 200, WHITE), "thumbnail", FACE_DARK)
        light = normalize_to_role(_solid(200, 200, WHITE), "thumbnail", FACE_LIGHT)
        assert dark.getpixel((90, 0)) == DETAIL_BORDER_DARK_FACE
        assert light.getpixel((90, 0)) == WHITE
        assert dark.getpixel((0, 0))[3] == 0  # rounded corners both faces
        assert light.getpixel((0, 0))[3] == 0

    def test_dark_face_override_is_respected(self):
        forced = normalize_to_role(_solid(200, 200, WHITE), "thumbnail", FACE_LIGHT, dark_face=True)
        assert forced.getpixel((90, 0)) == DETAIL_BORDER_DARK_FACE

    def test_logo_plate_applies_below_threshold_only(self):
        # White mark on white face -> 1:1 -> plate (light face chrome).
        plated = normalize_to_role(_solid(60, 40, WHITE), "logo", FACE_LIGHT)
        assert plated.getpixel((250, 50)) == GLASS_PLATE_LIGHT_FACE
        # Black mark on white face -> 21:1 -> no plate: letterbox stays transparent.
        plain = normalize_to_role(_solid(60, 40, BLACK), "logo", FACE_LIGHT)
        assert plain.getpixel((250, 50))[3] == 0

    def test_logo_keeps_mark_pixels_and_safe_margin(self):
        out = normalize_to_role(_solid(64, 64, BLACK), "logo", FACE_LIGHT)
        assert out.size == (320, 100)
        # 64px content -> safe square 80px -> fitted into the 100px box height.
        assert out.getpixel((160, 50)) == BLACK  # mark pixels preserved
        assert out.getpixel((0, 50))[3] == 0  # letterboxed, never stretched

    def test_unknown_role_and_bad_face_rejected(self):
        with pytest.raises(ValueError):
            normalize_to_role(_solid(4, 4, WHITE), "avatar", FACE_DARK)
        with pytest.raises(ValueError):
            normalize_to_role(_solid(4, 4, WHITE), "strip", "fff")

    def test_is_deterministic(self):
        img = _solid(300, 120, (120, 60, 200, 255))
        for role in ROLE_SIZES:
            first = normalize_to_role(img, role, FACE_DARK)
            second = normalize_to_role(img, role, FACE_DARK)
            assert list(first.get_flattened_data()) == list(second.get_flattened_data()), role


class TestApplyImageCrop:
    """Baked export parity with the preview CSS (crop-style.ts).

    Offsets are box fractions; the composite translate/scale/rotate is baked
    with one affine resample about the box centre.
    """

    @staticmethod
    def _quadrants(size: int = 8):
        """TL red, TR green, BL blue, BR yellow — transforms map predictably."""
        from PIL import Image

        img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        half = size // 2
        for y in range(size):
            for x in range(size):
                if x < half and y < half:
                    img.putpixel((x, y), (255, 0, 0, 255))
                elif x >= half and y < half:
                    img.putpixel((x, y), (0, 255, 0, 255))
                elif x < half:
                    img.putpixel((x, y), (0, 0, 255, 255))
                else:
                    img.putpixel((x, y), (255, 255, 0, 255))
        return img

    @staticmethod
    def _half_split(w: int, h: int):
        """Left half red, right half blue."""
        from PIL import Image

        img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        for y in range(h):
            for x in range(w):
                img.putpixel((x, y), (255, 0, 0, 255) if x < w // 2 else (0, 0, 255, 255))
        return img

    def test_none_and_identity_crops_are_byte_identical(self):
        img = self._quadrants()
        assert list(apply_image_crop(img, None, 8, 8).getdata()) == list(img.getdata())
        identity = {"zoom": 1, "offsetX": 0, "offsetY": 0, "rotate": 0, "flipH": False, "flipV": False}
        assert list(apply_image_crop(img, identity, 8, 8).getdata()) == list(img.getdata())

    def test_translate_moves_content_and_reveals_transparency(self):
        img = self._half_split(8, 8)
        out = apply_image_crop(img, {"zoom": 1, "offsetX": 0.5, "offsetY": 0}, 8, 8, fit="none")
        # Content shifted right by half the box: left is empty, right shows the
        # source's left half (red).
        assert out.getpixel((1, 4))[3] == 0
        assert out.getpixel((6, 4))[:3] == (255, 0, 0)

    def test_flip_h_mirrors_the_source(self):
        img = self._half_split(8, 8)
        out = apply_image_crop(img, {"zoom": 1, "offsetX": 0, "offsetY": 0, "rotate": 0, "flipH": True, "flipV": False}, 8, 8, fit="none")
        assert out.getpixel((1, 4))[:3] == (0, 0, 255)
        assert out.getpixel((6, 4))[:3] == (255, 0, 0)

    def test_rotate_90_is_clockwise_like_css(self):
        img = self._quadrants()
        out = apply_image_crop(img, {"zoom": 1, "offsetX": 0, "offsetY": 0, "rotate": 90, "flipH": False, "flipV": False}, 8, 8, fit="none")
        # CSS rotate(90deg): the source's bottom-left (blue) lands top-left,
        # top-left (red) lands top-right.
        assert out.getpixel((1, 1))[:3] == (0, 0, 255)
        assert out.getpixel((6, 1))[:3] == (255, 0, 0)

    def test_zoom_out_shrinks_content_and_fills_edges_transparent(self):
        img = self._quadrants()
        out = apply_image_crop(img, {"zoom": 0.5, "offsetX": 0, "offsetY": 0, "rotate": 0, "flipH": False, "flipV": False}, 8, 8, fit="none")
        assert out.getpixel((0, 0))[3] == 0
        assert out.getpixel((2, 2))[:3] == (255, 0, 0)  # inner half = whole source

    def test_offset_is_a_fraction_of_the_box(self):
        img = self._half_split(16, 16)
        out = apply_image_crop(img, {"zoom": 1, "offsetX": 0.25, "offsetY": 0}, 16, 16, fit="none")
        # 0.25 box = 4px right: the seam at x=8 moves to x=12.
        assert out.getpixel((11, 8))[:3] == (255, 0, 0)
        assert out.getpixel((13, 8))[:3] == (0, 0, 255)

    def test_invalid_zoom_and_fit_rejected(self):
        from PIL import Image

        img = Image.new("RGBA", (4, 4), (255, 0, 0, 255))
        with pytest.raises(ValueError):
            apply_image_crop(img, {"zoom": 0}, 4, 4)
        with pytest.raises(ValueError):
            apply_image_crop(img, {"zoom": 2}, 4, 4, fit="stretch")

    def test_missing_crop_keys_default_to_identity_transform(self):
        img = self._half_split(8, 8)
        out = apply_image_crop(img, {"flipH": True}, 8, 8, fit="none")
        assert out.getpixel((1, 4))[:3] == (0, 0, 255)

    def test_normalize_to_role_bakes_the_crop_into_the_strip(self):
        from PIL import Image

        w, h = ROLE_SIZES["strip"]
        src = Image.new("RGBA", (w, h), (255, 0, 0, 255))
        out = normalize_to_role(src, "strip", FACE_DARK, crop={"zoom": 1, "offsetX": 0.5, "offsetY": 0, "rotate": 0, "flipH": False, "flipV": False})
        # Shifted right by half: the left edge is transparent above the fade
        # (crop gaps stay transparent through the treatment pipeline).
        assert out.getpixel((10, 50))[3] == 0
        # Legible-strip fix: the strip pipeline now applies text protection
        # (flat global darken 0.25), so the revealed source is darkened —
        # 255 * (1 - 0.25) = 191 — not the raw upload colour.
        assert out.getpixel((w - 10, 50))[:3] == (191, 0, 0)

    def test_normalize_to_role_without_crop_stays_byte_identical(self):
        from PIL import Image

        w, h = ROLE_SIZES["strip"]
        src = Image.new("RGBA", (w, h), (255, 0, 0, 255))
        assert list(normalize_to_role(src, "strip", FACE_DARK).getdata()) == list(
            normalize_to_role(src, "strip", FACE_DARK, crop=None).getdata()
        )
