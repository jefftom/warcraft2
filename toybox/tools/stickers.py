"""Draws assets/effects/stickers.webp: comic words and small signs that pop up over a battle, 4 x 4 in one picture.
The letters are our own, bent out of thick round strokes.   python tools/stickers.py assets/effects/stickers.webp"""
import sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

CELL, UP = 256, 2
N = CELL * UP

def arc(cx, cy, rx, ry, a, b, n=22):
    t = np.radians(np.linspace(a, b, n))
    return [(cx + rx * np.cos(q), cy + ry * np.sin(q)) for q in t]

# Strokes in a box one high (y down), with the width of each letter.
L = {
    'A': (0.8, [[(0.05, 1), (0.4, 0), (0.75, 1)], [(0.18, 0.66), (0.62, 0.66)]]),
    'B': (0.72, [[(0.08, 0), (0.08, 1)], [(0.08, 0), (0.34, 0)] + arc(0.36, 0.24, 0.26, 0.24, -90, 90) + [(0.08, 0.48)], [(0.34, 0.48)] + arc(0.38, 0.74, 0.3, 0.26, -90, 90) + [(0.08, 1)]]),
    'C': (0.76, [arc(0.42, 0.5, 0.36, 0.5, -48, -312)]),
    'D': (0.76, [[(0.08, 0), (0.08, 1)], [(0.08, 0), (0.26, 0)] + arc(0.28, 0.5, 0.42, 0.5, -90, 90) + [(0.08, 1)]]),
    'E': (0.62, [[(0.58, 0), (0.08, 0), (0.08, 1), (0.58, 1)], [(0.08, 0.5), (0.48, 0.5)]]),
    'G': (0.82, [arc(0.42, 0.5, 0.36, 0.5, -48, -360) + [(0.48, 0.5)]]),
    'H': (0.72, [[(0.08, 0), (0.08, 1)], [(0.64, 0), (0.64, 1)], [(0.08, 0.5), (0.64, 0.5)]]),
    'I': (0.22, [[(0.11, 0), (0.11, 1)]]),
    'K': (0.7, [[(0.08, 0), (0.08, 1)], [(0.62, 0), (0.1, 0.56)], [(0.26, 0.42), (0.64, 1)]]),
    'L': (0.6, [[(0.08, 0), (0.08, 1), (0.54, 1)]]),
    'N': (0.76, [[(0.08, 1), (0.08, 0), (0.68, 1), (0.68, 0)]]),
    'O': (0.86, [arc(0.43, 0.5, 0.37, 0.5, 0, 360, 40)]),
    'P': (0.7, [[(0.08, 1), (0.08, 0), (0.34, 0)] + arc(0.34, 0.29, 0.29, 0.29, -90, 90) + [(0.08, 0.58)]]),
    'Q': (0.86, [arc(0.43, 0.5, 0.37, 0.5, 0, 360, 40), [(0.54, 0.7), (0.8, 1.04)]]),
    'S': (0.7, [arc(0.35, 0.25, 0.28, 0.25, -35, -200) + [(0.35, 0.5)] + arc(0.35, 0.75, 0.3, 0.25, -60, 145)]),
    'T': (0.72, [[(0.04, 0), (0.68, 0)], [(0.36, 0), (0.36, 1)]]),
    'U': (0.74, [[(0.08, 0), (0.08, 0.66)] + arc(0.37, 0.68, 0.29, 0.32, 180, 0) + [(0.66, 0)]]),
    'W': (1.04, [[(0.05, 0), (0.27, 1), (0.52, 0.28), (0.77, 1), (0.99, 0)]]),
    'Y': (0.74, [[(0.06, 0), (0.37, 0.5), (0.68, 0)], [(0.37, 0.5), (0.37, 1)]]),
    'Z': (0.7, [[(0.08, 0), (0.62, 0), (0.08, 1), (0.64, 1)]]),
    '!': (0.26, [[(0.13, 0), (0.13, 0.62)], [(0.13, 0.97), (0.13, 0.98)]]),
    '?': (0.6, [arc(0.3, 0.24, 0.24, 0.24, 180, 380) + [(0.3, 0.5), (0.3, 0.64)], [(0.3, 0.97), (0.3, 0.98)]]),
}

def word(text, high, thick, seed, sway=0.10, gap=0.2):
    """The letters as a mask, in a row that bends a little, each leaning its own way."""
    rnd = np.random.default_rng(seed)
    im = Image.new('L', (N, N), 0)
    d = ImageDraw.Draw(im)
    wide = sum(L[c][0] + gap for c in text) - gap
    high = min(high, (0.80 * N - thick) / wide)
    x = N / 2 - wide * high / 2
    for i, c in enumerate(text):
        w, strokes = L[c]
        k = (i - (len(text) - 1) / 2) / max(1, len(text) - 1)
        lean, up = k * 0.34 + rnd.uniform(-0.09, 0.09), (k * k * 4 - 0.5) * sway * high + rnd.uniform(-0.05, 0.05) * high
        tall = 1 + 0.16 * (4 * k * k)
        cx, cy = x + w * high / 2, N / 2 + up
        for s in strokes:
            pts = []
            for px, py in s:
                u, v = (px - w / 2) * high, (py - 0.5) * high * tall
                pts.append((cx + u * np.cos(lean) - v * np.sin(lean), cy + u * np.sin(lean) + v * np.cos(lean)))
            d.line(pts, fill=255, width=int(thick), joint='curve')
            for p in pts:
                r = thick / 2
                d.ellipse((p[0] - r, p[1] - r, p[0] + r, p[1] + r), fill=255)
        x += (w + gap) * high
    return np.array(im) > 127

def burst(points, outer, inner, seed, squash=0.78):
    rnd = np.random.default_rng(seed)
    pts = []
    for i in range(points * 2):
        a = np.pi * i / points + rnd.uniform(-0.06, 0.06)
        r = (outer * rnd.uniform(0.88, 1.0) if i % 2 == 0 else inner * rnd.uniform(0.94, 1.06)) * N / 2
        pts.append((N / 2 + r * np.cos(a), N / 2 + r * np.sin(a) * squash))
    im = Image.new('L', (N, N), 0)
    ImageDraw.Draw(im).polygon(pts, fill=255)
    return np.array(im) > 127

def cloud(seed, squash=0.72, r0=0.62):
    rnd = np.random.default_rng(seed)
    im = Image.new('L', (N, N), 0)
    d = ImageDraw.Draw(im)
    for i in range(11):
        a = 2 * np.pi * i / 11
        r, x, y = N / 2 * rnd.uniform(0.24, 0.31), N / 2 * (1 + r0 * np.cos(a)), N / 2 * (1 + r0 * squash * np.sin(a))
        d.ellipse((x - r, y - r, x + r, y + r), fill=255)
    d.ellipse((N * 0.2, N * 0.28, N * 0.8, N * 0.72), fill=255)
    return np.array(im) > 127

def grow(mask, by):
    return ndimage.distance_transform_edt(~mask) <= by

def rgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float) / 255

class Card:
    def __init__(self):
        self.c, self.a = np.zeros((N, N, 3)), np.zeros((N, N))

    def lay(self, mask, color):
        m = mask.astype(float)[..., None]
        self.c = self.c * (1 - m) + np.asarray(color) * m
        self.a = np.maximum(self.a, mask.astype(float))

    def puffy(self, mask, top, low, round_=26, shine=0.75):
        """Fills like a balloon: light on the upper left, darker below."""
        d = np.minimum(ndimage.distance_transform_edt(mask), round_) / round_
        h = ndimage.gaussian_filter(np.sqrt(np.clip(1 - (1 - d) ** 2, 0, 1)) * mask, 2.0) * round_
        gy, gx = np.gradient(h)
        n = np.dstack([-gx, -gy, np.ones_like(h)])
        n /= np.linalg.norm(n, axis=2, keepdims=True)
        lit = np.clip(n @ (np.array([-0.45, -0.65, 0.62]) / 1.0), 0, 1)
        gloss = np.clip(n @ (np.array([-0.32, -0.52, 0.79])), 0, 1) ** 60
        ys = np.where(mask.any(1))[0]
        k = np.clip((np.arange(N) - ys[0]) / max(1, ys[-1] - ys[0]), 0, 1)[:, None, None]
        base = rgb(top) * (1 - k) + rgb(low) * k
        col = base * (0.62 + 0.55 * lit[..., None])
        col = col + (1 - col) * (gloss * shine)[..., None]
        self.lay(mask, np.zeros(3))
        m = mask[..., None].astype(float)
        self.c = self.c * (1 - m) + np.clip(col, 0, 1) * m

    def out(self):
        a = self.a[..., None]
        im = np.dstack([self.c * a, a]).reshape(CELL, UP, CELL, UP, 4).mean((1, 3))
        al = im[..., 3:]
        return np.dstack([np.where(al > 0, im[..., :3] / np.maximum(al, 1e-4), 0), al])

INK, WHITE = rgb('#1c2350'), rgb('#ffffff')

def boom(text, high, letters, ground, seed, points=13, shape=None):
    k = Card()
    back = burst(points, 0.93, 0.66, seed) if shape is None else shape
    k.lay(grow(back, 5) & grow(back, 5), WHITE)
    k.puffy(back, *ground, round_=16, shine=0.2)
    edge = back & ~ndimage.binary_erosion(back, iterations=5)
    k.lay(edge, INK)
    w = word(text, high, 34 if len(text) < 5 else 29, seed)
    k.lay(grow(w, 9), INK)
    k.puffy(w, *letters, round_=17)
    return k.out()

def sign(mask, top, low, rim=8):
    k = Card()
    k.lay(grow(mask, rim + 5), WHITE)
    k.lay(grow(mask, rim - 1), INK)
    k.puffy(mask, top, low, round_=34)
    return k.out()

def shape(draw):
    im = Image.new('L', (N, N), 0)
    draw(ImageDraw.Draw(im), lambda *p: tuple(v * N for v in p))
    return np.array(im) > 127

def drop():
    t = np.linspace(0, 2 * np.pi, 80)
    pts = [(N * (0.5 + 0.25 * np.sin(q) * np.sin(q / 2) ** 1.6), N * (0.52 - 0.34 * np.cos(q))) for q in t]
    im = Image.new('L', (N, N), 0)
    ImageDraw.Draw(im).polygon(pts, fill=255)
    return np.array(im) > 127

def shush():
    """A cardboard sign on a stick."""
    k = Card()
    stick = shape(lambda d, p: d.rounded_rectangle(p(0.465, 0.5, 0.535, 0.97), 10, fill=255))
    board = shape(lambda d, p: d.rounded_rectangle(p(0.08, 0.14, 0.92, 0.64), 26, fill=255))
    k.lay(grow(stick, 5), INK)
    k.puffy(stick, '#e2b26e', '#c08a45', 12, 0.2)
    k.lay(grow(board, 6), INK)
    k.puffy(board, '#e0b681', '#cf9d62', 8, 0.0)
    w = word('SHH!', 122, 28, 4, 0.05)
    w = np.roll(w, -int(0.11 * N), 0)
    k.lay(w, rgb('#5a3018'))
    return k.out()

def bulb():
    k = Card()
    glass = shape(lambda d, p: (d.ellipse(p(0.24, 0.1, 0.76, 0.62), fill=255), d.polygon([*[p(0.32, 0.5)], *[p(0.68, 0.5)], *[p(0.6, 0.72)], *[p(0.4, 0.72)]], fill=255)))
    cap = shape(lambda d, p: d.rounded_rectangle(p(0.4, 0.71, 0.6, 0.9), 14, fill=255))
    k.lay(grow(glass | cap, 12), WHITE)
    k.lay(grow(glass | cap, 7), INK)
    k.puffy(cap, '#c9ced6', '#8d949f', 14)
    k.puffy(glass, '#fff27a', '#ffc21c', 60)
    return k.out()

RED, YEL = ('#ff5a4a', '#e01f2f'), ('#fff27a', '#ffbf1f')
CELLS = [
    boom('BONK!', 150, RED, YEL, 3),
    boom('POW!', 190, YEL, ('#ff7a45', '#e8302a'), 5, 12),
    boom('SPLAT!', 140, ('#ffffff', '#c8f3ff'), ('#38c6ff', '#1673e0'), 8, 9),
    boom('BOING!', 140, ('#ffffff', '#ffe9fb'), ('#d35bff', '#8a35e0'), 6, 14),
    boom('QUACK!', 135, ('#ff9a2e', '#f2641a'), ('#fff69a', '#ffd52e'), 7, shape=cloud(2)),
    boom('CLONK!', 135, ('#ffffff', '#e6ecff'), ('#8b9ac0', '#56658f'), 9, 12),
    boom('BOP!', 200, ('#ffffff', '#fff3c2'), ('#48d06a', '#1c9a4c'), 10, 11),
    boom('TADA!', 150, ('#ff5fa8', '#e52a80'), ('#fffbe0', '#ffe27a'), 11, 16),
    sign(word('Z', 240, 64, 1, 0), '#dfe9ff', '#8fb0ff'),
    sign(drop(), '#d9f6ff', '#4fb9ff'),
    shush(),
    bulb(),
    sign(word('!', 300, 78, 1, 0), '#ff7a5a', '#e8202f'),
    sign(word('?', 280, 66, 1, 0), '#ffe45c', '#ffb01f'),
    boom('OOPS!', 150, ('#ffffff', '#ffe6d9'), ('#ff9d3c', '#f0651f'), 12, shape=cloud(5)),
    boom('POP!', 200, ('#ffffff', '#ffe1f0'), ('#ff6fae', '#e8347f'), 13, 13),
]
sheet = np.zeros((CELL * 4, CELL * 4, 4))
for i, c in enumerate(CELLS):
    y, x = i // 4 * CELL, i % 4 * CELL
    sheet[y:y + CELL, x:x + CELL] = c
Image.fromarray((np.clip(sheet, 0, 1) * 255 + 0.5).astype('uint8'), 'RGBA').save(sys.argv[1], lossless=True, exact=False)
if len(sys.argv) > 2:
    back = Image.new('RGBA', (CELL * 4, CELL * 4), (110, 140, 70, 255))
    back.alpha_composite(Image.open(sys.argv[1]).convert('RGBA'))
    back.convert('RGB').save(sys.argv[2])
