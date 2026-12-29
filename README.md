# From Blue Ice

A volunteer static site for the U.S. Antarctic meteorite collection: an interactive map of the NASA JSC catalog and an archive of the Antarctic Meteorite Newsletter (AMN). Live site: [fromblueice.com](https://fromblueice.com/).

This is an independent project, not affiliated with or endorsed by NASA, NSF, the Smithsonian Institution, or ANSMET.

## License

Original work on this site — the code, the compiled datasets, the map and other visualizations, and the About and methodology texts — is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Source data from the NASA JSC Antarctic Meteorite Collection and the Antarctic Meteorite Newsletter are U.S. government works and are not covered by that license. Third-party material is not reproduced here.

## Rebuild the publish package

From this directory:

```bash
python3 make_publish.py
```

That copies only the public paths into `<this folder>-publish-site` (for `/workspace/antmet`: `/workspace/antmet-publish-site`) and writes the matching `.zip`. It also stamps `?v=<hash>` on local css/js/data URLs so they can be cached for a year, and fails if an e-mail address or `mailto:` link is found. See `DEPLOY.md` for the allowlist (do not upload `amn/pdf/` or other working files).

To refresh generated HTML after editing sources or catalog data, run `python3 amn/find_pages.py` (finds PDF page numbers in the issue text, writes `amn/page_lookup.json`) and then `python3 build.py` in this directory. It writes `data.json` (map and list, with origin groups from `origins.py`), the meteorite pages (`build_meteorites.py`) and the sitemap. Do not rerun a full AMN PDF/OCR build unless you intend to; the public archive already lives under `amn/site/`.

The AMN archive is one page (`amn/site/index.html`) plus per-issue fragments in `amn/site/issues-data/`. After changing issue HTML, regenerate it with:

```bash
python3 amn/build_combined.py
```

Do not rerun a full AMN PDF/OCR build unless you intend to. Previous issue URLs under `amn/site/issues/` are small redirect pages.
