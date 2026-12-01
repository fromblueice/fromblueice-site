"""Apply the third-party exclusion list to issue HTML, extracted text, and docs.json."""
from __future__ import annotations
import html as htmlmod
import json
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
EXCL_PATH = HERE / "third_party_exclusions.json"

_CACHE = None
PG_PRE = re.compile(r"(<div class=pg>.*?</div>)(\s*<pre>.*?</pre>)", re.S)


def load_exclusions():
    global _CACHE
    if _CACHE is None:
        _CACHE = json.loads(EXCL_PATH.read_text())
    return _CACHE


def items_for(issue):
    return [it for it in load_exclusions()["items"] if it["issue"] == issue]


def page_set(issue):
    pages = set()
    link_page = None
    for it in items_for(issue):
        if it["type"] == "pages":
            pages.update(int(p) for p in (it.get("pages") or []))
            link_page = it.get("link_page") or (min(it["pages"]) if it.get("pages") else None)
    return pages, link_page


def notice_for_pages(issue, pdf_url=""):
    cfg = load_exclusions()
    pages, link_page = page_set(issue)
    if not pages:
        return ""
    page = int(link_page or min(pages))
    text = cfg["notice_pdf"].format(page=page)
    if len(pages) > 1:
        text = text.replace(f"page {page}.", f"pages {min(pages)}–{max(pages)}.")
    if pdf_url:
        href = htmlmod.escape(pdf_url, quote=True) + f"#page={page}"
        text = re.sub(
            r"see the original issue, (pages? [^.]+\.)",
            lambda m: f'see the <a href="{href}" target="_blank" rel="noopener noreferrer">original issue, {m.group(1)[:-1]}</a>.',
            text,
            count=1,
        )
    return f'<p class="third-party">{text}</p>'


def notice_for_pattern(item, as_html=True):
    cfg = load_exclusions()
    text = cfg["notice_html"]
    url = item.get("original_url") or ""
    if as_html and url:
        href = htmlmod.escape(url, quote=True)
        text = text.replace(
            "see the original issue.",
            f'see the <a href="{href}" target="_blank" rel="noopener noreferrer">original issue</a>.',
        )
        # Close/reopen <pre> so the note is a real paragraph with a link, not raw tags in a pre.
        return f'</pre>\n<p class="third-party">{text}</p>\n<pre>'
    return text


def notice_plain(issue_or_item, kind="pages"):
    cfg = load_exclusions()
    if kind == "pages":
        pages, link_page = page_set(issue_or_item)
        page = link_page or (min(pages) if pages else "")
        text = cfg["notice_pdf"].format(page=page)
        if pages and len(pages) > 1:
            text = text.replace(f"page {page}.", f"pages {min(pages)}–{max(pages)}.")
        return text
    return cfg["notice_html"]


def apply_patterns_to_text(issue, text, as_html=False):
    """Replace matching captions. Returns (text, n_subs)."""
    n = 0
    for it in items_for(issue):
        if it["type"] != "pattern":
            continue
        rx = re.compile(it["pattern"], re.S)
        repl = notice_for_pattern(it, as_html=as_html)
        text, k = rx.subn(repl, text, count=1)
        n += k
    if as_html and n:
        text = re.sub(r"<pre>\s*</pre>", "", text)
    return text, n


def part_is_excluded_page(issue, page):
    if page is None or page == "":
        return False
    try:
        page = int(page)
    except (TypeError, ValueError):
        return False
    pages, _ = page_set(issue)
    return page in pages


def redact_issue_html(issue, html, pdf_url=""):
    """Return (html, notes) after dropping excluded page text and captions."""
    notes = []
    pages, _ = page_set(issue)
    if pages:
        blocks = list(PG_PRE.finditer(html))
        remove = []
        for m in blocks:
            pgnums = [int(x) for x in re.findall(r"#page=(\d+)", m.group(1))]
            if not pgnums:
                pgnums = [int(x) for x in re.findall(r"PDF p\.(\d+)", m.group(1))]
            if pgnums and pgnums[-1] in pages:
                remove.append(m)
        if remove:
            out = []
            pos = 0
            inserted = False
            notice = notice_for_pages(issue, pdf_url)
            for m in remove:
                out.append(html[pos:m.start()])
                if not inserted:
                    out.append(notice)
                    inserted = True
                pos = m.end()
            out.append(html[pos:])
            html = "".join(out)
            notes.append(f"pages {sorted({int(x) for m in remove for x in re.findall(r'#page=(\\d+)', m.group(1))})}")
    html, n = apply_patterns_to_text(issue, html, as_html=True)
    if n:
        notes.append(f"{n} caption(s)")
    html = drop_empty_sections(html)
    return html, notes


def redact_docs(docs):
    """Drop page-level reprints from the search index and redact pattern matches in place."""
    kept = []
    dropped = []
    edited = 0
    for d in docs:
        issue = d.get("i")
        page = d.get("p")
        if part_is_excluded_page(issue, page):
            dropped.append((issue, page, d.get("s")))
            continue
        x, n = apply_patterns_to_text(issue, d.get("x") or "", as_html=False)
        if n:
            d = dict(d)
            d["x"] = x
            edited += n
        kept.append(d)
    return kept, dropped, edited


def drop_empty_sections(html):
    removed = []
    def repl(m):
        ident, inner = m.group(1), m.group(2)
        if re.search(r'<pre>|<table|<p class="third-party"|<div class=pg', inner):
            return m.group(0)
        removed.append(ident)
        return ''
    html = re.sub(r"<section id='(sec\d+)'>(.*?)</section>", repl, html, flags=re.S)
    for ident in removed:
        html = re.sub(rf"<li><a href='#{ident}'>.*?</li>", '', html)
    return html
