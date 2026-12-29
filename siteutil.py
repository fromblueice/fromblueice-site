"""Shared dates and the site-wide attribution footer."""
from __future__ import annotations
import json
from datetime import date, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent
META_PATH = ROOT / "site_meta.json"
MONTHS = "January February March April May June July August September October November December".split()

FOOTER_TEXT = (
    "Independent volunteer project, not affiliated with or endorsed by NASA, NSF, "
    "the Smithsonian Institution or ANSMET. Data: NASA JSC Antarctic Meteorite "
    "Collection; Antarctic Meteorite Newsletter (NASA JSC). Map positions are "
    "approximate. Sample requests go through NASA JSC only. Base map: Made with "
    "Natural Earth. Published as From Blue Ice. "
)

# Instagram profile (added 29 December 2026), in the footer of every page and in the page headers.
INSTAGRAM_URL = "https://www.instagram.com/from.blue.ice/"


def instagram_link():
    return f'<a href="{INSTAGRAM_URL}" target="_blank" rel="noopener">Instagram</a>'


CREDITS_HTML = (
    'Map credits: find positions by Tollenaar et al. 2022 (<a href="https://doi.org/10.1126/sciadv.abj8138" rel="noopener">paper</a>; '
    '<a href="https://doi.org/10.5281/zenodo.5749753" rel="noopener">data, doi:10.5281/zenodo.5749753</a>, CC BY 4.0), '
    'derived from the <a href="https://www.lpi.usra.edu/meteor/" rel="noopener">Meteoritical Bulletin Database</a>; '
    'icefield positions from <a href="https://www.lpi.usra.edu/lpi/contribution_docs/TR/TR_9307.pdf" rel="noopener">AMLAMP</a> '
    '(Schutt et al. 1993) and the <a href="https://data.aad.gov.au/aadc/gaz/scar" rel="noopener">SCAR Composite Gazetteer</a> '
    '(CC BY 4.0), which also supplies the place names; background image: '
    '<a href="https://lima.usgs.gov/" rel="noopener">USGS LIMA</a>. '
)

OCR_NOTE_PDF = (
    "Text was extracted by OCR and may contain errors; the original PDF is authoritative."
)
OCR_NOTE_HTML = (
    "Text was extracted from the original issue pages and may contain errors; "
    "the original issue is authoritative."
)


def load_meta():
    meta = {"data_updated": date.today().isoformat(), "site_updated": date.today().isoformat()}
    if META_PATH.exists():
        try:
            stored = json.loads(META_PATH.read_text())
            if isinstance(stored, dict):
                meta.update({k: stored[k] for k in ("data_updated", "site_updated") if k in stored})
        except (json.JSONDecodeError, OSError):
            pass
    return meta


def save_meta(meta):
    META_PATH.write_text(json.dumps(meta, indent=2) + "\n")


def stamp_site_updated(today=None):
    meta = load_meta()
    meta["site_updated"] = (today or date.today()).isoformat()
    if not meta.get("data_updated") or str(meta.get("data_updated","")).startswith("["):
        meta["data_updated"] = date.today().isoformat()
    save_meta(meta)
    return meta


def format_date(value):
    if not value or (isinstance(value, str) and value.startswith("[")):
        value = date.today()
    if isinstance(value, date) and not isinstance(value, datetime):
        return f"{value.day} {MONTHS[value.month - 1]} {value.year}"
    s = str(value)
    try:
        d = datetime.strptime(s[:10], "%Y-%m-%d").date()
        return f"{d.day} {MONTHS[d.month - 1]} {d.year}"
    except ValueError:
        return s


def dates_html(meta=None):
    meta = meta or load_meta()
    return (
        f'<p class="update-dates"><span data-i18n="footer.data_updated">Data last updated:</span> {format_date(meta["data_updated"])}'
        f' · <span data-i18n="footer.site_updated">Site updated:</span> {format_date(meta["site_updated"])}</p>'
    )


def footer_html(root_href, include_dates=False, meta=None):
    if root_href and not root_href.endswith("/"):
        root_href = root_href + "/"
    about = f'{root_href}about.html'
    parts = []
    if include_dates:
        parts.append(dates_html(meta))
    parts.append(
        f'<p class="legal-footer"><span data-i18n="footer.legal">{FOOTER_TEXT.rstrip()}</span> '
        f'<a href="{about}" data-i18n="footer.about">About &amp; sources</a> &middot; {instagram_link()}</p>'
    )
    parts.append(f'<p class="legal-footer credits-footer"><span data-i18n-html="footer.credits">{CREDITS_HTML.rstrip()}</span> '
                 f'<a href="{about}#map-credits" data-i18n="footer.full_credits">Full credits</a></p>')
    return '<footer class="site-footer">' + "".join(parts) + "</footer>"


def fill_placeholders(text, meta=None):
    meta = meta or load_meta()
    return (
        text.replace("__DATA_UPDATED__", format_date(meta["data_updated"]))
        .replace("__SITE_UPDATED__", format_date(meta["site_updated"]))
        .replace("__DATA_UPDATED_RAW__", meta["data_updated"])
        .replace("__SITE_UPDATED_RAW__", meta["site_updated"])
    )


# ---- sitemap -------------------------------------------------------------------
SITE_URL = "https://fromblueice.com"
STATIC_URLS = ["/", "/about.html", "/changelog.html", "/amn/site/index.html"]
PAGES_LIST = ROOT / "meteorite-pages.txt"  # prebuilt meteorite page slugs, one per line (written by build_meteorites.py)


def write_sitemap():
    """Write sitemap.xml: static pages plus prebuilt meteorite pages (never the dynamic /meteorite/?id= page)."""
    urls = [SITE_URL + u for u in STATIC_URLS]
    if PAGES_LIST.exists():
        urls += [f"{SITE_URL}/meteorite/{s}" for s in PAGES_LIST.read_text().split()]
    body = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    body += "".join(f"  <url><loc>{u}</loc></url>\n" for u in urls)
    body += "</urlset>\n"
    (ROOT / "sitemap.xml").write_text(body, encoding="utf-8")
