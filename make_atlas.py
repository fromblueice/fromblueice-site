#!/usr/bin/env python3
"""Cut vendor/antarctica-50m.json (Antarctica only) out of vendor/countries-50m.json (world-atlas 2.0.2).

The map only ever draws Antarctica, so the other 240 countries are dead weight on every page load.
Arcs are kept as stored (quantized, delta-encoded) and only re-indexed.
"""
import json
from pathlib import Path

V = Path(__file__).resolve().parent / "vendor"
t = json.loads((V / "countries-50m.json").read_text())
geoms = [g for g in t["objects"]["countries"]["geometries"] if g["properties"]["name"] == "Antarctica"]
used, order = {}, []


def remap(a):
    if isinstance(a, int):
        i = a if a >= 0 else ~a
        if i not in used:
            used[i] = len(order)
            order.append(i)
        return used[i] if a >= 0 else ~used[i]
    return [remap(x) for x in a]


for g in geoms:
    g["arcs"] = remap(g["arcs"])
out = {"type": "Topology", "transform": t["transform"],
       "objects": {"countries": {"type": "GeometryCollection", "geometries": geoms}},
       "arcs": [t["arcs"][i] for i in order]}
(V / "antarctica-50m.json").write_text(json.dumps(out, separators=(",", ":")))
print(len(order), "arcs kept of", len(t["arcs"]))
