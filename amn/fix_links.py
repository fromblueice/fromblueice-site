#!/usr/bin/env python3
"""Fix original-issue links and scrub e-mail addresses (idempotent; run before build_combined.py).

* v21n1: the PDF link that NASA's index lists (amnfeb98/...) is a 404; the file lives under previous_newsletters/.
* 8 HTML-only issues: point the "original" link at NASA's issue page.
* No e-mail address is published: addresses and mailto: links are removed from issue fragments
  and from the search index (docs.json).
"""
from __future__ import annotations
import json, re, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
SITE = HERE / "site"
FRAG = SITE / "issues-data"
BASE = "https://curator.jsc.nasa.gov/antmet/amn/"

HREFS = {
    "v21n1": ("pdf", "PDF", BASE + "previous_newsletters/ANTARCTIC_METEORITE_NEWSLETTER_VOL_21_NUMBER_1.pdf"),
    "v17n3": ("html", "HTML", BASE + "amnaug94/News.htm"),
    "v46n1": ("html", "HTML", BASE + "amnmar23/ProgramNews.cfm"),
    "v46n2": ("html", "HTML", BASE + "amnsep23/ProgramNews.cfm"),
    "v47n1": ("html", "HTML", BASE + "amnmar24/ProgramNews.cfm"),
    "v47n2": ("html", "HTML", BASE + "amnsep24/ProgramNews.cfm"),
    "v48n1": ("html", "HTML", BASE + "amnapr25/ProgramNews.cfm"),
    "v48n2": ("html", "HTML", BASE + "amnoct25/ProgramNews.cfm"),
    "v49n1": ("html", "HTML", BASE + "amnmay26/ProgramNews.cfm"),
}

OLD_SRC = ("<p>Source: HTML-only issue on curator.jsc.nasa.gov (no PDF available). "
           "Page links point to the original web pages.</p>")
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+\-]+@[ ]?[A-Za-z0-9\-]+(?:\.[A-Za-z0-9\-]+)+")
MAILTO_RE = re.compile(r"<a\b[^>]*href=[\"']mailto:[^\"']*[\"'][^>]*>.*?</a>", re.I | re.S)
OMIT = "[e-mail omitted]"


def scrub(text: str) -> str:
    text = MAILTO_RE.sub(OMIT, text)
    return EMAIL_RE.sub(OMIT, text)


def fix_meta() -> None:
    p = SITE / "issues-meta.json"
    items = json.loads(p.read_text())
    for it in items:
        if it["id"] in HREFS:
            kind, label, href = HREFS[it["id"]]
            it["original"] = {"kind": kind, "label": label, "href": href}
    p.write_text(json.dumps(items, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def fix_fragments() -> int:
    n = 0
    for slug, (kind, label, href) in HREFS.items():
        p = FRAG / f"{slug}.html"
        t = p.read_text(encoding="utf-8")
        if OLD_SRC in t:
            if slug == "v21n1":
                new = (f'<p>Source: <a href="{href}">original PDF</a>; the text was extracted from NASA\'s '
                       f'HTML pages of this issue, which are linked below.</p>')
            else:
                new = (f'<p>Source: <a href="{href}">original issue pages</a> on curator.jsc.nasa.gov '
                       f'(HTML-only issue, no PDF). Page links point to the original web pages.</p>')
            t = t.replace(OLD_SRC, new)
            p.write_text(t, encoding="utf-8")
            n += 1
    return n


def scrub_fragments() -> int:
    n = 0
    for p in sorted(FRAG.glob("*.html")):
        t = p.read_text(encoding="utf-8")
        s = scrub(t)
        if s != t:
            p.write_text(s, encoding="utf-8")
            n += 1
    return n


def scrub_docs() -> int:
    p = SITE / "data" / "docs.json"
    docs = json.loads(p.read_text(encoding="utf-8"))
    changed = 0
    for d in docs:
        for k, v in d.items():
            if isinstance(v, str):
                s = scrub(v)
                if s != v:
                    d[k] = s
                    changed += 1
    if changed:
        p.write_text(json.dumps(docs, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
    return changed


if __name__ == "__main__":
    fix_meta()
    print("source lines fixed:", fix_fragments())
    print("fragments scrubbed:", scrub_fragments())
    print("docs fields scrubbed:", scrub_docs())
    left = sum(len(EMAIL_RE.findall(p.read_text(encoding="utf-8"))) for p in FRAG.glob("*.html"))
    print("e-mail patterns left in fragments:", left)
