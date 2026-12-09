"""Regenerate the page background images from the report layout.

Each page background (Ledger_Illustrated_NN.png, 2x the page size) is drawn from
the visuals' positions, so the panels always match the grid:
  - sidebar: top part kept from the existing image (logo + nav icons),
    the rest filled with the plain sidebar colour
  - slicer band behind the slicers, KPI tiles behind the KPI cards,
    white panels with a tinted title strip behind every data visual

Run after moving or resizing visuals (Power BI Desktop closed):
    python HealthRetailers/tools/generate_backgrounds.py
Requires Pillow.
"""
import glob
import json
import os
import re

from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "HealthRetailers.Report")
PAGES = os.path.join(ROOT, "definition", "pages")
RES = os.path.join(ROOT, "StaticResources", "RegisteredResources")
S = 2  # image pixels per page pixel

BG = (0xEE, 0xF0, 0xF3)
BAND = (0xDE, 0xE7, 0xF7)
TILE_MAIN = (0x24, 0x48, 0xBA)   # first KPI of the row
TILE = (0xE0, 0xE9, 0xFF)
TINT = (0xE8, 0xEF, 0xFC)
BORDER = (0xDA, 0xDF, 0xE6)
ACCENT = (0xD9, 0xA0, 0x4A)
SIDEBAR_W, SIDEBAR_KEEP = 208, 600  # page px kept from the existing sidebar (logo + nav icons)
DATA_TYPES_EXCLUDED = {"card", "slicer", "textbox", "actionButton", "shape", "image"}


def is_kpi(t, p):
    return t == "card" and 90 <= p["height"] <= 130 and p["width"] <= 430 and p["y"] > 150


def background_name(page_json):
    m = re.search(r"Ledger_Illustrated_\d+\.png", json.dumps(page_json))
    return m.group(0) if m else None


def draw_page(page_dir, fallback_png):
    page = json.load(open(os.path.join(page_dir, "page.json"), encoding="utf-8"))
    name = background_name(page)
    if not name:
        return None
    W, H = page["width"] * S, page["height"] * S
    target = os.path.join(RES, name)
    source = Image.open(target if os.path.exists(target) else fallback_png).convert("RGB")

    im = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(im)
    keep = min(SIDEBAR_KEEP * S, source.height)
    im.paste(source.crop((0, 0, SIDEBAR_W * S, keep)), (0, 0))
    row = source.crop((0, keep - 1, SIDEBAR_W * S, keep))
    for y in range(keep, H):                      # plain sidebar below the nav
        im.paste(row, (0, y))

    visuals = []
    for f in glob.glob(os.path.join(page_dir, "visuals", "*", "visual.json")):
        v = json.load(open(f, encoding="utf-8"))
        visuals.append((v.get("visual", {}).get("visualType"), v["position"]))
    r = 11 * S
    slicers = [p for t, p in visuals if t == "slicer"]
    if slicers:
        top = min(p["y"] for p in slicers) - 8
        bottom = max(p["y"] + p["height"] for p in slicers) + 8
        d.rounded_rectangle((236 * S, top * S, (page["width"] - 16) * S, bottom * S), radius=r, fill=BAND)
    kpis = sorted((p for t, p in visuals if is_kpi(t, p)), key=lambda p: p["x"])
    for i, p in enumerate(kpis):
        x0, y0, x1, y1 = p["x"] * S, p["y"] * S, (p["x"] + p["width"]) * S, (p["y"] + p["height"]) * S
        d.rounded_rectangle((x0, y0, x1, y1), radius=r, fill=TILE_MAIN if i == 0 else TILE)
        ly = y1 - 12 * S
        d.line((x0 + 12 * S, ly, x1 - 12 * S, ly), fill=(0x5C, 0x75, 0xD0) if i == 0 else (0xB8, 0xC6, 0xE6), width=S)
        d.line((x0 + 12 * S, ly, x0 + 40 * S, ly), fill=ACCENT, width=2 * S)
    for t, p in visuals:
        if t in DATA_TYPES_EXCLUDED or not t:
            continue
        x0, y0, x1, y1 = p["x"] * S, p["y"] * S, (p["x"] + p["width"]) * S, (p["y"] + p["height"]) * S
        d.rounded_rectangle((x0, y0, x1, y1), radius=r, fill=TINT)
        d.rounded_rectangle((x0, y0 + 30 * S, x1, y1), radius=r, fill=(255, 255, 255))
        d.rectangle((x0, y0 + 30 * S, x1, y0 + 30 * S + r), fill=(255, 255, 255))
        d.line((x0, y0 + 30 * S, x1, y0 + 30 * S), fill=BORDER, width=S)
        d.rounded_rectangle((x0, y0, x1, y1), radius=r, outline=BORDER, width=S)
    im.save(target)
    return name


if __name__ == "__main__":
    order = json.load(open(os.path.join(PAGES, "pages.json"), encoding="utf-8"))["pageOrder"]
    fallback = os.path.join(RES, "Ledger_Illustrated_02.png")
    for pg in order:
        print(pg, draw_page(os.path.join(PAGES, pg), fallback))
