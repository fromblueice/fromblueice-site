import json, csv
from pathlib import Path

import siteutil

root = Path(__file__).resolve().parent

recs = json.load(open(root / "antmet_raw.json"))
sites = {r["sitecode"]: r for r in csv.DictReader(open(root / "sites_coords.csv"))}
cls = sorted({(r["CLASS1NAME"] or "Unknown").strip() for r in recs})
sub = sorted({(r["CLASSIFICATION"] or "").strip() for r in recs})
rows = [[
    r["SAMPLENUMBER"].strip(),
    r["SITECODE"],
    cls.index((r["CLASS1NAME"] or "Unknown").strip()),
    sub.index((r["CLASSIFICATION"] or "").strip()),
    r["YEAR"] or 0,
    round(r["ORIGINALMASS"] or 0, 3),
] for r in recs]
data = {
    "cls": cls,
    "sub": sub,
    "rows": rows,
    "sites": {k: {"n": v["sitename"], "lat": float(v["lat"]), "lon": float(v["lon"]), "c": v["confidence"]}
              for k, v in sites.items()},
}
json.dump(data, open(root / "data.json", "w"), separators=(",", ":"), ensure_ascii=False)

meta = siteutil.stamp_site_updated()
footer = siteutil.footer_html("", include_dates=True, meta=meta)
footer_nodates = siteutil.footer_html("", include_dates=False, meta=meta)

html = (root / "template.html").read_text().replace("__FOOTER_DATES__", footer)
(root / "index.html").write_text(html)

for name in ("about.html", "changelog.html"):
    src = root / name.replace(".html", ".src.html")
    text = src.read_text()
    text = text.replace("__FOOTER_DATES__", footer).replace("__FOOTER__", footer_nodates)
    text = siteutil.fill_placeholders(text, meta)
    (root / name).write_text(text)

print("wrote data.json, index.html, about.html, changelog.html", "samples", len(rows))
