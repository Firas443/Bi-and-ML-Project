"""Regenerate the page background images from the report layout.

Each page background (Ledger_Illustrated_NN.png, 2x the page size) is drawn from
the visuals' positions, so the panels always match the grid:
  - sidebar: logo kept from the existing image, the rest plain sidebar colour;
    nav icons (tools/nav_icons.png) pasted beside each main nav button,
    highlighted for the current page (or its parent for a detail page)
  - content area: soft vertical gradient with a faint dot grid
  - header band (report signature): navy like the sidebar, brightening to the
    brand blue on the right, with clipped decorative rings
  - slicer band, KPI tiles (accent bar, clipped rings) and white panels with a
    tinted title strip and accent tab, all on one soft shadow layer

Run after moving or resizing visuals (Power BI Desktop closed):
    python HealthRetailers/tools/generate_backgrounds.py
Requires Pillow.
"""
import glob
import json
import os
import re

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "HealthRetailers.Report")
PAGES = os.path.join(ROOT, "definition", "pages")
RES = os.path.join(ROOT, "StaticResources", "RegisteredResources")
S = 2  # image pixels per page pixel

BG_TOP, BG_BOTTOM = (0xF2, 0xF5, 0xFA), (0xE5, 0xEA, 0xF2)
DOT = (0xD9, 0xE0, 0xEB)
NAVY = (0x18, 0x25, 0x37)        # sidebar colour; header text sits on it
SHADOW = (0x1A, 0x2B, 0x4A)
HEADER = (12, 120)               # page px: header band top/bottom
BAND = (0xDE, 0xE7, 0xF7)
TILE_MAIN = (0x24, 0x48, 0xBA)   # first KPI of the row
TILE = (0xE0, 0xE9, 0xFF)
TINT = (0xE8, 0xEF, 0xFC)
BORDER = (0xDA, 0xDF, 0xE6)
SIDEBAR_W, SIDEBAR_KEEP = 208, 172  # page px kept from the existing sidebar (logo + top rule)
SEPARATOR = (0x34, 0x4D, 0x68)
CONNECTOR_ON = (0x9F, 0xB6, 0xF5)  # connector of the current detail page
GROUP, GROUP_ON, GROUP_EDGE = (0x1F, 0x2F, 0x45), (0x22, 0x35, 0x50), (0x3A, 0x55, 0x80)  # dashboard + detail card
TAB = (0x29, 0x3C, 0x56)          # nested detail tab
NAV_ICONS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "nav_icons.png")  # 7 icons x (normal, active), 31x44 page px each
MAIN_PAGES = ["01_synthese", "02_commercial", "03_clients", "04_stock", "05_paiements", "06_achats", "07_documents"]
PARENT = {"08_detail_produits": "01_synthese", "10_detail_commercial": "02_commercial", "11_detail_clients": "03_clients",
          "12_detail_stock": "04_stock", "13_detail_paiements": "05_paiements", "14_detail_achats": "06_achats",
          "15_detail_reglements": "07_documents"}
DATA_TYPES_EXCLUDED = {"card", "slicer", "textbox", "actionButton", "shape", "image"}


def is_kpi(t, p):
    return t == "card" and 90 <= p["height"] <= 130 and p["width"] <= 430 and p["y"] > 150


def background_name(page_json):
    m = re.search(r"Ledger_Illustrated_\d+\.png", json.dumps(page_json))
    return m.group(0) if m else None


def draw_nav(im, page, page_dir):
    """Sidebar: icon beside each main nav button (active = current page or its parent),
    a tree connector from the parent icon to each detail sub-item, and the rule above the clear button."""
    icons = Image.open(NAV_ICONS).convert("RGB")
    active = PARENT.get(page["name"], page["name"])
    d = ImageDraw.Draw(im)
    buttons = {}                                   # navigation target -> position, sidebar buttons only
    for f in glob.glob(os.path.join(page_dir, "visuals", "*", "visual.json")):
        v = json.load(open(f, encoding="utf-8"))
        p, s = v["position"], json.dumps(v)
        if v.get("visual", {}).get("visualType") != "actionButton" or p["x"] >= SIDEBAR_W:
            continue
        if "ClearAllSlicers" in s:
            y = (p["y"] - 19) * S
            d.rectangle((24 * S, y, 186 * S + 1, y + S - 1), fill=SEPARATOR)
        target = re.search(r"navigationSection.*?'(\w+)'", s)
        if target:
            buttons[target.group(1)] = p
    children = {PARENT[t]: p for t, p in buttons.items() if PARENT.get(t) in buttons}
    for target, p in buttons.items():                # group card + nested tab (drawn before icons)
        if target in children:
            sub = children[target]
            on = active == target
            d.rounded_rectangle((6 * S, (p["y"] - 4) * S, 200 * S, (sub["y"] + sub["height"] + 4) * S),
                                radius=10 * S, fill=GROUP_ON if on else GROUP, outline=GROUP_EDGE if on else None, width=S)
            tab = (sub["x"] * S, sub["y"] * S, (sub["x"] + sub["width"]) * S, (sub["y"] + sub["height"]) * S)
            d.rounded_rectangle(tab, radius=8 * S, fill=TAB)
            d.rounded_rectangle((tab[0] - 7 * S, tab[1] + 7 * S, tab[0] - 5 * S, tab[3] - 7 * S),
                                radius=S, fill=CONNECTOR_ON if on else SEPARATOR)   # nesting rail
    for target, p in buttons.items():
        if target in MAIN_PAGES:
            i = MAIN_PAGES.index(target)
            row = 1 if target == active else 0
            icon = icons.crop((i * 31 * S, row * 44 * S, (i + 1) * 31 * S, (row + 1) * 44 * S))
            bg = Image.new("RGB", icon.size, NAVY)
            mask = ImageChops.difference(icon, bg).convert("L").point(lambda v: 255 if v > 4 else 0)
            im.paste(icon, (0, round(p["y"] + p["height"] / 2 - 22) * S), mask.filter(ImageFilter.MaxFilter(3)))


def draw_page(page_dir, fallback_png):
    page = json.load(open(os.path.join(page_dir, "page.json"), encoding="utf-8"))
    name = background_name(page)
    if not name:
        return None
    W, H = page["width"] * S, page["height"] * S
    target = os.path.join(RES, name)
    source = Image.open(target if os.path.exists(target) else fallback_png).convert("RGB")

    im = Image.new("RGB", (W, H))
    d = ImageDraw.Draw(im)
    for y in range(H):                            # content gradient
        t = y / (H - 1)
        d.line((0, y, W, y), fill=tuple(round(a + (b - a) * t) for a, b in zip(BG_TOP, BG_BOTTOM)))
    for y in range(HEADER[1] * S, H, 20 * S):     # faint dot grid
        for x in range((SIDEBAR_W + 28) * S, W, 20 * S):
            d.ellipse((x, y, x + S, y + S), fill=DOT)
    keep = min(SIDEBAR_KEEP * S, source.height)
    im.paste(source.crop((0, 0, SIDEBAR_W * S, keep)), (0, 0))
    row = source.crop((0, keep - 1, SIDEBAR_W * S, keep))
    for y in range(keep, H):                      # plain sidebar below the logo
        im.paste(row, (0, y))
    draw_nav(im, page, page_dir)

    visuals = []
    for f in glob.glob(os.path.join(page_dir, "visuals", "*", "visual.json")):
        v = json.load(open(f, encoding="utf-8"))
        visuals.append((v.get("visual", {}).get("visualType"), v["position"]))
    r = 11 * S
    box = lambda p: (p["x"] * S, p["y"] * S, (p["x"] + p["width"]) * S, (p["y"] + p["height"]) * S)
    slicers = [p for t, p in visuals if t == "slicer"]
    band = None
    if slicers:
        top = min(p["y"] for p in slicers) - 8
        bottom = max(p["y"] + p["height"] for p in slicers) + 8
        band = (236 * S, top * S, (page["width"] - 16) * S, bottom * S)
    kpis = [box(p) for p in sorted((p for t, p in visuals if is_kpi(t, p)), key=lambda p: p["x"])]
    panels = [box(p) for t, p in visuals if t and t not in DATA_TYPES_EXCLUDED]
    header = (236 * S, HEADER[0] * S, (page["width"] - 16) * S, HEADER[1] * S)

    # one blurred shadow layer under every surface
    mask = Image.new("L", (W, H), 0)
    md = ImageDraw.Draw(mask)
    for b in [header] + ([band] if band else []) + kpis + panels:
        md.rounded_rectangle((b[0], b[1] + 4 * S, b[2], b[3] + 4 * S), radius=r, fill=60)
    im.paste(SHADOW, (0, 0), mask.filter(ImageFilter.GaussianBlur(7 * S)))

    # header band: navy under the text, brand blue on the far right
    grad = Image.new("RGB", (header[2] - header[0], header[3] - header[1]), NAVY)
    gd = ImageDraw.Draw(grad)
    split = int(grad.width * 0.62)
    for x in range(split, grad.width):
        t = (x - split) / (grad.width - split)
        gd.line((x, 0, x, grad.height), fill=tuple(round(a + (b - a) * t) for a, b in zip(NAVY, TILE_MAIN)))
    hm = Image.new("L", grad.size, 0)
    ImageDraw.Draw(hm).rounded_rectangle((0, 0, grad.width - 1, grad.height - 1), radius=r, fill=255)
    im.paste(grad, header[:2], hm)

    # decorative rings, clipped to the header and the KPI tiles
    deco = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    dd = ImageDraw.Draw(deco)
    clip = Image.new("L", (W, H), 0)
    cd = ImageDraw.Draw(clip)
    cd.rounded_rectangle(header, radius=r, fill=255)
    hx, hy = header[2] - 70 * S, header[1] + 10 * S
    for rad, a in ((95, 40), (60, 28), (130, 18)):
        dd.ellipse((hx - rad * S, hy - rad * S, hx + rad * S, hy + rad * S), outline=(255, 255, 255, a), width=2 * S)
    dd.ellipse((hx - 210 * S, hy + 30 * S, hx - 150 * S, hy + 90 * S), fill=(255, 255, 255, 14))

    d = ImageDraw.Draw(im)
    if band:
        d.rounded_rectangle(band, radius=r, fill=BAND)
    for i, b in enumerate(kpis):
        x0, y0, x1, y1 = b
        d.rounded_rectangle(b, radius=r, fill=TILE_MAIN if i == 0 else TILE)
        d.rounded_rectangle((x0, y0 + 14 * S, x0 + 4 * S, y1 - 14 * S), radius=2 * S,
                            fill=(0x9F, 0xB6, 0xF5) if i == 0 else TILE_MAIN)
        cd.rounded_rectangle(b, radius=r, fill=255)
        ring = (255, 255, 255, 34) if i == 0 else (0x24, 0x48, 0xBA, 22)
        cx, cy = x1 - 18 * S, y1 - 6 * S
        for rad in (34, 52):
            dd.ellipse((cx - rad * S, cy - rad * S, cx + rad * S, cy + rad * S), outline=ring, width=2 * S)
    deco.putalpha(ImageChops.multiply(deco.getchannel("A"), clip))
    im = Image.alpha_composite(im.convert("RGBA"), deco).convert("RGB")

    d = ImageDraw.Draw(im)
    for b in panels:
        x0, y0, x1, y1 = b
        d.rounded_rectangle(b, radius=r, fill=TINT)
        d.rounded_rectangle((x0, y0 + 30 * S, x1, y1), radius=r, fill=(255, 255, 255))
        d.rectangle((x0, y0 + 30 * S, x1, y0 + 30 * S + r), fill=(255, 255, 255))
        d.line((x0, y0 + 30 * S, x1, y0 + 30 * S), fill=BORDER, width=S)
        d.rounded_rectangle(b, radius=r, outline=BORDER, width=S)
        d.rounded_rectangle((x0, y0 + 8 * S, x0 + 4 * S, y0 + 22 * S), radius=2 * S, fill=TILE_MAIN)  # accent tab
    im.save(target)
    return name


if __name__ == "__main__":
    order = json.load(open(os.path.join(PAGES, "pages.json"), encoding="utf-8"))["pageOrder"]
    fallback = os.path.join(RES, "Ledger_Illustrated_02.png")
    for pg in order:
        print(pg, draw_page(os.path.join(PAGES, pg), fallback))
