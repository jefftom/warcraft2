"""Computes every texture of the Godot trial, so that nothing is borrowed from anywhere:

    python3 toybox/tools/textures.py toybox/assets/textures      (needs numpy, scipy, pillow)

ground_*.webp   RGB = color, A = height        ground_*_n.webp   RG = slope, B = hollows, A = roughness
stuff_*.webp    R = light and dark, GB = slope, A = roughness: laid over the plain colors of buildings
leaves.webp    color and outline of twigs, for the trees
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter

out = sys.argv[1]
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


# ---- the ground ------------------------------------------------------------------------

def grass():
    rgb, z = painted((38, 50, 18),
                     dict(count=9000, length=0.030, width=0.0032, colors=[(74, 98, 34), (86, 112, 40), (64, 90, 32)], seed=1),
                     dict(count=9000, length=0.026, width=0.0026, colors=[(96, 126, 44), (112, 138, 50), (84, 116, 40), (128, 142, 62)], seed=2))
    tone = fbm(1.6, 2, 24, 3)[..., None]
    rgb = rgb * (0.86 + 0.28 * tone)
    ground('grass', rgb, z * 0.8 + 0.2 * tone[..., 0], 2.2, 0.86)


def meadow():
    rgb, z = painted((70, 66, 30),
                     dict(count=8000, length=0.028, width=0.003, colors=[(122, 118, 54), (104, 112, 44), (140, 128, 66)], seed=4),
                     dict(count=7000, length=0.028, width=0.0024, colors=[(160, 146, 80), (128, 134, 56), (174, 158, 94)], seed=5))
    ground('dry', rgb, z, 2.0, 0.9)


def dirt():
    base = fbm(1.7, 2, 512, 10) * 0.6 + fbm(1.0, 24, 512, 11) * 0.4
    h = base * 0.45
    rgb = ramp(base, (84, 60, 38), (112, 82, 52), (136, 104, 68))
    for count, seed, size in ((420, 12, 0.36), (1500, 13, 0.34)):
        d, d2, i = cells(count, seed)
        r = np.random.default_rng(seed)
        big = size / np.sqrt(count) * (0.25 + 0.75 * r.random(count))[i] * (r.random(count) < 0.55)[i]
        t = np.clip(1 - d / np.maximum(big, 1e-6), 0, 1)
        dome = np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1)) * (t > 0)
        stone = ramp(r.random(count)[i], (112, 98, 82), (146, 132, 112), (124, 104, 82)) * (0.8 + 0.3 * fbm(1.2, 16, 512, seed + 5))[..., None]
        m = np.clip(t * 6, 0, 1)[..., None]
        rgb = rgb * (1 - m) + stone * m
        h = np.maximum(h, h + dome * 0.5 * (big > 0))
    ground('dirt', rgb, norm(h, 0, 100), 4.0, 0.93)


def forest():
    rgb, z = painted((50, 38, 24),
                     dict(count=5200, length=0.022, width=0.0016, colors=[(96, 70, 40), (78, 56, 34), (112, 84, 48)], seed=20, bend=0.1),
                     dict(count=1500, length=0.022, width=0.0026, colors=[(66, 88, 36), (56, 78, 32)], seed=21),
                     dict(count=900, length=0.012, width=0.0075, colors=[(126, 84, 40), (142, 100, 48), (104, 92, 44), (96, 62, 34)], seed=22, bend=0.2))
    n = fbm(1.6, 2, 64, 23)[..., None]
    ground('forest', rgb * (0.75 + 0.45 * n), z * 0.7 + 0.3 * n[..., 0], 2.6, 0.95)


def rock():
    warp = fbm(2.0, 2, 32, 30)
    ridge = 1 - np.abs(2 * fbm(1.7, 3, 256, 31) - 1)
    d, d2, i = cells(46, 32)
    crack = np.clip((d2 - d) * 26 + (warp - 0.5) * 0.5, 0, 1)
    h = norm(0.55 * ridge ** 2 + 0.5 * np.minimum(crack, 1) + 0.35 * np.random.default_rng(3).random(46)[i])
    grain = fbm(0.8, 30, 512, 33)
    rgb = ramp(norm(h * 0.6 + grain * 0.3 + warp * 0.3), (84, 80, 74), (124, 118, 108), (158, 150, 136), (174, 166, 150))
    moss = np.clip((fbm(1.8, 3, 128, 34) - 0.62) * 5, 0, 1)[..., None] * 0.6
    ground('rock', rgb * (1 - moss) + np.array([92, 100, 52]) / 255 * moss, h, 5.0, 0.85)


def sand():
    ripple = 0.5 + 0.5 * np.sin(2 * np.pi * (Y * 22 + 1.6 * fbm(2.2, 1, 12, 40) + X * 3))
    grain = fbm(0.4, 60, 512, 41)
    h = norm(0.14 * ripple + 0.55 * fbm(1.8, 2, 64, 42) + 0.15 * grain)
    ground('sand', ramp(norm(h * 0.6 + grain * 0.4), (128, 104, 70), (156, 130, 90), (178, 152, 110)), h, 1.6, 0.92)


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


# ---- leaves ------------------------------------------------------------------------------------

def leaf(d, x, y, a, l, w, c):
    ca, sa = np.cos(a), np.sin(a)
    shape = [(0, 0), (0.25, 0.42), (0.55, 0.5), (0.82, 0.26), (1, 0), (0.82, -0.26), (0.55, -0.5), (0.25, -0.42)]
    pts = [(x + (u * ca - v * w * sa) * l, y + (u * sa + v * w * ca) * l) for u, v in shape]
    d.polygon(pts, fill=(*c, 255))
    half = pts[:5]
    d.polygon(half, fill=(*[int(k * 0.86) for k in c], 255))
    d.line([pts[0], pts[4]], fill=(*[min(255, int(k * 1.22)) for k in c], 255), width=max(1, int(l * 0.05)))


def leaves():
    """Four twigs: two of a broad-leaved tree, two of a fir."""
    C, S = 512, 2
    sheet = Image.new('RGBA', (C * 2, C * 2))
    for k in range(4):
        r = np.random.default_rng(130 + k)
        im = Image.new('RGBA', (C * S, C * S), (0, 0, 0, 0))
        d = ImageDraw.Draw(im)
        c = C * S
        if k < 2:
            count = 210
            for t in np.sort(r.random(count)):
                a = r.random() * 2 * np.pi
                q = np.sqrt(r.random()) * 0.40 * c
                x, y = c / 2 + np.cos(a) * q, c / 2 + np.sin(a) * q
                g = 0.42 + 0.62 * t
                tone = [(98, 134, 46), (84, 122, 42), (118, 148, 56)][r.integers(3)]
                leaf(d, x, y, a + r.normal() * 0.8, c * (0.075 + 0.05 * r.random()), 0.62, tuple(int(v * g) for v in tone))
        else:
            # A flat branch: a stem with side twigs, all full of needles.
            def needles(x0, y0, x1, y1, n, l):
                d.line([(x0, y0), (x1, y1)], fill=(70, 50, 32, 255), width=int(c * 0.008))
                a = np.arctan2(y1 - y0, x1 - x0)
                for t in np.linspace(0, 1, n):
                    for s in (-1, 1):
                        g = 0.6 + 0.5 * r.random()
                        b = a + s * (0.75 + r.normal() * 0.12)
                        x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
                        q = l * (0.75 + 0.4 * r.random())
                        d.line([(x, y), (x + np.cos(b) * q, y + np.sin(b) * q)], fill=(int(52 * g), int(88 * g), int(48 * g), 255), width=int(c * 0.007))
            for t in np.linspace(0.08, 0.94, 13):
                y = c * (0.97 - 0.92 * t)
                l = c * 0.44 * (1 - t) ** 0.8 + c * 0.05
                for s in (-1, 1):
                    needles(c / 2, y, c / 2 + s * l, y - l * 0.55, int(16 + 34 * (1 - t)), c * 0.05)
            needles(c / 2, c * 0.98, c / 2, c * 0.03, 60, c * 0.05)
        im = im.resize((C, C), Image.LANCZOS)
        sheet.paste(im, ((k % 2) * C, (k // 2) * C))
    # Color runs out past the outline, or dark rims would show from afar.
    a = np.asarray(sheet).astype(float) / 255
    rgb, al = a[..., :3] * a[..., 3:], a[..., 3]
    fill, weight = rgb.copy(), al.copy()
    for s in (2, 6, 20):
        g = np.stack([gaussian_filter(rgb[..., i], s) for i in range(3)], -1)
        w = gaussian_filter(al, s)
        need = weight < 0.05
        fill[need] = (g / np.maximum(w, 1e-5)[..., None])[need] * 1.0
        weight[need & (w > 0.002)] = 1
    fill = np.where(al[..., None] > 0.05, rgb / np.maximum(al, 0.05)[..., None], fill)
    Image.fromarray((np.clip(np.dstack([fill, al]), 0, 1) * 255).astype(np.uint8)).save(f'{out}/leaves.webp', lossless=True, exact=True)


def noise():
    """Four clouds of different grain in one picture, and the slopes of small waves."""
    save('noise', fbm(1.8, 2, 32, 200), fbm(1.5, 4, 128, 201), fbm(1.0, 16, 512, 202), 1.0)
    h = fbm(1.7, 5, 90, 203)
    gx, gy = slope(gaussian_filter(h, 1.5, mode='wrap'), 26)
    d, d2, i = cells(70, 204)
    save('waves', gx, gy, np.clip(1 - (d2 - d) * 22, 0, 1), h)


JOBS = [grass, meadow, dirt, forest, rock, sand, blocks, planks, thatch, tiles, plaster, metal, cloth, boulder, leaves, noise]
if __name__ == '__main__':
    from multiprocessing import Pool
    pick = [j for j in JOBS if not sys.argv[2:] or j.__name__ in sys.argv[2:]]
    with Pool(3) as p:
        for _ in [p.apply_async(j) for j in pick]:
            _.get()
