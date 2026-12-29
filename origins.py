"""Origin (parent-body) groups for the ANSMET catalog, derived from the NASA classification fields.

Groups are broad and conventional: they say which kind of body a meteorite class is
generally attributed to, not a per-specimen proof. Terrestrial rocks and unclassified
items are kept in their own group so they are never counted as meteorites.
"""
from __future__ import annotations
import re

# (id, short label, long label, note, colour). Order = legend order (rarest first).
# Palette: Okabe-Ito / Paul Tol colour-blind-safe hues, varied in lightness; the legend,
# tooltips and tables always carry the text label as well, so colour is never the only cue.
ORIGINS = [
    ("mars", "Mars", "Mars (SNC meteorites)",
     "Shergottites, nakhlites, chassignites and related Martian meteorites.", "#D55E00"),
    ("moon", "Moon", "Moon (lunar meteorites)",
     "Lunar basalts, breccias and regolith breccias.", "#F0E442"),
    ("vesta", "Vesta (HED)", "Vesta (HED group)",
     "Howardites, eucrites and diogenites; commonly attributed to asteroid 4 Vesta.", "#CC79A7"),
    ("iron", "Irons", "Iron meteorites",
     "Fragments of metallic cores of differentiated asteroids.", "#B0B7C3"),
    ("si", "Stony-irons", "Stony-iron meteorites",
     "Pallasites and mesosiderites.", "#882255"),
    ("ach", "Other achondrites", "Other achondrites",
     "Ureilites, aubrites, acapulcoites, lodranites, winonaites, brachinites, angrites and ungrouped achondrites.", "#44AA99"),
    ("c", "Carbonaceous chondrites", "Carbonaceous chondrites",
     "CI, CM, CO, CV, CK, CR, CH, CB and ungrouped carbonaceous chondrites.", "#117733"),
    ("e", "Enstatite chondrites", "Enstatite chondrites",
     "EH and EL chondrites.", "#E69F00"),
    ("oth", "Other chondrites", "Other chondrites (R, ungrouped)",
     "R chondrites, Kakangari-like and other ungrouped chondrites.", "#8C6D31"),
    ("h", "Ordinary chondrite H", "Ordinary chondrites, H group",
     "High-iron ordinary chondrites.", "#56B4E9"),
    ("l", "Ordinary chondrite L", "Ordinary chondrites, L group",
     "Low-iron ordinary chondrites.", "#3F5BD6"),
    ("ll", "Ordinary chondrite LL", "Ordinary chondrites, LL group",
     "Low-iron, low-metal ordinary chondrites.", "#D6E9F8"),
    ("na", "Terrestrial / unclassified", "Terrestrial rock or unclassified",
     "Terrestrial rocks, fusion crust, metal fragments and NIPR-collection items without a class; not counted as meteorites of known origin.", "#6B6B6B"),
]
ORIGIN_IDS = [o[0] for o in ORIGINS]
ORIGIN_INDEX = {o[0]: i for i, o in enumerate(ORIGINS)}

_MARS = re.compile(r"shergottite|nakhlite|chassignite|\bSNC\b", re.I)
_MOON = re.compile(r"lunar", re.I)
_HED = re.compile(r"eucrite|howardite|diogenite", re.I)
_OC = re.compile(r"^(LL|L|H)(?![A-Za-z])", re.I)
_OTHER_CHOND = re.compile(r"^(R\d|R |Chon\.|Chondrite Ungrouped)", re.I)


def origin_of(class1: str, classification: str) -> str:
    c1 = (class1 or "Unknown").strip()
    cl = (classification or "").strip()
    if c1 == "Terrestrial" or c1 == "NIPR" or c1 == "Unknown":
        return "na"
    if c1 == "Achondrites":
        if _MARS.search(cl):
            return "mars"
        if _MOON.search(cl):
            return "moon"
        if _HED.search(cl):
            return "vesta"
        return "ach"
    if c1 == "Irons":
        return "iron"
    if c1 == "Stony Irons":
        return "si"
    if c1 == "Carbonaceous Chondrites":
        return "c"
    if c1 == "Enstatite Chondrites":
        return "e"
    if c1 == "Ordinary Chondrites":
        m = _OC.match(cl)
        if m:
            return {"LL": "ll", "L": "l", "H": "h"}[m.group(1).upper()]
        return "na"
    if c1 == "Other Chondrites":
        if _OTHER_CHOND.match(cl):
            return "oth"
        return "na"
    return "na"
