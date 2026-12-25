"""Computes every texture of the world, so that nothing is borrowed from anywhere:

    python toybox/tools/textures.py toybox/assets/textures [names] [oak=picture.png]      (needs numpy, scipy, pillow)

foam, felt, suds  RG = slope, B = light, A = roughness or height (suds: how near a bubble's edge, a number for each)
boards            oak: RGB = color, A = grain; made from a picture of oak that was generated for this (ElevenLabs)
inlays            16 shapes that are cut into the mats, as distances from their outlines
toys              the faces of dice, blocks, dominoes, puzzle cubes, stickers
noise, waves      clouds of three grains; the slope of small waves, light on the bottom of a pool, height
stuff_*.webp      R = light and dark, GB = slope, A = roughness: laid over the plain colors of buildings
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter

out = sys.argv[1]
OAK = next((a[4:] for a in sys.argv if a.startswith('oak=')), None)
os.makedirs(out, exist_ok=True)
N = 1024
rng = np.random.default_rng(7)
Y, X = np.mgrid[0:N, 0:N] / N


def norm(a, lo=1, hi=99):
    p, q = np.percentile(a, [lo, hi])
    return np.clip((a - p) / (q - p), 0, 1)


def fbm(beta=1.8, low=2, high=N, seed=0, n=N, stretch=(1, 1)):
    """Cloudy noise that repeats without a seam."""
    r = np.random.default_rng(seed)
    f = np.fft.fft2(r.standard_normal((n, n)))
    ky = np.fft.fftfreq(n) * n * stretch[1]
    kx = np.fft.fftfreq(n) * n * stretch[0]
    k = np.sqrt(ky[:, None] ** 2 + kx[None, :] ** 2)
    k[0, 0] = 1
    amp = k ** -beta * (k >= low) * (k <= high)
    return norm(np.fft.ifft2(f * amp).real)


def cells(count, seed=0, squash=1.0):
    """Distance to the nearest and second nearest of many points, and which it is; repeats."""
    r = np.random.default_rng(seed)
    p = r.random((count, 2))
    tiled = np.concatenate([p + [i, j] for i in (-1, 0, 1) for j in (-1, 0, 1)])
    scale = np.array([1, squash])
    d, i = cKDTree(tiled * scale).query(np.stack([X.ravel(), Y.ravel()], 1) * scale, k=2)
    return d[:, 0].reshape(N, N), d[:, 1].reshape(N, N), (i[:, 0] % count).reshape(N, N)


def slope(h, strength):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    l = np.sqrt(gx * gx + gy * gy + 1)
    return 0.5 - 0.5 * gx / l, 0.5 - 0.5 * gy / l


def hollows(h, r=8):
    return np.clip(1 - 2.2 * np.clip(gaussian_filter(h, r, mode='wrap') - h, 0, 1), 0, 1)


def save(name, *chans):
    a = np.stack([np.broadcast_to(c, (N, N)) for c in chans], -1)
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))
    if name.startswith('stuff_'):
        im.resize((512, 512), Image.LANCZOS).save(f'{out}/{name}.webp', lossless=True, exact=True, method=5)
    else:
        im.save(f'{out}/{name}.webp', quality=96 if name[-2:] == '_n' or name in ('waves', 'noise') else 93, alpha_quality=95, exact=True, method=5)


def ground(name, rgb, h, strength, rough):
    save(f'ground_{name}', rgb[..., 0], rgb[..., 1], rgb[..., 2], h)
    gx, gy = slope(h, strength)
    save(f'ground_{name}_n', gx, gy, hollows(h), rough)


def ramp(t, *stops):
    t = np.asarray(t)[..., None]
    stops = [np.array(s) / 255 for s in stops]
    x = t * (len(stops) - 1)
    a = sum(np.clip(1 - np.abs(x - i), 0, 1) * s for i, s in enumerate(stops))
    return a


def strokes(img, z, count, length, width, colors, seed, bend=0.35, up=None):
    """Blades, needles or straws painted one over the other, wrapping around the edges."""
    r = np.random.default_rng(seed)
    d, dz = ImageDraw.Draw(img), ImageDraw.Draw(z)
    S = img.size[0]
    order = np.sort(r.random(count))
    for t in order:
        x, y = r.random(2) * S
        a = r.random() * 2 * np.pi if up is None else up + r.normal() * 0.35
        l = length * S * (0.5 + r.random())
        b = a + r.normal() * bend
        p0, p1, p2 = (x, y), (x + np.cos(a) * l * 0.5, y + np.sin(a) * l * 0.5), (x + np.cos(a) * l * 0.5 + np.cos(b) * l * 0.5, y + np.sin(a) * l * 0.5 + np.sin(b) * l * 0.5)
        w = width * S * (0.6 + 0.8 * r.random())
        c0 = np.array(colors[r.integers(len(colors))], float) * (0.45 + 0.65 * t) * (0.88 + 0.24 * r.random())
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                if not (-l < p0[0] + ox < S + l and -l < p0[1] + oy < S + l):
                    continue
                q = [(px + ox, py + oy) for px, py in (p0, p1, p2)]
                for k, (u, v, ww) in enumerate(((q[0], q[1], w), (q[1], q[2], w * 0.6))):
                    c = np.clip(c0 * (0.82 + 0.3 * k), 0, 255)
                    d.line([u, v], fill=tuple(int(i) for i in c), width=max(1, int(ww)))
                    dz.line([u, v], fill=int(255 * min(1, 0.15 + 0.7 * t + 0.12 * k)), width=max(1, int(ww)))


def painted(base, *layers):
    S = N * 2
    img = Image.new('RGB', (S, S), base)
    z = Image.new('L', (S, S), 20)
    for args in layers:
        strokes(img, z, **args)
    small = lambda i: np.asarray(i.resize((N, N), Image.LANCZOS)) / 255
    return small(img), small(z)


# ---- the bedroom floor -----------------------------------------------------------------

def foam():
    """The top of a play mat: rows of little cushions, slope, light and roughness."""
    n = 24
    u, v = X * n, Y * n
    odd = np.floor(v) % 2
    u = u + odd * 0.5
    a, b = u % 1 - 0.5, v % 1 - 0.5
    # Lozenges that lean left in one row and right in the next.
    s = np.where(odd > 0, 1, -1)
    p, q = a + s * b * 0.5, b
    pad = np.clip(1 - (np.abs(p / 0.44) ** 2.6 + np.abs(q / 0.40) ** 2.6), 0, 1) ** 0.5
    grain = fbm(0.5, 60, 512, 301)
    h = gaussian_filter(pad, 2, mode='wrap') * 0.8 + 0.12 * grain
    gx, gy = slope(h, 3.2)
    save('foam', gx, gy, 0.72 + 0.28 * gaussian_filter(pad, 3, mode='wrap'), 0.72 + 0.2 * grain - 0.08 * pad)


def felt():
    """Matted wool: short fibres every which way. The same, seen larger, is a fluffy rug."""
    S = N * 2
    img, z = Image.new('RGB', (S, S), (90, 90, 90)), Image.new('L', (S, S), 30)
    strokes(img, z, count=26000, length=0.030, width=0.0016, colors=[(215, 215, 215), (180, 180, 180), (240, 240, 240), (150, 150, 150)], seed=310, bend=1.5)
    light = np.asarray(img.resize((N, N), Image.LANCZOS))[..., 0] / 255
    h = np.asarray(z.resize((N, N), Image.LANCZOS)) / 255
    h = norm(gaussian_filter(h, 1, mode='wrap') + 0.5 * fbm(1.4, 8, 90, 311))
    gx, gy = slope(h, 5)
    save('felt', gx, gy, norm(light) * 0.6 + 0.4 * h, h)


def boards():
    """Oak without a seam, from a picture of it: color, and in alpha how deep the grain is."""
    im = np.asarray(Image.open(OAK).convert('RGB').resize((N, N), Image.LANCZOS)) / 255
    # Even light first, then the borders are laid over each other.
    broad = np.stack([gaussian_filter(im[..., i], 90, mode='reflect') for i in range(3)], -1)
    im = np.clip(im / broad * broad.mean((0, 1)), 0, 1)
    k = 140
    t = np.clip(np.arange(N) / k, 0, 1)
    t = t * t * (3 - 2 * t)
    for axis in (0, 1):
        shape = [1, 1, 1]
        shape[axis] = N
        f = t.reshape(shape)
        # What lies beyond the far border fades in at the near one.
        im = im * f + np.flip(im, axis) * (1 - f)
    lum = im @ np.array([0.3, 0.6, 0.1])
    save('boards', im[..., 0], im[..., 1], im[..., 2], norm(lum - gaussian_filter(lum, 12, mode='wrap')))


def fat(points, width, close=False):
    """A stroke of a thick crayon, for the letters and pictures cut into the mats."""
    def draw(d, S):
        q = [(S * (0.5 + 0.5 * x), S * (0.5 - 0.5 * y)) for x, y in points]
        if close:
            d.polygon(q, fill=255)
            q = q + q[:1]
        w = int(S * width / 2)
        d.line(q, fill=255, width=w)
        for x, y in q:
            d.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=255)
    return draw


def ball(x, y, rx, ry=None, ink=255):
    def draw(d, S):
        a, b = S * rx / 2, S * (ry or rx) / 2
        cx, cy = S * (0.5 + 0.5 * x), S * (0.5 - 0.5 * y)
        d.ellipse([cx - a, cy - b, cx + a, cy + b], fill=ink)
    return draw


def bow(x, y, rx, ry, a0, a1, n=24):
    t = np.radians(np.linspace(a0, a1, n))
    return [(x + rx * np.cos(k), y + ry * np.sin(k)) for k in t]


def star(n, r, q, turn=90):
    return [((r if i % 2 == 0 else q) * np.cos(np.radians(turn + i * 180 / n)), (r if i % 2 == 0 else q) * np.sin(np.radians(turn + i * 180 / n))) for i in range(n * 2)]


HEART = [(0.62 * (np.sin(t) ** 3) * 1.1, 0.045 * (13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t)) + 0.06) for t in np.linspace(0, 2 * np.pi, 60)]
SHAPES = [
    [fat(star(5, 0.72, 0.34), 0.14, True)],
    [fat(HEART, 0.1, True)],
    # A duck, a fish, a boat.
    [ball(-0.02, -0.28, 0.62, 0.40), ball(-0.34, 0.30, 0.34), fat([(-0.62, 0.30), (-0.82, 0.20)], 0.2), fat([(0.4, -0.1), (0.74, 0.16)], 0.26), ball(-0.40, 0.38, 0.06, ink=0)],
    [ball(-0.12, 0, 0.62, 0.42), fat([(0.38, 0), (0.78, 0.34), (0.70, 0), (0.78, -0.34)], 0.08, True), ball(-0.44, 0.10, 0.07, ink=0)],
    [fat([(-0.7, -0.24), (0.7, -0.24), (0.44, -0.62), (-0.44, -0.62)], 0.1, True), fat([(0.04, 0.0), (0.04, 0.72), (0.58, 0.0)], 0.08, True), fat([(-0.12, 0.0), (-0.12, 0.56), (-0.5, 0.0)], 0.08, True)],
    # The moon and a flower.
    [ball(0, 0, 0.72), ball(0.36, 0.16, 0.60, ink=0)],
    [ball(0.42 * np.cos(np.radians(i * 60)), 0.42 * np.sin(np.radians(i * 60)), 0.30) for i in range(6)] + [ball(0, 0, 0.30), ball(0, 0, 0.17, ink=0)],
    # A crown.
    [fat([(-0.62, -0.5), (0.62, -0.5), (0.70, 0.42), (0.32, 0.02), (0, 0.6), (-0.32, 0.02), (-0.70, 0.42)], 0.1, True)],
    # 1 2 3 4
    [fat([(-0.26, 0.36), (0.06, 0.64), (0.06, -0.64)], 0.3)],
    [fat(bow(0, 0.26, 0.38, 0.38, 170, -40) + [(-0.42, -0.62), (0.46, -0.62)], 0.3)],
    [fat(bow(-0.04, 0.32, 0.36, 0.32, 150, -80), 0.28), fat(bow(-0.04, -0.32, 0.42, 0.34, 80, -150), 0.28)],
    [fat([(0.24, -0.66), (0.24, 0.64), (-0.46, -0.24), (0.54, -0.24)], 0.28)],
    # A B C S
    [fat([(-0.5, -0.62), (0, 0.64), (0.5, -0.62)], 0.28), fat([(-0.3, -0.2), (0.3, -0.2)], 0.24)],
    [fat([(-0.38, -0.62), (-0.38, 0.62)], 0.28), fat([(-0.38, 0.62)] + bow(0.02, 0.32, 0.32, 0.30, 90, -90) + [(-0.38, 0.02)], 0.26), fat([(-0.38, 0.02)] + bow(0.06, -0.30, 0.38, 0.32, 90, -90) + [(-0.38, -0.62)], 0.26)],
    [fat(bow(0.06, 0, 0.56, 0.62, 45, 315), 0.3)],
    # A house.
    [fat([(-0.5, -0.6), (0.5, -0.6), (0.5, 0.1), (0, 0.62), (-0.5, 0.1)], 0.12, True), fat([(0, -0.56), (0, -0.2)], 0.28)],
]
SHAPES[15][1] = (lambda d, S: d.rounded_rectangle([S * 0.42, S * 0.60, S * 0.58, S * 0.86], S * 0.05, fill=0))


def inlays():
    """What is cut into the middle of a mat, as distances from its outline: 16 in one picture."""
    from scipy.ndimage import distance_transform_edt as edt
    C, S = 256, 1024
    sheet = np.zeros((C * 4, C * 4))
    for i, parts in enumerate(SHAPES):
        im = Image.new('L', (S, S))
        d = ImageDraw.Draw(im)
        for draw in parts:
            draw(d, S)
        a = np.asarray(im) > 127
        f = (edt(a) - edt(~a)) / S * 2          # half a cell is 1
        f = np.asarray(Image.fromarray(np.clip(0.5 + f * 1.6, 0, 1).astype(np.float32)).resize((C, C), Image.BOX))
        y, x = divmod(i, 4)
        sheet[y * C:(y + 1) * C, x * C:(x + 1) * C] = f
    Image.fromarray((sheet * 255 + 0.5).astype(np.uint8)).save(f'{out}/inlays.webp', lossless=True, method=5)


def suds():
    """Bubbles of soap side by side: slope, how near the skin's edge, and a number for each."""
    d1 = np.full((N, N), 9.0)
    who = np.zeros((N, N))
    dome = np.zeros((N, N))
    r = np.random.default_rng(320)
    # From large to small, each where there is still room.
    spots = []
    for size, tries in ((0.075, 60), (0.05, 240), (0.033, 900), (0.022, 2500), (0.014, 7000)):
        for _ in range(tries):
            p, q = r.random(2), size * (0.8 + 0.35 * r.random())
            if all(np.hypot(*(np.abs((p - c + 0.5) % 1 - 0.5))) > (q + s) * 0.93 for c, s in spots):
                spots.append((p, q))
    for i, (p, q) in enumerate(spots):
        dx, dy = (X - p[0] + 0.5) % 1 - 0.5, (Y - p[1] + 0.5) % 1 - 0.5
        t = np.hypot(dx, dy) / q
        m = t < 1
        dome[m] = np.maximum(dome[m], np.sqrt(np.clip(1 - t[m] ** 2, 0, 1)) * q)
        d1[m] = t[m]
        who[m] = 0.1 + 0.9 * r.random()
    gx, gy = slope(dome * N / 2, 0.5)
    save('suds', gx, gy, np.clip(d1, 0, 1), who)


def caustics(h, depth=0.012, rays=3):
    """Where light that has come through waves gathers on the bottom."""
    gx, gy = np.roll(h, -1, 1) - np.roll(h, 1, 1), np.roll(h, -1, 0) - np.roll(h, 1, 0)
    s = depth / max(gx.std(), gy.std())
    r = np.random.default_rng(1)
    total = np.zeros(N * N)
    for _ in range(rays * rays):
        jx, jy = r.random((2, N, N)) / N
        x = ((X + jx + gx * s) % 1 * N).astype(int)
        y = ((Y + jy + gy * s) % 1 * N).astype(int)
        total += np.bincount((y * N + x).ravel(), minlength=N * N)
    c = gaussian_filter(total.reshape(N, N) / rays ** 2, 1.2, mode='wrap')
    return np.clip(c / 5.0, 0, 1) ** 0.8


# ---- the faces of the toys that lie about ----------------------------------------------

def toys():
    """Eight by eight faces for dice, blocks, dominoes, puzzle cubes, stickers and buttons."""
    C, K = 256, 4
    S = C * K
    sheet = Image.new('RGBA', (C * 8, C * 8), (255, 255, 255, 255))

    def put(i, im, j=None):
        w = C if j is None else C * j
        sheet.paste(im.resize((w, C), Image.LANCZOS), ((i % 8) * C, (i // 8) * C))

    def pips(d, n, x0, y0, s, r, c):
        a = {1: [(0, 0)], 2: [(-1, -1), (1, 1)], 3: [(-1, -1), (0, 0), (1, 1)], 4: [(-1, -1), (1, 1), (-1, 1), (1, -1)], 5: [(-1, -1), (1, 1), (-1, 1), (1, -1), (0, 0)], 6: [(-1, -1), (1, 1), (-1, 1), (1, -1), (-1, 0), (1, 0)], 0: []}[n]
        for x, y in a:
            cx, cy = x0 + x * s, y0 + y * s
            d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=c)

    # 0 to 5: a die. 6: plain. 7: plain wood is made in the shader.
    for n in range(1, 7):
        im = Image.new('RGBA', (S, S), (255, 255, 255, 255))
        pips(ImageDraw.Draw(im), n, S / 2, S / 2, S * 0.255, S * 0.1, (26, 24, 30, 255))
        put(n - 1, im)
    # 8 to 23: wooden blocks with a painted frame and a picture or letter.
    wood = Image.open(f'{out}/boards.webp').convert('RGB')
    inks = [(214, 74, 52), (38, 122, 178), (52, 142, 78), (232, 158, 32), (124, 82, 168), (22, 146, 142)]
    for i in range(16):
        a, b = (i * 37) % (N - 700), (i * 91) % (N - 700)
        im = wood.crop((a, b, a + 680, b + 680)).resize((S, S), Image.LANCZOS)
        im = Image.blend(im, Image.new('RGB', (S, S), (242, 214, 168)), 0.45).convert('RGBA')
        d = ImageDraw.Draw(im)
        ink = inks[i % len(inks)] + (255,)
        d.rounded_rectangle([S * 0.075, S * 0.075, S * 0.925, S * 0.925], S * 0.08, outline=ink, width=int(S * 0.05))
        m = Image.new('L', (int(S * 0.72),) * 2)
        md = ImageDraw.Draw(m)
        for draw in SHAPES[(i * 5 + 8) % 16]:
            draw(md, m.size[0])
        im.paste(Image.new('RGBA', m.size, ink), (int(S * 0.14),) * 2, m)
        put(8 + i, im)
    # 24 to 31: four dominoes, two cells each.
    r = np.random.default_rng(330)
    for i in range(4):
        body, dot = ((246, 238, 220, 255), (34, 32, 38, 255)) if i % 2 == 0 else ((38, 38, 46, 255), (250, 246, 236, 255))
        im = Image.new('RGBA', (S * 2, S), body)
        d = ImageDraw.Draw(im)
        d.line([(S, S * 0.12), (S, S * 0.88)], fill=dot, width=int(S * 0.03))
        for k in range(2):
            pips(d, int(r.integers(1, 7)), S * (0.5 + k), S / 2, S * 0.24, S * 0.085, dot)
        put(24 + i * 2, im, 2)
    # 32 to 37: a puzzle cube that somebody has turned a few times.
    six = [(250, 250, 246), (250, 206, 38), (222, 52, 44), (246, 134, 32), (36, 98, 200), (36, 160, 82)]
    for i in range(6):
        im = Image.new('RGBA', (S, S), (22, 22, 26, 255))
        d = ImageDraw.Draw(im)
        for y in range(3):
            for x in range(3):
                c = six[i if r.random() < 0.45 else r.integers(6)]
                d.rounded_rectangle([S * (0.035 + x * 0.316), S * (0.035 + y * 0.316), S * (0.333 + x * 0.316), S * (0.333 + y * 0.316)], S * 0.045, fill=c + (255,))
        put(32 + i, im)
    # 40 to 47: stickers with a white border.
    from scipy.ndimage import binary_dilation, gaussian_filter as blur
    tones = [(250, 196, 40), (236, 92, 120), (250, 204, 60), (64, 158, 216), (60, 176, 150), (120, 108, 208), (238, 128, 60), (250, 190, 40)]
    for i in range(8):
        m = Image.new('L', (S, S))
        inner = Image.new('L', (int(S * 0.8),) * 2)
        for draw in SHAPES[i]:
            draw(ImageDraw.Draw(inner), inner.size[0])
        m.paste(inner, (int(S * 0.1),) * 2)
        a = np.asarray(m) / 255.0
        wide = blur(a, S * 0.03) > 0.12
        im = np.zeros((S, S, 4), np.uint8)
        im[..., :3] = 252
        im[..., 3] = wide * 255
        im[a > 0.5, :3] = tones[i]
        if i in (0, 5, 7):
            face = Image.fromarray(im)
            d = ImageDraw.Draw(face)
            for s in (-1, 1):
                d.ellipse([S * (0.5 + s * 0.09 - 0.025), S * 0.44, S * (0.5 + s * 0.09 + 0.025), S * 0.52], fill=(40, 34, 40, 255))
            d.arc([S * 0.42, S * 0.46, S * 0.58, S * 0.60], 20, 160, fill=(40, 34, 40, 255), width=int(S * 0.018))
            im = np.asarray(face)
        put(40 + i, Image.fromarray(im))
    # 48, 49: paper snowflakes, cut with scissors from folded paper.
    for i in range(2):
        half = Image.new('L', (S, S))
        d = ImageDraw.Draw(half)
        q = np.random.default_rng(340 + i)
        d.polygon([(S / 2 + S * 0.48 * np.cos(np.radians(k * 30 + 15)) * (1 if k % 2 else 0.86), S / 2 + S * 0.48 * np.sin(np.radians(k * 30 + 15)) * (1 if k % 2 else 0.86)) for k in range(12)], fill=255)
        for _ in range(9):
            u, w, z = q.random() * 0.42 + 0.06, q.random() * 13 + 1, 0.018 + 0.03 * q.random()
            for k in range(12):
                a = np.radians((k // 2) * 60 + (w if k % 2 else -w) + 15)
                cx, cy = S / 2 + np.cos(a) * u * S, S / 2 + np.sin(a) * u * S
                pts = [(cx + np.cos(a + j * np.pi / 2) * S * z * (1.7 if j % 2 == 0 else 0.8), cy + np.sin(a + j * np.pi / 2) * S * z * (1.7 if j % 2 == 0 else 0.8)) for j in range(4)]
                d.polygon(pts, fill=0)
        im = Image.new('RGBA', (S, S), (250, 252, 255, 0))
        im.putalpha(half)
        put(48 + i, im)
    sheet.save(f'{out}/toys.webp', quality=95, alpha_quality=95, exact=True, method=5)


# ---- what buildings are made of -------------------------------------------------------------

def stuff(name, light, h, strength, rough):
    gx, gy = slope(h, strength)
    save(f'stuff_{name}', light * (0.55 + 0.45 * hollows(h, 6)), gx, gy, rough)


def blocks():
    # Courses of uneven stones, seven to a tile, repeating.
    rows = 8
    row = np.floor((Y + 0.006 * (fbm(1.6, 2, 32, 50) - 0.5)) * rows).astype(int) % rows
    fy = (Y * rows) % 1
    r = np.random.default_rng(51)
    dist = np.zeros((N, N))
    tone = np.zeros((N, N))
    for k in range(rows):
        cuts = np.cumsum(0.7 + 0.8 * r.random(5))
        cuts = (cuts / cuts[-1] + r.random()) % 1
        cuts.sort()
        x = X + 0.006 * (fbm(1.6, 2, 32, 52) - 0.5)
        i = np.searchsorted(cuts, x) % 5
        a, b = cuts[i - 1], cuts[i]
        to = np.minimum((x - a) % 1, (b - x) % 1) * rows
        m = row == k
        dist[m] = np.minimum(to, np.minimum(fy, 1 - fy))[m]
        tone[m] = r.random(5)[i][m]
    grain = fbm(1.0, 12, 512, 53)
    joint = np.clip(dist * 7 + (grain - 0.5) * 0.5, 0, 1)
    h = joint * 0.7 + 0.2 * grain * joint + 0.12 * tone
    stuff('stone', (0.42 + 0.6 * joint) * (0.74 + 0.34 * tone) * (0.86 + 0.28 * grain), h, 5, 0.86 - 0.1 * joint)


def planks():
    n = 7
    p = np.floor(X * n).astype(int)
    f = (X * n) % 1
    r = np.random.default_rng(60)
    gap = np.clip(np.minimum(f, 1 - f) * 16, 0, 1)
    grain = np.zeros((N, N))
    long = fbm(1.0, 3, 512, 61, stretch=(1, 14))
    fine = fbm(0.6, 20, 512, 62, stretch=(1, 22))
    for k in range(n):
        m = p == k
        grain[m] = np.roll(0.6 * long + 0.4 * fine, r.integers(N), 0)[m]
    ends = np.ones((N, N))
    for k in range(n):
        y = r.random()
        ends[p == k] = np.clip(np.abs(((Y - y + 0.5) % 1) - 0.5) * 220, 0, 1)[p == k]
    seam = np.minimum(gap, ends)
    tone = r.random(n)[p]
    stuff('wood', (0.4 + 0.6 * seam) * (0.72 + 0.3 * tone) * (0.68 + 0.58 * grain), seam * 0.6 + grain * 0.3, 4, 0.82)


def thatch():
    S = N * 2
    img, z = Image.new('RGB', (S, S), (60, 60, 60)), Image.new('L', (S, S), 10)
    strokes(img, z, count=16000, length=0.07, width=0.0022, colors=[(225, 225, 225), (190, 190, 190), (250, 250, 250), (160, 160, 160)], seed=70, bend=0.12, up=np.pi / 2)
    a = np.asarray(img.resize((N, N), Image.LANCZOS))[..., 0] / 255
    h = np.asarray(z.resize((N, N), Image.LANCZOS)) / 255
    course = (Y * 5) % 1  # each course lies over the next
    lip = np.clip((1 - course) * 9, 0, 1) * (0.62 + 0.38 * course)
    stuff('thatch', np.clip(a * 1.25, 0, 1) * (0.5 + 0.55 * lip), h * 0.4 + lip * 0.6, 4, 0.95)


def tiles():
    rows, cols = 10, 9
    yy = Y * rows
    row = np.floor(yy).astype(int)
    f = yy % 1
    xx = X * cols + 0.5 * (row % 2)
    col = np.floor(xx).astype(int) % cols
    g = xx % 1 - 0.5
    r = np.random.default_rng(80)
    # Rounded lower edges, each row over the next.
    drop = 0.22 * (1 - np.sqrt(np.clip(1 - (2 * g) ** 2, 0, 1)))
    lower = np.clip((1 - drop - f) * 12, 0, 1)
    side = np.clip((0.5 - np.abs(g)) * 14, 0, 1)
    tone = r.random((rows, cols))[row % rows, col]
    body = lower * side
    h = body * (0.35 + 0.6 * f) + 0.05 * tone
    grain = fbm(1.0, 10, 512, 81)
    stuff('tiles', (0.44 + 0.56 * body) * (0.78 + 0.3 * tone) * (0.85 + 0.3 * grain) * (0.82 + 0.25 * f), h, 5, 0.62 + 0.2 * grain)


def plaster():
    g = fbm(1.5, 3, 512, 90)
    b = fbm(2.0, 2, 24, 91)
    stain = np.clip((b - 0.6) * 3, 0, 1)
    stuff('plaster', 0.84 + 0.18 * g - 0.16 * stain, g * 0.5 + 0.2 * b, 2, 0.93)


def metal():
    g = fbm(1.2, 4, 512, 100)
    d, d2, i = cells(140, 101)
    dents = np.clip(d * 14, 0, 1)
    stuff('metal', 0.72 + 0.22 * g + 0.14 * dents, dents * 0.5 + g * 0.15, 1.6, 0.32 + 0.3 * g)


def cloth():
    w = 0.5 + 0.25 * np.sin(2 * np.pi * X * 128) + 0.25 * np.sin(2 * np.pi * Y * 128)
    folds = fbm(2.0, 2, 14, 110, stretch=(1, 4))
    stuff('cloth', 0.7 + 0.12 * w + 0.28 * folds, w * 0.12 + folds * 0.8, 3, 0.95)


def boulder():
    ridge = 1 - np.abs(2 * fbm(1.8, 2, 256, 120) - 1)
    d, d2, i = cells(26, 121)
    crack = np.clip((d2 - d) * 30, 0, 1)
    g = fbm(1.0, 16, 512, 122)
    stuff('rock', (0.6 + 0.4 * crack) * (0.72 + 0.26 * ridge + 0.2 * g), crack * 0.5 + ridge ** 2 * 0.5, 5, 0.88)


# ---- clouds and waves -----------------------------------------------------------------

def noise():
    """Four clouds of different grain in one picture, and the slopes of small waves."""
    save('noise', fbm(1.8, 2, 32, 200), fbm(1.5, 4, 128, 201), fbm(1.0, 16, 512, 202), 1.0)
    h = fbm(1.7, 5, 90, 203)
    gx, gy = slope(gaussian_filter(h, 1.5, mode='wrap'), 26)
    save('waves', gx, gy, caustics(gaussian_filter(fbm(2.4, 4, 40, 205), 2, mode='wrap')), h)


JOBS = [foam, felt, boards, inlays, suds, toys, blocks, planks, thatch, tiles, plaster, metal, cloth, boulder, noise]
if __name__ == '__main__':
    names = [a for a in sys.argv[2:] if '=' not in a]
    for j in JOBS:
        if (not names and (j is not boards or OAK)) or j.__name__ in names:
            j()
            print(j.__name__)
