"""Génère le logo « LA PAIRE » déformé en forme de camion (SVG).

Principe : le texte est d'abord vectorisé à plat, puis chaque point du contour
est projeté dans la silhouette du camion (enveloppe haut/bas variable selon x).
"LA" remplit la cabine, "PAIRE" remplit la caisse.

Usage : python3 generate_logo.py
"""
import math
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen

FONT = "/usr/share/fonts/opentype/inter/InterDisplay-Black.otf"

# ---------------------------------------------------------------- silhouette
# Unités : camion de 1000 de long, sol à y=0, y vers le haut.
CAB = (0, 318)            # plage x de "LA"
BOX = (340, 1000)         # plage x de "PAIRE"
BOX_TOP = 440
WHEELS = [(165, 62), (805, 62)]   # (x centre, rayon) ; centre à y = rayon
ARCH_GAP = 12                      # jeu entre roue et passage de roue
BASE = 40                          # bas de caisse


def smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def top(x):
    if x >= BOX[0] - 5:
        return BOX_TOP
    # capot arrondi -> pare-brise incliné -> toit plat
    if x < 60:                                   # nez arrondi
        return 165 + 40 * math.sqrt(max(0.0, 1 - ((60 - x) / 60) ** 2))
    if x < 175:                                  # pare-brise
        return 205 + 105 * smooth((x - 60) / 115)
    return 310                                   # toit de cabine


def bottom(x):
    # bas de caisse plat : les roues sont découpées dans les lettres (masque)
    return BASE


# ---------------------------------------------------------------- glyphes
class FlattenPen(BasePen):
    def __init__(self, glyphset, steps=24):
        super().__init__(glyphset)
        self.contours, self.cur, self.steps = [], None, steps

    def _moveTo(self, p):
        self.cur = [p]

    def _lineTo(self, p):
        self.cur.append(p)

    def _curveToOne(self, p1, p2, p3):
        p0 = self.cur[-1]
        for i in range(1, self.steps + 1):
            t = i / self.steps
            mt = 1 - t
            self.cur.append((
                mt**3 * p0[0] + 3 * mt * mt * t * p1[0] + 3 * mt * t * t * p2[0] + t**3 * p3[0],
                mt**3 * p0[1] + 3 * mt * mt * t * p1[1] + 3 * mt * t * t * p2[1] + t**3 * p3[1]))

    def _qCurveToOne(self, p1, p2):
        p0 = self.cur[-1]
        for i in range(1, self.steps + 1):
            t = i / self.steps
            mt = 1 - t
            self.cur.append((mt * mt * p0[0] + 2 * mt * t * p1[0] + t * t * p2[0],
                             mt * mt * p0[1] + 2 * mt * t * p1[1] + t * t * p2[1]))

    def _closePath(self):
        if self.cur:
            self.contours.append(self.cur)
        self.cur = None

    _endPath = _closePath


def word_contours(word, tracking=-10):
    font = TTFont(FONT)
    gs = font.getGlyphSet()
    cmap = font.getBestCmap()
    hmtx = font["hmtx"]
    cap = font["OS/2"].sCapHeight
    x, out, first_lsb, last_rsb = 0, [], None, 0
    for i, ch in enumerate(word):
        g = cmap[ord(ch)]
        pen = FlattenPen(gs)
        gs[g].draw(pen)
        adv, lsb = hmtx[g]
        xs = [p[0] for c in pen.contours for p in c]
        if first_lsb is None:
            first_lsb = min(xs)
        last_right = x + max(xs)
        out += [[(px + x, py) for px, py in c] for c in pen.contours]
        x += adv + tracking
    return out, first_lsb, last_right, cap


def densify(poly, step):
    res = []
    n = len(poly)
    for i in range(n):
        a, b = poly[i], poly[(i + 1) % n]
        d = math.hypot(b[0] - a[0], b[1] - a[1])
        k = max(1, int(d / step))
        for j in range(k):
            t = j / k
            res.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    return res


def warp(word, x0, x1, inset=0, tracking=-10):
    contours, xmin, xmax, cap = word_contours(word, tracking)
    paths = []
    for c in contours:
        pts = []
        for u, v in densify(c, 4):
            X = x0 + (u - xmin) / (xmax - xmin) * (x1 - x0)
            t, b = top(X) - inset, bottom(X)
            Y = b + (v / cap) * (t - b)
            pts.append((X, Y))
        paths.append(pts)
    return paths


# ---------------------------------------------------------------- SVG
PAD = 30
W, H = 1000 + 2 * PAD, BOX_TOP + 2 * PAD


def fmt(pts):
    # repère SVG : y vers le bas
    return "M" + "L".join(f"{x + PAD:.1f},{H - PAD - y:.1f}" for x, y in pts) + "Z"


def build(fg="#111111", bg=None, hub=None):
    hub = hub or (bg or "#ffffff")
    d = " ".join(fmt(p) for p in warp("LA", *CAB, tracking=-90) + warp("PAIRE", *BOX))
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" '
             f'width="{W}" height="{H}" role="img" aria-label="La Paire">']
    if bg:
        parts.append(f'<rect width="100%" height="100%" fill="{bg}"/>')
    # masque : passages de roue évidés dans les lettres
    holes = "".join(
        f'<circle cx="{cx + PAD}" cy="{H - PAD - r}" r="{r + ARCH_GAP}" fill="#000"/>'
        for cx, r in WHEELS)
    parts.append(f'<defs><mask id="arches" maskUnits="userSpaceOnUse" x="0" y="0" '
                 f'width="{W}" height="{H}"><rect width="{W}" height="{H}" fill="#fff"/>'
                 f'{holes}</mask></defs>')
    parts.append(f'<path d="{d}" fill="{fg}" fill-rule="nonzero" mask="url(#arches)"/>')
    for cx, r in WHEELS:
        x, y = cx + PAD, H - PAD - r
        parts.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fg}"/>')
        parts.append(f'<circle cx="{x}" cy="{y}" r="{r * 0.42:.1f}" fill="{hub}"/>')
        parts.append(f'<circle cx="{x}" cy="{y}" r="{r * 0.16:.1f}" fill="{fg}"/>')
    parts.append("</svg>")
    return "\n".join(parts)


if __name__ == "__main__":
    import os
    here = os.path.dirname(os.path.abspath(__file__))
    variants = {
        "la-paire-camion.svg": build(),
        "la-paire-camion-fond-blanc.svg": build(bg="#ffffff"),
        "la-paire-camion-negatif.svg": build(fg="#ffffff", bg="#111111"),
    }
    for name, svg in variants.items():
        with open(os.path.join(here, name), "w") as f:
            f.write(svg)
        print("écrit", name)
