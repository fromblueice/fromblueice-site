#!/usr/bin/env python3
"""Build photos/ (WebP images + photos.json) for the meteorite pages. Proof of concept.

Source: NASA JSC Antarctic Meteorite catalog (curator.jsc.nasa.gov/antmet/samples/petdes.cfm?sample=<ID>).
  - field photos: ANSMET images, "available for use through the public domain, but must be credited with
    the following statement" (https://curator.jsc.nasa.gov/antmet/collection_curation.cfm?section=fieldimages)
  - lab photos: NASA JSC photos (NASA content is generally not subject to copyright in the US;
    https://www.nasa.gov/nasa-brand-center/images-and-media/)
Only these two kinds are used. Nothing else is hosted. Re-run: python3 make_photos.py (needs network the first time).
"""
import json, re, subprocess, sys, urllib.request
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "photos"
CACHE = Path("/workspace/antmet-photos-research/dl")  # downloaded originals (kept outside the site)
SEL = json.load(open("/workspace/antmet-photos-research/sel.json"))
BASE = "https://curator.jsc.nasa.gov/antmet/samples/"
MAX_SIDE, MAX_BYTES = 800, 100_000

FIELD_CREDIT = ("Image courtesy of the ANSMET (Antarctic Search for Meteorites) Program, Case Western Reserve "
                "University, the University of Utah, and NASA Johnson Space Center Astromaterials Curation Group")
CREDITS = {
    "lab": {"credit": "Photo: NASA Johnson Space Center, Astromaterials Acquisition and Curation Office",
            "terms": "NASA content is generally not subject to copyright in the United States; see the "
                     "NASA media usage guidelines.",
            "terms_url": "https://www.nasa.gov/nasa-brand-center/images-and-media/"},
    "field": {"credit": FIELD_CREDIT,
              "terms": "Public-domain use with this credit, per the ANSMET usage guidelines at NASA JSC.",
              "terms_url": "https://curator.jsc.nasa.gov/antmet/collection_curation.cfm?section=fieldimages"},
}

# Manual overrides after looking at the images: DOM 18545's first lab photo shows ~15 different meteorites;
# MIL 05035's first field photo shows a person's boots rather than the rock.
OVERRIDE = {("DOM18545", "lab"): "DOM18545_0_1.jpg", ("MIL05035", "field"): "MIL05035field.jpg"}


def fetch(sid, kind, name):
    p = CACHE / f"{sid}__{kind}__{name}"
    if not p.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        urllib.request.urlretrieve(BASE + "images/" + name, p)
    return p


def to_webp(src, dest):
    im = Image.open(src).convert("RGB")
    im.thumbnail((MAX_SIDE, MAX_SIDE), Image.LANCZOS)
    for q in (80, 72, 65, 58, 50, 42, 35):
        im.save(dest, "WEBP", quality=q, method=6)
        if dest.stat().st_size <= MAX_BYTES:
            break
    return im.size


def clean_title(t):
    t = re.sub(r"^[A-C]?\d+\.\s*", "", t or "").strip()
    return t


items = {}
for sid, x in SEL.items():
    out = []
    for kind in ("lab", "field"):
        ent = x.get(kind)
        name = OVERRIDE.get((sid, kind), ent[0] if ent else None)
        if not name:
            continue
        title = ent[1] if ent else ""
        src = fetch(sid, kind, name)
        dest = OUT / f"{sid}-{kind}.webp"
        w, h = to_webp(src, dest)
        rec = {"f": dest.name, "k": kind, "w": w, "h": h, "src": f"{BASE}antmet_img.cfm?image={name}&sample={sid}"}
        if kind == "lab":
            nid = re.search(r"(S\d\d-\d{5})", name)
            rec["t"] = clean_title(title) or "Lab photo"
            if nid:
                rec["n"] = nid.group(1)
        else:
            m = re.search(r"Field Number:\s*(\d+)", title or "")
            n2 = re.search(r"(jsc\d{4}e\d+|sc\d{4}e\d+)", name, re.I) or re.search(r"NASA Photo Number:\s*(\w+)", title or "")
            rec["t"] = "Field photo, " + ("field number " + m.group(1) if m else "as found on the ice")
            if n2:
                rec["n"] = n2.group(1) if n2.lastindex is None else n2.group(1)
        out.append(rec)
    if out:
        items[sid] = {"page": f"{BASE}petdes.cfm?sample={sid}", "p": out}

json.dump({"credits": CREDITS, "items": items}, open(OUT / "photos.json", "w"), indent=0, separators=(",", ":"))
tot = sum(p.stat().st_size for p in OUT.glob("*.webp"))
print(len(items), "meteorites,", sum(len(v["p"]) for v in items.values()), "images,", tot // 1024, "KB total,",
      "max", max(p.stat().st_size for p in OUT.glob("*.webp")) // 1024, "KB")
