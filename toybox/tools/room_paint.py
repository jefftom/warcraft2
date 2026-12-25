"""Draws what is printed on things in the bedroom: wallpaper, blanket, rugs and book covers.

    python toybox/tools/room_paint.py        writes assets/props/paper_*.webp and work/paint/*.png (for furniture.py)
"""
import math
import os
import random

from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
PROPS, WORK = os.path.join(HERE, '../assets/props'), os.path.join(HERE, '../work/paint')
os.makedirs(PROPS, exist_ok=True)
os.makedirs(WORK, exist_ok=True)
AA = 4


class Sheet:
    """A picture that repeats: whatever sticks out on one side comes in on the other."""

    def __init__(self, w, h, color):
        self.w, self.h = w, h
        self.im = Image.new('RGB', (w * AA, h * AA), color)
        self.d = ImageDraw.Draw(self.im)

    def around(self, x, y, r):
        for dx in (-self.w, 0, self.w):
            for dy in (-self.h, 0, self.h):
                if -r < x + dx < self.w + r and -r < y + dy < self.h + r:
                    yield x + dx, y + dy

    def poly(self, points, color):
        x0, x1 = min(p[0] for p in points), max(p[0] for p in points)
        y0, y1 = min(p[1] for p in points), max(p[1] for p in points)
        cx, cy, r = (x0 + x1) / 2, (y0 + y1) / 2, max(x1 - x0, y1 - y0)
        for x, y in self.around(cx, cy, r):
            self.d.polygon([((px - cx + x) * AA, (py - cy + y) * AA) for px, py in points], fill=color)

    def dot(self, x, y, r, color, ry=None):
        ry = ry or r
        for a, b in self.around(x, y, max(r, ry)):
            self.d.ellipse([(a - r) * AA, (b - ry) * AA, (a + r) * AA, (b + ry) * AA], fill=color)

    def star(self, x, y, r, color, turn=0.0, points=5, inner=0.5):
        # Drawn with round corners: a fat star, as on children's things.
        ps = []
        for i in range(points * 2):
            q = r if i % 2 == 0 else r * inner
            a = turn - math.pi / 2 + i * math.pi / points
            ps.append((x + math.cos(a) * q, y + math.sin(a) * q))
        self.poly(ps, color)
        for i in range(0, points * 2, 1):
            a = ps[i]
            b = ps[(i + 1) % len(ps)]
            n = 14
            for k in range(n):
                self.dot(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, r * 0.09, color)

    def cloud(self, x, y, s, color):
        for dx, dy, r in ((-1.1, 0.1, 0.55), (-0.45, -0.25, 0.75), (0.35, -0.15, 0.68), (1.0, 0.12, 0.5)):
            self.dot(x + dx * s, y + dy * s, r * s, color)
        self.poly([(x - 1.1 * s, y + 0.1 * s), (x + 1.0 * s, y + 0.1 * s), (x + 1.0 * s, y + 0.62 * s), (x - 1.1 * s, y + 0.65 * s)], color)

    def save(self, path, **how):
        self.im.resize((self.w, self.h), Image.LANCZOS).save(path, **how)


def turned(points, x, y, a, s=1.0):
    c, n = math.cos(a), math.sin(a)
    return [(x + (px * c - py * n) * s, y + (px * n + py * c) * s) for px, py in points]


def rocket(s, x, y, a, k):
    s.poly(turned([(-22, 18), (-46, 52), (-18, 44)], x, y, a, k), '#e2574c')
    s.poly(turned([(22, 18), (46, 52), (18, 44)], x, y, a, k), '#e2574c')
    s.poly(turned([(-12, 48), (0, 88), (12, 48)], x, y, a, k), '#ffb638')
    body = [(math.sin(t / 20 * math.pi) * 26 * (1 if t < 20 else 0), -70 + t * 6) for t in range(21)]
    side = [(max(6, 27 * math.sin(min(1, (i + 1) / 13) * math.pi / 2) * (1 if i < 14 else 1 - (i - 14) * 0.05)), -72 + i * 6.1) for i in range(20)]
    s.poly(turned([(0, -78)] + side + [(-px, py) for px, py in reversed(side)], x, y, a, k), '#fdfaf0')
    s.poly(turned([(0, -78)] + side[:5] + [(-px, py) for px, py in reversed(side[:5])], x, y, a, k), '#e2574c')
    (wx, wy), = turned([(0, -14)], x, y, a, k)
    s.dot(wx, wy, 13 * k, '#3b6ea8')
    s.dot(wx, wy, 9 * k, '#a9dcf3')


def planet(s, x, y, r, color, ring):
    s.dot(x, y, r, color)
    s.dot(x - r * 0.3, y - r * 0.35, r * 0.25, ring)
    for i in range(60):
        t = -0.15 + i / 59 * (math.pi + 0.3)
        s.dot(x + math.cos(t) * r * 1.7, y + math.sin(t) * r * 0.45 - math.cos(t) * r * 0.35, r * 0.09, ring)


def wallpaper(name, ground, stripe, cloud, star, deep):
    """For the walls: soft stripes, clouds, stars, a rocket and a planet; 1024 to 24 tiles."""
    s = Sheet(1024, 1024, ground)
    for i in range(4):
        s.d.rectangle([(i * 256) * AA, 0, (i * 256 + 128) * AA, 1024 * AA], fill=stripe)
    rnd = random.Random(5)
    s.cloud(190, 200, 74, cloud)
    s.cloud(720, 620, 86, cloud)
    s.cloud(120, 800, 52, cloud)
    s.cloud(840, 120, 48, cloud)
    if deep:
        rocket(s, 470, 330, 0.5, 1.25)
        planet(s, 330, 640, 46, '#f39a56', '#f7d27c')
        rocket(s, 960, 880, -0.45, 0.95)
    spots = [(620, 90), (60, 470), (560, 860), (900, 360), (420, 960), (250, 420), (700, 400), (880, 700), (30, 60), (360, 90), (520, 560), (190, 610)]
    for i, (x, y) in enumerate(spots):
        s.star(x, y, 15 + 13 * rnd.random(), star[i % len(star)], rnd.random())
    for i in range(40):
        s.dot(rnd.random() * 1024, rnd.random() * 1024, 3.5, star[i % len(star)])
    s.save(os.path.join(PROPS, name + '.webp'), quality=92)


def blanket():
    s = Sheet(1024, 1024, '#2b4a86')
    rnd = random.Random(3)
    for i in range(6):
        for j in range(6):
            x = (i + 0.5 + (j % 2) * 0.5) * 1024 / 6 + rnd.uniform(-16, 16)
            y = (j + 0.5) * 1024 / 6 + rnd.uniform(-16, 16)
            big = (i * 7 + j * 3) % 4
            s.star(x, y, (58, 34, 46, 26)[big], ('#fdf8ea', '#ffd766', '#fdf8ea', '#8fc3ee')[big], rnd.uniform(-0.4, 0.4))
    for i in range(60):
        s.dot(rnd.random() * 1024, rnd.random() * 1024, 4.5, '#86a6d8')
    s.save(os.path.join(WORK, 'blanket.png'))


def round_rug():
    s = Sheet(1024, 1024, '#f4ead2')
    c = 512
    rings = ['#e8615a', '#fbf1dc', '#f4a83f', '#fbf1dc', '#5fb16a', '#fbf1dc', '#4a8fd6', '#fbf1dc', '#8a6cc7', '#fbf1dc', '#ffd257']
    for i, color in enumerate(rings):
        s.dot(c, c, 512 - i * 44, color)
    s.star(c, c, 70, '#e8615a')
    s.im = s.im.resize((1024, 1024), Image.LANCZOS)
    # Yarn: a fine braid that runs around.
    px = s.im.load()
    for y in range(1024):
        for x in range(1024):
            dx, dy = x - c, y - c
            r = math.hypot(dx, dy)
            if r > 512:
                continue
            a = math.atan2(dy, dx)
            row = math.floor(r / 11)
            k = 0.86 + 0.14 * abs(math.sin(math.pi * r / 11)) ** 0.6
            k *= 0.93 + 0.07 * math.sin(a * max(6, row * 5) + row * 1.7)
            p = px[x, y]
            px[x, y] = tuple(int(v * k) for v in p)
    s.im.save(os.path.join(WORK, 'round_rug.png'))


def road_rug():
    """The rug with streets on it that every other nursery has: 1536 by 1024."""
    W, H = 1536, 1024
    im = Image.new('RGB', (W * 2, H * 2), '#6fbf5b')
    d = ImageDraw.Draw(im)
    rnd = random.Random(12)

    def S(*v):
        return [x * 2 for x in v]

    def road(points, wide=84):
        for color, w in (('#dfe3da', wide + 18), ('#5b6270', wide)):
            for a, b in zip(points, points[1:]):
                d.line(S(*a, *b), fill=color, width=w * 2)
            for p in points:
                d.ellipse(S(p[0] - w / 2, p[1] - w / 2, p[0] + w / 2, p[1] + w / 2), fill=color)

    def dashes(points):
        for a, b in zip(points, points[1:]):
            n = max(1, int(math.dist(a, b) // 44))
            for i in range(n):
                t0, t1 = (i + 0.2) / n, (i + 0.75) / n
                d.line(S(a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0, a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1), fill='#fff5d0', width=10)

    d.ellipse(S(880, 90, 1240, 330), fill='#f0dca0')
    d.ellipse(S(900, 104, 1222, 314), fill='#58b4e4')
    d.ellipse(S(960, 140, 1120, 210), fill='#7ccaf0')
    ring = [(150, 160), (700, 160), (780, 420), (1380, 420), (1400, 860), (820, 880), (150, 860), (150, 160)]
    cross = [(150, 520), (480, 520), (560, 870)]
    up = [(780, 420), (560, 520), (480, 520)]
    spur = [(1380, 420), (1400, 120), (1330, 60)]
    for r in (cross, up, spur, ring):
        road(r)
    for r in (cross, up, spur, ring):
        dashes(r)

    def house(x, y, w, h, roof, wall):
        d.rectangle(S(x, y, x + w, y + h), fill=wall)
        d.polygon(S(x - 12, y, x + w / 2, y - h * 0.62, x + w + 12, y), fill=roof)
        d.rectangle(S(x + w * 0.4, y + h * 0.45, x + w * 0.6, y + h), fill='#7a4c33')
        for k in (0.1, 0.7):
            d.rectangle(S(x + w * k, y + h * 0.2, x + w * (k + 0.2), y + h * 0.45), fill='#bfe6fb')

    for x, y, w, h, roof, wall in ((250, 320, 110, 90, '#d8493f', '#fff2d4'), (430, 330, 100, 84, '#3f7fd0', '#ffe0a8'), (260, 660, 130, 100, '#f0a02f', '#fdf6e4'), (930, 610, 150, 110, '#8b59b5', '#fde9d0'), (1160, 620, 110, 90, '#d8493f', '#e4f2ff'), (620, 700, 90, 76, '#2f9e76', '#fff2d4')):
        house(x, y, w, h, roof, wall)
    for i in range(46):
        x, y = rnd.uniform(20, W - 20), rnd.uniform(20, H - 20)
        p = im.getpixel((int(x * 2), int(y * 2)))
        if p != (0x6f, 0xbf, 0x5b):
            continue
        r = rnd.uniform(16, 28)
        d.ellipse(S(x - r, y - r, x + r, y + r), fill='#3f9443')
        d.ellipse(S(x - r * 0.7, y - r * 0.8, x + r * 0.4, y + r * 0.2), fill='#55ab4e')
    for i in range(5):
        d.rectangle(S(470 + i * 26, 124, 484 + i * 26, 196), fill='#fdfaf0')
    d.rectangle(S(0, 0, W, 16), fill='#e8615a')
    d.rectangle(S(0, H - 16, W, H), fill='#e8615a')
    d.rectangle(S(0, 0, 16, H), fill='#e8615a')
    d.rectangle(S(W - 16, 0, W, H), fill='#e8615a')
    im.resize((W, H), Image.LANCZOS).save(os.path.join(WORK, 'road_rug.png'))


def sky():
    """What is seen through the window, by season: a garden in the sun, under snow, and in the evening."""
    for name, top, low, hill, tree, extra in (('view_0', '#5db4f2', '#d9f1fb', '#7cc35a', '#4c9a45', 'sun'), ('view_1', '#a9c9e8', '#eef6fb', '#f7fbff', '#dcebf7', 'snow'), ('view_2', '#273a76', '#f39a63', '#33496b', '#25365a', 'moon')):
        im = Image.new('RGB', (1024, 1024))
        d = ImageDraw.Draw(im)
        a, b = (tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) for c in (top, low))
        for y in range(1024):
            t = min(1, y / 760)
            d.line([0, y, 1024, y], fill=tuple(int(p + (q - p) * t) for p, q in zip(a, b)))
        rnd = random.Random(8)
        white = '#ffffff' if extra != 'moon' else '#6d6a9a'
        for x, y, s in ((220, 220, 60), (700, 150, 80), (900, 380, 50)):
            for dx, dy, r in ((-1.1, 0.1, 0.55), (-0.45, -0.25, 0.75), (0.35, -0.15, 0.68), (1.0, 0.12, 0.5), (0, 0.25, 0.5)):
                d.ellipse([x + (dx - r) * s, y + (dy - r) * s, x + (dx + r) * s, y + (dy + r) * s], fill=white)
        if extra == 'moon':
            d.ellipse([740, 90, 880, 230], fill='#fff3c8')
            for _ in range(60):
                x, y = rnd.uniform(0, 1024), rnd.uniform(0, 500)
                d.ellipse([x - 2, y - 2, x + 2, y + 2], fill='#fff3c8')
        d.ellipse([-300, 640, 700, 1300], fill=hill)
        d.ellipse([350, 700, 1400, 1300], fill=hill)
        for _ in range(16):
            x, y = rnd.uniform(-40, 1064), rnd.uniform(660, 860)
            r = rnd.uniform(60, 120)
            d.rectangle([x - 8, y, x + 8, y + r], fill='#6b4a35')
            for k in range(9):
                p, q = x + rnd.uniform(-r, r) * 0.6, y + rnd.uniform(-r, r) * 0.5
                d.ellipse([p - r * 0.5, q - r * 0.5, p + r * 0.5, q + r * 0.5], fill=tree)
        im.filter(ImageFilter.GaussianBlur(5)).resize((512, 512)).save(os.path.join(PROPS, name + '.webp'), quality=88)


wallpaper('paper_0', '#a7d3ee', '#b4daf1', '#f4fafd', ['#ffe27a', '#fdfdf6', '#ffc4a0'], True)
wallpaper('paper_1', '#b9d9d2', '#c5e0da', '#f6fbfa', ['#f2736b', '#fdfdf6', '#ffd257'], False)
wallpaper('paper_2', '#8fa6d8', '#9bb0dd', '#dfe6f6', ['#ffe27a', '#fdf3d4', '#ffb870'], True)
blanket()
round_rug()
road_rug()
sky()


def boards():
    """Pale wood with its grain along x, for whatever the game builds itself: 512 to 8 tiles, repeating."""
    import numpy as np
    rng = np.random.default_rng(2)
    n = 512
    x, y = np.meshgrid(np.arange(n) / n, np.arange(n) / n)
    field = np.zeros((n, n))
    for k in range(1, 9):
        for _ in range(3):
            fx, fy = rng.integers(0, 3), rng.integers(2, 6) * k
            field += np.sin(math.tau * (fx * x + fy * y + rng.random()) + 0.8 * np.sin(math.tau * (x * rng.integers(1, 3) + rng.random()))) / k ** 1.1
    rings = np.abs((field * 0.8) % 2 - 1)
    fine = rng.random((n, 1)) * 0.06
    t = np.clip(rings * 0.75 + 0.2 + fine, 0, 1)[..., None]
    a, b = np.array([222, 178, 118]), np.array([244, 212, 160])
    Image.fromarray((a + (b - a) * t).astype('uint8')).filter(ImageFilter.GaussianBlur(0.7)).save(os.path.join(PROPS, 'paper_wood.webp'), quality=90)


boards()


def gloom():
    """The dark spot under furniture: black that fades out towards its edges."""
    im = Image.new('L', (128, 128), 0)
    ImageDraw.Draw(im).rounded_rectangle([22, 22, 105, 105], 8, fill=215)
    im = im.filter(ImageFilter.GaussianBlur(9))
    out = Image.new('RGBA', im.size, (24, 12, 6, 0))
    out.putalpha(im)
    out.save(os.path.join(PROPS, 'paper_gloom.webp'), quality=95, exact=True)


gloom()
