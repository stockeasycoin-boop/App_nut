#!/usr/bin/env python3
"""Generate Play Store graphics in Plate brand (cream paper, macro rings, nutrition UI)."""
from __future__ import annotations

import math
import os
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "store" / "graphics"

# Plate palette
INK = (38, 36, 31)
PAPER = (238, 234, 223)
CARD = (248, 246, 239)
LINE = (216, 210, 193)
PLUM = (107, 45, 92)
MUSTARD = (193, 147, 44)
TEAL = (47, 107, 94)
RUST = (166, 71, 43)
MUTED = (138, 133, 116)


def _font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = [
        "C:/Windows/Fonts/segoeuib.ttf" if bold else "C:/Windows/Fonts/segoeui.ttf",
        "C:/Windows/Fonts/georgiab.ttf" if bold else "C:/Windows/Fonts/georgia.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ]
    for path in candidates:
        if os.path.isfile(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def draw_macro_rings(
    draw: ImageDraw.ImageDraw,
    cx: int,
    cy: int,
    radii: list[int],
    colors: list[tuple[int, int, int]],
    widths: list[int],
    pcts: list[float],
) -> None:
    for r, color, w, pct in zip(radii, colors, widths, pcts):
        draw.ellipse((cx - r, cy - r, cx + r, cy + r), outline=LINE, width=w)
        if pct <= 0:
            continue
        extent = int(360 * min(1.0, pct))
        draw.arc((cx - r, cy - r, cx + r, cy + r), -90, -90 + extent, fill=color, width=w)


def icon_512() -> Image.Image:
    size = 512
    img = Image.new("RGB", (size, size), PAPER)
    draw = ImageDraw.Draw(img)
    cx, cy = size // 2, size // 2 + 10
    draw_macro_rings(
        draw,
        cx,
        cy,
        [185, 155, 125, 95],
        [PLUM, MUSTARD, TEAL, RUST],
        [22, 18, 14, 10],
        [0.72, 0.58, 0.45, 0.65],
    )
    draw.text((cx, cy - 6), "1,842", fill=INK, font=_font(52, True), anchor="mm")
    draw.text((cx, cy + 32), "kcal", fill=MUTED, font=_font(18), anchor="mm")

    # Plate rim
    plate_r = 210
    draw.ellipse(
        (cx - plate_r, cy - plate_r, cx + plate_r, cy + plate_r),
        outline=LINE,
        width=3,
    )

    title = _font(42, True)
    draw.text((cx, 52), "Plate", fill=INK, font=title, anchor="mm")
    tag = _font(14)
    draw.text((cx, 468), "protein · carbs · fat · fiber", fill=MUTED, font=tag, anchor="mm")
    legend_y = 430
    for i, (label, col) in enumerate(
        [("P 62g", PLUM), ("C 198g", MUSTARD), ("F 54g", TEAL), ("Fi 28g", RUST)]
    ):
        x = 96 + i * 82
        draw.ellipse((x, legend_y, x + 10, legend_y + 10), fill=col)
        draw.text((x + 14, legend_y - 2), label, fill=INK, font=_font(13))
    return img


def feature_1024x500() -> Image.Image:
    w, h = 1024, 500
    img = Image.new("RGB", (w, h), PAPER)
    draw = ImageDraw.Draw(img)

    # Phone frame
    pw, ph = 260, 460
    px, py = 72, 20
    draw.rounded_rectangle((px, py, px + pw, py + ph), radius=28, fill=CARD, outline=LINE, width=2)
    inner = 12
    draw.rectangle((px + inner, py + 56, px + pw - inner, py + ph - inner), fill=PAPER)

    # Mini app UI
    ux = px + inner + 8
    uy = py + 64
    draw.text((ux + 90, uy), "Plate", fill=INK, font=_font(28, True), anchor="mm")
    draw.text(
        (ux + 90, uy + 22),
        "what's on your plate",
        fill=MUTED,
        font=_font(11),
        anchor="mm",
    )

    ring_cx, ring_cy = ux + 90, uy + 130
    draw_macro_rings(
        draw,
        ring_cx,
        ring_cy,
        [58, 48, 38, 30],
        [PLUM, MUSTARD, TEAL, RUST],
        [8, 7, 6, 5],
        [0.7, 0.55, 0.5, 0.6],
    )
    draw.text((ring_cx, ring_cy - 4), "1,842", fill=INK, font=_font(22, True), anchor="mm")

    # Macro bars card
    card_x1, card_y1 = ux + 10, uy + 200
    card_x2, card_y2 = ux + 210, uy + 300
    draw.rounded_rectangle((card_x1, card_y1, card_x2, card_y2), radius=12, fill=CARD, outline=LINE)
    draw.text((card_x1 + 12, card_y1 + 10), "MACROS", fill=MUTED, font=_font(10))
    bars = [("Protein", 0.78, PLUM, "62g"), ("Carbs", 0.62, MUSTARD, "198g"), ("Fat", 0.48, TEAL, "54g")]
    for i, (name, pct, col, amt) in enumerate(bars):
        by = card_y1 + 32 + i * 22
        draw.text((card_x1 + 12, by), name, fill=INK, font=_font(11))
        draw.text((card_x2 - 12, by), amt, fill=MUTED, font=_font(11), anchor="ra")
        bx1, bx2 = card_x1 + 12, card_x2 - 12
        draw.rounded_rectangle((bx1, by + 14, bx2, by + 20), radius=3, fill=LINE)
        draw.rounded_rectangle((bx1, by + 14, bx1 + int((bx2 - bx1) * pct), by + 20), radius=3, fill=col)

    # Micros card
    micro_y1, micro_y2 = uy + 308, uy + 400
    draw.rounded_rectangle((card_x1, micro_y1, card_x2, micro_y2), radius=12, fill=CARD, outline=LINE)
    draw.text((card_x1 + 12, micro_y1 + 8), "MICRONUTRIENTS", fill=MUTED, font=_font(10))
    micros = ["Vitamin C", "Iron", "Calcium", "Potassium"]
    for i, m in enumerate(micros):
        draw.text((card_x1 + 12, micro_y1 + 28 + i * 18), m, fill=INK, font=_font(10))

    draw.rounded_rectangle((card_x1, uy + 408, card_x2, uy + 438), radius=10, fill=INK)
    draw.text(
        (ux + 110, uy + 422),
        "+ Log food",
        fill=PAPER,
        font=_font(13, True),
        anchor="mm",
    )

    # Right copy
    tx = 400
    draw.text((tx, 120), "Plate", fill=INK, font=_font(56, True))
    draw.text(
        (tx, 175),
        "Snap a meal. Track calories,\nmacros & micronutrients.",
        fill=INK,
        font=_font(24),
    )
    draw.text(
        (tx, 270),
        "Photo · describe · manual entry",
        fill=MUTED,
        font=_font(18),
    )
    chips = ["Protein", "Carbs", "Fat", "Fiber", "Sugar", "Sodium", "Vitamins", "Minerals"]
    cx, cy = tx, 330
    row = 0
    col = 0
    for chip in chips:
        tw = draw.textlength(chip, font=_font(14)) + 20
        x = cx + col
        y = cy + row * 34
        if x + tw > w - 40:
            col = 0
            row += 1
            x = cx
            y = cy + row * 34
        draw.rounded_rectangle((x, y, x + tw, y + 26), radius=13, fill=CARD, outline=LINE)
        draw.text((x + 10, y + 5), chip, fill=PLUM if chip == "Protein" else INK, font=_font(14))
        col += tw + 8
    draw.text((tx, h - 50), "com.stockeasy.plate", fill=MUTED, font=_font(14))
    return img


def phone_screenshot(name: str, variant: str) -> Image.Image:
    """1080x1920 Play Store phone screenshot mockups."""
    w, h = 1080, 1920
    img = Image.new("RGB", (w, h), PAPER)
    draw = ImageDraw.Draw(img)
    pad = 80
    draw.text((pad, 120), "Plate", fill=INK, font=_font(72, True))
    draw.text(
        (pad, 210),
        "a running tally of what's on your plate",
        fill=MUTED,
        font=_font(28),
    )

    if variant == "dashboard":
        cx, cy = w // 2, 520
        draw.rounded_rectangle((pad, 300, w - pad, 820), radius=24, fill=CARD, outline=LINE, width=2)
        draw_macro_rings(draw, cx, cy, [220, 185, 150, 115], [PLUM, MUSTARD, TEAL, RUST], [28, 24, 20, 16], [0.72, 0.6, 0.48, 0.68])
        draw.text((cx, cy - 8), "1,842", fill=INK, font=_font(64, True), anchor="mm")
        draw.text((cx, cy + 48), "of 2,000 kcal", fill=MUTED, font=_font(26), anchor="mm")
        legends = [("Protein 62g", PLUM), ("Carbs 198g", MUSTARD), ("Fat 54g", TEAL), ("Fiber 28g", RUST)]
        for i, (lab, col) in enumerate(legends):
            lx = pad + 40 + (i % 2) * 420
            ly = 720 + (i // 2) * 44
            draw.ellipse((lx, ly, lx + 16, ly + 16), fill=col)
            draw.text((lx + 26, ly - 4), lab, fill=INK, font=_font(26))

        draw.rounded_rectangle((pad, 860, w - pad, 1100), radius=24, fill=CARD, outline=LINE)
        draw.text((pad + 32, 890), "LIMITS", fill=MUTED, font=_font(22))
        limits = [("Sugar", 0.45, "22g / 50g"), ("Sodium", 0.55, "1,280mg / 2,300mg")]
        for i, (lab, pct, amt) in enumerate(limits):
            y = 950 + i * 90
            draw.text((pad + 32, y), lab, fill=INK, font=_font(28))
            draw.text((w - pad - 32, y), amt, fill=MUTED, font=_font(26), anchor="ra")
            bx1, bx2 = pad + 32, w - pad - 32
            draw.rounded_rectangle((bx1, y + 40, bx2, y + 58), radius=6, fill=LINE)
            draw.rounded_rectangle((bx1, y + 40, bx1 + int((bx2 - bx1) * pct), y + 58), radius=6, fill=RUST if i == 0 else MUSTARD)

        draw.rounded_rectangle((pad, 1130, w - pad, 1420), radius=24, fill=CARD, outline=LINE)
        draw.text((pad + 32, 1160), "MICRONUTRIENTS", fill=MUTED, font=_font(22))
        micro_list = [
            ("Vitamin C", 0.8, "72mg"),
            ("Iron", 0.6, "11mg"),
            ("Calcium", 0.55, "550mg"),
            ("Potassium", 0.7, "2,380mg"),
        ]
        for i, (lab, pct, amt) in enumerate(micro_list):
            y = 1220 + i * 48
            draw.text((pad + 32, y), lab, fill=INK, font=_font(24))
            draw.text((w - pad - 32, y), amt, fill=MUTED, font=_font(24), anchor="ra")
            bx1, bx2 = pad + 32, w - pad - 32
            draw.rounded_rectangle((bx1, y + 30, bx2, y + 42), radius=4, fill=LINE)
            draw.rounded_rectangle((bx1, y + 30, bx1 + int((bx2 - bx1) * pct), y + 42), radius=4, fill=TEAL)

    elif variant == "log":
        draw.rounded_rectangle((pad, 320, w - pad, 700), radius=24, fill=CARD, outline=LINE)
        draw.text((pad + 32, 360), "Today's log", fill=MUTED, font=_font(22))
        meals = [
            ("Grilled chicken salad", "420 kcal · 38g protein"),
            ("Dosa + sambar", "310 kcal · 9g protein"),
            ("Greek yogurt & berries", "180 kcal · 15g protein"),
        ]
        for i, (title, sub) in enumerate(meals):
            y = 430 + i * 90
            draw.text((pad + 32, y), title, fill=INK, font=_font(30, True))
            draw.text((pad + 32, y + 40), sub, fill=MUTED, font=_font(24))
        draw.rounded_rectangle((pad, 760, w - pad, 880), radius=16, fill=INK)
        draw.text((w // 2, 820), "+ Log food", fill=PAPER, font=_font(36, True), anchor="mm")
        draw.text((pad + 32, 940), "Rank B · 4,280 XP · 12d streak", fill=PLUM, font=_font(26))

    elif variant == "meal":
        draw.rounded_rectangle((pad, 320, w - pad, 900), radius=24, fill=CARD, outline=LINE)
        draw.text((pad + 32, 360), "Meal suggestion · Hyderabad", fill=MUTED, font=_font(22))
        draw.text((pad + 32, 420), "Paneer curry with roti", fill=INK, font=_font(40, True))
        draw.text((pad + 32, 490), "~32g protein · dinner", fill=TEAL, font=_font(28))
        draw.text(
            (pad + 32, 560),
            "High-protein vegetarian option — easy at\nhome or local tiffin centres.",
            fill=INK,
            font=_font(26),
        )
        draw.rounded_rectangle((pad + 32, 680, w - pad - 32, 760), radius=12, fill="#e9efe8", outline=TEAL)
        draw.text((pad + 52, 710), "Protein vs rank target: 54g / 112g", fill=TEAL, font=_font(24))

    draw.rounded_rectangle((pad, h - 160, w - pad, h - 80), radius=20, fill=CARD, outline=LINE)
    draw.text((w // 2, h - 120), "On-device only · Groq optional", fill=MUTED, font=_font(24), anchor="mm")
    return img


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    outputs = [
        ("play-hires-icon-512.png", icon_512()),
        ("play-feature-graphic-1024x500.png", feature_1024x500()),
        ("phone-screenshot-dashboard-1080x1920.png", phone_screenshot("dashboard", "dashboard")),
        ("phone-screenshot-log-1080x1920.png", phone_screenshot("log", "log")),
        ("phone-screenshot-nutrition-1080x1920.png", phone_screenshot("nutrition", "meal")),
    ]
    for fname, im in outputs:
        path = OUT / fname
        im.save(path, "PNG", optimize=True)
        print(f"Wrote {path} ({im.size[0]}x{im.size[1]})")


if __name__ == "__main__":
    main()