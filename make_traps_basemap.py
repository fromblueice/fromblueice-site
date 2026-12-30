#!/usr/bin/env python3
"""Refresh the self-hosted LIMA basemap for /traps. Requires Pillow and NumPy.
Landsat Image Mosaic of Antarctica (LIMA), USGS / BAS / NASA / NSF, public domain.
DOI 10.5066/P9TEIU3H. Reproject WGS84 EPSG:3031 to the sphere used by D3 geoStereographic.
"""
import io
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen

import numpy as np
from PIL import Image

import regional_map as R

ROOT = Path(__file__).resolve().parent
WMS = "https://nimbus.cr.usgs.gov/arcgis/services/Antarctica/USGS_EROS_Antarctica_LANDSAT/MapServer/WMSServer"


def fetch(bbox, width, height):
    q = dict(SERVICE="WMS", VERSION="1.3.0", REQUEST="GetMap", LAYERS="LIMA_Full_1km",
             STYLES="", CRS="EPSG:3031", FORMAT="image/png", TRANSPARENT="TRUE",
             BBOX=",".join(map(str, bbox)), WIDTH=width, HEIGHT=height)
    with urlopen(WMS + "?" + urlencode(q), timeout=120) as response:
        return np.asarray(Image.open(io.BytesIO(response.read())).convert("RGBA"))


def reproject(src, bbox, extent, width, height):
    # extent: left, top, right, bottom in spherical stereographic units,
    # where the unit is the angle-independent 2*tan(colatitude/2), multiplied by 2*R below.
    left, top, right, bottom = extent
    out = np.empty((height, width, 4), dtype=np.uint8)
    x0, y0, x1, y1 = bbox
    sh, sw = src.shape[:2]
    for start in range(0, height, 128):
        end = min(height, start + 128)
        xs = left + (np.arange(width) + .5) / width * (right-left)
        ys = top - (np.arange(start, end) + .5) / height * (top-bottom)
        x, y = np.meshgrid(xs, ys)
        rad = np.hypot(x, y)
        phi = -np.pi/2 + 2*np.arctan(rad/(2*R._A))
        s = np.sin(phi)
        e = R._E
        pc = -R._PHI_C
        mc = np.cos(pc)/np.sqrt(1-e*e*np.sin(pc)**2)
        tpc = np.tan(np.pi/4-pc/2)/(((1-e*np.sin(pc))/(1+e*np.sin(pc)))**(e/2))
        with np.errstate(divide="ignore", invalid="ignore"):
            t = np.tan(np.pi/4+phi/2) / (((1+e*s)/(1-e*s))**(e/2))
            rho = R._A*mc*t/tpc
            factor = np.where(rad > 0, rho/rad, 1)
        px = (x*factor-x0)/(x1-x0)*sw-.5
        py = (y1-y*factor)/(y1-y0)*sh-.5
        valid = (px >= 0) & (px <= sw-1) & (py >= 0) & (py <= sh-1)
        px = np.clip(px, 0, sw-1)
        py = np.clip(py, 0, sh-1)
        ix = np.floor(px).astype(int); iy = np.floor(py).astype(int)
        jx = np.minimum(ix+1, sw-1); jy = np.minimum(iy+1, sh-1)
        fx = (px-ix)[..., None]; fy = (py-iy)[..., None]
        a = src[iy, ix].astype(np.float32); b = src[iy, jx].astype(np.float32)
        c = src[jy, ix].astype(np.float32); d = src[jy, jx].astype(np.float32)
        # Interpolate premultiplied colours so transparent edges do not darken.
        for v in (a, b, c, d):
            v[..., :3] *= v[..., 3:4]/255
        v = (a*(1-fx)+b*fx)*(1-fy)+(c*(1-fx)+d*fx)*fy
        alpha = v[..., 3:4]
        rgb = np.divide(v[..., :3]*255, alpha, out=np.zeros_like(v[..., :3]), where=alpha > 0)
        # Lighten slightly, preserving the visible texture of ice and rock.
        base = np.array([223, 234, 244], dtype=np.float32)
        rgb = rgb*.86 + base*.14
        out[start:end, :, :3] = np.clip(rgb, 0, 255).astype(np.uint8)
        out[start:end, :, 3] = np.where(valid, np.clip(alpha[..., 0], 0, 255), 0).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def save(im, name):
    p = ROOT/"img"/name
    im.save(p, "WEBP", quality=78, method=6)
    print(p.name, im.size, p.stat().st_size, "bytes")


if __name__ == "__main__":
    bbox = (-3300000, -3300000, 3300000, 3300000)
    cached = ROOT.parent.parent/"fromblueice-fix"/"lima-raw.png"
    if "--cached" in __import__("sys").argv:
        raw = np.asarray(Image.open(cached).convert("RGBA"))
    else:
        raw = fetch(bbox, 2400, 2400)
    full = reproject(raw, bbox, (-3300000, 3300000, 3300000, -3300000), 2400, 2400)
    save(full, "traps-lima.webp")
    save(full.resize((1200, 1200), Image.Resampling.LANCZOS), "traps-lima-mobile.webp")
