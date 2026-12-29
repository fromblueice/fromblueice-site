#!/usr/bin/env python3
"""Find the PDF page of meteorites whose catalog issue is known but samples.json has no page.

For each PDF issue, the per-page text in amn/extracted/<slug>.json is scanned for sample IDs
(e.g. "ALH 84001", "ALHA81001", "EET87503"). A page number is recorded only when the sample
ID appears on exactly ONE page of that issue; otherwise the meteorite keeps linking to the
issue start. Result: amn/page_lookup.json  {"<SAMPLEID>|<slug>": page}  and a summary.
Labels written to the lookup (and shown on the site):
  exact      the ID is printed on exactly one page of the issue
  ambiguous  the ID is printed on several pages (all candidate pages are listed)
  probable   the ID never appears in full, but its number is in a bare-number continuation
             list ("ALHA77024 / 77028 / 77030 ...") under the same prefix (page candidates listed)
  (absent)   not located automatically: link to the issue start only
Run before build.py:  python3 amn/find_pages.py
"""
import json, re, sys
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
TOKEN = re.compile(r"(?<![A-Za-z0-9])([A-Za-z]{2,5})[ \t]?\n?[ \t]?(\d{4,6})(?![0-9])")


NUMLINE = re.compile(r"^[\d\s,;]+$")
BARE = re.compile(r"(?<!\d)(\d{4,6})(?!\d)")
MAX_CAND = 6


def page_index(slug):
    """({normalised id: {pages}}, {id from bare-number lists: {pages}}) for one issue."""
    f = HERE / "extracted" / f"{slug}.json"
    idx, bare = defaultdict(set), defaultdict(set)
    if not f.exists():
        return idx, bare
    for p in json.loads(f.read_text())["pages_data"]:
        for m in TOKEN.finditer(p["text"]):
            idx[m.group(1).upper() + m.group(2)].add(p["page"])
        prefix = None
        for line in p["text"].split("\n"):
            ms = list(TOKEN.finditer(line))
            if ms:
                prefix = ms[-1].group(1).upper()
                continue
            if prefix and NUMLINE.match(line.strip()):
                for n in BARE.findall(line):
                    bare[prefix + n].add(p["page"])
                    if len(prefix) == 4 and prefix.endswith("A"):
                        bare[prefix[:-1] + n].add(p["page"])
    return idx, bare


def main():
    recs = json.loads((ROOT / "antmet_raw.json").read_text())
    samples = json.loads((HERE / "site" / "data" / "samples.json").read_text())
    cache, out = {}, {}
    stats = dict(considered=0, exact=0, ambiguous=0, probable=0, none=0, check_agree=0, check_total=0)
    for r in recs:
        sid = r["SAMPLEID"].strip()
        vol, no = r.get("NLVOL") or 0, r.get("NLNUMBER") or 0
        if not ((r.get("NEWSLETTER") or "").count(",") == 1 and vol and no):
            continue
        slug = f"v{vol:02d}n{no}"
        f = HERE / "extracted" / f"{slug}.json"
        if not f.exists():
            continue
        idx, bare = cache.get(slug) or cache.setdefault(slug, page_index(slug))
        norm = re.sub(r"[^A-Za-z0-9]", "", sid).upper()
        alt = re.sub(r"^([A-Z]{3})(\d)", r"\1A\2", norm)
        pages = idx.get(norm, set()) | idx.get(alt, set())
        known = 0
        for k in (sid, alt):
            for o in samples.get(k, []):
                if o[0] == slug and o[1]:
                    known = o[1]
                    break
            if known:
                break
        if known:  # validation: does the single-page rule reproduce a known page?
            stats["check_total"] += 1
            if len(pages) == 1 and known in pages:
                stats["check_agree"] += 1
            continue
        stats["considered"] += 1
        key = f"{sid}|{slug}"
        if len(pages) == 1:
            out[key] = {"m": "exact", "p": [next(iter(pages))]}
            stats["exact"] += 1
        elif len(pages) > 1:
            out[key] = {"m": "ambiguous", "p": sorted(pages)[:MAX_CAND]}
            stats["ambiguous"] += 1
        else:
            pb = bare.get(norm, set()) | bare.get(alt, set())
            if pb and len(pb) <= MAX_CAND:
                out[key] = {"m": "probable", "p": sorted(pb)}
                stats["probable"] += 1
            else:
                stats["none"] += 1
    (HERE / "page_lookup.json").write_text(json.dumps(out, sort_keys=True, separators=(",", ":")))
    print(json.dumps(stats))


if __name__ == "__main__":
    main()
