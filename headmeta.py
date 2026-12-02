"""Shared <head> block for every public page: icons, theme colour, Open Graph, Twitter card.

The source of truth is brand/HEAD_SNIPPET.html (the approved From Blue Ice icon set). The HTML
comment is dropped, and og:url is set per page (the page's canonical URL; omitted when a page
has none, e.g. 404 and the dynamic meteorite shell). Icons and og-image.jpg live in the site
root and are published by make_publish.py. All image URLs are absolute https://fromblueice.com/...
"""
import re
from html import escape
from pathlib import Path

_SNIPPET = (Path(__file__).resolve().parent / "brand" / "HEAD_SNIPPET.html").read_text(encoding="utf-8")
_SNIPPET = re.sub(r"<!--.*?-->\s*", "", _SNIPPET, flags=re.S).strip()
_URL = re.compile(r'<meta property="og:url" content="[^"]*">\n?')
assert 'og:image" content="https://fromblueice.com/og-image.jpg"' in _SNIPPET
assert 'twitter:image" content="https://fromblueice.com/og-image.jpg"' in _SNIPPET


def head_meta(canonical: str = "") -> str:
    """Return the snippet with og:url = canonical (or without og:url if canonical is empty)."""
    url = f'<meta property="og:url" content="{escape(canonical, quote=True)}">\n' if canonical else ""
    return _URL.sub(lambda m: url, _SNIPPET) + "\n"
