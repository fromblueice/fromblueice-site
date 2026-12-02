"""Select place-name labels for the regional map from the SCAR Composite Gazetteer of Antarctica (CGA).

Output: mapdata/places.json  {"src":..., "l": [[name, x, y, tier, kind], ...]}
  x, y   pixel position on img/tam-lima.webp (same geometry as the markers)
  tier   1..4: minimum zoom step (map zoom divided by the fitted zoom) at which the label may appear
  kind   m mountains/ranges/peaks, g glaciers/ice, w water/ice shelves/bays/lakes, l islands/capes/coasts/other land
Source: Secretariat SCAR (1992, updated 2025), Composite Gazetteer of Antarctica, US-ACAN entries (positions are the
gazetteer's own point for each feature, so for a range or glacier the point is indicative). Only a subset is kept:
a hand-picked list of major features (tiers 1-3) plus the nearest named features around each of the 53 icefields (tier 4).
Needs /workspace/regmap/cga.csv; only run to refresh the file."""
import json, re, sys
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
import regional_map as rm

CGA = Path("/workspace/regmap/cga.csv")
T1 = """Ross Ice Shelf|McMurdo Sound|Transantarctic Mountains|Queen Maud Mountains|Thiel Mountains|Horlick Mountains|Ross Island
Beardmore Glacier|Scott Glacier|Byrd Glacier|Nimrod Glacier|Reedy Glacier|Amundsen Glacier|Shackleton Glacier|David Glacier
Queen Alexandra Range|Mount Howe|Wisconsin Range""".replace("\n", "|").split("|")
T2 = """Allan Hills|Cook Mountains|Darwin Glacier|Mulock Glacier|Ferrar Glacier|Mackay Glacier|Marsh Glacier|Skelton Glacier|Miller Range|Dominion Range|Grosvenor Mountains|Queen Elizabeth Range|Mount Erebus|McMurdo Dry Valleys|Taylor Glacier|Mount Discovery|Beaufort Island|Mount Terror|McMurdo Ice Shelf|Granite Harbor|New Harbor|Winter Quarters Bay
Kainan Bay|Drygalski Ice Tongue|Nordenskjöld Ice Tongue|Mackay Glacier Tongue|Prince Andrew Plateau|Skelton Névé|Bowden Névé|Walcott Névé|Wisconsin Plateau
Mohn Basin|Mount Kirkpatrick|Mount Markham|Mount Wade|Nansen Ice Sheet|Hut Point Peninsula|Brown Peninsula|Edward VII Peninsula|Lake Vanda|Lake Bonney
Lake Fryxell|Lake Hoare|Lake Vida|Lake Joyce|Hillary Coast|Scott Coast|Shackleton Coast|Dufek Coast|Cape Crozier|Cape Bird|Cape Royds|Cape Evans|Cape Adare
Geologists Range|Holland Range|Commonwealth Range|Hughes Range|Nash Range|Surveyors Range|Supporters Range|Separation Range|Ohio Range|Worcester Range
Adams Glacier|Lowery Glacier|Leverett Glacier|Axel Heiberg Glacier|Liv Glacier|Hatherton Glacier|Starshot Glacier|Ramsey Glacier|Coombs Hills|Cumulus Hills
Roberts Massif|Mount Pratt|Larkman Nunatak|Lonewolf Nunataks|Bates Nunataks|Pecora Escarpment|Moulton Escarpment|Patuxent Range|Stewart Hills|Black Island|White Island
Franklin Island|Roosevelt Island|Ross Archipelago|Terra Nova Bay|Wright Valley|Taylor Valley|Marshall Valley|Prince Albert Mountains|Royal Society Range|Mount Lister""".replace("\n", "|").split("|")
KIND = {"Mountain": "m", "Range": "m", "Peak": "m", "Massif": "m", "Nunatak": "m", "Ridge": "m", "Hill": "m", "Bluff": "m", "Cliff": "m",
        "Escarpment": "m", "Heights": "m", "Spur": "m", "Dome": "m", "Cone": "m", "Crater": "m", "Buttress": "m", "Crag": "m", "Rock": "m", "Plateau": "m",
        "Glacier": "g", "Icefall": "g", "Neve": "g", "Ice field": "g", "Snowfield": "g", "Tongue": "g", "Ice tongue": "g", "Ice stream": "g", "Watercourse": "g",
        "Ice shelf": "w", "Ice sheet": "w", "Bay": "w", "Sound": "w", "Inlet": "w", "Harbour": "w", "Water body": "w", "Strait": "w", "Bight": "w",
        "Island": "l", "Cape": "l", "Peninsula": "l", "Coast": "l", "Point": "l", "Archipelago": "l", "Valley": "l", "Basin": "l"}
LOCAL_TYPES = {"Mountain", "Peak", "Nunatak", "Ridge", "Hill", "Bluff", "Glacier", "Cliff", "Spur", "Escarpment", "Massif", "Heights", "Icefall", "Valley", "Plateau", "Neve", "Crag", "Buttress", "Dome", "Rock"}
PER_SITE = 9          # tier-4 names kept around each icefield
RADIUS_KM = 30

def kind_of(t):
    return KIND.get(t, "l")

def main():
    d = pd.read_csv(CGA, usecols=["place_name_mapping", "feature_type_name", "narrative", "latitude", "longitude", "country_name", "scar_common_id", "altitude"])
    d = d[(d.country_name == "United States of America") & (d.latitude < -70)].drop_duplicates("scar_common_id")
    xy = [rm.site_xy(a, b) for a, b in zip(d.latitude, d.longitude)]
    d = d.assign(x=[p[0] for p in xy], y=[p[1] for p in xy])
    d = d[(d.x > 6) & (d.x < rm.IMG_W - 6) & (d.y > 6) & (d.y < rm.IMG_H - 6)]
    d = d[~d.place_name_mapping.str.contains(r"\b(?:Station|Camp|Building|Hut)\b", na=False)]
    def size(n):
        best = 0
        for m in re.finditer(r"(\d[\d,\.]*)\s*(mi|km)\b", str(n)):
            try:
                v = float(m.group(1).replace(",", "")) * (1.609 if m.group(2) == "mi" else 1)
            except ValueError:
                continue
            best = max(best, v)
        return best
    d = d.assign(sz=d.narrative.map(size))
    chosen = {}                                         # name -> (tier, row)
    def put(name, tier, row):
        if name not in chosen or chosen[name][0] > tier:
            chosen[name] = (tier, row)
    missing = []
    for tier, names in ((1, T1), (2, T2)):
        for n in names:
            m = d[d.place_name_mapping == n]
            if m.empty:
                missing.append(n); continue
            put(n, tier, m.iloc[0])
    # tier 3: larger features of the main types that are not already chosen
    t3 = d[((d.feature_type_name.isin(["Range", "Glacier"])) & (d.sz >= 40)) |
           ((d.feature_type_name.isin(["Plateau", "Neve", "Ice field", "Peninsula", "Ice shelf", "Ice sheet", "Coast", "Bay", "Inlet", "Harbour", "Sound", "Strait", "Archipelago", "Escarpment", "Massif"])) & (d.sz >= 20)) |
           ((d.feature_type_name == "Mountain") & (d.altitude >= 3500)) |
           ((d.feature_type_name == "Island") & (d.sz >= 10)) |
           (d.feature_type_name.isin(["Coast", "Peninsula", "Ice shelf", "Ice sheet", "Archipelago", "Ice tongue", "Tongue"]))]
    for _, r in t3.iterrows():
        put(r.place_name_mapping, 3, r)
    # tier 4: nearest named features around every icefield position
    import csv
    sites = list(csv.DictReader(open(ROOT / "sites_coords.csv")))
    for s in sites:
        sx, sy = rm.site_xy(float(s["lat"]), float(s["lon"]))
        near = d[d.feature_type_name.isin(LOCAL_TYPES)].copy()
        near["dk"] = ((near.x - sx) ** 2 + (near.y - sy) ** 2) ** 0.5 * rm.km_per_px()
        near = near[near.dk <= RADIUS_KM].sort_values(["dk"]).head(PER_SITE)
        for _, r in near.iterrows():
            put(r.place_name_mapping, 4, r)
    labels = []
    for name, (tier, r) in chosen.items():
        labels.append([name, round(float(r.x), 1), round(float(r.y), 1), tier, kind_of(r.feature_type_name)])
    labels.sort(key=lambda a: (a[3], a[0]))
    out = {"src": "SCAR Composite Gazetteer of Antarctica (CGA), file of 2025-10-15, US-ACAN entries. Secretariat SCAR (1992, updated 2025). https://data.aad.gov.au/aadc/gaz/scar",
           "l": labels}
    (ROOT / "mapdata").mkdir(exist_ok=True)
    (ROOT / "mapdata" / "places.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    from collections import Counter
    print(len(labels), "labels", Counter(a[3] for a in labels), Counter(a[4] for a in labels), "not found:", missing)

if __name__ == "__main__":
    main()
