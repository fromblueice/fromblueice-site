"""Meteorite data for the map/list and the per-meteorite pages.

Produces (all from our own extracted data plus the NASA JSC catalog fields):
  data.json                 map + list data (rows with origin, newsletter issue and page)
  meteorite-data/<SITE>.json  per-site details for the dynamic page (/meteorite/?id=ID)
  meteorite/<ID>.html       prebuilt pages for notable meteorites
  meteorite/index.html      dynamic page shell (builds a page client-side from the shards)
  meteorite-pages.txt       slugs of the prebuilt pages (used for sitemap.xml)

No third-party prose is reproduced: only catalog fields, the classification strings and
masses as printed in each issue, page numbers and links to the originals.
"""
from __future__ import annotations

import csv
import hashlib
import html
import json
import math
import re
from collections import Counter, defaultdict
from pathlib import Path

import headmeta
import origins
import regional_map
import siteutil

ROOT = Path(__file__).resolve().parent
SITE_AMN = ROOT / "amn" / "site"
OUT_PAGES = ROOT / "meteorite"
OUT_SHARDS = ROOT / "meteorite-data"
HIST_CAP = 24


def esc(s) -> str:
    return html.escape(str(s), quote=True)


# Page match labels (row[10]): 0 not located, 1 exact, 2 ambiguous (several pages).
# "Probable" guesses (bare-number continuation lists) are switched off by decision of the site owner:
# they are treated as "not located" (a plain "Look in issue" link). Keep this False.
SHOW_PROBABLE = False
MATCH_NAMES = {0: "none", 1: "exact", 2: "ambiguous"}


def issue_key(vol: int, no: int) -> int:
    return vol * 10 + no


def sample_key(sid: str, S: dict) -> str | None:
    """Key of this sample in samples.json (older issues print ALHA77001 for ALH 77001)."""
    if sid in S:
        return sid
    alt = re.sub(r"^([A-Z]{3})(\d)", r"\1A\2", sid)
    return alt if alt in S else None


def load_inputs():
    recs = json.loads((ROOT / "antmet_raw.json").read_text())
    sites = {r["sitecode"]: r for r in csv.DictReader(open(ROOT / "sites_coords.csv"))}
    S = json.loads((SITE_AMN / "data" / "samples.json").read_text())
    meta = json.loads((SITE_AMN / "issues-meta.json").read_text())
    return recs, sites, S, meta


PAPER_URL = "https://doi.org/10.1126/sciadv.abj8138"
ZENODO_URL = "https://doi.org/10.5281/zenodo.5749753"
METBULL_URL = "https://www.lpi.usra.edu/meteor/"


def load_finds() -> dict:
    """Per-meteorite find positions: Tollenaar et al. 2022 (Zenodo 10.5281/zenodo.5749753, CC BY 4.0), derived from the
    Meteoritical Bulletin Database (as of 5 July 2019). data_sources/zenodo_matched_candidates.csv holds the 10,457
    samples we could match by name; lat/lon are WGS 84 degrees converted from the dataset's polar stereographic metres."""
    p = ROOT / "data_sources" / "zenodo_matched_candidates.csv"
    out = {}
    if p.exists():
        for r in csv.DictReader(open(p)):
            out[r["sampleid"].strip()] = (round(float(r["lat"]), 4), round(float(r["lon"]), 4))
    return out


FIND_LL = load_finds()


def fmt_ll(lat: float, lon: float) -> str:
    return f"{abs(lat):.2f}° {'S' if lat < 0 else 'N'}, {abs(lon):.2f}° {'W' if lon < 0 else 'E'}"


def earth_links(ll):
    if not isinstance(ll, (list, tuple)) or len(ll) < 2:
        return ""
    lat, lon = ll[:2]
    if not all(isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v) for v in (lat, lon)):
        return ""
    if abs(lat) > 90 or abs(lon) > 180:
        return ""
    lat, lon = round(lat, 5), round(lon, 5)
    return (f'<div class="earth-links"><a href="https://earth.google.com/web/@{lat},{lon},0a,12000d,35y,0h,45t,0r" '
            f'target="_blank" rel="noopener noreferrer">{dt("Open in Google Earth", "earth.open")}</a> '
            f'<a class="earth-maps" href="https://www.google.com/maps/search/?api=1&amp;query={lat},{lon}" '
            f'target="_blank" rel="noopener noreferrer">Google Maps</a></div>')


def find_note_html(prefix: str = "") -> str:
    return (f'Coordinates (approximate): <a href="{PAPER_URL}" rel="noopener">Tollenaar et al. 2022</a>, from '
            f'<a href="{METBULL_URL}" rel="noopener">Meteoritical Bulletin</a> data')


def load_page_lookup() -> dict:
    """Pages found by amn/find_pages.py (sample ID printed on exactly one page of its issue)."""
    f = ROOT / "amn" / "page_lookup.json"
    return json.loads(f.read_text()) if f.exists() else {}


def is_notable(rec, origin, class_counts) -> bool:
    """Choice of meteorites that get a prebuilt page (about 1,300 of 23,894)."""
    if origin in ("mars", "moon", "vesta", "iron", "si", "ach", "e", "oth"):
        return True
    cl = (rec["CLASSIFICATION"] or "").strip()
    if origin == "c":
        return class_counts[cl] < 50          # rarer carbonaceous types
    if origin in ("h", "l", "ll"):
        return bool(re.search(r"anomalous|impact|impt|melt|unique|ungrouped", cl, re.I))
    return False


def compute():
    recs, sites, S, meta = load_inputs()
    PAGE_LOOKUP = load_page_lookup()
    PG = {}
    meta_by_issue = {issue_key(m["vol"], m["no"]): m for m in meta}
    cls = sorted({(r["CLASS1NAME"] or "Unknown").strip() for r in recs})
    sub = sorted({(r["CLASSIFICATION"] or "").strip() for r in recs})
    class_counts = Counter((r["CLASSIFICATION"] or "").strip() for r in recs)
    by_mass = sorted(recs, key=lambda r: -(r["ORIGINALMASS"] or 0))
    heaviest = {r["SAMPLEID"] for r in by_mass[:60] if origins.origin_of(r["CLASS1NAME"], r["CLASSIFICATION"]) in ("h", "l", "ll")}

    rows, details, notable = [], {}, []
    for r in recs:
        sid = r["SAMPLEID"].strip()
        org = origins.origin_of(r["CLASS1NAME"], r["CLASSIFICATION"])
        nl_vol, nl_no = r.get("NLVOL") or 0, r.get("NLNUMBER") or 0
        nl = issue_key(nl_vol, nl_no) if (r.get("NEWSLETTER") or "").count(",") == 1 and nl_vol and nl_no else 0
        skey = sample_key(sid, S)
        occ = S.get(skey, []) if skey else []
        page = 0
        slug = f"v{nl_vol:02d}n{nl_no}"
        for o in occ:
            if o[0] == slug and o[1]:
                page = o[1]
                break
        match, cand = (1 if page else 0), []
        if not page and nl:
            lk = PAGE_LOOKUP.get(f"{sid}|{slug}")
            if lk and lk["m"] == "exact":
                page, match = lk["p"][0], 1
            elif lk and lk["m"] == "ambiguous":
                match, cand = 2, lk["p"]
            elif lk and lk["m"] == "probable" and SHOW_PROBABLE:
                match, cand = 3, lk["p"]
        if cand:
            PG[sid.replace(" ", "")] = cand
        pb = is_notable(r, org, class_counts) or sid in heaviest
        hist, seen = [], set()
        for o in occ:
            m = re.match(r"v(\d+)n(\d+)$", o[0])
            if not m:
                continue
            k = (o[0], o[2])
            if k in seen:
                continue
            seen.add(k)
            hist.append([issue_key(int(m.group(1)), int(m.group(2))), o[1] or 0, o[2], o[3]])
        hist = hist[:HIST_CAP]
        rows.append([
            r["SAMPLENUMBER"].strip(), r["SITECODE"],
            cls.index((r["CLASS1NAME"] or "Unknown").strip()),
            sub.index((r["CLASSIFICATION"] or "").strip()),
            r["YEAR"] or 0, round(r["ORIGINALMASS"] or 0, 3),
            origins.ORIGIN_INDEX[org], nl, page, 1 if pb else 0, match,
        ])
        details[sid] = {
            "site": r["SITECODE"], "w": (r["WEATHERING"] or "").strip(), "f": (r["FRACTURING"] or "").strip(),
            "fa": (r["FA"] or "").strip(), "fs": (r["FS"] or "").strip(), "pair": (r["PAIR"] or "").strip(),
            "avail": r["WEIGHTAVAILABLE"] if r["WEIGHTAVAILABLE"] is not None else "",
            "sm": 1 if (r["ATSMITHSONIAN"] or "").strip() else 0,
            "key": skey or "", "hist": hist, "ll": FIND_LL.get(sid.replace(" ", "")),
        }
        if pb:
            notable.append(sid)
    nl_meta = {}
    for m in meta:
        o = m["original"]
        nl_meta[str(issue_key(m["vol"], m["no"]))] = [m["title"], o["kind"], o.get("href") or ""]
    data = {
        "cls": cls, "sub": sub, "rows": rows,
        "org": [{"id": o[0], "label": o[1], "long": o[2], "note": o[3], "color": o[4]} for o in origins.ORIGINS],
        "nl": nl_meta, "pg": PG,
        "sites": {k: {"n": v["sitename"], "lat": float(v["lat"]), "lon": float(v["lon"]), "src": v["source"], "ft": v["feature"], **({"nt": v["note"]} if v["note"] else {}),
                      "x": round(regional_map.site_xy(float(v["lat"]), float(v["lon"]))[0], 1),
                      "y": round(regional_map.site_xy(float(v["lat"]), float(v["lon"]))[1], 1)}
                  for k, v in sites.items()},
        "map": regional_map.map_meta(),
    }
    return data, recs, details, notable, meta_by_issue


# ---------------------------------------------------------------- shared formatting
def fmt_mass(g) -> str:
    try:
        g = float(g)
    except (TypeError, ValueError):
        return "—"
    if g >= 1000:
        return f"{g/1000:,.2f} kg"
    return f"{g:,.1f} g" if g >= 10 else f"{g:,.3g} g" if g else "0 g"


def orig_refs(nl_meta: dict, row: list, pg: dict, sid: str, prefix: str = "") -> str:
    """HTML for the original-issue reference of one meteorite (mirrors issueLinks in js/common.js)."""
    key, page, match = row[7], row[8], row[10]
    m = nl_meta.get(str(key))
    if not key or not m:
        return ""
    title, kind, href = m
    vol, no = divmod(key, 10)
    label = f"AMN {vol},{no}"
    if not href:
        return esc(label)
    link = lambda t, h: f'<a href="{esc(h)}" target="_blank" rel="noopener">{t}</a>'
    if kind != "pdf":
        return link(esc(label), href)
    if match == 1 and page:
        return link(f"{esc(label)}, PDF page {page}", f"{href}#page={page}")
    cand = pg.get(sid.replace(" ", ""), [])
    if match == 2 and cand:
        pages = ", ".join(link(str(p), f"{href}#page={p}") for p in cand)
        return (f'Appears in issue {link(esc(label), href)}, pages {pages} <span class="mut">(approximate)</span>')
    return f'Look in issue {link(esc(label), href)} <span class="mut">(exact page not located automatically)</span>'


def orig_link(nl_meta: dict, key: int, page: int, prefix: str = "") -> tuple[str, str]:
    """(label, href) for the original issue; PDF links get #page=N when the page is known."""
    m = nl_meta.get(str(key))
    if not m:
        return "", ""
    title, kind, href = m
    if not href:
        return title, ""
    if kind == "pdf" and page:
        href += f"#page={page}"
    return title, href


# ---------------------------------------------------------------- prebuilt page
# PREBUILT_PAGES = True restores the old static copy per notable meteorite (about 1,300 files).
PREBUILT_PAGES = False
PAGE_CSS = '<script src="../js/i18n.js"></script>\n<link rel="stylesheet" href="../css/style.css">'


def page_head(title: str, desc: str, canonical: str, noindex: bool) -> str:
    robots = '<meta name="robots" content="noindex">' if noindex else ""
    canon = f'<link rel="canonical" href="{esc(canonical)}">' if canonical else ""
    return (
        '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width,initial-scale=1">\n'
        f"<title>{esc(title)}</title>\n<meta name=\"description\" content=\"{esc(desc)}\">\n{robots}{canon}\n{headmeta.head_meta(canonical)}{PAGE_CSS}\n"
    )


_PHOTOS = None


def load_photos() -> dict:
    """photos/photos.json (made by make_photos.py): {credits, items}. Empty when absent -> no photo block."""
    global _PHOTOS
    if _PHOTOS is None:
        f = ROOT / "photos" / "photos.json"
        _PHOTOS = json.loads(f.read_text(encoding="utf-8")) if f.exists() else {"credits": {}, "items": {}}
    return _PHOTOS


def photos_html(name: str, sid: str, issue_html: str) -> str:
    """<section> with the photos of one meteorite, or "" when there is none (mirrored by js/meteorite.js)."""
    P = load_photos()
    it = P["items"].get(sid)
    if not it:
        return ""
    figs = []
    for ph in it["p"]:
        c = P["credits"][ph["k"]]
        nid = f' · NASA photo {esc(ph["n"])}' if ph.get("n") else ""
        figs.append(
            f'<figure><img src="../photos/{esc(ph["f"])}" width="{ph["w"]}" height="{ph["h"]}" loading="lazy" '
            f'alt="{esc(name)}: {esc(ph["t"])}">'
            f'<figcaption><strong>{esc(ph["t"])}</strong>{nid}<br>'
            f'<span class="credit">{esc(c["credit"])}.</span> '
            f'<span class="small">{esc(c["terms"])} <a href="{esc(c["terms_url"])}" rel="noopener" data-i18n="met.terms">Terms</a> · '
            f'<a href="{esc(ph["src"])}" rel="noopener" data-i18n="met.original_image">original image</a></span></figcaption></figure>')
    note = (f'<p class="small"><span data-i18n="met.photo_source">Source:</span> <a href="{esc(it["page"])}" rel="noopener" data-i18n="met.catalog_page">NASA JSC Antarctic Meteorite catalog page</a>.'
            + (f' <span data-i18n="met.newsletter_issue">Newsletter issue:</span> {issue_html}.' if issue_html else '')
            + ' <span data-i18n="met.photo_licence">Photographs are credited to their sources and are not covered by this site&rsquo;s CC BY 4.0 licence.</span></p>')
    return f'<section class="met-photos" aria-label="Photographs of {esc(name)}" data-i18n-attrs="aria-label:met.photos_aria">{"".join(figs)}{note}</section>'


def dt(label: str, key: str) -> str:
    """A fact label with its translation key (js/meteorite.js writes the same markup)."""
    return f'<span data-i18n="{key}">{label}</span>'


def render_body(d: dict, sid: str, name: str, row: list, det: dict, nl_meta: dict, sites: dict) -> str:
    """The article for one meteorite (mirrored by js/meteorite.js for the dynamic page)."""
    cls, sub = d["cls"], d["sub"]
    o = d["org"][row[6]]
    site = sites.get(row[1], {})
    site_name = site.get("n", row[1])
    title, href = orig_link(nl_meta, row[7], row[8])
    rep = ""
    if row[7] and title:
        parts = []
        if href:
            parts.append(f'{esc(title)}: {orig_refs(nl_meta, row, d["pg"], sid)} <span data-i18n="met.original_at_nasa">(original at NASA)</span>')
        vol, no = divmod(row[7], 10)
        anchor = f"{vol}-{no}" + (f"-s-{det['key']}" if det["key"] else "")
        parts.append(f'<a href="../amn/site/index.html#{esc(anchor)}" data-i18n="met.same_issue">same issue on this site</a>')
        rep = " · ".join(parts)
    else:
        rep = '<span data-i18n="met.no_issue">No newsletter issue is recorded for this specimen in the catalog.</span>'
    facts = [
        (dt("Classification (NASA catalog)", "met.f_classification"), esc(sub[row[3]] or "—")),
        (dt("Class group", "met.f_class_group"), esc(cls[row[2]])),
        (dt("Meteorite origin", "met.f_origin"), f'<span class="sw o-{esc(o["id"])}" aria-hidden="true"></span> {esc(o["long"])}'),
        (dt("Found at", "met.f_found_at"), f'{esc(site_name)} ({esc(row[1])}), <span data-i18n="met.antarctica">Antarctica</span>'),
        (dt("Collected", "met.f_collected"), esc(row[4]) if row[4] else "—"),
        (dt("Original mass", "met.f_original_mass"), esc(fmt_mass(row[5]))),
    ]
    if det.get("ll"):
        facts.append((dt("Find position (approximate)", "met.f_find_position"), f'{fmt_ll(*det["ll"])} <span class="small">· {find_note_html()}</span>' + earth_links(det["ll"])))
    if det["avail"] != "":
        facts.append((dt("Mass available at data retrieval", "met.f_mass_available"), esc(fmt_mass(det["avail"]))))
    if det["w"]:
        facts.append((dt("Weathering grade", "met.f_weathering"), esc(det["w"])))
    if det["f"]:
        facts.append((dt("Fracturing grade", "met.f_fracturing"), esc(det["f"])))
    if det["fa"]:
        facts.append((dt("Fa (mol %)", "met.f_fa"), esc(det["fa"])))
    if det["fs"]:
        facts.append((dt("Fs (mol %)", "met.f_fs"), esc(det["fs"])))
    if det["pair"]:
        facts.append((dt("Pairing (catalog)", "met.f_pairing"), esc(det["pair"])))
    dl = "".join(f"<dt>{k}</dt><dd>{v}</dd>" for k, v in facts)
    hist_html = ""
    if det["hist"]:
        trs = []
        for key, page, c, mass in det["hist"]:
            t, h = orig_link(nl_meta, key, page)
            if not t:
                continue
            link = (f'<a href="{esc(h)}" rel="noopener" target="_blank">{esc(t)}</a>' if h else esc(t))
            trs.append(f"<tr><td>{link}</td><td>{page or '—'}</td><td>{esc(c)}</td><td>{esc(mass)}</td></tr>")
        if trs:
            hist_html = (
                '<h2 data-i18n="met.as_printed">As printed in the newsletter</h2>'
                '<p class="small" data-i18n="met.as_printed_note">Classification and mass as extracted from each issue&rsquo;s sample table '
                '(OCR may contain errors; the original is authoritative). Changes between issues show '
                'reclassifications.</p>'
                '<div class="tablewrap"><table class="plain"><thead><tr><th data-i18n="met.th_issue">Issue</th><th data-i18n="met.th_page">Page</th><th data-i18n="met.th_class_printed">Classification as printed</th>'
                '<th data-i18n="met.th_mass_g">Mass (g)</th></tr></thead><tbody>' + "".join(trs) + "</tbody></table></div>"
            )
    return (
        f'<h1>{esc(name)}</h1>'
        f'<p class="lead">{esc(sub[row[3]] or cls[row[2]])} · {esc(o["long"])}</p>'
        f'{photos_html(name, sid, orig_refs(nl_meta, row, d["pg"], sid))}'
        f'<h2 data-i18n="met.catalog_data">Catalog data</h2><dl class="facts">{dl}</dl>'
        f'<h2 data-i18n="met.reported_in">Reported in</h2><p>{rep}</p>{hist_html}'
        '<p class="small" data-i18n="met.bottom_note">Sample requests go through NASA JSC only. Catalog fields come from the NASA JSC Antarctic '
        'Meteorite Collection; positions on the map are approximate.</p>'
    )


NAV = ('<p class="kicker"><a href="../index.html" data-i18n="nav.collection_map">Collection map</a> · '
       '<a href="../amn/site/index.html" data-i18n="nav.amn_archive">AMN archive</a> · <a href="../about.html" data-i18n="nav.about">About</a> · '
       + '<a href="/traps.html" data-i18n="nav.traps">Meteorite traps</a> · '
       + siteutil.instagram_link() + '</p>')


def build_pages(d, recs, details, notable, nl_meta):
    # Dynamic mode (default): meteorite/ holds only index.html, the one template that renders every
    # meteorite in the browser; /meteorite/<ID> is served by that template through _redirects (200).
    # The list of notable meteorites is still written to meteorite-pages.txt for the sitemap.
    OUT_PAGES.mkdir(exist_ok=True)
    for p in OUT_PAGES.glob("*.html"):
        p.unlink()
    (ROOT / "meteorite-pages.txt").write_text("\n".join(sorted(notable)) + "\n")
    if not PREBUILT_PAGES:
        return 0
    rowmap = {r["SAMPLEID"].strip(): row for r, row in zip(recs, d["rows"])}
    meta = siteutil.load_meta()
    footer = siteutil.footer_html("..", include_dates=True, meta=meta)
    sizes = 0
    for sid in notable:
        row = rowmap[sid]
        det = details[sid]
        name = row[0]
        o = d["org"][row[6]]
        site_name = d["sites"].get(row[1], {}).get("n", row[1])
        sub = d["sub"][row[3]] or d["cls"][row[2]]
        desc = (f"{name}: {sub}; {o['long']}. Found at {site_name} ({row[1]}), Antarctica"
                + (f", collected {row[4]}" if row[4] else "") + ". Catalog data with links to the original newsletter issue.")
        page = (page_head(f"{name} — {sub} — From Blue Ice", desc, f"https://fromblueice.com/meteorite/{sid}", False)
                + '</head>\n<body class="met">\n<header>' + NAV + "</header>\n"
                + '<main class="about-main" id="met">' + render_body(d, sid, name, row, det, d["nl"], d["sites"])
                + "</main>\n" + footer + "\n</body>\n</html>\n")
        (OUT_PAGES / f"{sid}.html").write_text(page, encoding="utf-8")
        sizes += len(page.encode())
    (ROOT / "meteorite-pages.txt").write_text("\n".join(sorted(notable)) + "\n")
    return sizes


def build_shards(d, recs, details):
    OUT_SHARDS.mkdir(exist_ok=True)
    for p in OUT_SHARDS.glob("*.json"):
        p.unlink()
    by_site = defaultdict(dict)
    for sid, det in details.items():
        s = det["site"]
        by_site[s][sid] = [det["w"], det["f"], det["fa"], det["fs"], det["pair"], det["avail"], det["sm"], det["key"], det["hist"]] + ([list(det["ll"])] if det.get("ll") else [])
    total = 0
    for s, items in by_site.items():
        txt = json.dumps(items, separators=(",", ":"), ensure_ascii=False)
        (OUT_SHARDS / f"{s}.json").write_text(txt, encoding="utf-8")
        total += len(txt.encode())
    return total, len(by_site)


def build_dynamic_page(d):
    meta = siteutil.load_meta()
    footer = siteutil.footer_html("..", include_dates=True, meta=meta)
    page = (page_head("Meteorite — From Blue Ice", "Catalog data and newsletter references for one Antarctic meteorite.", "", True)
            + '<script src="../js/common.js" defer></script>\n<script src="../js/meteorite.js" defer></script>\n'
            + '</head>\n<body class="met" data-dynamic="1">\n<header>' + NAV + "</header>\n"
            + '<main class="about-main" id="met"><h1 data-i18n="met.title">Meteorite</h1>'
              '<p id="met-status" role="status" data-i18n="met.loading">Loading…</p>'
              '<noscript><p data-i18n-html="met.noscript">This page needs JavaScript. The '
              '<a href="../index.html">collection map and list</a> and the full CSV download work without it.</p><p><a href="../antmet_clean.csv" download data-i18n="met.full_csv">Full CSV</a></p></noscript></main>\n'
            + footer + "\n</body>\n</html>\n")
    OUT_PAGES.mkdir(exist_ok=True)
    (OUT_PAGES / "index.html").write_text(page, encoding="utf-8")


def write_finds(data):
    """mapdata/finds.json: find points for the map. i = row index in data.json, x/y = pixel position on img/tam-lima.webp."""
    idx = {r[0].replace(" ", ""): i for i, r in enumerate(data["rows"])}
    I, X, Y, LA, LO, sites = [], [], [], [], [], set()
    for sid, (lat, lon) in sorted(FIND_LL.items()):
        if sid not in idx:
            continue
        x, y = regional_map.site_xy(lat, lon)
        if not (0 <= x <= regional_map.IMG_W and 0 <= y <= regional_map.IMG_H):
            continue
        I.append(idx[sid]); X.append(round(x, 1)); Y.append(round(y, 1)); LA.append(lat); LO.append(lon); sites.add(data["rows"][idx[sid]][1])
    out = {"src": "Tollenaar et al. 2022, Science Advances 8, eabj8138, doi:10.1126/sciadv.abj8138; data doi:10.5281/zenodo.5749753 (CC BY 4.0); "
                  "derived from the Meteoritical Bulletin Database as of 2019-07-05. Positions are approximate.",
           "n": len(I), "i": I, "x": X, "y": Y, "la": LA, "lo": LO}
    (ROOT / "mapdata").mkdir(exist_ok=True)
    (ROOT / "mapdata" / "finds.json").write_text(json.dumps(out, separators=(",", ":")), encoding="utf-8")
    data["fs"] = sorted(sites)


def build_all():
    data, recs, details, notable, _ = compute()
    if FIND_LL:                # the source CSV (data_sources/) is not part of the public repo; keep the committed mapdata/finds.json then
        write_finds(data)
    (ROOT / "data.json").write_text(json.dumps(data, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
    shard_bytes, nshards = build_shards(data, recs, details)
    page_bytes = build_pages(data, recs, details, notable, data["nl"])
    build_dynamic_page(data)
    siteutil.write_sitemap()
    c = Counter(data["org"][r[6]]["id"] for r in data["rows"])
    return {"rows": len(data["rows"]), "prebuilt": len(notable), "prebuilt_bytes": page_bytes,
            "shards": nshards, "shard_bytes": shard_bytes, "origin_counts": dict(c)}
