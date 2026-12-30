#!/usr/bin/env python3
"""Export all predicted meteorite stranding zones as a Google Earth KML file."""
import json
from pathlib import Path
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parent

def polygon(rings):
    parts = ["<Polygon><tessellate>1</tessellate>"]
    for i, ring in enumerate(rings):
        boundary = "outerBoundaryIs" if i == 0 else "innerBoundaryIs"
        ring = list(ring)
        if ring[0] != ring[-1]:
            ring.append(ring[0])
        coords = " ".join(f"{c[0]:.5f},{c[1]:.5f},0" for c in ring)
        parts.append(f"<{boundary}><LinearRing><coordinates>{coords}</coordinates></LinearRing></{boundary}>")
    parts.append("</Polygon>")
    return "".join(parts)

def main():
    data = json.loads((ROOT / "mapdata/traps.geojson").read_text())
    features = data["features"]
    assert len(features) == 613
    attribution = (
        "Stranding zones: V. Tollenaar, H. Zekollari, S. Lhermitte, D. Tax, V. Debaille, "
        "S. Goderis, P. Claeys, F. Pattyn, “Unexplored Antarctic meteorite collection sites "
        "revealed through machine learning”, Science Advances 8(4), eabj8138 (2022). "
        "https://doi.org/10.1126/sciadv.abj8138. Dataset: https://doi.org/10.5281/zenodo.5749753, "
        "MSZs_ranked. Licensed under CC BY 4.0: https://creativecommons.org/licenses/by/4.0/. "
        "Converted from the source data to KML by From Blue Ice (https://fromblueice.com/traps). "
        "Find counts are derived from the same authors' subset of the Meteoritical Bulletin Database "
        "(as of 5 July 2019), covering the Transantarctic Mountains; a zero count does not mean "
        "that a zone has never been visited. Zone outlines are model predictions, not surveyed boundaries."
    )
    out = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<kml xmlns="http://www.opengis.net/kml/2.2"><Document>',
        "<name>Antarctic meteorite stranding zones — From Blue Ice</name>",
        f"<description>{escape(attribution)}</description>",
    ]
    # KML colours are aabbggrr.
    for style, line, fill in [("found", "ff002e7a", "800c59e8"), ("none", "ff008cf0", "80a8d8ff")]:
        out.append(f'<Style id="{style}"><LineStyle><color>{line}</color><width>1.5</width></LineStyle>'
                   f"<PolyStyle><color>{fill}</color></PolyStyle></Style>")
    for f in features:
        p = f["properties"]
        desc = chr(10).join([
            "Name: Stranding zone {}".format(p["id"]),
            "Rank (where-to-go index; lower = better): {}".format(p["wtg"]),
            "Median probability: {} ({:.1f}%)".format(p["prob"], p["prob"] * 100),
            "Centroid (latitude, longitude): {:.5f}, {:.5f}".format(p["lat"], p["lon"]),
            "Find locations from the collection map inside: {}".format(p["finds"]),
            "Area: {} km²".format(p["area_km2"]),
        ])
        g = f["geometry"]
        if g["type"] == "Polygon":
            geom = polygon(g["coordinates"])
        elif g["type"] == "MultiPolygon":
            geom = "<MultiGeometry>" + "".join(polygon(poly) for poly in g["coordinates"]) + "</MultiGeometry>"
        else:
            raise ValueError(g["type"])
        style = "found" if p["finds"] > 0 else "none"
        out.append(f'<Placemark id="zone-{p["id"]}"><name>Stranding zone {p["id"]}</name>'
                   f"<description>{escape(desc)}</description><styleUrl>#{style}</styleUrl>{geom}</Placemark>")
    out.append("</Document></kml>" + chr(10))
    dest = ROOT / "mapdata/meteorite-traps.kml"
    dest.write_text(chr(10).join(out), encoding="utf-8")
    print(dest, len(features), "zones", dest.stat().st_size, "bytes")

if __name__ == "__main__":
    main()
