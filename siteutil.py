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
    "Collection; Antarctic Meteorite Newsletter (NASA JSC). Coordinates are "
    "approximate. Sample requests go through NASA JSC only. Base map: Made with "
    "Natural Earth. Published as From Blue Ice. "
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
        f'<p class="update-dates">Data last updated: {format_date(meta["data_updated"])}'
        f' · Site updated: {format_date(meta["site_updated"])}</p>'
    )


def footer_html(root_href, include_dates=False, meta=None):
    if root_href and not root_href.endswith("/"):
        root_href = root_href + "/"
    about = f'{root_href}about.html'
    parts = []
    if include_dates:
        parts.append(dates_html(meta))
    parts.append(
        f'<p class="legal-footer">{FOOTER_TEXT}'
        f'<a href="{about}">About &amp; sources</a></p>'
    )
    return '<footer class="site-footer">' + "".join(parts) + "</footer>"


def fill_placeholders(text, meta=None):
    meta = meta or load_meta()
    return (
        text.replace("__DATA_UPDATED__", format_date(meta["data_updated"]))
        .replace("__SITE_UPDATED__", format_date(meta["site_updated"]))
        .replace("__DATA_UPDATED_RAW__", meta["data_updated"])
        .replace("__SITE_UPDATED_RAW__", meta["site_updated"])
    )
