# What to publish

The public site root is this folder (`antmet/`). Host only the paths below. Do **not** upload source dumps, PDFs, or working files.

## Publish these paths

- `index.html` — collection map
- `about.html` — about and sources
- `changelog.html`
- `data.json` — map data (loaded by the map page)
- `antmet_clean.csv` — full catalog download linked from the map
- `css/`
- `js/`
- `vendor/` — d3, topojson-client, world-atlas, and their ISC license texts
- `robots.txt`
- `_headers` — security headers for Netlify or Cloudflare Pages
- `amn/site/` — AMN archive (`index.html` combined issue list, `search.html` redirect, `issues/` redirect stubs, `issues-data/` lazy fragments, `data/`, `issues-meta.json`)
- `sitemap.xml`

`nginx-security-headers.conf` is a sample for an nginx host; copy or include it in the server config, do not depend on it as a public page.

## Do not publish

- `amn/pdf/` — original newsletter PDFs (the public pages link to NASA’s copies)
- `amn/extracted/`, `amn/html/`, `amn/ocr` caches, `amn/*.log`, `amn/*.py`, `amn/index.csv`, `amn/survey.csv`
- `antmet_raw.json`, `raw_all.json`, `sites_raw.json`, `years_raw.json`
- `fetch.py`, `build.py`, `template.html`, `about.src.html`, `changelog.src.html`, `siteutil.py`, `site_meta.json` (build inputs)
- `PHOTOS_credits.csv`, `PHOTOS_credits_ru.md`, `SPEC_ru.md`, `screenshot.png`, `bak/`, `amn_site.tar.gz`

`sites_coords.csv` is a build input for the map, not linked from the public pages.

After a rebuild, run `python3 build.py` in this folder and `python3 build.py` in `amn/` (from that directory) so dates, footers, and exclusion rules stay in the generated HTML.

## Contact

There is no public email address on the site. Do not add one.

<!-- TODO: a GitHub issues link may be added later, only if the owner agrees. -->
