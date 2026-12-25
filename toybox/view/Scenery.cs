// What stands and lies about in the landscape of toy bricks: trees piled up of plates, stumps, flowers,
// mushrooms, reeds, bones, a lost helmet, and the oil that floats on the water. All made in code, once.
using System;
using System.Collections.Generic;
using Godot;

namespace Kop;

/// <summary>
/// Puts bricks together to one mesh for shaders/scenery.gdshader. Each side of a brick knows where on it
/// a point is (UV) and how big it is (UV2), so that the shader can round off its edges.
/// The alpha of the color says what it is made of.
/// </summary>
public sealed class Brickwork
{
    public const float PLASTIC = 0.05f, CLEAR = 0.35f, GLOW = 0.65f, METAL = 0.95f;

    readonly List<Vector3> pos = [], nor = [];
    readonly List<Color> col = [];
    readonly List<Vector2> uv = [], uv2 = [];
    readonly List<int> idx = [];
    /// <summary>Whether studs are made: from afar nobody misses them.</summary>
    public bool Studs = true;
    public int Round = 8;

    public static Color Dye(string hex, float shade = 1, float stuff = PLASTIC)
    {
        var c = new Color(hex).SrgbToLinear();
        return new Color(c.R * shade, c.G * shade, c.B * shade, stuff);
    }

    int Point(Vector3 p, Vector3 n, Color c, Vector2 t = default, Vector2 size = default)
    {
        pos.Add(p);
        nor.Add(n);
        col.Add(c);
        uv.Add(t);
        uv2.Add(size);
        return pos.Count - 1;
    }

    /// <summary>A side that begins at `o` and goes along u and v, which with the way it faces make a right hand.</summary>
    public void Face(Vector3 o, Vector3 u, Vector3 v, Color c)
    {
        var n = u.Cross(v).Normalized();
        var size = new Vector2(u.Length(), v.Length());
        int i = Point(o, n, c, default, size);
        Point(o + u, n, c, new Vector2(size.X, 0), size);
        Point(o + u + v, n, c, size, size);
        Point(o + v, n, c, new Vector2(0, size.Y), size);
        idx.AddRange([i, i + 2, i + 1, i, i + 3, i + 2]);
    }

    /// <summary>A box standing on the middle of its lower side.</summary>
    public void Box(Transform3D at, float sx, float sy, float sz, Color c, bool under = false)
    {
        Vector3 x = at.Basis.X * sx, y = at.Basis.Y * sy, z = at.Basis.Z * sz, o = at.Origin - x / 2 - z / 2;
        Face(o + z, x, y, c);
        Face(o + x, -x, y, c);
        Face(o + x + z, -z, y, c);
        Face(o, z, y, c);
        Face(o + y + z, x, -z, c);
        if (under) Face(o, x, z, c);
    }

    public void Box(float x, float y, float z, float sx, float sy, float sz, Color c, float turn = 0) => Box(new Transform3D(new Basis(Vector3.Up, turn), new Vector3(x, y, z)), sx, sy, sz, c);

    /// <summary>A round piece: rings around an axis, each with a height and a radius; closed at the top.</summary>
    public void Lathe(Transform3D at, (float y, float r)[] line, Color c, int sides = 0, bool lid = true)
    {
        if (sides == 0) sides = Round;
        for (int i = 0; i + 1 < line.Length; i++)
        {
            var (y0, r0) = line[i];
            var (y1, r1) = line[i + 1];
            int first = pos.Count;
            float slant = (r0 - r1) / Math.Max(0.0001f, Mathf.Sqrt((y1 - y0) * (y1 - y0) + (r1 - r0) * (r1 - r0)));
            float flat = Mathf.Sqrt(Math.Max(0, 1 - slant * slant));
            for (int k = 0; k <= sides; k++)
            {
                float a = k * Mathf.Tau / sides;
                var o = new Vector3(Mathf.Cos(a), 0, Mathf.Sin(a));
                var n = (at.Basis * (o * flat + Vector3.Up * slant)).Normalized();
                Point(at * (o * r0 + Vector3.Up * y0), n, c);
                Point(at * (o * r1 + Vector3.Up * y1), n, c);
            }
            for (int k = 0; k < sides; k++)
            {
                int a = first + k * 2;
                idx.AddRange([a, a + 2, a + 3, a, a + 3, a + 1]);
            }
        }
        if (!lid) return;
        var (top, r) = line[^1];
        var up = at.Basis.Y.Normalized();
        int mid = Point(at * new Vector3(0, top, 0), up, c), ring = pos.Count;
        for (int k = 0; k <= sides; k++) Point(at * new Vector3(Mathf.Cos(k * Mathf.Tau / sides) * r, top, Mathf.Sin(k * Mathf.Tau / sides) * r), up, c);
        for (int k = 0; k < sides; k++) idx.AddRange([mid, ring + k, ring + k + 1]);
    }

    static Transform3D On(float x, float y, float z) => new(Basis.Identity, new Vector3(x, y, z));

    public void Tube(float x, float y, float z, float r, float tall, Color c, int sides = 0) => Lathe(On(x, y, z), [(0, r), (tall, r)], c, sides);
    public void Cone(float x, float y, float z, float r0, float r1, float tall, Color c, int sides = 0) => Lathe(On(x, y, z), [(0, r0), (tall, r1)], c, sides);

    /// <summary>A bar from one place to another.</summary>
    public void Bar(Vector3 a, Vector3 b, float r0, float r1, Color c, int sides = 6)
    {
        var d = (b - a).Normalized();
        var x = d.Cross(Math.Abs(d.Y) > 0.9f ? Vector3.Right : Vector3.Up).Normalized();
        Lathe(new Transform3D(new Basis(x, d, x.Cross(d)), a), [(0, r0), ((b - a).Length(), r1)], c, sides);
    }

    public void Stud(float x, float y, float z, Color c)
    {
        if (Studs) Lathe(On(x, y - 0.002f, z), [(0, 0.06f), (0.042f, 0.06f)], c, 6);
    }

    /// <summary>
    /// A heap of bricks one stud wide and `tall` high: `at` says for a place in it what color is there, if any.
    /// Only the sides that can be seen are made.
    /// </summary>
    public void Heap(Vector3 foot, int wide, int layers, float tall, Func<int, int, int, Color?> at, Func<int, int, int, bool> stud = null)
    {
        const float P = Land.STUD;
        int n = wide * 2 + 1;
        var cells = new Color?[n + 2, layers + 1, n + 2];
        for (int y = 0; y < layers; y++) for (int z = -wide; z <= wide; z++) for (int x = -wide; x <= wide; x++) cells[x + wide + 1, y, z + wide + 1] = at(x, y, z);
        for (int y = 0; y < layers; y++)
            for (int z = 1; z <= n; z++)
                for (int x = 1; x <= n; x++)
                {
                    if (cells[x, y, z] is not { } c) continue;
                    var o = foot + new Vector3((x - 1 - wide - 0.5f) * P, y * tall, (z - 1 - wide - 0.5f) * P);
                    Vector3 X = Vector3.Right * P, Y = Vector3.Up * tall, Z = Vector3.Back * P;
                    if (cells[x, y, z + 1] == null) Face(o + Z, X, Y, c);
                    if (cells[x, y, z - 1] == null) Face(o + X, -X, Y, c);
                    if (cells[x + 1, y, z] == null) Face(o + X + Z, -Z, Y, c);
                    if (cells[x - 1, y, z] == null) Face(o, Z, Y, c);
                    if (cells[x, y + 1, z] != null) continue;
                    Face(o + Y + Z, X, -Z, c);
                    if (stud == null || stud(x, y, z)) Stud(o.X + P / 2, o.Y + tall, o.Z + P / 2, c);
                }
    }

    public ArrayMesh Build(Material material)
    {
        var arrays = new Godot.Collections.Array();
        arrays.Resize((int)Mesh.ArrayType.Max);
        arrays[(int)Mesh.ArrayType.Vertex] = pos.ToArray();
        arrays[(int)Mesh.ArrayType.Normal] = nor.ToArray();
        arrays[(int)Mesh.ArrayType.Color] = col.ToArray();
        arrays[(int)Mesh.ArrayType.TexUV] = uv.ToArray();
        arrays[(int)Mesh.ArrayType.TexUV2] = uv2.ToArray();
        arrays[(int)Mesh.ArrayType.Index] = idx.ToArray();
        var mesh = new ArrayMesh();
        mesh.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, arrays);
        mesh.SurfaceSetMaterial(0, material);
        return mesh;
    }
}

public static class Scenery
{
    static ShaderMaterial paint;
    static ShaderMaterial Plastic => paint ??= Look.Make("scenery");

    static Color Dye(string hex, float shade = 1) => Brickwork.Dye(hex, shade);

    public static string[] Bits(int season, bool tree) => season switch
    {
        1 => tree ? ["#2c5d42", "#e6edf3", "#6b4630"] : ["#8d97a3", "#7c8793", "#e6edf3"],
        2 => tree ? ["#5d4334", "#75543e", "#3d2f29"] : ["#4b494f", "#3d3b41", "#5a575e"],
        _ => tree ? ["#2f7a38", "#46953c", "#6b4630"] : ["#9a9d9c", "#868a8b", "#737879"],
    };

    // ---- trees -----------------------------------------------------------------------------------

    static readonly Dictionary<(int, bool), Land.Plant[]> trees = [];

    /// <summary>The trees of a season: pines, or the others; the common ones come first.</summary>
    public static Land.Plant[] Trees(int season, bool pine)
    {
        if (trees.TryGetValue((season, pine), out var all)) return all;
        var made = new List<Land.Plant>();
        void Add(Action<Brickwork> make)
        {
            Brickwork near = new(), far = new() { Studs = false, Round = 5 };
            make(near);
            make(far);
            var mesh = near.Build(Plastic);
            made.Add(new Land.Plant(mesh, far.Build(Plastic), mesh.GetAabb().End.Y));
        }
        if (season == 2)
        {
            if (pine) for (int k = 0; k < 4; k++) Add(b => Dead(b, k));
            else
            {
                for (int k = 0; k < 2; k++) Add(b => Dead(b, k + 5));
                Add(b => Leafy(b, 9, 2, ["#8a3f22", "#a3512a", "#6e3420"], "#4a362c", null));
                Add(Toadstool);
            }
        }
        else if (pine)
        {
            string[] greens = season == 1 ? ["#24563c", "#2d6345", "#1f4a36"] : ["#2a7a3a", "#37893f", "#226a35"], light = season == 1 ? ["#2d6345", "#356e4c", "#24563c"] : ["#35803a", "#418d3e", "#2c7238"];
            for (int k = 0; k < 5; k++) Add(b => Pine(b, k, 4 + (k + 1) % 2, k == 2 ? light : greens, season == 1 ? "#e6edf3" : null));
        }
        else
        {
            string snow = season == 1 ? "#e6edf3" : null;
            string[] a = season == 1 ? ["#4d7a58", "#5a8862", "#426c4e"] : ["#46963a", "#57a540", "#398235"], c = season == 1 ? ["#66876a", "#557a5d"] : ["#6fae3c", "#82bb45", "#5e9c38"];
            Add(b => Leafy(b, 1, 0, a, "#6b4630", snow));
            Add(b => Leafy(b, 2, 1, a, "#74503a", snow));
            Add(b => Leafy(b, 3, 0, c, "#6b4630", snow));
            Add(b => Leafy(b, 4, 2, a, "#6b4630", snow));
            Add(b => Leafy(b, 5, 1, c, "#74503a", snow));
            // One in many has turned already.
            Add(b => Leafy(b, 6, 0, season == 1 ? ["#9db8c8", "#b4cad6"] : ["#e08a22", "#eda32c", "#cf7420"], "#5d3f2c", snow));
        }
        return trees[(season, pine)] = [.. made];
    }

    static void Trunk(Brickwork b, float r, float tall, string bark)
    {
        // Round bricks, one upon the other.
        int n = Mathf.CeilToInt(tall / 0.24f);
        for (int i = 0; i < n; i++) b.Lathe(new Transform3D(Basis.Identity, new Vector3(0, i * 0.24f, 0)), [(0, r * 0.90f), (0.02f, r), (0.22f, r), (0.24f, r * 0.90f)], Dye(bark, i % 2 == 0 ? 1 : 0.82f), 0, false);
        for (int i = 0; i < 4; i++) b.Box(Mathf.Cos(i * 1.57f + 0.4f) * r, 0, Mathf.Sin(i * 1.57f + 0.4f) * r, 0.13f, 0.08f, 0.13f, Dye(bark, 0.7f), i);
    }

    static void Pine(Brickwork b, int seed, int tiers, string[] greens, string snow)
    {
        float F(int x, int y, int z) => Look.Hash(seed * 4001 + x * 131 + y * 1709 + z * 7);
        Trunk(b, 0.11f, 0.45f, "#6b4630");
        const float TALL = 0.16f;
        int layers = tiers * 3 + 1;
        float Reach(int y) => y == layers - 1 ? 0.4f : Mathf.Lerp(3.05f, 1.0f, y / 3 / (tiers - 1f)) - y % 3 * 0.72f;
        b.Heap(new Vector3(0, 0.36f, 0), 3, layers, TALL, (x, y, z) =>
        {
            float d = Mathf.Sqrt(x * x + z * z), r = Reach(y);
            if (d + (F(x, y, z) - 0.5f) * 0.9f > r) return null;
            // Snow lies on what nothing hangs over.
            bool open = y == layers - 1 || d > Reach(y + 1) + 0.1f;
            if (snow != null && open && F(x, y, z + 50) < 0.72f) return Dye(snow, 0.96f + 0.06f * F(x, y, z + 90));
            return Dye(greens[(int)(F(x, y / 2, z + 20) * greens.Length)], Mathf.Lerp(0.55f, 1.08f, Mathf.Clamp(d / Math.Max(0.6f, r), 0, 1)));
        }, (x, y, z) => F(x, y, z + 70) < 0.8f);
        b.Cone(0, 0.36f + layers * TALL, 0, 0.09f, 0.03f, 0.2f, Dye(snow ?? greens[1]));
    }

    /// <summary>A crown of leaves: 0 round, 1 in two storeys, 2 flat and wide.</summary>
    static void Leafy(Brickwork b, int seed, int shape, string[] greens, string bark, string snow)
    {
        float F(int x, int y, int z) => Look.Hash(seed * 5003 + x * 137 + y * 1721 + z * 11);
        (float x, float y, float z, float r, float t)[] lumps = shape switch
        {
            1 => [(-0.9f, 2.0f, 0.4f, 2.2f, 1.7f), (0.7f, 4.6f, -0.5f, 2.4f, 1.9f)],
            2 => [(0, 5.2f, 0, 3.6f, 1.5f), (-1.6f, 2.4f, 0.9f, 1.7f, 1.2f), (1.7f, 3.4f, -0.8f, 1.6f, 1.1f)],
            _ => [(0, 3.4f, 0, 2.9f, 3.1f), (1.2f, 1.9f, 1.1f, 1.9f, 1.6f)],
        };
        float foot = shape == 2 ? 0.72f : 0.60f;
        Trunk(b, 0.12f, foot + 0.5f, bark);
        if (shape != 0) foreach (var l in lumps) b.Bar(new Vector3(0, foot * 0.9f, 0), new Vector3(l.x * 0.17f, foot + l.y * 0.16f, l.z * 0.17f), 0.07f, 0.05f, Dye(bark, 0.85f), 5);
        const int LAYERS = 9;
        bool In(int x, int y, int z)
        {
            foreach (var l in lumps)
            {
                float dx = (x - l.x) / l.r, dy = (y - l.y) / l.t, dz = (z - l.z) / l.r;
                if (Mathf.Sqrt(dx * dx + dy * dy + dz * dz) + (F(x, y, z) - 0.5f) * 0.34f < 1) return true;
            }
            return false;
        }
        b.Heap(new Vector3(0, foot, 0), 4, LAYERS, 0.16f, (x, y, z) =>
        {
            if (!In(x, y, z)) return null;
            if (snow != null && !In(x, y + 1, z) && F(x, y, z + 50) < 0.75f) return Dye(snow, 0.96f + 0.06f * F(x, y, z + 90));
            return Dye(greens[(int)(F(x, y, z + 20) * greens.Length)], Mathf.Lerp(0.66f, 1.08f, Mathf.Clamp(y / 6f, 0, 1)));
        }, (x, y, z) => F(x, y, z + 70) < 0.8f);
    }

    /// <summary>A bare tree: round bricks that don't quite line up, and bars for boughs.</summary>
    static void Dead(Brickwork b, int seed)
    {
        float F(int k) => Look.Hash(seed * 911 + k);
        string[] bark = seed % 2 == 0 ? ["#4a362c", "#5d4334"] : ["#3a3033", "#4d4043"];
        var at = Vector3.Zero;
        int n = 5 + seed % 3;
        for (int i = 0; i < n; i++)
        {
            float r = 0.15f - i * 0.012f;
            b.Lathe(new Transform3D(Basis.Identity, at), [(0, r * 0.9f), (0.02f, r), (0.22f, r * 0.96f), (0.24f, r * 0.86f)], Dye(bark[i % 2]), 0, true);
            if (i > 1)
                for (int k = 0; k < (i == n - 1 ? 3 : 1 + i % 2); k++)
                {
                    float a = F(i * 7 + k) * Mathf.Tau, l = 0.34f + 0.26f * F(i * 7 + k + 3);
                    var way = new Vector3(Mathf.Cos(a), 0.55f + 0.5f * F(i * 7 + k + 5), Mathf.Sin(a)).Normalized();
                    Vector3 from = at + Vector3.Up * 0.14f, to = from + way * l, end = to + (way + Vector3.Up * 0.9f).Normalized() * l * 0.6f;
                    b.Bar(from, to, 0.055f, 0.045f, Dye(bark[1]), 5);
                    b.Bar(to, end, 0.045f, 0.018f, Dye(bark[0], 1.1f), 5);
                }
            at += new Vector3((F(i + 60) - 0.5f) * 0.09f, 0.24f, (F(i + 70) - 0.5f) * 0.09f);
        }
        for (int i = 0; i < 3; i++) b.Bar(new Vector3(0, 0.06f, 0), new Vector3(Mathf.Cos(i * 2.1f + seed) * 0.3f, 0.01f, Mathf.Sin(i * 2.1f + seed) * 0.3f), 0.07f, 0.03f, Dye(bark[0]), 5);
    }

    static void Toadstool(Brickwork b)
    {
        for (int i = 0; i < 4; i++) b.Tube(0, i * 0.24f, 0, 0.15f - 0.01f * i, 0.236f, Dye(i % 2 == 0 ? "#cdb78c" : "#bda678"));
        b.Lathe(new Transform3D(Basis.Identity, new Vector3(0, 0.90f, 0)), [(0, 0.3f), (0.06f, 0.56f), (0.14f, 0.58f), (0.30f, 0.42f), (0.42f, 0.16f)], Dye("#4f6f6a"), 12);
        for (int i = 0; i < 6; i++) b.Stud(Mathf.Cos(i * 1.05f) * 0.44f, 1.16f, Mathf.Sin(i * 1.05f) * 0.44f, Dye("#dccb9c"));
        b.Stud(0, 1.32f, 0, Dye("#dccb9c"));
    }

    /// <summary>What is left of a felled tree, and two loose bricks beside it.</summary>
    public static ArrayMesh Stump(int season)
    {
        var b = new Brickwork();
        string bark = season == 2 ? "#4a362c" : "#6b4630", wood = "#c79a5e";
        b.Lathe(new Transform3D(Basis.Identity, Vector3.Zero), [(0, 0.17f), (0.02f, 0.18f), (0.17f, 0.17f)], Dye(bark), 10);
        b.Tube(0, 0.17f, 0, 0.15f, 0.012f, Dye(wood), 10);
        b.Tube(0, 0.182f, 0, 0.06f, 0.035f, Dye(wood, 0.8f), 8);
        for (int i = 0; i < 4; i++) b.Box(Mathf.Cos(i * 1.6f) * 0.17f, 0, Mathf.Sin(i * 1.6f) * 0.17f, 0.13f, 0.08f, 0.13f, Dye(bark, 0.75f), i);
        var bits = Bits(season, true);
        b.Box(0.34f, 0, 0.12f, 0.2f, 0.08f, 0.2f, Dye(bits[1]), 0.5f);
        b.Stud(0.34f, 0.08f, 0.12f, Dye(bits[1]));
        b.Box(-0.22f, 0, 0.32f, 0.2f, 0.08f, 0.38f, Dye(bits[0]), 1.1f);
        return b.Build(Plastic);
    }

    // ---- on the rocks ---------------------------------------------------------------------------------

    static readonly Land.Plant[][] onRocks = new Land.Plant[3][];

    public static Land.Plant[] OnRocks(int season)
    {
        if (onRocks[season] != null) return onRocks[season];
        var made = new List<Land.Plant>();
        void Add(Action<Brickwork> make)
        {
            var b = new Brickwork();
            make(b);
            made.Add(new Land.Plant(b.Build(Plastic)));
        }
        if (season == 1)
        {
            // Blocks of ice.
            Add(b => Crystals(b, Brickwork.Dye("#9fdcf2", 1, Brickwork.CLEAR), 0));
            Add(b => Crystals(b, Brickwork.Dye("#c4ecf8", 1, Brickwork.CLEAR), 5));
        }
        else if (season == 2) Add(b => Crystals(b, Brickwork.Dye("#ff7a1c", 1, Brickwork.GLOW), 3));
        Add(b => Bush(b, 3, season));
        if (season != 2) Add(b => Pine(b, 7, 3, season == 1 ? ["#24563c", "#2d6345"] : ["#226b35", "#2c7a3a"], season == 1 ? "#e6edf3" : null));
        return onRocks[season] = [.. made];
    }

    static void Crystals(Brickwork b, Color c, int seed)
    {
        for (int i = 0; i < 5; i++)
        {
            float a = i * 1.3f + seed, d = i == 0 ? 0 : 0.2f, tall = i == 0 ? 0.62f : 0.22f + 0.24f * Look.Hash(seed * 9 + i);
            var lean = new Basis(new Vector3(Mathf.Sin(a), 0, -Mathf.Cos(a)), i == 0 ? 0.05f : -0.32f);
            b.Lathe(new Transform3D(lean, new Vector3(Mathf.Cos(a) * d, 0, Mathf.Sin(a) * d)), [(0, 0.09f), (tall, 0.10f), (tall + 0.13f, 0.01f)], c, 6);
        }
    }

    static void Bush(Brickwork b, int seed, int season)
    {
        string[] greens = season == 1 ? ["#4d7a58", "#e6edf3"] : season == 2 ? ["#5d4334", "#6f5a35"] : ["#46963a", "#57a540", "#398235"];
        float F(int x, int y, int z) => Look.Hash(seed * 607 + x * 17 + y * 171 + z * 5);
        b.Heap(Vector3.Zero, 2, 3, 0.16f, (x, y, z) => Mathf.Sqrt(x * x + z * z) + F(x, y, z) * 0.9f > 2.3f - y * 0.75f ? null : Dye(greens[(int)(F(x, y, z + 9) * greens.Length)], 0.75f + 0.15f * y));
    }

    // ---- what lies about ---------------------------------------------------------------------------------

    static readonly (ArrayMesh, float, bool, bool)[][] litter = new (ArrayMesh, float, bool, bool)[3][];

    /// <summary>
    /// What lies about: a mesh, its share, whether it is too flat for a shadow, and whether it sits on the
    /// studs. The first are the reeds, which only grow by the water.
    /// </summary>
    public static (ArrayMesh mesh, float share, bool flat, bool snap)[] Litter(int season)
    {
        if (litter[season] != null) return litter[season];
        var all = new List<(ArrayMesh, float, bool, bool)>();
        void Add(float share, bool flat, bool snap, Action<Brickwork> make)
        {
            var b = new Brickwork();
            make(b);
            all.Add((b.Build(Plastic), share, flat, snap));
        }
        static float H(int i) => Look.Hash(i * 7 + 31);
        bool snow = season == 1, wastes = season == 2;
        string grass = snow ? "#7fa186" : wastes ? "#8a7a42" : "#5fae3a", stone = wastes ? "#4b494f" : snow ? "#8d97a3" : "#9a9d9c", dark = wastes ? "#3d3b41" : "#7c8182";
        // Reeds.
        Add(0, false, false, b =>
        {
            for (int i = 0; i < 6; i++)
            {
                float x = (H(i) - 0.5f) * 0.34f, z = (H(i + 9) - 0.5f) * 0.34f, tall = 0.4f + 0.35f * H(i + 20);
                b.Bar(new Vector3(x, 0, z), new Vector3(x * 1.35f, tall, z * 1.35f), 0.020f, 0.014f, Dye(grass, 0.85f), 4);
                if (i % 2 == 0) b.Bar(new Vector3(x * 1.35f, tall, z * 1.35f), new Vector3(x * 1.45f, tall + 0.14f, z * 1.45f), 0.034f, 0.030f, Dye("#6b4630"), 6);
            }
        });
        // Tufts of grass: a round plate with blades stuck in.
        Add(0.34f, true, false, b =>
        {
            for (int i = 0; i < 7; i++)
            {
                float a = i * 0.9f, d = 0.09f + 0.10f * H(i + 40);
                b.Bar(new Vector3(Mathf.Cos(a) * 0.04f, 0, Mathf.Sin(a) * 0.04f), new Vector3(Mathf.Cos(a) * d, 0.16f + 0.13f * H(i + 50), Mathf.Sin(a) * d), 0.026f, 0.008f, Dye(grass, 0.8f + 0.4f * H(i + 60)), 4);
            }
        });
        // Flowers, each a stud on a stem.
        string[] blooms = snow ? ["#dfeefa", "#a9cfe6"] : wastes ? ["#d98a2a", "#a0713a"] : ["#ffd23a", "#f6f3ea", "#f08ab0", "#8fb4ee"];
        for (int k = 0; k < 2; k++)
            Add(wastes ? 0.03f : 0.09f, true, false, b =>
            {
                for (int i = 0; i < 4; i++)
                {
                    float x = (H(i + k * 10 + 70) - 0.5f) * 0.42f, z = (H(i + k * 10 + 80) - 0.5f) * 0.42f, tall = 0.12f + 0.12f * H(i + 90);
                    b.Bar(new Vector3(x, 0, z), new Vector3(x, tall, z), 0.014f, 0.014f, Dye(grass, 0.8f), 4);
                    var c = Dye(blooms[(k * 2 + i % 2) % blooms.Length]);
                    for (int p = 0; p < 4; p++) b.Tube(x + Mathf.Cos(p * 1.57f) * 0.038f, tall, z + Mathf.Sin(p * 1.57f) * 0.038f, 0.034f, 0.022f, c, 6);
                    b.Tube(x, tall + 0.01f, z, 0.026f, 0.030f, Dye(k == 0 ? "#e59a1e" : "#ffd23a"), 6);
                }
            });
        // Stones: slopes and plates.
        Add(0.06f, false, true, b =>
        {
            b.Box(0, 0, 0, 0.4f, 0.08f, 0.4f, Dye(stone));
            b.Box(-0.1f, 0.08f, -0.1f, 0.2f, 0.16f, 0.2f, Dye(dark));
            b.Stud(-0.1f, 0.24f, -0.1f, Dye(dark));
            b.Stud(0.1f, 0.08f, 0.1f, Dye(stone));
            b.Stud(0.1f, 0.08f, -0.1f, Dye(stone));
            b.Stud(-0.1f, 0.08f, 0.1f, Dye(stone));
        });
        Add(0.06f, false, true, b =>
        {
            b.Box(0, 0, 0, 0.2f, 0.16f, 0.4f, Dye(dark));
            b.Box(0.2f, 0, 0.1f, 0.2f, 0.08f, 0.2f, Dye(stone));
            b.Stud(0.2f, 0.08f, 0.1f, Dye(stone));
            b.Stud(0, 0.16f, 0.1f, Dye(dark));
            b.Stud(0, 0.16f, -0.1f, Dye(dark));
        });
        // One plate more on the ground.
        string turf = snow ? "#e3eaf0" : wastes ? "#785847" : "#6da53a";
        Add(0.12f, true, true, b =>
        {
            b.Box(0, 0, 0, 0.8f, 0.08f, 0.4f, Dye(turf));
            for (int i = 0; i < 8; i++) b.Stud(i % 4 * 0.2f - 0.3f, 0.08f, i / 4 * 0.2f - 0.1f, Dye(turf));
        });
        // A bush.
        Add(0.08f, false, true, b => Bush(b, 11, season));
        // Mushrooms.
        if (!snow)
            Add(0.05f, false, false, b =>
            {
                foreach (var (x, z, s) in new[] { (0f, 0f, 1f), (0.17f, 0.07f, 0.7f), (-0.06f, 0.18f, 0.55f) })
                {
                    b.Tube(x, 0, z, 0.035f * s, 0.12f * s, Dye("#eadfc4"), 6);
                    b.Lathe(new Transform3D(Basis.Identity, new Vector3(x, 0.11f * s, z)), [(0, 0.05f * s), (0.02f * s, 0.11f * s), (0.06f * s, 0.10f * s), (0.11f * s, 0.04f * s)], Dye(wastes ? "#5d7f78" : "#d9812b"), 8);
                }
            });
        // Bones, and a skull that nobody has come back for.
        Add(wastes ? 0.10f : 0.02f, false, false, b =>
        {
            var c = Dye("#e6dcc0");
            void Bone(float x, float z, float turn)
            {
                Vector3 d = new Vector3(Mathf.Cos(turn), 0, Mathf.Sin(turn)) * 0.13f, m = new(x, 0.03f, z);
                b.Bar(m - d, m + d, 0.022f, 0.022f, c, 6);
                foreach (var e in new[] { m - d, m + d }) for (int s = -1; s <= 1; s += 2) b.Tube(e.X - d.Z * 0.2f * s, 0.005f, e.Z + d.X * 0.2f * s, 0.030f, 0.05f, c, 6);
            }
            Bone(0.14f, 0.12f, 0.5f);
            Bone(0.10f, -0.13f, 2.0f);
            b.Lathe(new Transform3D(new Basis(Vector3.Right, 0.25f), new Vector3(-0.12f, 0, 0)), [(0, 0.07f), (0.05f, 0.095f), (0.12f, 0.10f), (0.17f, 0.075f), (0.19f, 0.03f)], c, 10);
            foreach (float s in new[] { -0.038f, 0.038f }) b.Bar(new Vector3(-0.12f + s, 0.10f, 0.09f), new Vector3(-0.12f + s, 0.10f, 0.122f), 0.022f, 0.022f, Dye("#2a2420"), 6);
        });
        // A lost helmet, and a sword stuck in the ground.
        Add(0.015f, false, false, b =>
        {
            var iron = Brickwork.Dye("#b9c0c6", 1, Brickwork.METAL);
            b.Lathe(new Transform3D(new Basis(Vector3.Right, 0.5f), new Vector3(0, 0.02f, 0)), [(0, 0.125f), (0.09f, 0.13f), (0.16f, 0.10f), (0.21f, 0.04f)], iron, 12);
            b.Box(new Transform3D(new Basis(Vector3.Right, 0.5f), new Vector3(0, 0.04f, 0.12f)), 0.035f, 0.13f, 0.03f, iron, true);
        });
        // A single stud somebody has dropped.
        Add(0.06f, true, false, b =>
        {
            var c = Dye(wastes ? "#a0713a" : snow ? "#a9cfe6" : "#e9c23a");
            b.Tube(0, 0, 0, 0.095f, 0.075f, c, 12);
            b.Stud(0, 0.075f, 0, c);
        });
        return litter[season] = [.. all];
    }

    // ---- oil ------------------------------------------------------------------------------------------------

    static ArrayMesh oil;

    /// <summary>Oil on the water, three tiles wide: round plates of dark clear plastic, thick in the middle.</summary>
    public static ArrayMesh Oil()
    {
        if (oil != null) return oil;
        var b = new Brickwork();
        string[] tones = ["#0d0c12", "#17131f", "#100f16", "#241a33"];
        for (int j = -7; j <= 7; j++)
            for (int i = -7; i <= 7; i++)
            {
                int k = (j + 20) * 61 + i + 20;
                float d = Mathf.Sqrt(i * i + j * j) + (Look.Hash(k) - 0.5f) * 2.6f + 1.1f * Mathf.Sin(Mathf.Atan2(j, i) * 3 + 1);
                if (d > 6.4f) continue;
                var c = Brickwork.Dye(tones[(int)(Look.Hash(k + 500) * 4)], 1, Look.Hash(k + 900));
                b.Lathe(new Transform3D(Basis.Identity, new Vector3(i * 0.2f, -0.03f, j * 0.2f)), [(0, 0.094f), (0.045f, 0.094f), (0.055f, 0.086f)], c, 10);
                b.Lathe(new Transform3D(Basis.Identity, new Vector3(i * 0.2f, 0.025f, j * 0.2f)), [(0, 0.06f), (0.036f, 0.06f), (0.042f, 0.054f)], c, 8);
            }
        return oil = b.Build(Look.Make("slick"));
    }
}
