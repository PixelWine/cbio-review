#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
make_poster.py — 生成手机扫码入口图（带标题与步骤的二维码海报 PNG）

依赖：Pillow（仅生成时使用，不随页面发布）
二维码编码：qrcode-generator（npm 包，vendor/qrcode.js）通过 Node 生成 SVG，
再由 Pillow 栅格化（使用 PIL 的 ImageDraw 直接画模块，不依赖 cairo）。

用法：
  python make_poster.py
  # 可用环境变量 QR_URL 覆盖网址
"""
import os, sys, json, subprocess, shutil, tempfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
URL = os.environ.get("QR_URL", "https://pixelwine.github.io/cbio-review/")
VENDOR_QR = HERE / "vendor" / "qrcode.js"
OUT = HERE / "扫码打开-手机版.png"
OUT_SMALL = HERE / "icons" / "qr.png"

FONT_REG = r"C:\Windows\Fonts\msyh.ttc"
FONT_BOLD = r"C:\Windows\Fonts\msyhbd.ttc"


def font(size, bold=False):
    for p in ([FONT_BOLD, FONT_REG] if bold else [FONT_REG, FONT_BOLD]):
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def qr_matrix(text):
    """用 qrcode-generator（vendor/qrcode.js）生成模块矩阵。返回 list[list[bool]]。"""
    if not VENDOR_QR.exists():
        raise SystemExit("vendor/qrcode.js not found; run from repository root")
    script = (
        "const qrcode = require(process.argv[1]);"
        "const qr = qrcode(0, 'M'); qr.addData(process.argv[2]); qr.make();"
        "const n = qr.getModuleCount(); const rows = [];"
        "for (let r = 0; r < n; r++) { let s = ''; for (let c = 0; c < n; c++) s += qr.isDark(r, c) ? '1' : '0'; rows.push(s); }"
        "console.log(JSON.stringify(rows));"
    )
    r = subprocess.run(["node", "-e", script, str(VENDOR_QR), text], capture_output=True, text=True, check=True)
    return [[ch == "1" for ch in row] for row in json.loads(r.stdout)]


def draw_qr(draw, matrix, x, y, module, quiet=4, fg=(20, 28, 46), bg=(255, 255, 255)):
    n = len(matrix)
    total = (n + quiet * 2) * module
    draw.rounded_rectangle([x, y, x + total, y + total], radius=28, fill=bg)
    for r in range(n):
        for c in range(n):
            if matrix[r][c]:
                x0 = x + (c + quiet) * module
                y0 = y + (r + quiet) * module
                draw.rectangle([x0, y0, x0 + module - 1, y0 + module - 1], fill=fg)
    return total


def main():
    matrix = qr_matrix(URL)
    n = len(matrix)
    W, H = 1080, 1500
    img = Image.new("RGB", (W, H), (244, 246, 252))
    d = ImageDraw.Draw(img)

    # 顶部渐变条
    for yy in range(14):
        t = yy / 13
        d.rectangle([0, yy, W, yy + 1], fill=(int(75 + (123 - 75) * t), int(84 + (111 - 84) * t), int(230 + (240 - 230) * t)))
    d.rectangle([0, 0, W, 14], fill=(75, 84, 230))

    # 小标签
    d.rounded_rectangle([64, 62, 342, 114], radius=26, fill=(236, 238, 255))
    d.text((88, 70), "细胞生物学 · 在线版", font=font(30, True), fill=(75, 84, 230))

    # 主标题
    d.text((64, 150), "细胞生物学导论", font=font(86, True), fill=(20, 28, 46))
    d.text((64, 262), "互动复习 · 手机直接打开", font=font(58, True), fill=(20, 28, 46))
    d.text((66, 356), "1,025 道客观题  ·  157 个名词解释  ·  问答题专项", font=font(33), fill=(70, 82, 110))

    # 白色卡片
    d.rounded_rectangle([64, 440, W - 64, 1230], radius=44, fill=(255, 255, 255), outline=(226, 230, 246), width=2)
    qr_x, qr_y = 132, 500
    module = 9
    draw_qr(d, matrix, qr_x, qr_y, module, quiet=4)
    qr_side = (n + 8) * module
    # 右侧说明
    tx = qr_x + qr_side + 40
    d.text((tx, 560), "扫码开始复习", font=font(46, True), fill=(20, 28, 46))
    steps = ["1. 手机相机 / 微信扫一扫", "2. 打开公网网址，无需登录", "3. 可「添加到主屏幕」", "    断网也能继续刷题"]
    yy = 648
    for s in steps:
        d.text((tx, yy), s, font=font(28), fill=(58, 70, 97))
        yy += 58
    # URL 胶囊（放在卡片底部，居中，不超出卡片）
    url_text = URL
    f = font(27, True)
    tw = d.textlength(url_text, font=f)
    pill_x = (W - (tw + 56)) // 2
    d.rounded_rectangle([pill_x, 1040, pill_x + tw + 56, 1104], radius=18, fill=(236, 238, 255))
    d.text((pill_x + 28, 1054), url_text, font=f, fill=(75, 84, 230))
    tip = "手机扫码 或 长按识别二维码"
    tip_f = font(25)
    tw2 = d.textlength(tip, font=tip_f)
    d.text(((W - tw2) // 2, 1150), tip, font=tip_f, fill=(110, 120, 143))

    # 底部
    d.text((64, 1276), "用 GitHub Pages 发布 · 电脑与手机随时访问", font=font(31), fill=(70, 82, 110))
    d.text((64, 1334), "github.com/PixelWine/cbio-review", font=font(30, True), fill=(75, 84, 230))
    d.text((64, 1400), "扫描后如微信内显示异常，请点右上角「···」→ 在浏览器打开", font=font(26), fill=(110, 120, 143))

    img.save(OUT, optimize=True)
    print("poster:", OUT, img.size, OUT.stat().st_size, "bytes | modules:", n)

    # 小二维码（透明背景，白色底）
    small = Image.new("RGB", ((n + 8) * 8, (n + 8) * 8), (255, 255, 255))
    sd = ImageDraw.Draw(small)
    for r in range(n):
        for c in range(n):
            if matrix[r][c]:
                sd.rectangle([(c + 4) * 8, (r + 4) * 8, (c + 5) * 8 - 1, (r + 5) * 8 - 1], fill=(20, 28, 46))
    OUT_SMALL.parent.mkdir(exist_ok=True)
    small.save(OUT_SMALL, optimize=True)
    print("small:", OUT_SMALL, small.size)


if __name__ == "__main__":
    main()
