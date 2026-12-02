"""The five region groups of the column browser and the map's "Zoom to" menu.

They are a convenience for browsing (not official area names). Every site is assigned by a fixed rule on the
reference position in sites_coords.csv, so nobody has to remember who belongs where:

  1  north   latitude north of 78.5 S                                 (Victoria Land: Allan Hills to David Glacier)
  2  central 78.5 S to 84.4 S and longitude 150 E to 166 E           (Darwin / Nimrod / Beardmore: Meteorite Hills to Lewis Cliff)
  3  plateau 84.0 S or further south and longitude 164 E eastward
             across 180 to 170 W                                      (Queen Alexandra Range to Shackleton Glacier)
  4  queen maud  longitude 170 W to 140 W                             (Amundsen and Scott Glaciers)
  5  west    longitude 140 W to 0 (west)                                  (Wisconsin Range, Thiel, Pensacola, Patuxent)

Rules are tested in this order; the first that matches wins.
"""
import csv
from pathlib import Path

ROOT = Path(__file__).resolve().parent

NAMES = [
    "Allan Hills to David Glacier (north)",
    "Meteorite Hills to Lewis Cliff (central)",
    "Queen Alexandra Range to Shackleton Glacier",
    "Amundsen and Scott Glaciers (Queen Maud Mountains)",
    "Wisconsin Range to Pensacola Mountains",
]


def region_of(lat: float, lon: float) -> int:
    if lat > -78.5:
        return 0
    if lat <= -84.0 and (lon >= 164 or lon <= -170):
        return 2
    if lon >= 150 and lon <= 166:
        return 1
    if -170 < lon <= -140:
        return 3
    if -140 < lon < 0:
        return 4
    raise ValueError((lat, lon))


def groups(sites=None):
    """[[name, 'CODE CODE ...'], ...] with codes sorted north to south."""
    if sites is None:
        sites = {r["sitecode"]: r for r in csv.DictReader(open(ROOT / "sites_coords.csv"))}
    buckets = [[] for _ in NAMES]
    for code, r in sites.items():
        lat, lon = float(r["lat"]), float(r["lon"])
        buckets[region_of(lat, lon)].append((-lat, code))
    return [[NAMES[i], " ".join(c for _, c in sorted(b))] for i, b in enumerate(buckets)]


def js_block() -> str:
    lines = ",\n".join("      [%r, %r]" % (n, c) for n, c in groups())
    return "    AREAS: [\n" + lines.replace("'", "'") + "\n    ]};"


if __name__ == "__main__":
    for n, c in groups():
        print(n, "|", len(c.split()), "|", c)
