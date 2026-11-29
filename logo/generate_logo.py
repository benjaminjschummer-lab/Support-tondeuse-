"""Logo « LA PAIRE » : le texte seul, déformé pour remplir la silhouette du camion.

Aucun élément ajouté : pas de roue, pas de cadre. Le contour de chaque lettre est
vectorisé puis projeté dans une enveloppe courbe (haut et bas variables selon x),
de sorte que le texte remplit toute la silhouette : nez arrondi, pare-brise,
déflecteur de toit, caisse, et ondulations du bas au niveau des roues.

Usage : pip install fonttools && python3 generate_logo.py
"""
import math
import os
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen

HERE = os.path.dirname(os.path.abspath(__file__))
FONT = os.path.join(HERE, "fonts", "Bungee-Regular.ttf")   # SIL OFL

# ------------------------------------------------------------------ silhouette
# Camion de 1000 de long, tourné vers la gauche, y vers le haut.
LA_X = (0, 330)        # "LA"    -> cabine + déflecteur
PAIRE_X = (346, 1000)  # "PAIRE" -> caisse
BOX_TOP = 450
WHEELS = (165, 790)    # position des roues (ondulations du bas)
WAVE_DEPTH = 30        # profondeur des ondulations sous les roues
WAVE_HALF = 125        # demi-largeur des ondulations
BASE = 60              # bas de caisse


def ease(t):
    t = max(0.0, min(1.0, t))
    return t * t * t * (t * (6 * t - 15) + 10)       # smootherstep


def top(x):
    if x < 45:                                        # nez arrondi
        return 165 + 60 * math.sin(math.pi / 2 * x / 45)
    if x < 340:
        # pare-brise, puis court palier de toit, puis déflecteur qui rejoint la caisse
        return 225 + (BOX_TOP - 225) * (0.55 * ease((x - 45) / 130)
                                        + 0.45 * ease((x - 185) / 150))
    if x > 985:                                       # arête arrière adoucie
        return BOX_TOP - 6 * ((x - 985) / 15) ** 2
    # caisse très légèrement bombée
    return BOX_TOP + 8 * math.sin(math.pi * (x - 340) / 645)


def bottom(x):
    b = BASE
    for cx in WHEELS:
        d = abs(x - cx) / WAVE_HALF
        if d < 1:
            b -= WAVE_DEPTH * (0.5 + 0.5 * math.cos(math.pi * d))
    if x < 30:                                        # pare-chocs arrondi
        b += 25 * (1 - math.sin(math.pi / 2 * x / 30))
    return b


# ------------------------------------------------------------------ glyphes
class FlattenPen(BasePen):
    def __init__(self, glyphset, steps=32):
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
            m = 1 - t
            self.cur.append(tuple(m**3 * a + 3 * m * m * t * b + 3 * m * t * t * c + t**3 * d
                                  for a, b, c, d in zip(p0, p1, p2, p3)))

    def _qCurveToOne(self, p1, p2):
        p0 = self.cur[-1]
        for i in range(1, self.steps + 1):
            t = i / self.steps
            m = 1 - t
            self.cur.append(tuple(m * m * a + 2 * m * t * b + t * t * c
                                  for a, b, c in zip(p0, p1, p2)))

    def _closePath(self):
        if self.cur and len(self.cur) > 2:
            self.contours.append(self.cur)
        self.cur = None

    _endPath = _closePath


def word_contours(word, gap):
    """Contours des lettres, chaque lettre collée à la précédente avec `gap`."""
    font = TTFont(FONT)
    gs, cmap = font.getGlyphSet(), font.getBestCmap()
    cap = font["OS/2"].sCapHeight
    out, x = [], 0
    for ch in word:
        pen = FlattenPen(gs)
        gs[cmap[ord(ch)]].draw(pen)
        xs = [p[0] for c in pen.contours for p in c]
        shift = x - min(xs)
        out += [[(px + shift, py) for px, py in c] for c in pen.contours]
        x += max(xs) - min(xs) + gap
    return out, x - gap, cap


def densify(poly, step=3):
    res = []
    for i, a in enumerate(poly):
        b = poly[(i + 1) % len(poly)]
        k = max(1, int(math.hypot(b[0] - a[0], b[1] - a[1]) / step))
        res += [(a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k) for j in range(k)]
    return res


def warp(word, x0, x1, gap):
    contours, width, cap = word_contours(word, gap)
    out = []
    for c in contours:
        pts = []
        for u, v in densify(c):
            X = x0 + u / width * (x1 - x0)
            t, b = top(X), bottom(X)
            pts.append((X, b + v / cap * (t - b)))
        out.append(pts)
    return out


# ------------------------------------------------------------------ SVG
PAD = 30
YMIN = BASE - WAVE_DEPTH
W, H = 1000 + 2 * PAD, int(BOX_TOP + 10 - YMIN) + 2 * PAD


def path_d(polys):
    return " ".join("M" + "L".join(f"{x + PAD:.1f},{H - PAD - (y - YMIN):.1f}" for x, y in p) + "Z"
                    for p in polys)


def build(fg="#111111", bg=None):
    d = path_d(warp("LA", *LA_X, gap=30) + warp("PAIRE", *PAIRE_X, gap=30))
    bg_rect = f'<rect width="100%" height="100%" fill="{bg}"/>' if bg else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" '
            f'height="{H}" role="img" aria-label="La Paire">{bg_rect}'
            f'<path d="{d}" fill="{fg}"/></svg>')


if __name__ == "__main__":
    for name, svg in {
        "la-paire-camion.svg": build(),
        "la-paire-camion-fond-blanc.svg": build(bg="#ffffff"),
        "la-paire-camion-negatif.svg": build(fg="#ffffff", bg="#111111"),
    }.items():
        with open(os.path.join(HERE, name), "w") as f:
            f.write(svg)
        print("écrit", name)
