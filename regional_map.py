"""Geometry of the regional map (Transantarctic Mountains): polar stereographic EPSG:3031.

The background image img/tam-lima.webp covers X_MIN..X_MAX, Y_MIN..Y_MAX (metres in EPSG:3031) and is
IMG_W x IMG_H pixels. site_xy() turns a latitude/longitude into pixel coordinates on that image, so the
browser needs no projection library. Pure Python (WGS84 ellipsoid, true scale at 71 deg S)."""
import math

X_MIN, Y_MIN, X_MAX, Y_MAX = -700000, -1600000, 700000, 350000
IMG_W, IMG_H = 1400, 1950                        # pixels of img/tam-lima.webp
INSET = (-2800000, -2800000, 2800000, 2800000)   # bbox of img/antarctica-inset.webp
INSET_PX = 200

_A, _E = 6378137.0, 0.0818191908426215
_PHI_C = math.radians(-71.0)


def _t(phi):
    s = math.sin(phi)
    return math.tan(math.pi / 4 - phi / 2) / (((1 - _E * s) / (1 + _E * s)) ** (_E / 2))


def project(lat: float, lon: float) -> tuple[float, float]:
    """EPSG:3031 x, y in metres (south polar stereographic, 71 deg S true scale, lon 0 up)."""
    phi, lam = -math.radians(lat), math.radians(lon)       # mirror to the north-polar formulas
    pc = -_PHI_C
    mc = math.cos(pc) / math.sqrt(1 - _E ** 2 * math.sin(pc) ** 2)
    rho = _A * mc * _t(phi) / _t(pc)
    return rho * math.sin(lam), rho * math.cos(lam)


def site_xy(lat: float, lon: float, w: int = IMG_W, bbox=(X_MIN, Y_MIN, X_MAX, Y_MAX)) -> tuple[float, float]:
    """Pixel position on the regional image (x right, y down)."""
    x, y = project(lat, lon)
    h = w * (bbox[3] - bbox[1]) / (bbox[2] - bbox[0])
    return (x - bbox[0]) / (bbox[2] - bbox[0]) * w, (bbox[3] - y) / (bbox[3] - bbox[1]) * h


def km_per_px() -> float:
    return (X_MAX - X_MIN) / IMG_W / 1000.0


def map_meta() -> dict:
    """Geometry handed to js/map.js (via data.json)."""
    span = INSET[2] - INSET[0]
    def ins(x, y):
        return ((x - INSET[0]) / span * INSET_PX, (INSET[3] - y) / span * INSET_PX)
    x0, y0 = ins(X_MIN, Y_MAX)
    x1, y1 = ins(X_MAX, Y_MIN)
    return {"w": IMG_W, "h": IMG_H, "img": "img/tam-lima.webp", "inset": "img/antarctica-inset.webp",
            "insetPx": INSET_PX, "box": [round(x0, 1), round(y0, 1), round(x1, 1), round(y1, 1)], "kmpx": km_per_px()}
