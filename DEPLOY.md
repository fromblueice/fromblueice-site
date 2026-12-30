# What to publish

The public site root is this folder (`antmet/`). Host only the paths below. Do **not** upload source dumps, PDFs, or working files.

## Publish these paths

- `index.html` — collection map
- `traps.html` — predicted meteorite stranding zones
- `about.html` — about and sources
- `changelog.html`
- `data.json` — map data (loaded by the map page)
- `antmet_clean.csv` — full catalog download linked from the map
- `css/`
- `js/`
- `vendor/` — d3, topojson-client, `antarctica-50m.json` (Antarctica cut out of world-atlas by `make_atlas.py`), and their ISC license texts (`countries-50m.json` stays in the repo but is not published)
- `robots.txt`
- `_headers` — security headers for Netlify or Cloudflare Pages
- `amn/site/` — AMN archive (`index.html` combined issue list, `search.html` redirect, `issues/` redirect stubs, `issues-data/` lazy fragments, `data/`, `issues-meta.json`)
- `sitemap.xml`
- `404.html` — page for unknown addresses (Cloudflare Pages serves it with a 404 status)
- `meteorite/` — prebuilt pages for notable meteorites, and `meteorite/index.html`, the dynamic page (`/meteorite/?id=ALH84001`)
- `meteorite-data/` — per-site detail files loaded by the dynamic page

`nginx-security-headers.conf` is a sample for an nginx host; copy or include it in the server config, do not depend on it as a public page.

## Build order

```bash
python3 amn/fix_links.py        # original links + e-mail scrub (idempotent)
python3 amn/build_combined.py   # archive page, fragments, stubs
python3 build.py                # data.json, map page, about/changelog, meteorite pages, sitemap
python3 make_publish.py         # publish folder (stamps ?v= on assets, checks links and e-mails)
```

`make_publish.py` writes `<source folder>-publish-site` beside the source folder. Deploy it from a folder that
also holds `functions/_middleware.js` (the www to apex redirect), for example `/workspace/cf-deploy`; wrangler only
picks up `./functions` from the folder it is run in. Not part of this repo.

## Do not publish

- `amn/pdf/` — original newsletter PDFs (the public pages link to NASA’s copies)
- `amn/extracted/`, `amn/html/`, `amn/ocr` caches, `amn/*.log`, `amn/*.py`, `amn/index.csv`, `amn/survey.csv`
- `antmet_raw.json`, `meteorite-pages.txt`, `origins.py`, `build_meteorites.py`, `make_atlas.py`, `raw_all.json`, `sites_raw.json`, `years_raw.json`
- `fetch.py`, `build.py`, `template.html`, `about.src.html`, `changelog.src.html`, `siteutil.py`, `site_meta.json` (build inputs)
- `PHOTOS_credits.csv`, `PHOTOS_credits_ru.md`, `SPEC_ru.md`, `screenshot.png`, `bak/`, `amn_site.tar.gz`

`sites_coords.csv` is a build input for the map, not linked from the public pages.

After a rebuild, run `python3 build.py` in this folder and `python3 build.py` in `amn/` (from that directory) so dates, footers, and exclusion rules stay in the generated HTML.

## Contact

There is no public email address on the site. Do not add one.

<!-- TODO: a GitHub issues link may be added later, only if the owner agrees. -->

## Languages (EN/FR) and the dynamic meteorite page

- Interface strings live in `i18n/en.json` and `i18n/fr.json`. `js/i18n.js` (loaded synchronously in `<head>`) picks the language: saved choice in `localStorage` (`fbi-lang`), otherwise French when the browser language starts with `fr`, otherwise English. The English text stays in the HTML as the fallback. Elements carry `data-i18n`, `data-i18n-html` or `data-i18n-attrs`; scripts call `t()`, `tn()` and `tOrg()`.
- The EN / FR switch is inserted into the page header by `js/i18n.js`.
- All meteorites use one template, `meteorite/index.html` (`js/meteorite.js`). `_redirects` serves `/meteorite/<ID>` with that template (200 rewrite), so old addresses keep working. `PREBUILT_PAGES = True` in `build_meteorites.py` restores the old static copies.
- `make_publish.py` warns when the file count reaches 80% of the Cloudflare Pages limit (20,000 files per deployment on the Free plan) and fails above it.

## Server-rendered meteorite pages

- `functions/meteorite/[[id]].js` answers `/meteorite/<ID>`, `/meteorite/<ID>.html` and `/meteorite/?id=<ID>` with `meteorite/index.html`, filling in the meteorite (heading, photos with credit, catalog data), `<title>`, description, canonical, hreflang (en, fr at `?lang=fr`, x-default), Open Graph, Twitter card and JSON-LD. Unknown IDs get 404. `?lang=fr` renders `<html lang="fr">` with `i18n/fr.json`. Deploy from a folder that contains `functions/` (this folder plus `_middleware.js`).
- `sitemap.xml` lists the static pages and every meteorite in `data.json`, with hreflang alternates.
- Cloudflare Web Analytics is installed automatically for the zone fromblueice.com (cookieless). `_headers` allows `static.cloudflareinsights.com` in `script-src` and `cloudflareinsights.com` in `connect-src`.
