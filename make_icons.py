#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
make_icons.py — 用 Pillow 生成在线版图标（渐变底 + 「生」字 / 细胞圆环）

生成：
  icons/favicon.svg
  icons/favicon-32.png
  icons/apple-touch-icon.png   (180x180，不透明)
  icons/icon-192.png           (192x192，圆角透明)
  icons/icon-512.png           (512x512，圆角透明)
  icons/icon-maskable-512.png  (512x512，满版不透明，内容在安全区)

用法（任意带 Pillow 的 Python 3）：
  python make_icons.py
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = Path(__file__).resolve().parent
OUT = HERE / "icons"
OUT.mkdir(exist_ok=True)

BRAND = (75, 84, 230)
BRAND2 = (123, 111, 240)
TEAL = (14, 159, 159)

FONT_CANDIDATES = [
    r"C:\Windows\Fonts\msyhbd.ttc",
    r"C:\Windows\Fonts\msyh.ttc",
    "/System/Library/Fonts/PingFang.ttc",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc",
]


def load_font(size):
    for p in FONT_CANDIDATES:
        if Path(p).exists():
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                pass
    return ImageFont.load_default()


def gradient(w, h, a=BRAND, b=BRAND2):
    img = Image.new("RGB", (w, h), a)
    px = img.load()
    for y in range(h):
        for x in range(w):
            t = (x / max(1, w - 1) + y / max(1, h - 1)) / 2
            px[x, y] = (
                int(a[0] + (b[0] - a[0]) * t),
                int(a[1] + (b[1] - a[1]) * t),
                int(a[2] + (b[2] - a[2]) * t),
            )
    return img


def glyph_layer(size, glyph_scale=0.56, ring=True):
    """透明图层：白色「生」字 + 细细胞圆环。返回 RGBA。"""
    layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    cx = cy = size / 2
    if ring:
        r = size * 0.335
        lw = max(2, int(size * 0.022))
        d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(255, 255, 255, 92), width=lw)
        # 小“细胞器”点缀
        dot_r = size * 0.026
        d.ellipse([cx + r * 0.72 - dot_r, cy - r * 0.72 - dot_r, cx + r * 0.72 + dot_r, cy - r * 0.72 + dot_r],
                  fill=(255, 255, 255, 190))
        d.ellipse([cx - r * 0.78 - dot_r * 0.8, cy + r * 0.62 - dot_r * 0.8, cx - r * 0.78 + dot_r * 0.8, cy + r * 0.62 + dot_r * 0.8],
                  fill=(255, 255, 255, 150))
    font = load_font(int(size * glyph_scale))
    text = "生"
    bbox = d.textbbox((0, 0), text, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    d.text((cx - tw / 2 - bbox[0], cy - th / 2 - bbox[1]), text, font=font, fill=(255, 255, 255, 255))
    return layer


def rounded_mask(size, radius):
    m = Image.new("L", (size, size), 0)
    d = ImageDraw.Draw(m)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=255)
    return m


def make_icon(size, rounded=True, glyph_scale=0.56, ring=True):
    bg = gradient(size, size).convert("RGBA")
    bg.alpha_composite(glyph_layer(size, glyph_scale=glyph_scale, ring=ring))
    if rounded:
        bg.putalpha(rounded_mask(size, int(size * 0.225)))
    return bg


# 标准图标（圆角）
for s in (192, 512):
    make_icon(s).save(OUT / f"icon-{s}.png", optimize=True)

# maskable：满版，安全区（中央 80%）内放内容
make_icon(512, rounded=False, glyph_scale=0.46, ring=True).save(OUT / "icon-maskable-512.png", optimize=True)

# apple-touch-icon：不透明方形
make_icon(180, rounded=False, glyph_scale=0.54, ring=True).save(OUT / "apple-touch-icon.png", optimize=True)

# favicon 32
make_icon(32, rounded=True, glyph_scale=0.60, ring=False).save(OUT / "favicon-32.png", optimize=True)

# favicon.svg
svg = (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
    "<defs><linearGradient id=\"g\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\">"
    f'<stop offset="0" stop-color="#{BRAND[0]:02x}{BRAND[1]:02x}{BRAND[2]:02x}"/>'
    f'<stop offset="1" stop-color="#{BRAND2[0]:02x}{BRAND2[1]:02x}{BRAND2[2]:02x}"/>'
    "</linearGradient></defs>"
    '<rect width="64" height="64" rx="14" fill="url(#g)"/>'
    '<circle cx="32" cy="32" r="21" fill="none" stroke="#ffffff" stroke-opacity=".32" stroke-width="1.4"/>'
    '<text x="32" y="42" text-anchor="middle" font-size="34" font-weight="700" '
    'font-family="Microsoft YaHei,PingFang SC,Noto Sans CJK SC,sans-serif" fill="#ffffff">生</text>'
    "</svg>"
)
(OUT / "favicon.svg").write_text(svg, encoding="utf-8")

print("icons written to", OUT)
for p in sorted(OUT.iterdir()):
    print(" ", p.name, p.stat().st_size)
