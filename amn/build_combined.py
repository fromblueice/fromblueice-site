#!/usr/bin/env python3
"""Build the combined AMN archive page, lazy-loaded fragments, and redirect stubs.

Reads existing full issue pages (amn/site/issues/*.html) or, if those have
already been replaced by stubs, the fragments in amn/site/issues-data/.
Does not re-OCR or reread PDFs.

Usage:
    python3 /workspace/antmet/amn/build_combined.py
"""
from __future__ import annotations

import html
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT))
import siteutil
import headmeta

SITE = HERE / "site"
ISSUES_DIR = SITE / "issues"
DATA_DIR = SITE / "issues-data"
CANONICAL_BASE = "https://fromblueice.com/amn/site/index.html"

ISSUE_NAME_RE = re.compile(r"^v(\d+)n(\d+)\.html$", re.I)
ROW_RE = re.compile(
    r"<tr><td>(\d+)</td><td>([^<]+)</td><td>([^<]*)</td>"
    r"<td><a href='issues/(v\d+n\d+)\.html'>issue page</a></td>"
    r"<td>(.*?)</td><td>(\d+)</td><td>([^<]*)</td></tr>",
    re.I,
)
BODY_RE = re.compile(r"</nav>(.*)(<footer\b)", re.S | re.I)
H1_RE = re.compile(r"<h1>(.*?)</h1>", re.S | re.I)


def escape(s: str) -> str:
    return html.escape(s, quote=True)


def issue_anchor(filename: str) -> str | None:
    m = ISSUE_NAME_RE.match(Path(filename).name)
    if not m:
        return None
    return f"{int(m.group(1))}-{int(m.group(2))}"


def issue_id_from_name(filename: str) -> str:
    return Path(filename).stem


def rewrite_fragment(body: str, anchor: str) -> str:
    """Namespace ids/hashes and fix links as if the fragment lives in amn/site/index.html."""

    def id_sub(m: re.Match) -> str:
        q, val = m.group(1), m.group(2)
        if val.startswith(anchor + "-"):
            return m.group(0)
        return f"id={q}{anchor}-{val}{q}"

    body = re.sub(r"\bid=(['\"])([^'\"]+)\1", id_sub, body)

    def href_sub(m: re.Match) -> str:
        q, val = m.group(1), m.group(2)
        if val.startswith("#"):
            hid = val[1:]
            if hid and not hid.startswith(anchor + "-"):
                return f"href={q}#{anchor}-{hid}{q}"
            return m.group(0)
        if re.match(r"(?:https?:|mailto:|//)", val, re.I):
            return m.group(0)
        path, frag = val, ""
        if "#" in val:
            path, frag = val.split("#", 1)
            frag = "#" + frag
        if path in {"../index.html", "index.html", ""}:
            return f"href={q}index.html{frag}{q}"
        if path in {"../search.html", "search.html"}:
            return f"href={q}index.html#search{q}"
        if path == "../../../about.html":
            return f"href={q}../../about.html{frag}{q}"
        if path.startswith("../"):
            # one level shallower than issues/*.html
            new = path[3:] if path.startswith("../") else path
            return f"href={q}{new}{frag}{q}"
        return m.group(0)

    body = re.sub(r"\bhref=(['\"])([^'\"]*)\1", href_sub, body)
    return body.strip()


def extract_body(text: str) -> str:
    m = BODY_RE.search(text)
    if not m:
        raise ValueError("could not find issue body (nav…footer)")
    return m.group(1)


def is_stub(text: str) -> bool:
    return "data-issue-anchor=" in text or "http-equiv=\"refresh\"" in text.lower()


def parse_index_rows(index_html: str) -> list[dict]:
    rows = []
    for m in ROW_RE.finditer(index_html):
        year, volno, month, slug, original, nrows, ocr = m.groups()
        vol_s, no_s = volno.split(",")
        href_m = re.search(r"href=['\"]?([^'\" >]+)", original)
        if href_m:
            orig = {"kind": "pdf" if "pdf" in original.lower() else "html", "label": re.sub(r"<[^>]+>", "", original).strip() or "original", "href": href_m.group(1)}
        else:
            label = re.sub(r"<[^>]+>", "", original).strip() or "HTML only"
            orig = {"kind": "html", "label": label, "href": None}
        rows.append({
            "year": int(year),
            "vol": int(vol_s),
            "no": int(no_s),
            "month": month,
            "id": slug,
            "anchor": issue_anchor(slug + ".html"),
            "rows": int(nrows),
            "ocr": bool(ocr.strip()),
            "original": orig,
        })
    return rows


def source_text(slug: str) -> str:
    stub_or_full = ISSUES_DIR / f"{slug}.html"
    frag = DATA_DIR / f"{slug}.html"
    if stub_or_full.exists():
        t = stub_or_full.read_text(encoding="utf-8")
        if not is_stub(t):
            return t
    if frag.exists():
        # already a fragment; wrap so extract/rewrite can be skipped later
        return frag.read_text(encoding="utf-8")
    raise FileNotFoundError(f"no source for {slug}")


def footer_index() -> str:
    meta = siteutil.load_meta()
    return siteutil.footer_html("../../", include_dates=True, meta=meta)


def footer_issue() -> str:
    meta = siteutil.load_meta()
    return siteutil.footer_html("../../../", include_dates=False, meta=meta)


def footer_search() -> str:
    meta = siteutil.load_meta()
    return siteutil.footer_html("../../", include_dates=False, meta=meta)


def orig_cell(orig: dict, extra_class: str = "") -> str:
    if orig.get("href"):
        return f'<a href="{escape(orig["href"])}" target="_blank" rel="noopener">{escape(orig["label"] or "original")}</a>'
    return escape(orig.get("label") or "HTML only")


def write_fragment_and_stub(item: dict, body: str, already_fragment: bool) -> None:
    anchor = item["anchor"]
    slug = item["id"]
    title = item["title"]
    frag = body if already_fragment else rewrite_fragment(body, anchor)
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    (DATA_DIR / f"{slug}.html").write_text(frag.rstrip("\n") + "\n", encoding="utf-8")

    canon = f"{CANONICAL_BASE}#{anchor}"
    target = f"../index.html#{anchor}"
    stub = (
        "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\">"
        "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">"
        f"<title>{escape(title)} — From Blue Ice</title>"
        f"<meta name=\"description\" content=\"This AMN issue is now listed on the From Blue Ice archive page.\">"
        f"<link rel=\"canonical\" href=\"{escape(canon)}\">"
        f"<meta http-equiv=\"refresh\" content=\"0;url={escape(target)}\">"
        "<script src=\"../../../js/i18n.js\"></script>"
        "<link rel=\"stylesheet\" href=\"../../../css/style.css\">"
        "</head>"
        f"<body class=\"amn\" data-issue-anchor=\"{escape(anchor)}\" data-redirect-base=\"../index.html\">"
        "<script src=\"../../../js/issue-redirect.js\"></script>"
        f"<main><h1>{escape(title)} <span data-i18n=\"amn.moved\">has moved</span></h1>"
        f"<p><span data-i18n=\"amn.issue_moved_text\">This issue is now on the combined archive page:</span> "
        f"<a href=\"{escape(target)}\">{escape(title)}</a> "
        f"(<a href=\"{escape(target)}\">#{anchor}</a>).</p></main>"
        f"{footer_issue()}</body></html>\n"
    )
    ISSUES_DIR.mkdir(parents=True, exist_ok=True)
    (ISSUES_DIR / f"{slug}.html").write_text(stub, encoding="utf-8")


def write_search_stub() -> None:
    target = "index.html#search"
    canon = f"{CANONICAL_BASE}#search"
    text = (
        "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\">"
        "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">"
        "<title>Search AMN — From Blue Ice</title>"
        "<meta name=\"description\" content=\"Search the Antarctic Meteorite Newsletter archive.\">"
        f"<link rel=\"canonical\" href=\"{escape(canon)}\">"
        f"<meta http-equiv=\"refresh\" content=\"0;url={escape(target)}\">"
        "<script src=\"../../js/i18n.js\"></script>"
        "<link rel=\"stylesheet\" href=\"../../css/style.css\">"
        "</head><body class=\"amn\">"
        "<main><h1 data-i18n=\"amn.search_moved\">Search has moved</h1>"
        "<p><span data-i18n=\"amn.search_moved_text\">Search is now on the combined archive page:</span> "
        f"<a href=\"{escape(target)}\" data-i18n=\"amn.search_issue_text\">Search issue text</a>.</p></main>"
        f"{footer_search()}</body></html>\n"
    )
    (SITE / "search.html").write_text(text, encoding="utf-8")


def write_index(items: list[dict]) -> None:
    # data-src is extensionless on purpose: Cloudflare Pages serves issues-data/v01n1.html at
    # issues-data/v01n1 directly, while a request for the .html name costs an extra 308 redirect.
    years = sorted({i["year"] for i in items})
    year_opts = '<option value="" data-i18n="amn.all_years">All years</option>' + "".join(
        f'<option value="{y}">{y}</option>' for y in years
    )
    rows_html = []
    articles = []
    for it in items:
        text = " ".join([
            str(it["year"]), f"{it['vol']},{it['no']}", it["month"], it["title"], it["id"], it["anchor"]
        ]).lower()
        ocr = "yes" if it["ocr"] else ""
        rows_html.append(
            f'<tr data-anchor="{escape(it["anchor"])}" data-year="{it["year"]}" data-text="{escape(text)}">'
            f'<td>{it["year"]}</td><td>{it["vol"]},{it["no"]}</td><td>{escape(it["month"])}</td>'
            f'<td><a href="#{escape(it["anchor"])}">{escape(it["title"])}</a></td>'
            f'<td>{orig_cell(it["original"])}</td>'
            f'<td>{it["rows"]}</td><td>{ocr}</td></tr>'
        )
        orig = orig_cell(it["original"])
        articles.append(
            f'<article class="issue-section" id="{escape(it["anchor"])}" '
            f'data-src="issues-data/{escape(it["id"])}" data-year="{it["year"]}">'
            f'<h2>{escape(it["title"])}</h2>'
            f'<p><span data-i18n="amn.original">Original</span>: {orig}. <span data-i18n="amn.direct_link">Direct link</span>: <a href="#{escape(it["anchor"])}">#{it["anchor"]}</a>.</p>'
            f'<p class="issue-status" aria-live="polite"></p>'
            f'<div class="issue-body"></div>'
            f'</article>'
        )

    page = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="Archive of NASA JSC Antarctic Meteorite Newsletter issues (1978–2026), with extracted text, parsed sample tables, and links back to the original PDF pages.">
<title>Antarctic Meteorite Newsletter archive — From Blue Ice</title>
<link rel="canonical" href="{escape(CANONICAL_BASE)}">
{headmeta.head_meta(CANONICAL_BASE)}<script src="../../js/i18n.js"></script>
<link rel="stylesheet" href="../../css/style.css">
<script src="../../js/common.js" defer></script>
<script src="../../js/search.js" defer></script>
<script src="../../js/archive.js" defer></script>
</head>
<body class="amn" data-archive="combined">
<nav>
  <a href="index.html" data-i18n="amn.all_issues">All issues</a>
  <a href="#search" data-i18n="search.label">Search</a>
  <a href="../../about.html" data-i18n="nav.about">About</a>
  <a href="../../index.html" data-i18n="nav.collection_map">Collection map</a>
  <a href="https://www.instagram.com/from.blue.ice/" target="_blank" rel="noopener">Instagram</a>
</nav>
<h1 data-i18n="amn.h1">Antarctic Meteorite Newsletter (AMN) archive</h1>
<p>Volunteer digitization of NASA JSC's <a href="https://curator.jsc.nasa.gov/antmet/amn/amn.cfm">AMN</a>, 108 issues, 1978–2026. Text is machine-extracted; always check against the linked PDF page. <span class="ocr">OCR</span> marks text produced by tesseract here (older scans also carry NASA's own OCR layer, which is not marked). Each issue is a section on this page (for example <a href="#46-1">#46-1</a>); older issue URLs redirect here.</p>
<div class="archive-controls">
  <label for="year-filter"><span data-i18n="col.year">Year</span>
    <select id="year-filter">{year_opts}</select>
  </label>
  <label for="issue-filter"><span data-i18n="amn.filter_issues">Filter issues</span>
    <input id="issue-filter" type="search" placeholder="volume, month, or title" data-i18n-attrs="placeholder:amn.filter_ph">
  </label>
</div>
<p class="issue-filter-status" id="issue-filter-status" aria-live="polite"></p>
<p><a href="data/sample_rows.csv" data-i18n="amn.all_rows_csv">all parsed sample rows (CSV)</a></p>
<table id="issue-index">
<thead><tr><th data-i18n="col.year">Year</th><th>Vol,No</th><th data-i18n="amn.month">Month</th><th data-i18n="met.th_issue">Issue</th><th data-i18n="amn.original">Original</th><th data-i18n="amn.parsed_rows">Parsed rows</th><th data-i18n="amn.has_ocr">Has OCR'd pages</th></tr></thead>
<tbody>
{"".join(rows_html)}
</tbody>
</table>
<section id="search">
  <h2 data-i18n="amn.search_issue_text">Search issue text</h2>
  <p>Sample number (e.g. <code>ALH 84001</code>, <code>ALHA77005</code>) or words (all must match). Searches extracted text, so OCR errors may hide hits. The large search index is loaded only after you start typing.</p>
  <p><label for="q"><span data-i18n="search.label">Search</span> <input id="q" type="search" size="50" data-root="data/"></label> <span id="n" aria-live="polite"></span></p>
  <div id="out"></div>
</section>
<h2 data-i18n="amn.issues">Issues</h2>
<p>Issue text is loaded when you open a section, so this page stays small until you need it. Without JavaScript, use the original PDF or HTML link in the table above.</p>
{"".join(articles)}
{footer_index()}
</body>
</html>
'''
    (SITE / "index.html").write_text(page, encoding="utf-8")


def write_sitemap() -> None:
    siteutil.write_sitemap()


def main() -> int:
    index_path = SITE / "index.html"
    if not index_path.exists():
        sys.exit(f"missing {index_path}")
    index_html = index_path.read_text(encoding="utf-8")
    # If index is already combined, keep metadata from a sidecar if present.
    meta_path = SITE / "issues-meta.json"
    if ROW_RE.search(index_html):
        items = parse_index_rows(index_html)
    elif meta_path.exists():
        items = json.loads(meta_path.read_text())
    else:
        sys.exit("cannot parse issue index table and no issues-meta.json")

    if len(items) != 108:
        print(f"warning: expected 108 issues, parsed {len(items)}", file=sys.stderr)

    for it in items:
        slug = it["id"]
        src = source_text(slug)
        already = is_stub(src) is False and "<nav>" not in src[:500] and not src.lstrip().startswith("<!doctype")
        if is_stub(src):
            # should have been handled by source_text preferring fragments
            frag = DATA_DIR / f"{slug}.html"
            if not frag.exists():
                sys.exit(f"stub for {slug} but no fragment")
            src = frag.read_text(encoding="utf-8")
            already = True
        if already:
            body = src
            # recover title from item or fragment h1
        else:
            body = extract_body(src)
        h1 = H1_RE.search(body if already or True else src)
        if already:
            h1 = H1_RE.search(body)
        else:
            h1 = H1_RE.search(src)
        it["title"] = re.sub(r"<[^>]+>", "", h1.group(1)).strip() if h1 else f"AMN {it['vol']},{it['no']}"
        write_fragment_and_stub(it, body, already_fragment=already)

    meta_path.write_text(json.dumps(items, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    write_index(items)
    write_search_stub()
    write_sitemap()
    print(f"wrote combined archive, {len(items)} fragments, {len(items)} redirects, sitemap.xml")
    return 0


if __name__ == "__main__":
    sys.exit(main())
