"""Makes a toy figure for the game out of raw models from Tripo: stiff parts that turn in their joints.

    blender --background --python-exit-code 1 --python toybox/tools/figure.py -- <step> <name> [more names]

    lower    raw/<name>/body.glb, gear.glb, mount.glb, wings.glb (two million triangles each) -> one light
             model with one texture, kept as raw/<name>/work/lowered.blend. Takes a minute or two.
    look     a picture of the lowered model with the lines along which it will be cut: <shots>/<name>_cuts.png
    cut      cuts it into parts, closes the holes, puts what it carries into its hands and writes
             assets/figures/<name>.glb and data/figures/<name>.json. Quick; do it again after changing figures.json.
    all      lower, look and cut

Then `python toybox/tools/moves.py <name>` for its clips. What the entries in figures.json mean is
written down in FIGURES.md beside the raw models. All measures there are shares of the height of the raw
body: x to the right as seen in the front picture, d towards whoever looks at it, h up from the floor.
"""
import json
import math
import os
import subprocess
import sys

import bpy  # isort: skip
import bmesh
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
BOX = os.path.dirname(HERE)
REPO = os.path.dirname(BOX)
WORK = os.environ.get('TOY_WORK', 'F:/KingdomsofPlastic/toy-work')
RAW = os.path.join(WORK, 'raw')
TEXTURE = 1024
STRIP = 0.03  # of the texture is kept for plain colors
PALETTE = ['#e01010', '#f7f7f2', '#141414', '#ffd02e', '#6b3f22', '#2f8fe0', '#35b04a', '#ff8a1e', '#b9bec6', '#f2a7c3', '#8b5cd6', '#e8c89a']
FOOT = ('leg.R', 'leg.L')
HOOF = ('hoof.FR', 'hoof.FL', 'hoof.BR', 'hoof.BL')


def say(*words):
    print('figure:', *words, flush=True)


def entry(name):
    with open(os.path.join(HERE, 'figures.json'), encoding='utf-8') as f:
        book = json.load(f)
    if name not in book:
        raise SystemExit(f'{name} has no entry in figures.json')
    return book[name]


# ---- loading and making lighter -----------------------------------------------------------------


def new_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def unpacked(name, part):
    """The raw file as one that Blender can read (Tripo packs its files)."""
    raw = os.path.join(RAW, name, f'{part}.glb')
    if not os.path.exists(raw):
        return None
    out = os.path.join(RAW, name, 'work', f'{part}.glb')
    if not os.path.exists(out) or os.path.getmtime(out) < os.path.getmtime(raw):
        subprocess.run(['node', os.path.join(REPO, 'tools/blender/unpack.mjs'), raw, out], check=True, cwd=REPO)
    return out


def points_of(me):
    co = np.empty(len(me.vertices) * 3, dtype=np.float32)
    me.vertices.foreach_get('co', co)
    return co.reshape(-1, 3).astype(np.float64)


def set_points(me, co):
    me.vertices.foreach_set('co', np.asarray(co, dtype=np.float32).ravel())
    me.update()


def load(path, facing=-90):
    """The mesh of a glTF file, turned by `facing` degrees to look at -Y."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in new if o.type == 'MESH']
    for o in meshes:
        world = o.matrix_world.copy()
        o.parent = None
        o.data.transform(Matrix.Rotation(math.radians(facing), 4, 'Z') @ world)
        o.matrix_world = Matrix.Identity(4)
    if len(meshes) > 1:
        only(*meshes)
        bpy.ops.object.join()
    obj = meshes[-1]
    for o in new:
        if o.type != 'MESH':
            bpy.data.objects.remove(o)
    obj.data.polygons.foreach_set('use_smooth', [True] * len(obj.data.polygons))
    return obj


def only(*objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.hide_set(False)
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[-1]


def pixels(image):
    a = np.empty(len(image.pixels), dtype=np.float32)
    image.pixels.foreach_get(a)
    return a.reshape(-1, 4)


def fewer(obj, n):
    mod = obj.modifiers.new('fewer', 'DECIMATE')
    mod.ratio = min(1, n / max(1, len(obj.data.polygons)))
    only(obj)
    bpy.ops.object.modifier_apply(modifier='fewer')


def lowered(high, n):
    """A light copy with the smoothness of the heavy one."""
    low = high.copy()
    low.data = high.data.copy()
    bpy.context.scene.collection.objects.link(low)
    low.data.materials.clear()
    for layer in list(low.data.uv_layers):
        low.data.uv_layers.remove(layer)
    bm = bmesh.new()
    bm.from_mesh(low.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5)
    bm.to_mesh(low.data)
    bm.free()
    fewer(low, max(60000, n))
    fewer(low, n)
    low.data.polygons.foreach_set('use_smooth', [True] * len(low.data.polygons))
    mod = low.modifiers.new('smooth', 'DATA_TRANSFER')
    mod.object = high
    mod.use_loop_data = True
    mod.data_types_loops = {'CUSTOM_NORMAL'}
    mod.loop_mapping = 'POLYINTERP_NEAREST'
    only(low)
    bpy.ops.object.modifier_apply(modifier='smooth')
    keep_normals(low.data)
    return low


def corner_normals(me):
    n = np.empty(len(me.loops) * 3, dtype=np.float32)
    me.corner_normals.foreach_get('vector', n)
    return n.reshape(-1, 3).astype(np.float64)


def loop_points(me):
    p = np.empty(len(me.loops), dtype=np.int32)
    me.loops.foreach_get('vertex_index', p)
    return p


def keep_normals(me):
    """Remembers a normal for every point: cutting mixes them, and the end product gets them back."""
    n, p = corner_normals(me), loop_points(me)
    out = np.zeros((len(me.vertices), 3))
    np.add.at(out, p, n)
    out /= np.maximum(1e-9, np.linalg.norm(out, axis=1, keepdims=True))
    a = me.attributes.get('soft') or me.attributes.new('soft', 'FLOAT_VECTOR', 'POINT')
    a.data.foreach_set('vector', out.astype(np.float32).ravel())


def tag(me, name, value):
    a = me.attributes.get(name) or me.attributes.new(name, 'INT', 'FACE')
    a.data.foreach_set('value', np.broadcast_to(np.asarray(value, dtype=np.int32), len(me.polygons)))


def tags(me, name):
    a = np.zeros(len(me.polygons), dtype=np.int32)
    if name in me.attributes:
        me.attributes[name].data.foreach_get('value', a)
    return a


def pieces(me):
    """Which loose piece of a mesh each point belongs to."""
    edges = np.empty(len(me.edges) * 2, dtype=np.int64)
    me.edges.foreach_get('vertices', edges)
    _, same = np.unique(np.round(points_of(me), 5), axis=0, return_inverse=True)
    same = same.ravel()
    a, b = same[edges].reshape(-1, 2).T
    label = np.arange(same.max() + 1)
    while True:
        low = np.minimum(label[a], label[b])
        new = label.copy()
        np.minimum.at(new, a, low)
        np.minimum.at(new, b, low)
        new = new[new]
        if (new == label).all():
            return label[same]
        label = new


def sorted_parts(obj, gear):
    """Which part of the second model each point belongs to: they lie side by side in the order of the entry, with gaps between."""
    co = points_of(obj.data)
    label = pieces(obj.data)
    ones, which = np.unique(label, return_inverse=True)
    low = np.full(len(ones), 9.0)
    high = -low
    np.minimum.at(low, which, co[:, 0])
    np.maximum.at(high, which, co[:, 0])
    start = co[:, 0].min()
    wide = max(1e-6, np.ptp(co[:, 0]))
    if all('at' in how for how in gear.values()):
        middle = ((low + high) / 2 - start) / wide
        of = np.full(len(ones), -1)
        for i, how in enumerate(gear.values()):
            of[(middle >= how['at'][0]) & (middle <= how['at'][1])] = i
        return of[which]
    # Pieces that overlap from left to right are one thing; the widest gaps are between things.
    order, end, gaps = np.argsort(low), -9.0, []
    for j in order:
        if low[j] > end and end > -9:
            gaps.append((low[j] - end, (low[j] + end) / 2))
        end = max(end, high[j])
    if len(gaps) < len(gear) - 1:
        raise SystemExit(f'the gear has {len(gaps) + 1} things side by side, the entry names {len(gear)}: ' + ', '.join(gear) + '. Give each its "at".')
    walls = sorted(at for _, at in sorted(gaps, reverse=True)[:len(gear) - 1])
    return np.searchsorted(walls, (low + high) / 2)[which]


def lower(name):
    spec = entry(name)
    new_scene()
    highs, lows = [], []
    faces = spec.get('faces', 7600)
    body = unpacked(name, 'body')
    if not body:
        raise SystemExit(f'raw/{name}/body.glb is missing')
    high = load(body, 0)
    co = points_of(high.data)
    # Tripo's files look at +X or, turned on the way out, at -Y. With the arms out a body is wider than deep.
    facing = spec.get('facing', -90 if np.ptp(co[:, 1]) > np.ptp(co[:, 0]) else 0)
    if facing:
        co = co @ np.array(Matrix.Rotation(math.radians(facing), 3, 'Z')).T
        high.data.transform(Matrix.Rotation(math.radians(facing), 4, 'Z'))
    lo, hi = co.min(0), co.max(0)
    k = 1 / (hi[2] - lo[2])
    set_points(high.data, (co - [(lo[0] + hi[0]) / 2 - spec.get('aside', 0) / k, (lo[1] + hi[1]) / 2 + spec.get('ahead', 0) / k, lo[2]]) * k)
    highs.append(high)
    low = lowered(high, faces)
    tag(low.data, 'model', 0)
    lows.append(low)
    say('body:', len(low.data.polygons), 'triangles')

    # What it carries: every part on its own, a unit from the next, standing around its middle.
    gear = spec.get('gear', {})
    sources = {}
    for part, how in gear.items():
        sources.setdefault((how.get('from', name), how.get('file', 'gear')), {})[part] = how
    for (home, file), parts in sources.items():
        path = unpacked(home, file)
        if not path:
            say(f'raw/{home}/{file}.glb is missing: goes on without', *parts)
            continue
        high = load(path, next(iter(parts.values())).get('facing', facing if home == name else 0))
        of = sorted_parts(high, parts)
        co = points_of(high.data)
        for i, (part, how) in enumerate(parts.items()):
            its = of == i
            if not its.any():
                say(f'nothing of {file}.glb lies at', how['at'], f'({part})')
                continue
            a = co[its] @ np.array(Matrix.Rotation(math.radians(how.get('turn', 0)), 3, 'Z')).T
            if how.get('lay'):  # degrees about the axis that points at the viewer, for what comes lying
                a = a @ np.array(Matrix.Rotation(math.radians(how['lay']), 3, 'Y')).T
            a -= (a.min(0) + a.max(0)) / 2
            co[its] = a / np.ptp(a[:, 2]) * how['size'] + [2 + list(gear).index(part), 0, 0]
        set_points(high.data, co)
        if (of < 0).any():
            bm = bmesh.new()
            bm.from_mesh(high.data)
            bm.verts.ensure_lookup_table()
            bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.nonzero(of < 0)[0]], context='VERTS')
            bm.to_mesh(high.data)
            bm.free()
        highs.append(high)
        low = lowered(high, sum(how.get('faces', 500) for how in parts.values()))
        centre = np.empty(len(low.data.polygons) * 3, dtype=np.float32)
        low.data.polygons.foreach_get('center', centre)
        tag(low.data, 'model', np.clip(np.round(centre.reshape(-1, 3)[:, 0]) - 1, 1, len(gear)).astype(int))
        lows.append(low)
        say(', '.join(parts) + ':', len(low.data.polygons), 'triangles')

    if 'mount' in spec:
        path = unpacked(name, 'mount')
        if not path:
            raise SystemExit(f'raw/{name}/mount.glb is missing')
        high = load(path, facing)
        co = points_of(high.data)
        co = co @ np.array(Matrix.Rotation(math.radians(spec['mount'].get('turn', 0)), 3, 'Z')).T
        co -= [(co[:, 0].min() + co[:, 0].max()) / 2, (co[:, 1].min() + co[:, 1].max()) / 2, co[:, 2].min()]
        set_points(high.data, co / co[:, 2].max() * spec['mount']['size'] + [0, 0, -4])
        highs.append(high)
        low = lowered(high, spec['mount'].get('faces', 5000))
        tag(low.data, 'model', 100)
        lows.append(low)
        say('mount:', len(low.data.polygons), 'triangles')

    only(*reversed(lows))
    if len(lows) > 1:
        bpy.ops.object.join()
    low = bpy.context.view_layer.objects.active
    low.name = low.data.name = 'Low'
    spread(low, spec)
    bake(low, highs)
    for h in highs:
        bpy.data.objects.remove(h)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.images):
        for b in list(block):
            if b.users == 0:
                block.remove(b)
    out = os.path.join(RAW, name, 'work', 'lowered.blend')
    bpy.ops.wm.save_as_mainfile(filepath=out, compress=True)
    say('wrote', out)


def centres(me):
    c = np.empty(len(me.polygons) * 3, dtype=np.float32)
    me.polygons.foreach_get('center', c)
    return c.reshape(-1, 3).astype(np.float64)


def flat_normals(me):
    n = np.empty(len(me.polygons) * 3, dtype=np.float32)
    me.polygons.foreach_get('normal', n)
    return n.reshape(-1, 3).astype(np.float64)


def spread(low, spec):
    """Lays the skin out flat. The face gets more room than the rest, what is carried less."""
    me = low.data
    model = tags(me, 'model')
    mid, normal = centres(me), flat_normals(me)
    neck = spec.get('neck') or measure(low)['neck']
    wide, bottom, top = spec.get('face', (0.22, neck, neck + 0.30))
    front = (model == 0) & (np.abs(mid[:, 0]) < wide) & (mid[:, 2] > bottom) & (mid[:, 2] < top) & (normal[:, 1] < -0.45)
    tree = BVHTree.FromPolygons([v.co for v in me.vertices], [p.vertices for p in me.polygons])
    for i in np.nonzero(front)[0]:
        hit = tree.ray_cast(Vector((mid[i][0], -3, mid[i][2])), Vector((0, 1, 0)))
        front[i] = hit[2] is not None and abs(hit[3] - (mid[i][1] + 3)) < 0.004
    only(low)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(72), island_margin=0.0)
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode='OBJECT')
    uv = np.empty(len(me.loops) * 2, dtype=np.float32)
    layer = me.uv_layers.active.data
    layer.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2)
    co, p = points_of(me), loop_points(me)
    of = np.repeat(np.arange(len(me.polygons)), 3)
    # How much of the texture a unit of surface gets now, to draw the face to the same measure.
    tri, flat = co[p].reshape(-1, 3, 3), uv.reshape(-1, 3, 2)
    area = np.linalg.norm(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), axis=1)
    e, f = flat[:, 1] - flat[:, 0], flat[:, 2] - flat[:, 0]
    k = math.sqrt(np.abs(e[:, 0] * f[:, 1] - e[:, 1] * f[:, 0]).sum() / area.sum())
    face = front[of]
    uv[face] = np.stack([co[p][face][:, 0], co[p][face][:, 2]], 1) * k * spec.get('face_room', 1.9) + [5, 5]
    small = (model[of] > 0) & (model[of] < 100)
    # Islands of small things shrink about nothing in particular: the packing puts them in their place.
    uv[small] *= spec.get('gear_room', 0.7)
    layer.foreach_set('uv', uv.ravel())
    me.update()
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin=0.002, margin_method='FRACTION', shape_method='CONCAVE')
    bpy.ops.object.mode_set(mode='OBJECT')
    layer = me.uv_layers.active.data
    layer.foreach_get('uv', uv.reshape(-1))
    uv = np.empty(len(me.loops) * 2, dtype=np.float32)
    layer.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2)
    uv[:, 1] *= 1 - STRIP
    layer.foreach_set('uv', uv.ravel())
    me.update()
    used = uv.reshape(-1, 3, 2)
    e, f = used[:, 1] - used[:, 0], used[:, 2] - used[:, 0]
    each = np.abs(e[:, 0] * f[:, 1] - e[:, 1] * f[:, 0]) / 2
    say(f'texture: {each.sum():.0%} used, {each[front].sum():.0%} for the face ({int(front.sum())} triangles)')


def tame(a):
    """The game dyes whatever is strongly red (r > 1.9 g and b) in the team's color. That is meant for cloth, whose
    red has a hue near 0. Ginger, brown and skin get as much green as keeps them out of it."""
    c = np.clip(a[:, :3], 0, 1) ** (1 / 2.2)
    r, g, b = c.T
    top, low = c.max(1), c.min(1)
    d = np.maximum(top - low, 1e-6)
    hue = np.where(top == r, 60 * (g - b) / d, 999)
    w = np.clip((hue - 7) / 4, 0, 1) * (hue < 50) * (d / np.maximum(top, 1e-6) > 0.25)
    c[:, 1] = g + w * np.maximum(0, r / 1.78 - g)
    a[:, :3] = c ** 2.2


def bake(low, highs):
    """Paints the colors of the heavy models, and a little shade in the creases, onto the light one."""
    mat = bpy.data.materials.new('toy')
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    tex = nodes.new('ShaderNodeTexImage')
    nodes.active = tex
    low.data.materials.clear()
    low.data.materials.append(mat)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.use_denoising = False
    bake_ = scene.render.bake
    bake_.use_selected_to_active = True
    bake_.cage_extrusion = 0.012
    bake_.max_ray_distance = 0.035
    bake_.margin = 24
    bake_.use_pass_direct = bake_.use_pass_indirect = False
    bake_.use_pass_color = True
    scene.world = bpy.data.worlds.new('world')
    scene.world.light_settings.distance = 0.07
    baked = {}
    for kind, samples in (('DIFFUSE', 6), ('AO', 20)):
        tex.image = bpy.data.images.new(kind, TEXTURE, TEXTURE)
        scene.cycles.samples = samples
        only(*highs, low)
        bpy.ops.object.bake(type=kind)
        baked[kind] = pixels(tex.image)
    color = baked['DIFFUSE'].copy()  # as the file has them: this picture's numbers are sRGB
    linear = color.copy()
    linear[:, :3] = np.clip(color[:, :3], 0, 1) ** 2.2
    linear[:, :3] *= 0.72 + 0.28 * np.clip(baked['AO'][:, :1], 0, 1) ** 0.8
    tame(linear)
    color[:, :3] = linear[:, :3] ** (1 / 2.2)
    color[:, 3] = 1
    grid = color.reshape(TEXTURE, TEXTURE, 4)
    row = int(TEXTURE * (1 - STRIP)) + 3
    for i in range(32):
        hexa = PALETTE[i % len(PALETTE)]
        grid[row:, i * 32:(i + 1) * 32, :3] = [int(hexa[j:j + 2], 16) / 255 for j in (1, 3, 5)]
    skin = bpy.data.images.new('skin', TEXTURE, TEXTURE)
    skin.pixels.foreach_set(color.ravel())
    skin.filepath_raw = os.path.join(bpy.app.tempdir, 'skin.png')
    skin.file_format = 'PNG'
    skin.save()
    skin.pack()
    tex.image = skin
    mat.node_tree.links.new(tex.outputs['Color'], nodes['Principled BSDF'].inputs['Base Color'])
    say('baked')


# ---- measuring ------------------------------------------------------------------------------------


def measure(obj):
    """Finds neck, arms and legs in the outline seen from the front. figures.json has the last word."""
    me = obj.data
    model = tags(me, 'model')
    tri = points_of(me)[loop_points(me)].reshape(-1, 3, 3)[model == 0]
    # Points all over the surface, close enough to fill the outline.
    rng = np.random.default_rng(1)
    share = np.linalg.norm(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), axis=1)
    pick = rng.choice(len(tri), 900000, p=share / share.sum())
    a, b = rng.random((2, len(pick), 1))
    over = (a + b) > 1
    a, b = np.where(over, 1 - a, a), np.where(over, 1 - b, b)
    p = tri[pick, 0] + a * (tri[pick, 1] - tri[pick, 0]) + b * (tri[pick, 2] - tri[pick, 0])
    N = 300
    seen = np.zeros((N, N + 1), dtype=bool)
    seen[np.clip((p[:, 2] * N).astype(int), 0, N - 1), np.clip(((p[:, 0] + 0.5) * N).astype(int), 0, N)] = True

    def runs(row):
        edge = np.flatnonzero(np.diff(np.concatenate([[0], row.astype(int), [0]])))
        out = []
        for s, e in edge.reshape(-1, 2):
            if out and s - out[-1][1] < 2:
                out[-1][1] = e
            else:
                out.append([s, e])
        return [(s / N - 0.5, e / N - 0.5) for s, e in out if e - s > 2]

    rows = [runs(r) for r in seen]
    width = np.array([(r[-1][1] - r[0][0]) if r else 0 for r in rows])
    lo, hi = int(0.40 * N), int(0.80 * N)
    neck = lo + int(np.argmin(np.convolve(width[lo:hi], np.ones(3) / 3, 'same')[2:-2])) + 2
    gaps = {-1: [], 1: []}
    for i in range(int(0.12 * N), neck):
        for (s0, e0), (s1, e1) in zip(rows[i], rows[i][1:]):
            m = (e0 + s1) / 2
            if abs(m) > 0.09:
                gaps[1 if m > 0 else -1].append((i / N, abs(e0) if m < 0 else abs(s1), abs(s1) if m < 0 else abs(e0)))
    arm = []
    both = sorted(gaps[-1] + gaps[1])
    if both:
        h = np.array([g[0] for g in both])
        pit = h.max()
        near = lambda at, i: float(np.median([g[i] for g in both if abs(g[0] - at) < 0.02] or [both[-1][i]]))
        at_pit = (near(pit, 1) + near(pit, 2)) / 2
        arm = [[round(at_pit * 0.88, 3), round(neck / N + 0.02, 3)], [round(at_pit, 3), round(float(pit), 3)]]
        low = max(h.min(), 0.05)
        if pit - low > 0.05:
            arm.append([round((near(low, 1) + near(low, 2)) / 2, 3), round(float(low), 3)])
    legs = [i for i in range(int(0.02 * N), int(0.45 * N)) if any(abs((e0 + s1) / 2) < 0.05 for (s0, e0), (s1, e1) in zip(rows[i], rows[i][1:]))]
    crotch = max(legs) if legs else int(0.12 * N)
    # The hem: where the outline over the legs suddenly gets wider.
    outer = np.array([max([max(abs(s), abs(e)) for s, e in r if min(abs(s), abs(e)) < 0.13] or [0]) for r in rows])
    hem, best = crotch, 0
    for i in range(int(0.08 * N), int(0.40 * N)):
        jump = outer[i + 3] - outer[i - 1]
        if jump > best:
            hem, best = i + 1, jump
    return dict(neck=round(neck / N, 3), arm=arm, hem=round(min(hem, crotch + int(0.04 * N)) / N, 3), crotch=round(crotch / N, 3))


# ---- cutting ----------------------------------------------------------------------------------------


class Cutter:
    """Works out to which part a spot of the body belongs, and along which planes to cut."""

    def __init__(self, spec, found):
        self.neck = spec.get('neck', found['neck'])
        self.nod = spec.get('neck_slope', 0.0)  # how much higher the cut is for each unit further back
        self.arm = spec.get('arm', found['arm'])
        self.hem = spec.get('hem', found['hem'])
        self.own = list(spec.get('own', []))
        if 'apron' in spec:  # cloth in front of the legs belongs to the body, not to them
            self.own.append({'box': spec['apron']['box'], 'part': 'body'})
        self.split = spec.get('legs', True)
        self.cape = spec.get('cape')

    def planes(self):
        """(point, normal, box that the cut stays in) in Blender's room, for the body."""
        out = [((0, 0, self.neck), (0, -self.nod, 1), None)]
        for s in (-1, 1):
            for (x0, h0), (x1, h1) in zip(self.arm, self.arm[1:]):
                d = np.array((x1 - x0, 0, h1 - h0))
                n = np.cross(d, (0, 1, 0))
                box = (min(x0, x1) - 0.12, max(x0, x1) + 0.12, -9, 9, h1 - 0.02, h0 + 0.02)
                out.append(((x0 * s, 0, h0), (n[0] * s, 0, n[2]), box if s > 0 else (-box[1], -box[0], *box[2:])))
        if self.split:
            out.append(((0, 0, self.hem), (0, 0, 1), None))
        for own in self.own:
            x0, x1, d0, d1, h0, h1 = own['box']
            box = (x0 - 0.05, x1 + 0.05, -d1 - 0.05, -d0 + 0.05, h0 - 0.05, h1 + 0.05)
            out += [((x0, 0, 0), (1, 0, 0), box), ((x1, 0, 0), (1, 0, 0), box), ((0, -d0, 0), (0, 1, 0), box), ((0, -d1, 0), (0, 1, 0), box), ((0, 0, h0), (0, 0, 1), box), ((0, 0, h1), (0, 0, 1), box)]
        return out

    def part(self, p):
        """Names of the parts for an array of spots."""
        x, y, z = p.T
        out = np.full(len(p), 'body', dtype=object)
        if self.split:
            low = z < self.hem
            out[low & (x < 0)] = 'leg.R'
            out[low & (x >= 0)] = 'leg.L'
        if self.arm:
            xs, hs = np.array(self.arm[::-1]).T
            line = np.interp(z, hs, xs)
            beyond = (np.abs(x) > line) & (z > hs[0] - 0.0)
            # Under the last corner of the line only what isn't a leg: hands may hang lower than the hem.
            out[beyond & (x < 0)] = 'arm.R'
            out[beyond & (x > 0)] = 'arm.L'
        out[z > self.neck + self.nod * y] = 'head'
        for own in self.own:
            x0, x1, d0, d1, h0, h1 = own['box']
            out[(x > x0) & (x < x1) & (-y > d0) & (-y < d1) & (z > h0) & (z < h1)] = own['part']
        if self.cape:  # hangs from the shoulders, also where it passes arms and legs
            out[caped(p, self.cape)] = 'body'
        return out


def sample(image, uv):
    a, (w, h) = image
    return a[(np.clip(uv[1], 0, 0.9999) * h).astype(int) * w + (np.clip(uv[0], 0, 0.9999) * w).astype(int), :3]


def loops_of(bm, faces):
    """The holes of a part: rings of points along its open edges."""
    ahead = {}
    for f in faces:
        for l in f.loops:
            if len(l.edge.link_faces) == 1:
                ahead.setdefault(l.link_loop_next.vert, []).append(l.vert)  # the other way round than the face goes
    rings = []
    while ahead:
        start = next(iter(ahead))
        ring, v = [start], start
        while True:
            to = ahead.get(v)
            if not to:
                break
            w = to.pop()
            if not to:
                del ahead[v]
            if w is start or w in ring:
                break
            ring.append(w)
            v = w
        if len(ring) >= 3:
            rings.append(ring)
    return rings


def cap(bm, ring, layers, image, bulge=0.0, stem=None, color=None, steps=3):
    """Closes a hole: with a flat lid, or with a round one that stands out by `bulge` of its size.
    `stem`: first goes on in this direction for a bit (a leg that reaches up under the skirt)."""
    uvs, soft, part = layers
    pts = np.array([v.co for v in ring])
    mid = pts.mean(0)
    area = np.zeros(3)
    for a, b in zip(pts, np.roll(pts, -1, 0)):
        area += np.cross(a - mid, b - mid)
    if np.linalg.norm(area) < 1e-7:
        return 0
    n = area / np.linalg.norm(area)
    size = float(np.linalg.norm(pts - mid, axis=1).mean())
    if color is None:  # what is around the hole gives it its color
        spots = [l[uvs].uv.copy() for v in ring for l in v.link_loops]
        shades = np.array([sample(image, s) for s in spots])
        near = np.argsort(np.abs(shades - np.median(shades, 0)).sum(1))[0]
        color = spots[near]
    kind = ring[0].link_faces[0][part]
    made = 0
    rows = [(pts, None)]
    if stem is not None:
        rows.append((pts + stem, None))
        mid = mid + stem
        base = pts + stem
        n = stem / np.linalg.norm(stem)
    else:
        base = pts
    if bulge > 0 and size > 0.012:
        for j in range(1, steps):
            t = math.pi / 2 * j / steps
            rows.append((mid + (base - mid) * math.cos(t) + n * size * bulge * math.sin(t), t))
    before = list(ring)
    # The lid has points of its own, so that its edge is crisp.
    first = [bm.verts.new(v.co) for v in ring]
    for v, p in zip(first, pts):
        v[soft] = Vector(n) if bulge == 0 and stem is None else Vector(p - pts.mean(0)).normalized()
    before = first

    def face(corners):
        nonlocal made
        try:
            f = bm.faces.new(corners)
        except ValueError:
            return
        f.smooth = True
        f[part] = kind
        for l in f.loops:
            l[uvs].uv = color
        made += 1

    for spots, t in rows[1:]:
        new = [bm.verts.new(p) for p in spots]
        for v, p in zip(new, spots):
            out = Vector(p - mid)
            v[soft] = (out.normalized() * math.cos(t or 0) + Vector(n) * math.sin(t or 0)).normalized() if out.length > 1e-6 else Vector(n)
        for i in range(len(new)):
            j = (i + 1) % len(new)
            face((before[i], before[j], new[j]))
            face((before[i], new[j], new[i]))
        before = new
    tip = bm.verts.new(mid + (n * size * bulge if bulge > 0 and size > 0.012 else 0))
    tip[soft] = Vector(n)
    for i in range(len(before)):
        face((before[i], before[(i + 1) % len(before)], tip))
    return made


def cut(obj, spec, found, image, fine=True):
    """Cuts the body along its joints. Every face gets the number of its part in NAMES."""
    cutter = Cutter(spec, found)
    me = obj.data
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    soft = bm.verts.layers.float_vector['soft']
    model = bm.faces.layers.int['model']
    part = bm.faces.layers.int.new('part')
    uvs = bm.loops.layers.uv.active
    for co, no, box in cutter.planes():
        faces = [f for f in bm.faces if f[model] == 0]
        if box:
            faces = [f for f in faces if (lambda c: box[0] < c.x < box[1] and box[2] < c.y < box[3] and box[4] < c.z < box[5])(f.calc_center_median())]
        geom = list({v for f in faces for v in f.verts}) + list({e for f in faces for e in f.edges}) + faces
        bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-5, plane_co=co, plane_no=no)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
    bm.faces.ensure_lookup_table()
    body = [f for f in bm.faces if f[model] == 0]
    names = cutter.part(np.array([f.calc_center_median() for f in body]))
    for f, n in zip(body, names):
        f[part] = NAMES.index(n)
    crumbs(body, part)
    for f in bm.faces:
        m = f[model]
        if 0 < m < 100:
            f[part] = NAMES.index(list(spec['gear'])[m - 1])
        elif m == 100:
            f[part] = NAMES.index('mount')
    mounted(bm, spec, model, part)
    # Apart: points along the cuts are split, and each part gets lids on its holes.
    seams = {v for e in bm.edges if len({f[part] for f in e.link_faces}) > 1 for v in e.verts}
    bmesh.ops.remove_doubles(bm, verts=list(seams), dist=0.011 if fine else 0.024)  # a cut needs no more points than that
    seams = [e for e in bm.edges if len({f[part] for f in e.link_faces}) > 1]
    bmesh.ops.split_edges(bm, edges=seams)
    layers = (uvs, soft, part)
    lids = 0
    up = np.array((0, 0, 1))
    for i, name in enumerate(NAMES):
        faces = [f for f in bm.faces if f[part] == i]
        if not faces:
            continue
        for ring in loops_of(bm, faces):
            pts = np.array([v.co for v in ring])
            size = float(np.linalg.norm(pts - pts.mean(0), axis=1).mean())
            how = {}
            if name.startswith('leg') and size > 0.02 and pts[:, 2].mean() > cutter.hem - 0.02:
                how = dict(bulge=0.8, stem=up * spec.get('stem', 0.05))
            elif name.startswith('hoof') and size > 0.02:
                how = dict(bulge=0.8, stem=up * spec['mount'].get('stem', 0.08))
            elif name == 'neck' and size > 0.02:
                how = dict(bulge=0.6)
            elif name.startswith('arm') and size > 0.02:
                how = dict(bulge=0.7)
            elif name == 'body' and pts[:, 2].mean() > cutter.neck - 0.03 and size > 0.03:
                how = dict(bulge=0.35)
            if not fine:
                how['steps'] = 2
            lids += cap(bm, ring, layers, image, **how)
    bm.to_mesh(me)
    bm.free()
    me.update()
    return cutter, lids


def crumbs(faces, part):
    """Cuts leave crumbs on the wrong side; small ones go to whoever is around them."""
    todo, seen = set(faces), set()
    for f in faces:
        if f in seen:
            continue
        group, stack = [], [f]
        seen.add(f)
        around = {}
        while stack:
            g = stack.pop()
            group.append(g)
            for e in g.edges:
                for h in e.link_faces:
                    if h is g or h not in todo:
                        continue
                    if h[part] == g[part]:
                        if h not in seen:
                            seen.add(h)
                            stack.append(h)
                    else:
                        around[h[part]] = around.get(h[part], 0) + e.calc_length()
        if len(group) < 24 and around and sum(g.calc_area() for g in group) < 0.004:
            to = max(around, key=around.get)
            for g in group:
                g[part] = to


def boxes(spec):
    """The parts of a mount, in the room they are cut in: (name, low corner, high corner, slanted line or None)."""
    k = spec.get('mount', {}).get('size', 1)
    for name, how in spec.get('mount', {}).get('parts', {}).items():
        how = how if isinstance(how, dict) else {'box': how}
        x0, x1, d0, d1, h0, h1 = (v * k for v in how['box'])
        line = [(-d * k, h * k - 4) for d, h in how['line']] if 'line' in how else None
        yield name, (x0, -d1, h0 - 4), (x1, -d0, h1 - 4), line


def mounted(bm, spec, model, part):
    """Legs, neck and tail of a mount: everything in a box, cut off at its sides, or along a slanted line seen from the side."""

    def slice_(low, high, co, no):
        faces = [f for f in bm.faces if f[model] == 100 and all(low[a] - 0.06 < f.calc_center_median()[a] < high[a] + 0.06 for a in range(3))]
        geom = list({v for f in faces for v in f.verts}) + list({e for f in faces for e in f.edges}) + faces
        bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-5, plane_co=co, plane_no=no)

    for name, low, high, line in boxes(spec):
        for axis in range(3):
            for v in (low[axis], high[axis]):
                co, no = [0, 0, 0], [0, 0, 0]
                co[axis], no[axis] = v, 1
                slice_(low, high, co, no)
        ahead = None
        if line:  # the part is what lies ahead of it and above
            (y0, z0), (y1, z1) = line
            ahead = np.array((0, z1 - z0, y0 - y1))
            ahead = ahead * (1 if ahead[2] - ahead[1] > 0 else -1)
            slice_(low, high, (0, y0, z0), tuple(ahead))
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
        for f in bm.faces:
            c = f.calc_center_median()
            if f[model] == 100 and all(low[a] < c[a] < high[a] for a in range(3)) and (ahead is None or ahead @ (np.array(c) - (0, *line[0])) > 0):
                f[part] = NAMES.index(name)
    crumbs([f for f in bm.faces if f[model] == 100], part)


# All parts there are, in the order of their bones: what hangs from something comes right after it.
NAMES = ['root', 'mount', 'neck', 'tail', 'hoof.FR', 'hoof.FL', 'hoof.BR', 'hoof.BL', 'body', 'cape', 'hem', 'apron', 'head', 'plume', 'hat', 'tache', 'arm.R', 'arm.L', 'leg.R', 'leg.L',
         'weapon', 'shield', 'bow', 'string', 'arrow', 'pick', 'sack', 'logs', 'wing.R', 'wing.L']
OVER = {'cape': 'body', 'apron': 'body', 'hem': 'cape', 'head': 'body', 'plume': 'head', 'hat': 'head', 'tache': 'head', 'arm.R': 'body', 'arm.L': 'body', 'leg.R': 'body', 'leg.L': 'body',
        'weapon': 'arm.R', 'shield': 'arm.L', 'bow': 'arm.L', 'string': 'bow', 'arrow': 'bow', 'pick': 'arm.R', 'sack': 'body', 'logs': 'body',
        'wing.R': 'body', 'wing.L': 'body', 'mount': 'root', 'neck': 'mount', 'tail': 'mount', 'hoof.FR': 'mount', 'hoof.FL': 'mount', 'hoof.BR': 'mount', 'hoof.BL': 'mount'}


# ---- putting it together ---------------------------------------------------------------------------


class Soup:
    """Triangles as plain lists: spots, normals, places in the texture and bones."""

    def __init__(self):
        self.co, self.no, self.uv, self.bone, self.tri = [], [], [], [], []
        self.n = 0

    def add(self, co, no, uv, bone, tri):
        self.co.append(np.asarray(co, float))
        self.no.append(np.asarray(no, float))
        self.uv.append(np.asarray(uv, float))
        self.bone.append(np.broadcast_to(np.asarray(bone, float), len(co)).copy())
        self.tri.append(np.asarray(tri, int) + self.n)
        self.n += len(co)

    def done(self):
        return (np.concatenate(self.co), np.concatenate(self.no), np.concatenate(self.uv), np.concatenate(self.bone), np.concatenate(self.tri))


def paint(i):
    return ((i + 0.5) / 32, 1 - STRIP * 0.3)


def corners(obj):
    """The mesh as points with one normal, one place in the texture and one part each."""
    me = obj.data
    p = loop_points(me)
    uv = np.empty(len(me.loops) * 2, dtype=np.float32)
    me.uv_layers.active.data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2).astype(float)
    soft = np.empty(len(me.vertices) * 3, dtype=np.float32)
    me.attributes['soft'].data.foreach_get('vector', soft)
    part = np.repeat(tags(me, 'part'), 3)
    model = np.repeat(tags(me, 'model'), 3)
    key = np.concatenate([p[:, None], part[:, None], np.round(uv * 8192).astype(int)], 1)
    _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True)
    n = soft.reshape(-1, 3).astype(float)[p[first]]
    n /= np.maximum(1e-9, np.linalg.norm(n, axis=1, keepdims=True))
    return points_of(me)[p[first]], n, uv[first], part[first], model[first], back.reshape(-1, 3)


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def fist_of(co, joint):
    """The middle of the mitten: what is furthest from the shoulder."""
    away = co - joint
    far = away[np.argmax(np.linalg.norm(away, axis=1))]
    d = far / np.linalg.norm(far)
    along = away @ d
    hand = co[along > along.max() * 0.68]
    return (hand.min(0) + hand.max(0)) / 2


def cone(r, h, tint, n=14, lean=0.0, at=(0, 0, 0), bands=6):
    """A party hat with a bobble, as (spots, normals, uvs, triangles)."""
    co, no, uv, tri = [], [], [], []
    tilt = np.array(Matrix.Rotation(math.radians(lean), 3, 'Y'))
    for b in range(bands):
        for i in range(n + 1):
            t = 2 * math.pi * i / n
            for k in (b / bands, (b + 1) / bands):
                co.append((math.cos(t) * r * (1 - k * 0.93), math.sin(t) * r * (1 - k * 0.93), h * k))
                no.append((math.cos(t) * 0.94, math.sin(t) * 0.94, 0.33))
                uv.append(paint(tint[b % len(tint)]))
        s = b * (n + 1) * 2
        for i in range(n):
            tri += [(s + i * 2, s + i * 2 + 2, s + i * 2 + 1), (s + i * 2 + 1, s + i * 2 + 2, s + i * 2 + 3)]
    ball(co, no, uv, tri, (0, 0, h), (r * 0.36,) * 3, 3, max(5, n - 6), 4)
    return np.array(co) @ tilt.T + at, np.array(no) @ tilt.T, uv, tri


def ball(co, no, uv, tri, at, size, tint, n=10, m=6, warp=None):
    s = len(co)
    for j in range(m + 1):
        a = math.pi * j / m
        for i in range(n + 1):
            b = 2 * math.pi * i / n
            d = np.array((math.sin(a) * math.cos(b), math.sin(a) * math.sin(b), math.cos(a)))
            p = d * size
            if warp:
                p = warp(p)
            co.append(tuple(np.asarray(at) + p))
            q = d / np.asarray(size)
            no.append(tuple(q / np.linalg.norm(q)))
            uv.append(paint(tint))
    for j in range(m):
        for i in range(n):
            a, b = s + j * (n + 1) + i, s + (j + 1) * (n + 1) + i
            tri += [(a, b, a + 1), (a + 1, b, b + 1)]


def moustache(at, wide, fine=True):
    """Two curled halves under the nose."""
    co, no, uv, tri = [], [], [], []
    for s in (-1, 1):
        for i, (x, z, r) in enumerate([(0.18, 0.0, 0.17), (0.38, -0.03, 0.15), (0.58, 0.0, 0.12), (0.76, 0.09, 0.09), (0.88, 0.22, 0.06)]):
            ball(co, no, uv, tri, (at[0] + s * x * wide, at[1] - 0.055 * wide + 0.10 * x * x * wide, at[2] + z * wide), (r * wide * 1.05, r * wide * 0.7, r * wide * 0.8), 4, *((7, 4) if fine else (5, 2)))
    return co, no, uv, tri


def eyes_of(obj, spec, cutter, image):
    """Looks for the two dark ovals in the face. Returns [x, h, half width, half height] (of the eye on the right in the
    picture), the color of the skin beside it, and where the face is there."""
    me = obj.data
    tree = BVHTree.FromPolygons([v.co for v in me.vertices], [p.vertices for p in me.polygons])
    uvs = me.uv_layers.active.data
    model = tags(me, 'model')
    wide, low, high = spec.get('face', (0.22, cutter.neck, cutter.neck + 0.30))
    step = 0.004
    xs, hs = np.arange(-wide, wide, step), np.arange(low, high, step)
    color = np.zeros((len(hs), len(xs), 3))
    depth = np.full((len(hs), len(xs)), np.nan)
    for j, h in enumerate(hs):
        for i, x in enumerate(xs):
            hit = tree.ray_cast(Vector((x, -3, h)), Vector((0, 1, 0)))
            if hit[2] is None or model[hit[2]] != 0:
                continue
            poly = me.polygons[hit[2]]
            a, b, c = (np.array(me.vertices[v].co) for v in poly.vertices)
            p = np.array(hit[0])
            w = np.linalg.lstsq(np.stack([a - c, b - c], 1), p - c, rcond=None)[0]
            w = np.array([w[0], w[1], 1 - w.sum()])
            uv = sum(np.array(uvs[l].uv) * k for l, k in zip(poly.loop_indices, w))
            color[j, i] = sample(image, uv)
            depth[j, i] = -p[1]
    dark = (color.max(2) < 0.30) & ~np.isnan(depth)
    best = []
    label = np.zeros(dark.shape, int)
    k = 0
    for j, i in zip(*np.nonzero(dark)):
        if label[j, i]:
            continue
        k += 1
        stack, spots = [(j, i)], []
        label[j, i] = k
        while stack:
            a, b = stack.pop()
            spots.append((a, b))
            for c, d in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
                if 0 <= c < dark.shape[0] and 0 <= d < dark.shape[1] and dark[c, d] and not label[c, d]:
                    label[c, d] = k
                    stack.append((c, d))
        s = np.array(spots)
        (h0, x0), (h1, x1) = s.min(0), s.max(0)
        box = ((x1 - x0 + 1) * step, (h1 - h0 + 1) * step)
        if 0.018 < box[0] < 0.13 and 0.02 < box[1] < 0.17 and box[1] > box[0] * 0.7 and len(s) * step * step > 0.6 * box[0] * box[1] * 0.785:
            best.append((xs[x0] + box[0] / 2, hs[h0] + box[1] / 2, box[0] / 2, box[1] / 2))
    pair = None
    for a in best:
        for b in best:
            if a[0] < 0 < b[0] and abs(a[1] - b[1]) < 0.03 and abs(a[3] - b[3]) < 0.025 and (pair is None or a[3] + b[3] > pair[0][3] + pair[1][3]):
                pair = (a, b)
    mouth = spec.get('mouth')
    middle = depth[:, len(xs) // 2 - 6:len(xs) // 2 + 6]
    out = dict(lid=None, eyes=[])
    if pair:
        out['eyes'] = [[round(float(v), 4) for v in e] for e in pair]
        e = pair[1]
        j = int((e[1] - e[3] * 1.35 - low) / step)
        i = int((e[0] + wide) / step)
        patch = color[max(0, j - 2):j + 3, max(0, i - 4):i + 5].reshape(-1, 3)
        out['lid'] = [round(float(v), 4) for v in np.median(patch, 0)]
        mouth = mouth or e[1] - e[3] * 2 - 0.01
    mouth = mouth or cutter.neck + 0.12
    j = int(np.clip((mouth - low) / step, 0, len(hs) - 1))
    row = middle[max(0, j - 2):j + 3]
    out['mouth'] = [0, -float(np.nanmax(row)) if np.isfinite(row).any() else -0.2, float(mouth)]
    return out


def even_face(obj, spec, faces):
    """Eyes and mouth are printed, not carved: takes the dents that they left out of the light on the face."""
    if not faces['eyes'] or not spec.get('even'):
        return
    me = obj.data
    co = points_of(me)
    n = np.empty(len(co) * 3, dtype=np.float32)
    me.attributes['soft'].data.foreach_get('vector', n)
    n = n.reshape(-1, 3).astype(float)
    ex, eh, ew, er = faces['eyes'][1]
    low, high = faces['mouth'][2] - 0.045, eh + er * 1.75
    front = faces['mouth'][1]
    on = (np.abs(co[:, 0]) < ex + ew * 2.1) & (co[:, 2] > low) & (co[:, 2] < high) & (co[:, 1] < front + 0.06) & (n[:, 1] < -0.45)
    on &= co[:, 1] > front - 0.03
    edges = np.empty(len(me.edges) * 2, dtype=np.int64)
    me.edges.foreach_get('vertices', edges)
    a, b = edges.reshape(-1, 2).T
    both = on[a] & on[b]
    a, b = a[both], b[both]
    for _ in range(40):
        more = n.copy()
        np.add.at(more, a, n[b])
        np.add.at(more, b, n[a])
        more /= np.maximum(1e-9, np.linalg.norm(more, axis=1, keepdims=True))
        n[on] = more[on]
    me.attributes['soft'].data.foreach_set('vector', n.astype(np.float32).ravel())


def placed(co, no, part, how, fists, spec):
    """Puts something it carries into the hand: upright, held at its grip, its front ahead."""
    co = co - [(co[:, 0].min() + co[:, 0].max()) / 2, (co[:, 1].min() + co[:, 1].max()) / 2, (co[:, 2].min() + co[:, 2].max()) / 2]
    size = np.ptp(co[:, 2])
    co = co - [how.get('off', 0), -how.get('off_d', 0), how.get('grip', 0) * size]
    hand = fists['L'] if part in ('shield', 'bow', 'arrow') else fists['R']
    if part == 'shield':
        return co + hand + [0.02, -0.055 - np.ptp(co[:, 1]) * 0.3, 0.02], no
    if part == 'arrow':  # lies in the bow, its tip ahead
        co = np.stack([co[:, 0], -(co[:, 2] - co[:, 2].min()), co[:, 1]], 1)
        no = np.stack([no[:, 0], -no[:, 2], no[:, 1]], 1)
        return co + hand + [0, how.get('nock', 0.17), 0], no
    if part in ('sack', 'logs'):
        x, d, h = how.get('spot', (-0.17, 0.0, 0.56))
        return co + [x, -d, h], no
    if part in ('wing.R', 'wing.L'):
        x, d, h = how['spot']
        return co + [x, -d, h], no
    return co + hand, no


def string(soup, co, bone_bow, bone_string, hand):
    """The bow's string: from its two ends to the hand that draws it."""
    x = co[:, 0].mean()
    top, bottom = co[co[:, 2].argmax()], co[co[:, 2].argmin()]
    back = max(top[1], bottom[1]) + 0.004
    r = 0.0045
    rows = [((top[0], back, top[2] - 0.01), bone_bow), ((x, back, (top[2] + bottom[2]) / 2), bone_string), ((bottom[0], back, bottom[2] + 0.01), bone_bow)]
    spots, normals, bones, tri = [], [], [], []
    for p, b in rows:
        for t in range(5):
            a = 2 * math.pi * t / 5
            spots.append((p[0] + math.cos(a) * r, p[1] + math.sin(a) * r, p[2]))
            normals.append((math.cos(a), math.sin(a), 0))
            bones.append(b)
    for k in range(2):
        for t in range(5):
            a, b = k * 5 + t, k * 5 + (t + 1) % 5
            tri += [(a, a + 5, b), (b, a + 5, b + 5)]
    soup.add(spots, normals, [paint(1)] * len(spots), bones, tri)
    return np.array(rows[1][0])


def assemble(obj, spec, cutter, faces, joints):
    """From cut meshes to points with bones, in shares of the raw height, facing -Y."""
    co, no, uv, part, model, tri = corners(obj)
    names = [NAMES[i] for i in range(len(NAMES))]
    soup = Soup()
    index = lambda n: joints['order'].index(n)
    of = part[tri[:, 0]]
    for i in np.unique(of):
        name = names[i]
        t = tri[of == i]
        its, back = np.unique(t, return_inverse=True)
        p, n = co[its], no[its]
        bone = np.full(len(its), float(index(name)))
        if name in spec.get('gear', {}):
            p, n = placed(p, n, name, spec['gear'][name], joints['fists'], spec)
            if name == 'bow':
                joints['bow'] = p
        elif model[its[0]] == 100:
            p = p + [0, 0, 4]
        elif 'mount' in spec:
            p = p + joints['seat']
        if name == 'body' and 'cape' in spec:
            bone = hang(p - (joints['seat'] if 'mount' in spec else 0), spec['cape'], bone, index)
        if name == 'body' and 'apron' in spec:
            x0, x1, d0, d1, h0, h1 = spec['apron']['box']
            q = p - (joints['seat'] if 'mount' in spec else 0)
            on = (q[:, 0] > x0 - 0.004) & (q[:, 0] < x1 + 0.004) & (-q[:, 1] > d0 - 0.004) & (q[:, 2] < h1)
            bone = np.where(on, float(index('apron')), bone)
        if name == 'head' and 'plume' in spec:
            x, d, h = spec['plume']['from']
            q = p - (joints['seat'] if 'mount' in spec else 0)
            much = smooth((q[:, 2] - h) / spec['plume'].get('soft', 0.05))
            if 'behind' in spec['plume']:
                much = smooth((q[:, 1] + d) / spec['plume'].get('soft', 0.05)) * (q[:, 2] < h)
            bone = bone + much * 0.999
        soup.add(p, n, uv[its], bone, back.reshape(-1, 3))
    return soup


def caped(p, cape):
    """What of the body is its cape: everything further behind than the line `back` (height, how far behind the middle)."""
    hs, bs = np.array(sorted(cape['back'])).T
    on = (p[:, 1] > np.interp(p[:, 2], hs, bs)) & (p[:, 2] < cape['top'] + 0.02)
    return on & (np.abs(p[:, 0]) < cape['wide']) if 'wide' in cape else on


def hang(p, cape, bone, index):
    """A cape goes over from the body to its own two bones on the way down."""
    on = caped(p, cape)
    top, end = cape['top'], cape['end']
    mid = (top + end) / 2
    much = smooth((top - p[:, 2]) / (top - mid)) + smooth((mid - p[:, 2]) / (mid - end)) * 0.999
    return np.where(on, index('body') + np.clip(much, 0, 1.999), bone)


def build(name):
    spec = entry(name)
    bpy.ops.wm.open_mainfile(filepath=os.path.join(RAW, name, 'work', 'lowered.blend'))
    low = bpy.data.objects['Low']
    skin = bpy.data.images['skin']
    image = (pixels(skin), tuple(skin.size))
    found = measure(low)
    H = spec.get('height', 1.12)
    light = low.copy()
    light.data = low.data.copy()
    bpy.context.scene.collection.objects.link(light)
    fewer(light, spec.get('light', 2100))
    keep_normals_near(light, low)
    faces = eyes_of(low, spec, Cutter(spec, found), image)
    say('eyes', faces['eyes'] or 'NOT FOUND: give "eyes" in figures.json', 'skin', faces['lid'])
    if 'eyes' in spec:
        faces['eyes'] = [[-spec['eyes'][0], *spec['eyes'][1:]], spec['eyes']]
        faces['lid'] = spec.get('lid', faces['lid'] or [0.95, 0.75, 0.55])
    for obj in (low, light):
        even_face(obj, spec, faces)
    cutter, lids = cut(low, spec, found, image)
    say(f'{name}: neck {cutter.neck}, arm {cutter.arm}, hem {cutter.hem}, {lids} triangles of lids')
    cut(light, spec, found, image, False)

    # Joints, from the parts themselves.
    co, _, _, part, model, _ = corners(low)
    has = {NAMES[i]: co[part == i] for i in np.unique(part)}
    middle = lambda p: (p.min(0) + p.max(0)) / 2
    seat = np.zeros(3)
    pivots = {'root': np.zeros(3), 'body': np.array((0, middle(has['body'])[1], cutter.hem + 0.05))}
    if 'mount' in spec:
        x, d, h = spec['mount']['seat']
        seat = np.array((x, -d, h - cutter.hem))
        pivots['mount'] = np.array((0, 0, spec['mount'].get('pivot', h * 0.7)))
    neck = co[(part == NAMES.index('body'))]
    top = neck[neck[:, 2] > cutter.neck - 0.02]
    pivots['head'] = np.array((0, spec.get('neck_d', 0) * -1 or (middle(top)[1] if len(top) else 0), cutter.neck - 0.005))
    fists = {}
    for s, k in (('R', -1), ('L', 1)):
        arm, leg = has.get(f'arm.{s}'), has.get(f'leg.{s}')
        if arm is not None:
            high = arm[arm[:, 2] > arm[:, 2].max() - 0.11]
            joint = middle(high)
            joint[0] = cutter.arm[0][0] * k * 1.12
            joint[2] = spec.get('shoulder', cutter.neck - 0.055)
            pivots[f'arm.{s}'] = joint
            fists[s] = np.array((spec['fist'][0] * k, -spec['fist'][1], spec['fist'][2])) if 'fist' in spec else fist_of(arm, joint)
        if leg is not None:
            shaft = leg[(leg[:, 2] > cutter.hem - 0.03)]
            m = middle(shaft if len(shaft) else leg)
            pivots[f'leg.{s}'] = np.array((m[0], m[1], cutter.hem + spec.get('stem', 0.05)))
    for n in list(pivots):
        if 'mount' in spec and n not in ('root', 'mount'):
            pivots[n] = pivots[n] + seat
    fists = {s: v + seat for s, v in fists.items()}
    gear = [n for n in spec.get('gear', {}) if n in has]
    for n in gear:
        how = spec['gear'][n]
        if n in ('sack', 'logs', 'wing.R', 'wing.L'):
            x, d, h = how.get('spot', (-0.17, 0.0, 0.56))
            p = has[n]
            pivots[n] = np.array((x, -d, h - np.ptp(p[:, 2]) / 2))
            if n.startswith('wing'):
                pivots[n] = np.array((how.get('root', (0.02, d))[0] * (-1 if n == 'wing.R' else 1), -how.get('root', (0, d))[1], h))
        else:
            pivots[n] = fists['L' if n in ('shield', 'bow', 'arrow') else 'R']
    if 'bow' in gear:
        pivots['string'] = fists['L'].copy()
    for n, low_, high_, line in boxes(spec):
        if n not in has:
            say(f'nothing of the mount lies in the box of {n}')
            continue
        p = has[n] + [0, 0, 4]
        if n.startswith('hoof'):
            edge = p[p[:, 2] > p[:, 2].max() - 0.06]
            pivots[n] = np.array((*middle(edge)[:2], p[:, 2].max()))
        elif line:
            pivots[n] = np.array((0, (line[0][0] + line[1][0]) / 2, (line[0][1] + line[1][1]) / 2 + 4))
        else:  # a tail hangs from its front end
            pivots[n] = np.array((0, p[:, 1].min(), p[p[:, 1] < p[:, 1].min() + 0.03][:, 2].mean()))
    flaps = []
    if 'cape' in spec:
        c = spec['cape']
        mid = (c['top'] + c['end']) / 2
        at = lambda h: float(np.interp(h, *np.array(sorted(c['back'])).T))
        pivots['cape'] = np.array((0, at(c['top']), c['top'])) + seat
        pivots['hem'] = np.array((0, at(mid), mid)) + seat
        flaps += [dict(bone='cape', tip=pivots['hem'], stiff=130, damp=11, most=70, back=1), dict(bone='hem', tip=np.array((0, at(c['end']), c['end'])) + seat, stiff=110, damp=9, most=60, back=1)]
    if 'apron' in spec:
        x0, x1, d0, d1, h0, h1 = spec['apron']['box']
        front = has['body'][(np.abs(has['body'][:, 0] - (x0 + x1) / 2) < 0.05) & (np.abs(has['body'][:, 2] - h1) < 0.03)]
        pivots['apron'] = np.array(((x0 + x1) / 2, front[:, 1].min() + 0.02 if len(front) else -d1, h1)) + seat
    if 'plume' in spec:
        x, d, h = spec['plume']['from']
        pivots['plume'] = np.array((x, -d, h)) + seat
        x, d, h = spec['plume']['to']
        flaps.append(dict(bone='plume', tip=np.array((x, -d, h)) + seat, stiff=spec['plume'].get('stiff', 420), damp=9, most=38))
    crown = spec.get('crown')
    head = has['head']
    if crown is None:
        crown = head[:, 2].max() - (0.05 if 'plume' not in spec else head[:, 2].max() - spec['plume']['from'][2] + 0.01)
    # The cone goes where the head is at that height, a little to one side.
    pivots['hat'] = np.array((0.05, pivots['head'][1] - seat[1], crown)) + seat
    pivots['tache'] = np.array(faces['mouth']) + seat
    order = [n for n in NAMES if n in pivots]
    joints = dict(order=order, fists=fists, seat=seat, has=has)

    out = {}
    for which, obj in (('Full', low), ('Light', light)):
        soup = assemble(obj, spec, cutter, faces, joints)
        c = cone(0.085, 0.21, (0, 1), n=12 if which == 'Full' else 7, lean=14, at=pivots['hat'] - [0, 0, 0.012], bands=5 if which == 'Full' else 3)
        soup.add(*c[:3], order.index('hat'), c[3])
        c = moustache(pivots['tache'], spec.get('tache', 0.115), which == 'Full')
        soup.add(*c[:3], order.index('tache'), c[3])
        if 'bow' in gear:
            pivots['string'] = string(soup, joints['bow'], order.index('bow'), order.index('string'), fists['L'])
        out[which] = soup.done()

    # Into the game's room: tiles, y up, facing +Z.
    game = lambda v: np.stack([v[..., 0], v[..., 2], -v[..., 1]], -1)
    r = lambda v: [round(float(x), 4) for x in v]
    bones = []
    for n in order:
        parent = OVER.get(n)
        if n == 'body':
            parent = 'mount' if 'mount' in spec else 'root'
        bones.append(dict(name=n, parent=parent, pivot=r(game(pivots[n]) * H)))
    full = out['Full']
    where = game(full[0]) * H
    owner = np.floor(full[3] + 1e-4).astype(int)
    group = {'cape': 'body', 'hem': 'body', 'apron': 'body', 'plume': 'head', 'hat': 'head', 'tache': 'head', 'string': 'bow'}
    whole = [group.get(n, n) for n in order]
    kinds = sorted(set(whole) - {'root'}, key=order.index)
    parts = []
    for i, n in enumerate(order):
        its = np.isin(owner, [j for j, w in enumerate(whole) if w == whole[i] and order[j] not in ('hat', 'tache')])
        if n == 'root' or not its.any():
            parts.append([0, 0, 0, 0, 0])
            continue
        p = where[its]
        c = (p.min(0) + p.max(0)) / 2
        # How high its middle lies when it has come to rest: on its front or back, or (below 0) on its top or bottom if it is long.
        high, deep = np.ptp(p[:, 1]) / 2, np.ptp(p[:, 2]) / 2
        parts.append([kinds.index(whole[i]), *r(c), round(float(deep if deep <= high * 1.15 else -high), 4)])
    feet = {}
    for n in HOOF if 'mount' in spec else FOOT:
        if n in order:
            p = where[owner == order.index(n)]
            low_ = p[p[:, 1] < np.percentile(p[:, 1], 45)]
            feet[n] = [r(q) for q in low_[np.unique([np.argmax(low_ @ d) for d in directions()])]]
    tall = float(where[owner == order.index('head')][:, 1].max())
    about = dict(
        rig=dict(height=H, bones=bones, fists={s: r(game(v) * H) for s, v in fists.items()}, feet=feet,
                 flaps=[{**f, 'tip': r(game(np.asarray(f['tip'])) * H)} for f in flaps]),
        height=round(spec.get('tall', tall if 'plume' not in spec or 'behind' in spec['plume'] else (spec['plume']['from'][2] + seat[2]) * H + 0.05), 3),
        pieces=parts,
        eyes=[[round(e[0] * H, 4), round((e[1] + seat[2]) * H, 4), round(e[2] * H, 4), round(e[3] * H, 4)] for e in faces['eyes']],
        lid=faces['lid'] or [0.9, 0.7, 0.5],
    )
    data = os.path.join(BOX, 'data', 'figures')
    os.makedirs(data, exist_ok=True)
    path = os.path.join(data, f'{name}.json')
    if os.path.exists(path):  # the clips are moves.py's
        with open(path, encoding='utf-8') as f:
            about = {**json.load(f), **about}
    with open(path, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(about, f, separators=(',', ':'))
        f.write('\n')
    export(name, out, H, skin)


def directions():
    a = np.linspace(0, 2 * math.pi, 16, endpoint=False)
    return [np.array((math.cos(t) * k, -h, math.sin(t) * k)) for t in a for k, h in ((1, 0.25), (0.6, 0.8), (0.15, 1))]


def export(name, out, H, skin):
    """Writes both meshes with their texture. UV2.x says which bone moves a point, and by its fraction how much of the next one."""
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    skin.name = 'skin'
    mat = bpy.data.materials.new('toy')
    mat.use_nodes = True
    tex = mat.node_tree.nodes.new('ShaderNodeTexImage')
    tex.image = skin
    mat.node_tree.links.new(tex.outputs['Color'], mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    objs = []
    for which, (co, no, uv, bone, tri) in out.items():
        me = bpy.data.meshes.new(which)
        me.from_pydata((co * H).tolist(), [], tri.tolist())
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        p = loop_points(me)
        me.uv_layers.new(name='skin').data.foreach_set('uv', uv[p].astype(np.float32).ravel())
        two = np.stack([(bone[p] + 0.0) / 64, 1 - np.zeros(len(p))], 1)  # the file turns the second number round
        me.uv_layers.new(name='bone').data.foreach_set('uv', two.astype(np.float32).ravel())
        me.materials.append(mat)
        me.normals_split_custom_set(no[p].tolist())
        obj = bpy.data.objects.new(which, me)
        bpy.context.scene.collection.objects.link(obj)
        objs.append(obj)
    only(*objs)
    path = os.path.join(BOX, 'assets/figures', f'{name}.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_skins=False, export_animations=False, export_vertex_color='NONE', export_image_format='WEBP', export_image_quality=94)
    say('wrote', path, os.path.getsize(path) // 1024, 'KB:', ' and '.join(str(len(o[4])) for o in out.values()), 'triangles')


def keep_normals_near(light, low):
    """The light mesh takes its smoothness from the other."""
    src = points_of(low.data)
    soft = np.empty(len(src) * 3, dtype=np.float32)
    low.data.attributes['soft'].data.foreach_get('vector', soft)
    soft = soft.reshape(-1, 3)
    from mathutils.kdtree import KDTree
    tree = KDTree(len(src))
    for i, p in enumerate(src):
        tree.insert(p, i)
    tree.balance()
    out = np.array([soft[tree.find(p)[1]] for p in points_of(light.data)], dtype=np.float32)
    a = light.data.attributes.get('soft') or light.data.attributes.new('soft', 'FLOAT_VECTOR', 'POINT')
    a.data.foreach_set('vector', out.ravel())


# ---- a picture to check the cuts ----------------------------------------------------------------------


def look(name):
    spec = entry(name)
    bpy.ops.wm.open_mainfile(filepath=os.path.join(RAW, name, 'work', 'lowered.blend'))
    low = bpy.data.objects['Low']
    found = measure(low)
    c = Cutter(spec, found)
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.display.shading.light = 'STUDIO'
    scene.display.shading.color_type = 'TEXTURE'
    scene.view_settings.view_transform = 'Standard'
    scene.render.resolution_x = scene.render.resolution_y = SIDE
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam.data.type = 'ORTHO'

    def alone(on):
        """A copy of the lowered mesh with one model only."""
        o = low.copy()
        o.data = low.data.copy()
        scene.collection.objects.link(o)
        o.hide_render = False
        bm = bmesh.new()
        bm.from_mesh(o.data)
        layer = bm.faces.layers.int['model']
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if not on(f[layer])], context='FACES')
        bm.to_mesh(o.data)
        bm.free()
        return o

    def shot(turn_, middle, wide):
        far = Matrix.Rotation(math.radians(turn_), 3, 'Z') @ Vector((0, -5, 0))
        cam.location = far + Vector((0, 0, middle))
        cam.rotation_euler = (math.radians(90), 0, math.radians(turn_))
        cam.data.ortho_scale = wide
        scene.render.filepath = os.path.join(RAW, name, 'work', f'look{turn_}.png')
        bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(scene.render.filepath, check_existing=False)
        a = pixels(im).reshape(SIDE, SIDE, 4).copy()
        bpy.data.images.remove(im)
        return a

    def grid(a, unit, wide):
        """Thin lines at every tenth: the middle is brighter."""
        for k in range(-10, 21):
            y = int((k / 10 * unit / wide + (0.5 - 0.5 * unit / wide)) * SIDE)
            x = int((k / 10 * unit / wide + 0.5) * SIDE)
            if 0 <= y < SIDE and k >= 0:
                a[y, ::6, :3] = [0.2, 0.9, 1]
            if 0 <= x < SIDE:
                a[::6 if k else 3, x, :3] = [0.2, 0.9, 1]

    def line(a, p, q, unit, wide, color=(1, 0, 1)):
        for t in np.linspace(0, 1, 1500):
            x = ((p[0] + (q[0] - p[0]) * t) / wide + 0.5) * SIDE
            y = (((p[1] + (q[1] - p[1]) * t) - 0.5 * unit) / wide + 0.5) * SIDE
            x, y = int(x), int(y)
            if 1 < x < SIDE - 2 and 1 < y < SIDE - 2:
                a[y - 1:y + 2, x - 1:x + 2, :3] = color

    def frame_(a, u0, u1, h0, h1, unit, wide, color):
        for p, q in (((u0, h0), (u1, h0)), ((u1, h0), (u1, h1)), ((u1, h1), (u0, h1)), ((u0, h1), (u0, h0))):
            line(a, p, q, unit, wide, color)

    W = 1.1
    low.hide_render = True
    body = alone(lambda m: m == 0)
    front, side, back = (shot(t, 0.5, W) for t in (0, 90, 180))
    for a in (front, side, back):
        grid(a, 1, W)
    for s in (-1, 1):
        for (x0, h0), (x1, h1) in zip(c.arm, c.arm[1:]):
            line(front, (x0 * s, h0), (x1 * s, h1), 1, W)
    line(front, (-0.36, c.neck), (0.36, c.neck), 1, W)
    line(side, (-0.36, c.neck - c.nod * 0.36), (0.36, c.neck + c.nod * 0.36), 1, W)
    for a in (front, side):
        line(a, (-0.24, c.hem), (0.24, c.hem), 1, W)
    for own in c.own:  # in green what belongs to somebody else
        x0, x1, d0, d1, h0, h1 = own['box']
        frame_(front, x0, x1, h0, h1, 1, W, (0.2, 1, 0.2))
        frame_(side, -d1, -d0, h0, h1, 1, W, (0.2, 1, 0.2))
    if 'cape' in spec:  # in yellow, behind it is cape
        pts = sorted(spec['cape']['back'])
        for (h0, b0), (h1, b1) in zip(pts, pts[1:]):
            line(side, (b0, h0), (b1, h1), 1, W, (1, 1, 0))
        for h in (spec['cape']['top'], spec['cape']['end']):
            line(side, (0, h), (0.4, h), 1, W, (1, 1, 0))
    if 'plume' in spec:
        a, b = spec['plume']['from'], spec['plume']['to']
        line(front, (a[0], a[2]), (b[0], b[2]), 1, W, (1, 0.6, 0))
        line(side, (-a[1], a[2]), (-b[1], b[2]), 1, W, (1, 0.6, 0))
    sheet(np.concatenate([front, side, back], 1), f'{name}_cuts.png')
    say(f'{name}: neck {c.neck}, arm {c.arm}, hem {c.hem} (found: {found})')
    if 'mount' in spec:
        bpy.data.objects.remove(body)
        mount = alone(lambda m: m == 100)
        k = spec['mount']['size']
        co = points_of(mount.data) + [0, 0, 4]
        set_points(mount.data, co)
        W = max(np.ptp(co[:, 1]), k) * 1.1
        side, front = shot(90, 0.5 * k, W), shot(0, 0.5 * k, W)
        for a in (side, front):
            grid(a, k, W)
        for part, lo, hi, slant in boxes(spec):
            frame_(side, lo[1], hi[1], lo[2] + 4, hi[2] + 4, k, W, (0.2, 1, 0.2))
            frame_(front, lo[0], hi[0], lo[2] + 4, hi[2] + 4, k, W, (0.2, 1, 0.2))
            if slant:
                line(side, (slant[0][0], slant[0][1] + 4), (slant[1][0], slant[1][1] + 4), k, W)
        x, d, h = spec['mount']['seat']
        line(side, (-d - 0.05, h), (-d + 0.05, h), k, W, (1, 1, 0))
        sheet(np.concatenate([side, front], 1), f'{name}_mount.png')


SIDE = 1000


def sheet(a, file):
    a[..., 3] = 1
    out = os.path.join(WORK, 'shots', os.path.basename(REPO), file)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    im = bpy.data.images.new('sheet', a.shape[1], a.shape[0])
    im.pixels.foreach_set(a.astype(np.float32).ravel())
    im.filepath_raw, im.file_format = out, 'PNG'
    im.save()
    say('picture:', out)


def main():
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    if len(args) < 2 or args[0] not in ('lower', 'look', 'cut', 'all'):
        raise SystemExit(__doc__)
    for name in args[1:]:
        if args[0] in ('lower', 'all'):
            lower(name)
        if args[0] in ('look', 'all'):
            look(name)
        if args[0] in ('cut', 'all'):
            build(name)


main()
