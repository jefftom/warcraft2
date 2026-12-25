// The landscape of toy bricks: every tile is five by five studs, plates of many sizes lie on it, paths
// are a plate lower, shores go down in steps, and rocks are cliffs piled up of blocks. The mesh has the
// steps; studs, seams and colors are up to shaders/ground.gdshader, which reads them from a picture
// with one point to each stud.
using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Godot;
using Kop.Rules;

namespace Kop;

public sealed partial class Land
{
    /// <summary>One stud is so wide, and one plate so high.</summary>
    public const float STUD = 0.2f, PLATE = 0.08f;
    /// <summary>So many tiles of land lie beyond the edge of the map.</summary>
    public const int EDGE = 12;
    const int S = 5; // studs to a tile

    enum Soil : byte { Grass, Path, Sand, Bed, Wood, Rock, Thaw, Lava }

    // What the point of the picture says about a stud, besides its color (in alpha).
    const int LEFT = 1, UPPER = 2, SMOOTH = 4, CLIFF = 8, GLOW = 16, SOLID = 128;

    int sw, sh; // studs across and down, with the edge
    Soil[] soil;
    sbyte[] level; // in plates
    byte[] plates;
    Image platesImage;
    ImageTexture platesTex;
    ShaderMaterial earth;

    /// <summary>The colors of each kind of ground, by season; the common ones come first.</summary>
    static readonly string[][][] PLATES =
    [
        [
            ["#5f9a35", "#6da53a", "#548f34", "#7bad42", "#4a8636"], // grass
            ["#c9ab74", "#bd9d66", "#d3b983", "#ad8c58"],
            ["#dcc894", "#cfb881", "#e3d3a6"],
            ["#b9a878", "#9b9474", "#7f8a7c"],
            ["#3f7a35", "#4a8437", "#376c33", "#6a5b3a"],
            ["#9a9d9c", "#868a8b", "#abadaa", "#737879"],
            ["#5f9a35", "#548f34"],
            ["#c9ab74", "#bd9d66"],
        ],
        [
            ["#dfe7ee", "#e8eef3", "#d2dde8", "#e3eaf0", "#c8d6e4"],
            ["#9c8b78", "#8b7a69", "#ab9b88", "#c4ccd2"],
            ["#c9dbe6", "#b4cfdf", "#dbe6ec"],
            ["#8fb0c0", "#7a9cb0", "#66889e"],
            ["#cfdae4", "#bccad8", "#5e7f62", "#dde5ec"],
            ["#8d97a3", "#7c8793", "#a2abb5", "#6a7480"],
            ["#5b8a52", "#4c7b4a", "#6d9860"],
            ["#9c8b78", "#8b7a69"],
        ],
        [
            ["#6e5041", "#785847", "#634638", "#846450", "#533c33"],
            ["#a18468", "#8f735a", "#b0947a", "#7e644f"],
            ["#8d7443", "#7a6238", "#9c8350"],
            ["#5f5a34", "#4d4b2d", "#40422b"],
            ["#4a3a31", "#564337", "#3e312b", "#65503f"],
            ["#4b494f", "#3d3b41", "#5a575e", "#2f2e33"],
            ["#533c33", "#48342c"],
            ["#ff7a1c", "#ffa030", "#ff5510"],
        ],
    ];

    static readonly int[] LARGEST = [8, 4, 3, 4, 6, 4, 4, 1];

    /// <summary>Soft noise from 0 to 1, for patches about `size` tiles across.</summary>
    static float Drift(float x, float y, float size, int seed)
    {
        float u = x / size, v = y / size;
        int i = Mathf.FloorToInt(u), j = Mathf.FloorToInt(v);
        static float Ease(float t) => t * t * (3 - 2 * t);
        float fu = Ease(u - i), fv = Ease(v - j);
        float At(int a, int b) => Look.Hash(a * 7919 + b * 104729 + seed);
        return Blend(Blend(At(i, j), At(i + 1, j), fu), Blend(At(i, j + 1), At(i + 1, j + 1), fu), fv);
    }

    /// <summary>The kind of a tile, and beyond the edge of the map what one would expect there: hills with woods.</summary>
    T Beyond(int x, int y)
    {
        if (map.InBounds(x, y)) return map.Tiles[y * w + x];
        if (Tile(x, y) == T.Water) return T.Water;
        int off = Math.Max(Math.Max(-x, x - w + 1), Math.Max(-y, y - h + 1));
        return Drift(x, y, 5, 71) > (off < 3 ? 0.30f : 0.42f) && off < EDGE ? T.Tree : T.Grass;
    }

    float Among(T a, T b, float x, float y)
    {
        x -= 0.5f;
        y -= 0.5f;
        int x0 = Mathf.FloorToInt(x), y0 = Mathf.FloorToInt(y);
        float V(int i, int j) => Beyond(x0 + i, y0 + j) is var t && (t == a || t == b) ? 1 : 0;
        return Blend(Blend(V(0, 0), V(1, 0), x - x0), Blend(V(0, 1), V(1, 1), x - x0), y - y0);
    }

    // ---- what lies where ------------------------------------------------------------------------

    void LayPlates()
    {
        sw = (w + 2 * EDGE) * S;
        sh = (h + 2 * EDGE) * S;
        soil = new Soil[sw * sh];
        level = new sbyte[sw * sh];
        plates = new byte[sw * sh * 4];
        LayPlates(-EDGE, -EDGE, w + EDGE, h + EDGE);
        platesImage = Image.CreateFromData(sw, sh, false, Image.Format.Rgba8, plates);
        platesTex = ImageTexture.CreateFromImage(platesImage);
        earth = Look.Make("ground");
        earth.SetShaderParameter("plates", platesTex);
    }

    void UploadPlates()
    {
        platesImage.SetData(sw, sh, false, Image.Format.Rgba8, plates);
        platesTex.Update(platesImage);
    }

    /// <summary>Lays the plates anew around the tiles from (x0, y0) up to (x1, y1).</summary>
    void LayPlates(int x0, int y0, int x1, int y1)
    {
        int ax = Math.Max(0, (x0 - 6 + EDGE) * S), ay = Math.Max(0, (y0 - 6 + EDGE) * S), bx = Math.Min(sw, (x1 + 6 + EDGE) * S), by = Math.Min(sh, (y1 + 6 + EDGE) * S);
        Parallel.For(ay, by, y =>
        {
            for (int x = ax; x < bx; x++) Dig(x, y);
        });
        // Squares of sixteen studs, shifted from row to row, are cut up into plates.
        const int B = 16;
        Parallel.For(ay / B, (by - 1) / B + 1, j =>
        {
            int shift = (int)(Look.Hash(j * 77 + 5) * B);
            for (int i = (ax - shift) / B - 1; i * B + shift < bx; i++) Cut(i * B + shift, j * B, B, B);
        });
    }

    /// <summary>Which kind of ground a stud belongs to, and how high it lies.</summary>
    void Dig(int cx, int cy)
    {
        float x = (cx + 0.5f) / S - EDGE, y = (cy + 0.5f) / S - EDGE;
        int k = cy * sw + cx, two = (cy >> 1) * 6151 + (cx >> 1) * 389;
        // Edges are ragged by a stud or two.
        float rough = Look.Hash(two + 11) - 0.5f, wave = Drift(x, y, 1.7f, 3) - 0.5f;
        float s = ShoreAt(x, y);
        if (s <= 0)
        {
            soil[k] = Soil.Bed;
            level[k] = (sbyte)(s > -0.22f ? -4 : Math.Max(-14, -5 - (int)((-s - 0.22f) / 0.26f + rough * 1.2f + 0.4f)));
            return;
        }
        float off = Math.Max(Math.Max(-x, x - w), Math.Max(-y, y - h));
        // One plate down to the beach and one more to the water; not all of the way round.
        float beach = 0.16f + 0.55f * Drift(x, y, 6, 21) + rough * 0.22f;
        if (s < beach)
        {
            soil[k] = Soil.Sand;
            level[k] = (sbyte)(s < beach * 0.45f ? -2 : -1);
            return;
        }
        level[k] = 0;
        if (Among(T.Rock, T.Rock, x, y) > 0.5f + 0.10f * rough + 0.05f * wave) soil[k] = Soil.Rock;
        else if (Among(T.Tree, T.Stump, x, y) > 0.48f + 0.14f * rough + 0.20f * wave) soil[k] = Soil.Wood;
        else if (Among(T.Dirt, T.Dirt, x, y) > 0.48f + 0.14f * rough + 0.25f * wave) (soil[k], level[k]) = (Soil.Path, -1);
        else soil[k] = Soil.Grass;
        if (soil[k] == Soil.Grass && off < 0)
        {
            float n = Drift(x, y, 3.6f, 5) + 0.35f * (Drift(x, y, 1.1f, 6) - 0.5f) + 0.1f * rough;
            if (season == 1 && n > 0.80f) (soil[k], level[k]) = (Soil.Thaw, -1);
            else if (season == 2)
            {
                // Cracks with something hot in them, a stud wide.
                float a = Drift(x, y, 4.2f, 31) + 0.3f * Drift(x, y, 1.3f, 32), b = Drift(x, y, 9, 33);
                if (b > 0.56f && Math.Abs(a - 0.65f) < 0.016f + 0.03f * (b - 0.56f)) (soil[k], level[k]) = (Soil.Lava, -1);
            }
        }
        if (off > 0 && soil[k] is Soil.Grass or Soil.Wood)
        {
            // Beyond the edge it goes up and down, and is even again where others go on with it.
            float hill = Math.Min(1, off / 3) * Math.Clamp((EDGE - 1 - off) / 3, 0, 1) * Math.Clamp((s - 0.8f) / 2, 0, 1);
            level[k] = (sbyte)(hill * Math.Max(0, Drift(x, y, 7, 41) + 0.35f * Drift(x, y, 3, 42) - 0.35f) * 16);
        }
    }

    /// <summary>Cuts a piece of ground into plates that are all of one kind.</summary>
    void Cut(int x, int y, int ww, int hh)
    {
        int ax = Math.Max(0, x), ay = Math.Max(0, y), bx = Math.Min(sw, x + ww), by = Math.Min(sh, y + hh);
        if (ax >= bx || ay >= by) return;
        int k = ay * sw + ax;
        var kind = soil[k];
        bool even = true;
        for (int j = ay; j < by && even; j++) for (int i = ax; i < bx && even; i++) even = soil[j * sw + i] == kind && (kind == Soil.Rock || level[j * sw + i] == level[k]);
        int dice = x * 7919 + y * 104729 + ww * 31 + hh, most = LARGEST[(int)kind];
        if (even && ww <= most && hh <= most && (ww * hh <= 4 && Look.Hash(dice) < 0.85f || Look.Hash(dice) < 0.5f) || ww * hh == 1)
        {
            Plate(ax, ay, bx, by, kind, dice);
            return;
        }
        if (ww > hh || ww == hh && Look.Hash(dice + 1) < 0.5f)
        {
            int at = ww <= 3 ? 1 : ww / 2 & ~1;
            Cut(x, y, at, hh);
            Cut(x + at, y, ww - at, hh);
        }
        else
        {
            int at = hh <= 3 ? 1 : hh / 2 & ~1;
            Cut(x, y, ww, at);
            Cut(x, y + at, ww, hh - at);
        }
    }

    void Plate(int ax, int ay, int bx, int by, Soil kind, int dice)
    {
        float x = (ax + bx) * 0.5f / S - EDGE, y = (ay + by) * 0.5f / S - EDGE;
        float H(int n) => Look.Hash(dice * 3 + n);
        var colors = PLATES[season][(int)kind];
        // Neighbors are mostly alike: the shade changes slowly, and now and then one stands out.
        float pick = kind is Soil.Grass or Soil.Wood ? Math.Clamp((Drift(x, y, 5, 51) - 0.5f) * 1.5f + 0.38f + (H(1) - 0.5f) * 0.55f, 0, 0.999f) : H(1) * H(1) * 0.999f;
        var c = new Color(colors[(int)(pick * colors.Length)]);
        int flags = SOLID, high = 0;
        if (kind == Soil.Rock)
        {
            // Higher the further it is from open ground, no two blocks alike.
            float deep = 0;
            for (int i = 0; i < 8; i++) deep += Among(T.Rock, T.Rock, x + 0.95f * Mathf.Cos(i * Mathf.Pi / 4), y + 0.95f * Mathf.Sin(i * Mathf.Pi / 4)) / 8;
            int bricks = Math.Max(1, Mathf.RoundToInt(1.5f + deep * 3.6f + (H(2) - 0.5f) * 2.4f));
            high = bricks * 3 - (H(3) < 0.35f ? 1 : 0);
            flags |= CLIFF;
            if (season < 2 && bricks > 2 && Drift(x, y, 2.3f, 61) + H(4) * 0.2f > 0.62f) c = new Color(PLATES[season][0][(int)(H(5) * 4)]);
            else if (H(6) < 0.45f) flags |= SMOOTH;
        }
        else if (kind == Soil.Lava) flags |= GLOW;
        else if (kind is Soil.Path or Soil.Sand && H(6) < 0.22f) flags |= SMOOTH;
        float tone = 0.96f + 0.08f * H(7);
        byte r = (byte)Math.Min(255, c.R8 * tone), g = (byte)Math.Min(255, c.G8 * tone), b = (byte)Math.Min(255, c.B8 * tone);
        for (int j = ay; j < by; j++)
            for (int i = ax; i < bx; i++)
            {
                int k = j * sw + i;
                if (kind == Soil.Rock) level[k] = (sbyte)high;
                k *= 4;
                (plates[k], plates[k + 1], plates[k + 2]) = (r, g, b);
                plates[k + 3] = (byte)(flags | (i == ax ? LEFT : 0) | (j == ay ? UPPER : 0));
            }
    }

    /// <summary>How high somebody stands at a place. The steps are a little rounded, or everybody would stumble.</summary>
    float PlateHeight(float x, float y)
    {
        float V(float px, float py)
        {
            int cx = Math.Clamp((int)((px + EDGE) * S), 0, sw - 1), cy = Math.Clamp((int)((py + EDGE) * S), 0, sh - 1), k = cy * sw + cx;
            return soil[k] == Soil.Rock ? 0 : level[k];
        }
        return (V(x - 0.12f, y - 0.12f) + V(x + 0.12f, y - 0.12f) + V(x - 0.12f, y + 0.12f) + V(x + 0.12f, y + 0.12f)) * PLATE / 4;
    }

    // ---- the mesh ---------------------------------------------------------------------------------

    /// <summary>The upper sides and the steps between them, each piece as big as it can be.</summary>
    void PlateChunk(List<Node> into, int cx, int cy)
    {
        int ax = Math.Max(0, (cx + EDGE) * S), ay = Math.Max(0, (cy + EDGE) * S), bx = Math.Min(sw, (cx + CHUNK + EDGE) * S), by = Math.Min(sh, (cy + CHUNK + EDGE) * S);
        if (ax >= bx || ay >= by) return;
        List<Vector3> pos = [], nor = [];
        List<int> idx = [];
        void Side(Vector3 a, Vector3 b, Vector3 c, Vector3 d, Vector3 n)
        {
            int i = pos.Count;
            pos.AddRange([a, b, c, d]);
            nor.AddRange([n, n, n, n]);
            idx.AddRange([i, i + 1, i + 2, i, i + 2, i + 3]);
        }
        static float At(int v) => v / (float)S - EDGE;
        // A hair wider than it is, or light shines through where a corner meets a side.
        const float HAIR = 0.0006f;
        int nx = bx - ax, ny = by - ay, high = 0;
        var done = new bool[nx * ny];
        for (int y = ay; y < by; y++)
            for (int x = ax; x < bx; x++)
            {
                if (done[(y - ay) * nx + x - ax]) continue;
                int l = level[y * sw + x], x1 = x + 1, y1 = y + 1;
                bool Free(int i, int j) => !done[(j - ay) * nx + i - ax] && level[j * sw + i] == l;
                while (x1 < bx && Free(x1, y)) x1++;
                for (; y1 < by; y1++)
                {
                    bool all = true;
                    for (int i = x; i < x1 && all; i++) all = Free(i, y1);
                    if (!all) break;
                }
                for (int j = y; j < y1; j++) for (int i = x; i < x1; i++) done[(j - ay) * nx + i - ax] = true;
                high = Math.Max(high, l);
                float X0 = At(x) - HAIR, X1 = At(x1) + HAIR, Z0 = At(y) - HAIR, Z1 = At(y1) + HAIR, Y = l * PLATE;
                Side(new(X0, Y, Z0), new(X1, Y, Z0), new(X1, Y, Z1), new(X0, Y, Z1), Vector3.Up);
            }
        foreach (var (dx, dy) in new[] { (0, 1), (0, -1), (1, 0), (-1, 0) })
        {
            bool along = dx == 0; // the wall runs along x
            int outer0 = along ? ay : ax, outer1 = along ? by : bx, inner0 = along ? ax : ay, inner1 = along ? bx : by;
            for (int o = outer0; o < outer1; o++)
                for (int i = inner0; i < inner1;)
                {
                    (int up, int low) Step(int n)
                    {
                        int x = along ? n : o, y = along ? o : n, ox = x + dx, oy = y + dy;
                        int l = level[y * sw + x];
                        return (l, ox < 0 || oy < 0 || ox >= sw || oy >= sh ? l : level[oy * sw + ox]);
                    }
                    var (l, low) = Step(i);
                    int end = i + 1;
                    while (end < inner1 && Step(end) == (l, low)) end++;
                    if (low < l)
                    {
                        float a = At(i) - HAIR, b = At(end) + HAIR, line = At(o + (dx + dy > 0 ? 1 : 0)), Y = l * PLATE, L = low * PLATE - HAIR;
                        // As seen from outside: from left to right.
                        if (dx > dy) (a, b) = (b, a);
                        if (along) Side(new(a, Y, line), new(b, Y, line), new(b, L, line), new(a, L, line), new Vector3(0, 0, dy));
                        else Side(new(line, Y, a), new(line, Y, b), new(line, L, b), new(line, L, a), new Vector3(dx, 0, 0));
                    }
                    i = end;
                }
        }
        var arrays = new Godot.Collections.Array();
        arrays.Resize((int)Mesh.ArrayType.Max);
        arrays[(int)Mesh.ArrayType.Vertex] = pos.ToArray();
        arrays[(int)Mesh.ArrayType.Normal] = nor.ToArray();
        arrays[(int)Mesh.ArrayType.Index] = idx.ToArray();
        var mesh = new ArrayMesh();
        mesh.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, arrays);
        Put(into, new MeshInstance3D { Mesh = mesh, MaterialOverride = earth, CastShadow = high > 0 ? GeometryInstance3D.ShadowCastingSetting.On : GeometryInstance3D.ShadowCastingSetting.Off });
    }

    void BuildSea()
    {
        var plane = new PlaneMesh { Size = new Vector2(w + 2 * EDGE, h + 2 * EDGE) };
        Put(waters, new MeshInstance3D { Mesh = plane, Position = new Vector3(w / 2f, WATER, h / 2f), MaterialOverride = Look.Make("water"), CastShadow = GeometryInstance3D.ShadowCastingSetting.Off });
    }

    // ---- what grows on it ----------------------------------------------------------------------------

    /// <summary>The tree on a tile of wood, and what stands on some of the rocks.</summary>
    (Plant, Transform3D, Color)? Growth(int x, int y)
    {
        var kind = Beyond(x, y);
        if (kind is not (T.Tree or T.Rock) || x < -EDGE || y < -EDGE || x >= w + EDGE || y >= h + EDGE) return null;
        int id = (y + 50) * 997 + x + 50;
        float H(int k) => Look.Hash(id * 13 + k);
        float ox = x + 0.5f + (H(1) - 0.5f) * 0.3f, oy = y + 0.5f + (H(2) - 0.5f) * 0.3f, ground, size, tall;
        Plant plant;
        if (kind == T.Tree)
        {
            // Pines keep to themselves, and so do the others.
            bool pine = Drift(x, y, 4.5f, 81) + (H(5) - 0.5f) * 0.5f > 0.46f;
            var all = Scenery.Trees(season, pine);
            plant = all[(int)(H(6) * H(6) * all.Length * 0.999f)];
            float swell = 0.5f + 0.25f * Mathf.Sin(x * 0.9f + y * 0.35f) + 0.25f * Mathf.Sin(y * 0.8f - x * 0.3f);
            size = 0.92f + 0.14f * H(7);
            tall = size * (0.84f + 0.22f * swell + 0.12f * H(4));
            ground = Height(ox, oy);
        }
        else
        {
            if (H(5) > 0.10f) return null;
            var all = Scenery.OnRocks(season);
            plant = all[(int)(H(6) * all.Length * 0.999f)];
            size = tall = 0.8f + 0.3f * H(7);
            int cx = (int)((ox + EDGE) * S), cy = (int)((oy + EDGE) * S);
            ground = level[cy * sw + cx] * PLATE;
        }
        // Turned by quarters, as everything that stands on studs.
        var basis = Basis.Identity.Rotated(Vector3.Up, (int)(H(3) * 4) * Mathf.Pi / 2).Scaled(new Vector3(size, tall, size));
        return (plant, new Transform3D(basis, new Vector3(ox, ground - 0.01f, oy)), new Color(H(8), H(9), 0, 0));
    }
}
