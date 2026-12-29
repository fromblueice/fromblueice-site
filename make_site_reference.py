"""Build sites_coords.csv (the positions used on the map) and sites_crosscheck.csv from official references.

Policy (decided by the site owner): a site is placed where the reference books put it, not at a position we
derived ourselves.
  1. AMLAMP: LPI Technical Report 93-07 (Schutt), Table I "Meteorite name abbreviation and coordinates of
     Antarctic meteorite find localities (after Annexstad et al., 1986)". DMS values below were typed from the
     page image (not from OCR). Used for every site listed in that table.
  2. Otherwise the SCAR Composite Gazetteer of Antarctica (CGA), US-ACAN (USA) entry for the feature the site
     is named after. Table I itself says its coordinates come from the same gazetteer (Alberts 1981).
Both give the position of the NAMED FEATURE, not of the ice surface where meteorites lie.
Needs regmap/cga.csv (SCAR_CGA_PLACE_NAMES_SIMPLIFIED.csv, downloaded 2025-10-15 version) and pyproj only for
the difference column; both are only needed to refresh the files, not for the normal build."""
import csv, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
CGA = Path("/workspace/regmap/cga.csv")

def dms(d, m, hemi):
    v = d + m / 60.0
    return -v if hemi in "SW" else v

# code: (locality as printed in Table I, lat deg, min, lon deg, min, hemisphere E/W)
TABLE1 = {
 "ALH": ("Allan Hills", 76, 43, 159, 40, "E"), "BEC": ("Beckett Nunatak", 76, 2, 160, 11, "E"),
 "BOW": ("Bowden Névé", 83, 30, 165, 0, "E"), "BTN": ("Bates Nunatak", 80, 15, 153, 30, "E"),
 "DAV": ("David Glacier", 75, 19, 162, 0, "E"), "DOM": ("Dominion Range", 85, 20, 166, 30, "E"),
 "DRP": ("Derrick Peak", 80, 4, 156, 23, "E"), "EET": ("Elephant Moraine", 76, 11, 157, 10, "E"),
 "GEO": ("Geologists Range", 82, 30, 155, 30, "E"), "GRO": ("Grosvenor Mountains", 85, 40, 175, 0, "E"),
 "HOW": ("Mount Howe", 87, 22, 149, 30, "W"), "ILD": ("Inland Forts", 77, 38, 161, 0, "E"),
 "LAP": ("LaPaz Icefield", 86, 22, 70, 0, "W"), "LEW": ("Lewis Cliff", 84, 17, 161, 5, "E"),
 "MAC": ("MacAlpine Hills", 84, 13, 160, 30, "E"), "MBR": ("Mount Baldr", 77, 35, 160, 34, "E"),
 "MCY": ("Mackay Glacier", 76, 58, 162, 0, "E"), "MET": ("Meteorite Hills", 79, 41, 155, 45, "E"),
 "MIL": ("Miller Range", 83, 15, 157, 0, "E"), "OTT": ("Outpost Nunatak", 75, 50, 158, 12, "E"),
 "PAT": ("Patuxent Range", 84, 43, 64, 30, "W"), "PCA": ("Pecora Escarpment", 85, 38, 68, 42, "W"),
 "PGP": ("Purgatory Peak", 77, 20, 162, 18, "E"), "QUE": ("Queen Alexandra Range", 84, 0, 168, 0, "E"),
 "RKP": ("Reckling Moraine Icefield", 76, 16, 159, 15, "E"), "STE": ("Stewart Hills", 84, 12, 86, 0, "W"),
 "TYR": ("Taylor Glacier", 77, 44, 162, 10, "E"), "TIL": ("Thiel Mountains", 85, 15, 91, 0, "W"),
 "WIS": ("Wisconsin Range", 85, 45, 125, 0, "W"),
}
# code: gazetteer feature name (the feature the site is named after); US-ACAN record is used.
CGA_NAMES = {
 "AMU": "Amundsen Glacier", "BUC": "Buckley Island", "CMS": "Cumulus Hills", "CRA": "Cranfield Peak",
 "CRE": "Mount Crean", "DEV": "Devils Glacier", "DEW": "Mount DeWitt", "DNG": "D'Angelo Bluff",
 "FIN": "Finger Ridges", "GDR": "Gardner Ridge", "GRA": "Graves Nunataks", "KLE": "Klein Glacier",
 "LAR": "Larkman Nunatak", "LON": "Lonewolf Nunataks", "NOD": "Nødtvedt Nunataks", "ODE": "Odell Glacier",
 "PRA": "Mount Pratt", "PRE": "Mount Prestrud", "RBT": "Roberts Massif", "SAN": "Sandford Cliffs",
 "SCO": "Scott Glacier", "SZA": "Szabo Bluff", "TEN": "Tentacle Ridge", "WSG": "Mount Wisting",
}
# Where the site name on our side is not the gazetteer name, say so.
NOTES = {
 "CRA": "site is called Mt. Cranfield; gazetteer name is Cranfield Peak",
 "FIN": "site is called Finger Ridge; gazetteer name is Finger Ridges",
 "KLE": "Klein Ice Field is an informal ANSMET icefield name; the position is that of Klein Glacier (gazetteer), the feature it is named after",
 "DEV": "site is called Devil's Glacier; gazetteer name is Devils Glacier",
 "RKP": "site is called Reckling Peak; Table I lists Reckling Moraine Icefield",
 "PGP": "Table I lists Purgatory Peak",
 "LAP": "informal name; Table I says LaPaz Icefield is not an officially named feature",
}

def main():
    import pandas as pd
    from pyproj import Geod
    g = Geod(ellps="WGS84")
    old = {r["sitecode"]: r for r in csv.DictReader(open(ROOT / "sites_coords_previous.csv"))}
    cga = pd.read_csv(CGA, usecols=["place_name_mapping", "gaz_id", "latitude", "longitude", "country_name"])
    cga = cga[cga.country_name == "United States of America"]
    out, cc = [], []
    for code in old:
        name = old[code]["sitename"]
        if code in TABLE1:
            loc, a, b, c, d, h = TABLE1[code]
            lat, lon = dms(a, b, "S"), dms(c, d, h)
            src, feature = "AMLAMP", loc
            detail = f"LPI Technical Report 93-07, Table I (after Annexstad et al. 1986): {loc}"
        else:
            m = cga[(cga.place_name_mapping == CGA_NAMES[code]) & (cga.latitude < -70)
                    & ~((cga.latitude < -66) & (cga.longitude > 90) & (cga.longitude < 110))]   # not the Scott Glacier at 66.5S 100E
            assert len(m) == 1, (code, len(m))
            r = m.iloc[0]
            lat, lon, src = round(float(r.latitude), 4), round(float(r.longitude), 4), "SCAR CGA"
            feature = CGA_NAMES[code]
            detail = f"SCAR Composite Gazetteer of Antarctica, US-ACAN entry no. {int(r.gaz_id)}: {CGA_NAMES[code]}"
        note = NOTES.get(code, "")
        if note:
            detail += "; " + note
        lat, lon = round(lat, 4), round(lon, 4)
        olat, olon = float(old[code]["lat"]), float(old[code]["lon"])
        km = g.inv(olon, olat, lon, lat)[2] / 1000
        out.append([code, name, lat, lon, src, feature, note, detail])
        cc.append([code, name, lat, lon, src, feature, note, detail, olat, olon, round(km, 1)])
    out.sort(key=lambda r: r[0]); cc.sort(key=lambda r: r[0])
    with open(ROOT / "sites_coords.csv", "w", newline="") as f:
        w = csv.writer(f); w.writerow(["sitecode", "sitename", "lat", "lon", "source", "feature", "note", "source_detail"]); w.writerows(out)
    with open(ROOT / "sites_crosscheck.csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["sitecode", "sitename", "ref_lat", "ref_lon", "source", "feature", "note", "source_detail",
                    "previous_lat", "previous_lon", "moved_km_vs_previous"])
        w.writerows(cc)
    print(len(out), "sites;", sum(1 for r in out if r[4] == "AMLAMP"), "AMLAMP,", sum(1 for r in out if r[4] != "AMLAMP"), "CGA")

if __name__ == "__main__":
    main()
