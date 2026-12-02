#!/usr/bin/env python3
"""Download the background images of the regional map from the USGS LIMA WMS and write
img/tam-lima.webp and img/antarctica-inset.webp. Needs network + Pillow; run only to refresh the images.

Source: Landsat Image Mosaic of Antarctica (LIMA), layer LIMA_Full_1km (centre-filled, complete continent)
from USGS EROS (nimbus.cr.usgs.gov WMS). Public domain; credit to the LIMA project is requested.
DOI 10.5066/P9TEIU3H. Images are fetched once here and hosted by us; nothing is hot-linked at run time."""
import io, urllib.request
from pathlib import Path
from PIL import Image, ImageEnhance, ImageOps
import regional_map as R

WMS = ("https://nimbus.cr.usgs.gov/arcgis/services/Antarctica/USGS_EROS_Antarctica_LANDSAT/MapServer/WMSServer"
       "?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=LIMA_Full_1km&STYLES=&CRS=EPSG:3031"
       "&FORMAT=image/png&TRANSPARENT=TRUE&BBOX={bbox}&WIDTH={w}&HEIGHT={h}")
OCEAN = (13, 34, 54)
OUT = Path(__file__).resolve().parent / "img"


def fetch(bbox, w, h):
    url = WMS.format(bbox=",".join(str(v) for v in bbox), w=w, h=h)
    with urllib.request.urlopen(url, timeout=120) as r:
        return Image.open(io.BytesIO(r.read())).convert("RGBA")


def finish(im, size):
    bg = Image.new("RGBA", im.size, OCEAN + (255,))
    bg.alpha_composite(im)
    rgb = bg.convert("RGB")
    if size:
        rgb = rgb.resize(size, Image.LANCZOS)
    return rgb


def main():
    OUT.mkdir(exist_ok=True)
    w, h = R.IMG_W, R.IMG_H
    main_im = fetch((R.X_MIN, R.Y_MIN, R.X_MAX, R.Y_MAX), w, h)
    rgb = finish(main_im, None)
    # gentle contrast so rock and ice texture read better on a phone screen
    rgb = ImageOps.autocontrast(rgb, cutoff=0.4)
    rgb = ImageEnhance.Contrast(rgb).enhance(1.15)
    rgb.save(OUT / "tam-lima.webp", "WEBP", quality=72, method=6)
    ins = finish(fetch(R.INSET, 400, 400), (R.INSET_PX, R.INSET_PX))
    ins.save(OUT / "antarctica-inset.webp", "WEBP", quality=75, method=6)
    for f in ("tam-lima.webp", "antarctica-inset.webp"):
        print(f, (OUT / f).stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
