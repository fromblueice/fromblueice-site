#!/usr/bin/env python3
"""Assemble a clean publish folder and zip from the DEPLOY.md allowlist.

Does not deploy. Re-run this script after filling placeholders on the site
([DATE], [YEAR], [AUTHOR NAME], [AUTHOR NAME / CITY]). [DOMAIN] is fromblueice.com; the site’s original work is CC BY 4.0.

Usage (from any directory):
    python3 /workspace/antmet/make_publish.py
"""
from __future__ import annotations

import json
import re
import shutil
import sys
import zipfile
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlparse

ROOT = Path(__file__).resolve().parent
DEST = Path("/workspace/antmet-publish-site")
ZIP_PATH = Path("/workspace/antmet-publish-site.zip")
MAX_FILE_BYTES = 25 * 1024 * 1024
MAX_FILES = 20_000

# Exact paths listed under "Publish these paths" in DEPLOY.md.
PUBLISH_FILES = [
    "index.html",
    "about.html",
    "changelog.html",
    "data.json",
    "antmet_clean.csv",
    "robots.txt",
    "_headers",
    "sitemap.xml",
]
PUBLISH_DIRS = [
    "css",
    "js",
    "vendor",
    "amn/site",
]

SKIP_DIR_NAMES = {"__pycache__", ".git", ".DS_Store"}
SKIP_FILE_SUFFIXES = {".pyc", ".pyo", ".swp"}

PLACEHOLDERS = [
    "[DATE]",
    "[YEAR]",
    "[DOMAIN]",
    "[AUTHOR NAME]",
    "[AUTHOR NAME / CITY]",
    "[LICENSE, e.g. CC BY 4.0]",
    "[LICENSE]",
]


class LinkParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.refs: list[tuple[str, str]] = []

    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        for key in ("href", "src"):
            if key in d:
                self.refs.append((key, d[key]))


def copy_tree(src: Path, dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists():
        shutil.rmtree(dest)
    shutil.copytree(
        src,
        dest,
        ignore=shutil.ignore_patterns(*SKIP_DIR_NAMES, "*.pyc", "*.pyo", "*.swp"),
    )


def assemble() -> None:
    if not ROOT.joinpath("index.html").is_file():
        sys.exit(f"missing site root files in {ROOT}")
    if DEST.exists():
        shutil.rmtree(DEST)
    DEST.mkdir(parents=True)

    for rel in PUBLISH_FILES:
        src = ROOT / rel
        if not src.is_file():
            sys.exit(f"required file missing: {rel}")
        dest = DEST / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dest)

    for rel in PUBLISH_DIRS:
        src = ROOT / rel
        if not src.is_dir():
            sys.exit(f"required directory missing: {rel}")
        copy_tree(src, DEST / rel)


def iter_files(base: Path):
    for p in base.rglob("*"):
        if p.is_file():
            yield p


def forbidden_paths(base: Path) -> list[str]:
    bad = []
    for p in iter_files(base):
        rel = p.relative_to(base).as_posix()
        if rel == "amn/pdf" or rel.startswith("amn/pdf/") or "/amn/pdf/" in f"/{rel}/":
            bad.append(rel)
        # Guard against source/build files sneaking in.
        name = p.name
        if name.endswith(".src.html") or name in {
            "build.py",
            "fetch.py",
            "siteutil.py",
            "template.html",
            "SPEC_ru.md",
            "DEPLOY.md",
            "site_meta.json",
            "make_publish.py",
        }:
            bad.append(rel)
    return bad


def is_external(url: str) -> bool:
    scheme = urlparse(url).scheme.lower()
    return scheme in {"http", "https", "mailto", "data", "javascript", "ftp"}


def check_links(base: Path) -> list[str]:
    broken = []
    for html in sorted(base.rglob("*.html")):
        text = html.read_text(encoding="utf-8", errors="replace")
        parser = LinkParser()
        try:
            parser.feed(text)
        except Exception as e:
            broken.append(f"{html.relative_to(base)}: failed to parse ({e})")
            continue
        page_url = html.relative_to(base).as_posix()
        for attr, raw in parser.refs:
            if raw is None:
                continue
            href = raw.strip()
            if not href or href.startswith("#"):
                continue
            if is_external(href):
                continue
            # Resolve relative to the HTML file, then drop query/fragment.
            resolved = urljoin(page_url, href)
            parsed = urlparse(resolved)
            path = unquote(parsed.path).lstrip("/")
            if not path:
                continue
            target = base / path
            if not target.exists():
                broken.append(f"{page_url} {attr}={raw!r} -> {path}")
    return broken


def check_placeholders(base: Path) -> dict[str, int]:
    counts: dict[str, int] = {p: 0 for p in PLACEHOLDERS}
    for html in base.rglob("*.html"):
        text = html.read_text(encoding="utf-8", errors="replace")
        for p in PLACEHOLDERS:
            counts[p] += text.count(p)
    # [LICENSE] is a prefix of the longer form; don't double-count the long one.
    long = counts.get("[LICENSE, e.g. CC BY 4.0]", 0)
    if long and counts.get("[LICENSE]", 0) >= long:
        counts["[LICENSE]"] -= long
    return {k: v for k, v in counts.items() if v}


def write_zip() -> None:
    if ZIP_PATH.exists():
        ZIP_PATH.unlink()
    with zipfile.ZipFile(ZIP_PATH, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for p in iter_files(DEST):
            zf.write(p, arcname=str(Path(DEST.name) / p.relative_to(DEST)))


def human(n: int) -> str:
    if n >= 1024 * 1024:
        return f"{n / (1024 * 1024):.2f} MB ({n:,} B)"
    if n >= 1024:
        return f"{n / 1024:.1f} KB ({n:,} B)"
    return f"{n} B"


def main() -> int:
    assemble()
    files = list(iter_files(DEST))
    nfiles = len(files)
    sizes = sorted(((p.stat().st_size, p) for p in files), reverse=True)
    total = sum(s for s, _ in sizes)
    largest_size, largest_path = sizes[0]
    too_big = [(s, p) for s, p in sizes if s > MAX_FILE_BYTES]
    forbidden = forbidden_paths(DEST)
    broken = check_links(DEST)
    placeholders = check_placeholders(DEST)

    write_zip()
    zip_size = ZIP_PATH.stat().st_size

    print(f"source:       {ROOT}")
    print(f"publish dir:  {DEST}")
    print(f"zip:          {ZIP_PATH} ({human(zip_size)})")
    print(f"folder size:  {human(total)}")
    print(f"file count:   {nfiles}")
    print(f"largest file: {largest_path.relative_to(DEST)} — {human(largest_size)}")
    if too_big:
        print("ERROR: files over 25 MB:")
        for s, p in too_big:
            print(f"  {p.relative_to(DEST)} {human(s)}")
    else:
        print("size check:   no file exceeds 25 MB")
    if nfiles >= MAX_FILES:
        print(f"ERROR: file count {nfiles} >= {MAX_FILES}")
    else:
        print(f"count check:  {nfiles} < {MAX_FILES}")
    if forbidden:
        print("ERROR: forbidden paths present:")
        for rel in forbidden:
            print(f"  {rel}")
    else:
        print("path check:   no amn/pdf/ and no source/build files")
    if broken:
        print(f"ERROR: {len(broken)} broken internal link(s):")
        for item in broken[:50]:
            print(f"  {item}")
        if len(broken) > 50:
            print(f"  … and {len(broken) - 50} more")
    else:
        print("link check:   all internal href/src paths resolve inside the folder")
    if placeholders:
        print("placeholders still in the HTML (re-run this script after they are filled):")
        for k, v in placeholders.items():
            print(f"  {k} × {v}")
        print("Note: [DOMAIN] is fromblueice.com (already filled on the site).")
    else:
        print("placeholders: none found")

    ok = not too_big and nfiles < MAX_FILES and not forbidden and not broken
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
