"""Logo « LA PAIRE » : le texte seul dessine la silhouette du camion
(principe des logos « mot en forme d'objet », type BUFFALO).

Chaque lettre reste droite et lisible ; seuls son haut et son bas suivent le
contour du camion :
  L  -> capot / nez          A -> pare-brise (jambe gauche) et toit de cabine
  PAIRE -> caisse haute       pieds des lettres -> passages de roue (entre les jambes du A et du R)

Usage : pip install fonttools && python3 generate_logo.py
"""
import math
import os
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen

HERE = os.path.dirname(os.path.abspath(__file__))
FONT = os.path.join(HERE, "fonts", "Anton-Regular.ttf")   # SIL OFL

# --------------------------------------------------------------- paramètres
LENGTH = 1000
GAP = 14            # espace entre lettres
WORD_GAP = 26       # espace entre LA et PAIRE (cabine / caisse)
CAB_END = 320       # fin de la cabine
BOX_TOP = 470
CAB_TOP = 330
BASE = 30          # bas de caisse
WHEEL_R = 62
WHEELS = (234, 800)
FOOT = 0.42         # part basse de la lettre qui s'étire vers les roues


def ease(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def top(x, letter):
    if letter == "L":                       # capot : nez arrondi puis légère montée
        return 205 + 45 * math.sin(math.pi / 2 * min(1, x / 40)) + 20 * ease((x - 40) / 80)
    if letter == "A" and x < CAB_END:       # toit de cabine
        return CAB_TOP
    return BOX_TOP                          # caisse


def bottom(x):
    """Bas de caisse plat ; au-dessus des roues, le pied des lettres
    s'arrondit en passage de roue (vide, aucune roue dessinée)."""
    b = BASE
    if x < 25:                              # pare-chocs arrondi
        b += 22 * (1 - math.sin(math.pi / 2 * x / 25))
    for cx in WHEELS:
        d = abs(x - cx)
        if d < WHEEL_R:
            b = max(b, BASE + math.sqrt(WHEEL_R ** 2 - d * d))
    return b


# --------------------------------------------------------------- glyphes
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


FONT_OBJ = TTFont(FONT)
GS, CMAP = FONT_OBJ.getGlyphSet(), FONT_OBJ.getBestCmap()
CAP = FONT_OBJ["OS/2"].sCapHeight


def glyph(ch):
    pen = FlattenPen(GS)
    GS[CMAP[ord(ch)]].draw(pen)
    xs = [p[0] for c in pen.contours for p in c]
    x0 = min(xs)
    return [[(x - x0, y) for x, y in c] for c in pen.contours], max(xs) - x0


def densify(poly, step=2.5):
    res = []
    for i, a in enumerate(poly):
        b = poly[(i + 1) % len(poly)]
        k = max(1, int(math.hypot(b[0] - a[0], b[1] - a[1]) / step))
        res += [(a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k) for j in range(k)]
    return res


def layout(word, x0, x1):
    """Répartit les lettres de `word` sur [x0, x1] proportionnellement à leur largeur."""
    glyphs = [(ch,) + glyph(ch) for ch in word]
    total = sum(w for _, _, w in glyphs)
    scale = (x1 - x0 - GAP * (len(word) - 1)) / total
    x, out = x0, []
    for ch, contours, w in glyphs:
        out.append((ch, contours, x, scale))
        x += w * scale + GAP
    return out


def warp_letter(ch, contours, x0, scale):
    polys = []
    for c in contours:
        pts = []
        for u, v in densify(c):
            X = x0 + u * scale
            t, b = top(X, ch), bottom(X)
            mid = BASE + FOOT * (t - BASE)
            b = min(b, mid - 2)
            s = max(0.0, min(1.0, v / CAP))
            if s < FOOT:
                Y = b + s / FOOT * (mid - b)
            else:
                Y = mid + (s - FOOT) / (1 - FOOT) * (t - mid)
            pts.append((X, Y))
        polys.append(pts)
    return polys


def shapes():
    polys = []
    for item in layout("LA", 0, CAB_END) + layout("PAIRE", CAB_END + WORD_GAP, LENGTH):
        polys += warp_letter(*item)
    return polys


# --------------------------------------------------------------- SVG
PAD = 30
W, H = LENGTH + 2 * PAD, BOX_TOP - BASE + 2 * PAD


def build(fg="#111111", bg=None):
    d = " ".join("M" + "L".join(f"{x + PAD:.1f},{H - PAD - (y - BASE):.1f}" for x, y in p) + "Z"
                 for p in shapes())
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
