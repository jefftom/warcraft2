// The ground, the water, and all that grows and lies about on it.
using System;
using System.Collections.Generic;
using Godot;
using Kop.Rules;

namespace Kop;

public sealed partial class Land : Node3D
{
    public const float WATER = -0.2f;
    const int R = 4;        // texels of the ground map to a tile
    const int RIM = 10;     // tiles of forest beyond the edge of the map
    const int CHUNK = 16, PATCH = 8;

    readonly GameMap map;
    readonly int w, h;
    float[] shore; // distance to the water's edge in tiles, negative in the water; R to a tile
    byte[] control;
    ImageTexture controlTex, builtTex;
    Image controlImage, builtImage;

    // What stands on a tile, for taking it away again.
    readonly Dictionary<int, List<(MultiMesh mm, int i)>> standing = [];
    readonly List<MultiMeshInstance3D> grass = [];
    ArrayMesh[] trees, crowns;
    ArrayMesh stump;
    readonly List<Falling> falling = [];

    sealed class Falling
    {
        public Node3D Node;
        public float T;
        public Vector3 Axis;
    }

    public Land(GameMap map)
    {
        this.map = map;
        w = map.W;
        h = map.H;
        Name = "Land";
    }

    public override void _Ready()
    {
        FindShore();
        PaintControl();
        BuildGround();
        BuildWater();
        MakeTrees();
        Plant();
        Sow();
    }

    T Tile(int x, int y) => map.Get(Math.Clamp(x, 0, w - 1), Math.Clamp(y, 0, h - 1));

    // ---- fields --------------------------------------------------------------------------

    static float Blend(float a, float b, float t) => a + (b - a) * t;

    /// <summary>How much of a kind of tile there is around a point, from 0 to 1.</summary>
    float Share(Func<T, bool> what, float x, float y)
    {
        x -= 0.5f;
        y -= 0.5f;
        int x0 = Mathf.FloorToInt(x), y0 = Mathf.FloorToInt(y);
        float fx = x - x0, fy = y - y0;
        float V(int i, int j) => what(Tile(x0 + i, y0 + j)) ? 1 : 0;
        return Blend(Blend(V(0, 0), V(1, 0), fx), Blend(V(0, 1), V(1, 1), fx), fy);
    }

    /// <summary>How watery it is around a point, with the corners of the tiles rounded off.</summary>
    float Round(float x, float y)
    {
        float sum = 0;
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) sum += Share(t => t == T.Water, x + i * 0.4f, y + j * 0.4f) * (i == 0 && j == 0 ? 4 : i == 0 || j == 0 ? 2 : 1);
        return sum / 16 + 0.06f;
    }

    void FindShore()
    {
        int W = w * R, H = h * R;
        var wet = new bool[W * H];
        bool any = false;
        for (int y = 0; y < H; y++)
            for (int x = 0; x < W; x++)
            {
                float px = (x + 0.5f) / R, py = (y + 0.5f) / R;
                // The shore winds about rather than follow the tiles.
                float wx = 0.22f * Mathf.Sin(py * 2.3f + px * 0.7f) + 0.13f * Mathf.Sin(py * 5.1f + 1.3f), wy = 0.22f * Mathf.Sin(px * 2.1f - py * 0.6f + 2) + 0.13f * Mathf.Sin(px * 4.7f + 0.4f);
                float s = Round(px + wx, py + wy);
                any |= wet[y * W + x] = s > 0.5f;
            }
        shore = new float[W * H];
        const float FAR = 4 * R;
        float[] Distance(bool to)
        {
            var d = new float[W * H];
            for (int i = 0; i < d.Length; i++) d[i] = wet[i] == to ? 0 : FAR;
            if (!any) return d;
            for (int pass = 0; pass < 2; pass++)
            {
                int s = pass == 0 ? 1 : -1;
                for (int yy = 0; yy < H; yy++)
                    for (int xx = 0; xx < W; xx++)
                    {
                        int x = pass == 0 ? xx : W - 1 - xx, y = pass == 0 ? yy : H - 1 - yy;
                        int i = y * W + x;
                        void From(int dx, int dy, float c)
                        {
                            int nx = x + dx, ny = y + dy;
                            if (nx >= 0 && ny >= 0 && nx < W && ny < H) d[i] = Math.Min(d[i], d[ny * W + nx] + c);
                        }
                        From(-s, 0, 1);
                        From(0, -s, 1);
                        From(-s, -s, 1.414f);
                        From(s, -s, 1.414f);
                    }
            }
            return d;
        }
        var toWater = Distance(true);
        var toLand = Distance(false);
        for (int i = 0; i < shore.Length; i++) shore[i] = (wet[i] ? 0.5f - toLand[i] : toWater[i] - 0.5f) / R;
    }

    float ShoreAt(float x, float y)
    {
        float fx = Math.Clamp(x * R - 0.5f, 0, w * R - 1.001f), fy = Math.Clamp(y * R - 0.5f, 0, h * R - 1.001f);
        int x0 = (int)fx, y0 = (int)fy, W = w * R;
        fx -= x0;
        fy -= y0;
        int i = y0 * W + x0;
        return Blend(Blend(shore[i], shore[i + 1], fx), Blend(shore[i + W], shore[i + W + 1], fx), fy);
    }

    /// <summary>The height of the ground at a place in tiles.</summary>
    public float Height(float x, float y)
    {
        float roll = 0.09f * Mathf.Sin(x * 0.21f + 1.3f) * Mathf.Cos(y * 0.17f - 0.4f) + 0.06f * Mathf.Sin((x + y) * 0.11f + 2.1f);
        float s = ShoreAt(x, y);
        if (s > 1.1f) return roll;
        if (s < 0) return WATER + Math.Max(s * 0.75f, -1.1f);
        float t = s / 1.1f;
        t = t * t * (3 - 2 * t);
        return Blend(WATER, roll, t);
    }

    void PaintControl()
    {
        int W = w * R, H = h * R;
        control = new byte[W * H * 4];
        for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) PaintTexel(x, y);
        controlImage = Image.CreateFromData(W, H, false, Image.Format.Rgba8, control);
        controlTex = ImageTexture.CreateFromImage(controlImage);
        builtImage ??= Image.CreateEmpty(w * 2, h * 2, false, Image.Format.R8);
        builtTex = ImageTexture.CreateFromImage(builtImage);
        RenderingServer.GlobalShaderParameterSet("map_size", new Vector2(w, h));
        RenderingServer.GlobalShaderParameterSet("ground_map", controlTex);
        RenderingServer.GlobalShaderParameterSet("built_map", builtTex);
    }

    void PaintTexel(int x, int y)
    {
        int i = (y * w * R + x) * 4;
        float px = (x + 0.5f) / R, py = (y + 0.5f) / R;
        byte B(float v) => (byte)Math.Clamp(v * 255, 0, 255);
        control[i] = B(Share(t => t is T.Tree or T.Stump, px, py));
        control[i + 1] = B(Share(t => t == T.Dirt, px, py));
        control[i + 2] = B(Share(t => t == T.Rock, px, py));
        control[i + 3] = B(0.5f + shore[y * w * R + x] / 8);
    }

    /// <summary>Where a building stands, nothing grows.</summary>
    public void SetBuilt(IEnumerable<Building> buildings)
    {
        builtImage.Fill(Colors.Black);
        foreach (var b in buildings) if (!b.Dead) builtImage.FillRect(new Rect2I(b.X * 2, b.Y * 2, b.Size * 2, b.Size * 2), Colors.White);
        builtTex.Update(builtImage);
    }

    // ---- ground and water ------------------------------------------------------------------

    void BuildGround()
    {
        var material = Look.Make("ground");
        for (int cy = -RIM; cy < h + RIM; cy += CHUNK)
            for (int cx = -RIM; cx < w + RIM; cx += CHUNK)
            {
                // Finer where there is a shore.
                bool wet = false;
                for (int y = Math.Max(0, cy - 2); y < Math.Min(h, cy + CHUNK + 2); y++) for (int x = Math.Max(0, cx - 2); x < Math.Min(w, cx + CHUNK + 2); x++) wet |= map.Tiles[y * w + x] == T.Water;
                int SUB = wet ? 6 : 2;
                int nx = Math.Min(CHUNK, w + RIM - cx) * SUB, ny = Math.Min(CHUNK, h + RIM - cy) * SUB;
                var pos = new Vector3[(nx + 1) * (ny + 1)];
                var nor = new Vector3[pos.Length];
                for (int j = 0; j <= ny; j++)
                    for (int i = 0; i <= nx; i++)
                    {
                        float x = cx + i / (float)SUB, z = cy + j / (float)SUB;
                        pos[j * (nx + 1) + i] = new Vector3(x, Height(x, z), z);
                        float E = wet ? 0.17f : 0.3f;
                        nor[j * (nx + 1) + i] = new Vector3(Height(x - E, z) - Height(x + E, z), 2 * E, Height(x, z - E) - Height(x, z + E)).Normalized();
                    }
                var idx = new int[nx * ny * 6];
                int k = 0;
                for (int j = 0; j < ny; j++)
                    for (int i = 0; i < nx; i++)
                    {
                        int a = j * (nx + 1) + i;
                        idx[k++] = a; idx[k++] = a + 1; idx[k++] = a + nx + 1;
                        idx[k++] = a + 1; idx[k++] = a + nx + 2; idx[k++] = a + nx + 1;
                    }
                var arrays = new Godot.Collections.Array();
                arrays.Resize((int)Mesh.ArrayType.Max);
                arrays[(int)Mesh.ArrayType.Vertex] = pos;
                arrays[(int)Mesh.ArrayType.Normal] = nor;
                arrays[(int)Mesh.ArrayType.Index] = idx;
                var mesh = new ArrayMesh();
                mesh.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, arrays);
                var node = new MeshInstance3D { Mesh = mesh, MaterialOverride = material, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off };
                ground.Add(node);
                AddChild(node);
            }
    }

    readonly List<Node> ground = [];

    void BuildWater()
    {
        if (Array.IndexOf(map.Tiles, T.Water) < 0) return;
        var plane = new PlaneMesh { Size = new Vector2(w, h) };
        var sea = new MeshInstance3D { Mesh = plane, Position = new Vector3(w / 2f, WATER, h / 2f), MaterialOverride = Look.Make("water"), CastShadow = GeometryInstance3D.ShadowCastingSetting.Off };
        ground.Add(sea);
        AddChild(sea);
    }

    // ---- trees -------------------------------------------------------------------------------

    static readonly string[] BARK = ["#6a5038", "#5f4a36", "#5a4030"];

    void MakeTrees()
    {
        trees = new ArrayMesh[6];
        var broad = Look.Make("leaves");
        var fir = Look.Make("leaves");
        fir.SetShaderParameter("fir", 1.0f);
        for (int k = 0; k < 6; k++) trees[k] = k < 3 ? BroadTree(k, broad) : FirTree(k, fir);
        var s = new Sculptor();
        s.Tube([new(0, -0.1f, 0), new(0, 0.06f, 0), new(0.01f, 0.2f, 0)], [0.2f, 0.14f, 0.125f], 10, Sculptor.Paint(Kind.Wood, "#5f4a36"), false);
        s.Tube([new(0.01f, 0.19f, 0), new(0.01f, 0.202f, 0)], [0.125f, 0.12f], 10, Sculptor.Paint(Kind.Plaster, "#c79a62"));
        for (int i = 0; i < 4; i++)
        {
            float a = i * 1.7f + 0.4f;
            s.Tube([new(Mathf.Cos(a) * 0.09f, 0.06f, Mathf.Sin(a) * 0.09f), new(Mathf.Cos(a) * 0.27f, -0.04f, Mathf.Sin(a) * 0.27f)], [0.06f, 0.02f], 5, Sculptor.Paint(Kind.Wood, "#54402e"));
        }
        stump = s.Build(Look.Solid);
    }

    static Rect2 Twig(int k) => new((k % 2) * 0.5f + 0.004f, (k / 2) * 0.5f + 0.004f, 0.492f, 0.492f);

    static ArrayMesh BroadTree(int k, Material leaves)
    {
        var rng = new Random(400 + k);
        float F() => (float)rng.NextDouble();
        var bark = new Sculptor();
        var paint = Sculptor.Paint(Kind.Wood, BARK[k % 3]);
        float lean = (F() - 0.5f) * 0.18f;
        var fork = new Vector3(lean, 0.78f + 0.16f * F(), lean * 0.5f);
        bark.Tube([new(0, -0.1f, 0), new(0, 0.12f, 0), new(lean * 0.4f, 0.45f, 0), fork], [0.17f, 0.105f, 0.085f, 0.07f], 8, paint, false);
        for (int i = 0; i < 4; i++)
        {
            float a = i * 2.2f + F();
            bark.Tube([new(Mathf.Cos(a) * 0.08f, 0.05f, Mathf.Sin(a) * 0.08f), new(Mathf.Cos(a) * 0.26f, -0.05f, Mathf.Sin(a) * 0.26f)], [0.05f, 0.02f], 5, paint, false);
        }
        // A handful of rounded clumps, each on a bough.
        var clumps = new List<(Vector3 c, float r)> { (fork + new Vector3(0, 0.62f, 0), 0.52f) };
        int n = 5 + k;
        for (int i = 0; i < n; i++)
        {
            float a = i * Mathf.Tau / n + F() * 0.7f;
            var c = fork + new Vector3(Mathf.Cos(a) * (0.40f + 0.13f * F()), 0.16f + 0.42f * F(), Mathf.Sin(a) * (0.40f + 0.13f * F()));
            clumps.Add((c, 0.32f + 0.10f * F()));
            bark.Tube([fork - new Vector3(0, 0.05f, 0), fork.Lerp(c, 0.5f) + new Vector3(0, 0.04f, 0), c], [0.05f, 0.035f, 0.015f], 5, paint, false);
        }
        var crown = new Sculptor();
        var mid = fork + new Vector3(0, 0.4f, 0);
        foreach (var (c, r) in clumps)
        {
            int cards = (int)(150 * r * r) + 9;
            for (int i = 0; i < cards; i++)
            {
                // Evenly over a ball.
                float y = 1 - 2 * (i + 0.5f) / cards, a = i * 2.39996f + F() * 0.5f;
                float q = Mathf.Sqrt(1 - y * y);
                var d = new Vector3(q * Mathf.Cos(a), y, q * Mathf.Sin(a));
                if (d.Y < -0.6f) continue;
                var at = c + d * r * (0.78f + 0.26f * F());
                var outward = ((at - mid) * new Vector3(1, 1.15f, 1)).Normalized();
                var face = (d + new Vector3(F() - 0.5f, F() - 0.2f, F() - 0.5f) * 0.9f).Normalized();
                float size = 0.20f + 0.09f * F();
                float deep = Mathf.Clamp((at - mid).Length() * 1.25f + outward.Y * 0.34f + 0.02f, 0.12f, 1);
                Card(crown, at, face, outward.Lerp(d, 0.45f).Normalized(), F() * Mathf.Tau, size, size, Twig(rng.Next(2)), deep);
            }
        }
        return crown.Build(leaves, bark.Build(Look.Solid));
    }

    static void Card(Sculptor s, Vector3 at, Vector3 face, Vector3 normal, float turn, float w, float l, Rect2 twig, float deep)
    {
        var x = face.Cross(Math.Abs(face.Y) > 0.9f ? Vector3.Right : Vector3.Up).Normalized();
        var y = face.Cross(x);
        var u = (x * Mathf.Cos(turn) + y * Mathf.Sin(turn)) * w;
        var v = (y * Mathf.Cos(turn) - x * Mathf.Sin(turn)) * l;
        s.Quad(at - u - v, at + u - v, at + u + v, at - u + v, normal, new Color(deep, 0, 0), twig);
    }

    static ArrayMesh FirTree(int k, Material leaves)
    {
        var rng = new Random(500 + k);
        float F() => (float)rng.NextDouble();
        float height = 2.15f + 0.35f * F();
        var bark = new Sculptor();
        bark.Tube([new(0, -0.1f, 0), new(0, 0.1f, 0), new(0, height * 0.55f, 0), new(0, height * 0.95f, 0)], [0.15f, 0.085f, 0.05f, 0.012f], 7, Sculptor.Paint(Kind.Wood, "#54402f"), false);
        var crown = new Sculptor();
        int layers = 11;
        for (int i = 0; i < layers; i++)
        {
            float t = i / (float)(layers - 1);
            float y = 0.34f + (height - 0.42f) * t;
            float reach = Mathf.Lerp(0.66f, 0.13f, Mathf.Pow(t, 0.85f)) * (0.9f + 0.2f * F());
            int boughs = (int)Mathf.Lerp(9, 5, t);
            for (int b = 0; b < boughs; b++)
            {
                float a = b * Mathf.Tau / boughs + i * 0.9f + F() * 0.35f;
                var o = new Vector3(Mathf.Cos(a), 0, Mathf.Sin(a));
                float len = reach * (0.85f + 0.3f * F());
                float droop = Mathf.Lerp(0.42f, -0.35f, t) + (F() - 0.5f) * 0.2f;
                var dir = (o + Vector3.Down * droop).Normalized();
                var side = Vector3.Up.Cross(o).Normalized();
                var from = new Vector3(0, y, 0) - dir * len * 0.04f;
                var tip = from + dir * len;
                float wide = len * 0.52f;
                var n = (o * 0.75f + Vector3.Up * 0.8f).Normalized();
                var r = Twig(2 + rng.Next(2));
                // Each bough is folded along its stem, like a roof.
                float sag = len * 0.16f;
                float inner = 0.22f + 0.25f * t, outer = 0.92f + 0.08f * t;
                int v = crown.Vertex(from, n, new Color(inner, 0, 0), new Vector2(r.Position.X + r.Size.X / 2, r.End.Y));
                crown.Vertex(tip, n, new Color(outer, 0, 0), new Vector2(r.Position.X + r.Size.X / 2, r.Position.Y));
                foreach (int s in new[] { -1, 1 })
                {
                    var sn = (n + side * s * 0.35f).Normalized();
                    float u = s < 0 ? r.Position.X : r.End.X;
                    int e = crown.Vertex(from + side * s * wide + Vector3.Down * sag, sn, new Color(inner + 0.1f, 0, 0), new Vector2(u, r.End.Y));
                    crown.Vertex(tip + side * s * wide + Vector3.Down * sag, sn, new Color(outer, 0, 0), new Vector2(u, r.Position.Y));
                    if (s < 0)
                    {
                        crown.Triangle(v, e, v + 1);
                        crown.Triangle(v + 1, e, e + 1);
                    }
                    else
                    {
                        crown.Triangle(v, v + 1, e);
                        crown.Triangle(v + 1, e + 1, e);
                    }
                }
            }
        }
        return crown.Build(leaves, bark.Build(Look.Solid));
    }

    // ---- putting things on the map ----------------------------------------------------------------

    sealed class Bed
    {
        public readonly List<(Transform3D t, float seed, int tile)> List = [];
    }

    void Plant()
    {
        var rocks = new ArrayMesh[4];
        for (int k = 0; k < 4; k++)
        {
            var s = new Sculptor();
            var paint = Sculptor.Paint(Kind.Rock, k % 2 == 0 ? "#a39a8b" : "#938c82");
            s.Lump(new(0, 0.05f, 0), new Vector3(0.52f, 0.5f + 0.12f * k, 0.46f), 60 + k, 0.42f, paint, 9, 13);
            s.Lump(new(0.34f, 0, 0.22f), new Vector3(0.24f, 0.24f, 0.22f), 70 + k, 0.4f, paint, 6, 9);
            s.Lump(new(-0.33f, 0, 0.27f), new Vector3(0.17f, 0.15f, 0.19f), 80 + k, 0.4f, paint, 6, 9);
            rocks[k] = s.Build(Look.Solid);
        }
        var pebbles = new Sculptor();
        for (int i = 0; i < 5; i++) pebbles.Lump(new(Look.Hash(i + 5) - 0.5f, -0.01f, Look.Hash(i + 15) - 0.5f), Vector3.One * (0.035f + 0.05f * Look.Hash(i + 25)), 90 + i, 0.35f, Sculptor.Paint(Kind.Rock, "#a59c8c"), 4, 7);
        var pebble = pebbles.Build(Look.Solid);

        for (int cy = -RIM; cy < h + RIM; cy += CHUNK)
            for (int cx = -RIM; cx < w + RIM; cx += CHUNK)
            {
                var beds = new Dictionary<(ArrayMesh, bool), Bed>();
                void Put(ArrayMesh mesh, bool shadow, Transform3D t, float seed, int tile)
                {
                    if (!beds.TryGetValue((mesh, shadow), out var bed)) beds[(mesh, shadow)] = bed = new Bed();
                    bed.List.Add((t, seed, tile));
                }
                for (int y = cy; y < Math.Min(cy + CHUNK, h + RIM); y++)
                    for (int x = cx; x < Math.Min(cx + CHUNK, w + RIM); x++)
                    {
                        bool inside = map.InBounds(x, y);
                        int tile = inside ? y * w + x : -1;
                        int id = (y + 50) * 997 + x + 50;
                        float H(int k) => Look.Hash(id * 13 + k);
                        var kind = inside ? map.Tiles[tile] : Tile(x, y) == T.Water ? T.Water : T.Tree;
                        Transform3D At(float px, float py, float size, float sink = 0)
                        {
                            var basis = Basis.Identity.Rotated(Vector3.Up, H(3) * Mathf.Tau).Scaled(new Vector3(size, size * (0.92f + 0.2f * H(4)), size));
                            return new Transform3D(basis, new Vector3(px, Height(px, py) - sink, py));
                        }
                        float ox = x + 0.5f + (H(1) - 0.5f) * 0.42f, oy = y + 0.5f + (H(2) - 0.5f) * 0.42f;
                        if (kind == T.Tree)
                        {
                            // Firs and broad-leaved trees keep to themselves, with a few strays.
                            float grove = Mathf.Sin(x * 0.23f + 2) + Mathf.Sin(y * 0.19f + 0.7f) + Mathf.Sin((x - y) * 0.13f) + (H(5) - 0.5f) * 1.6f;
                            int k = (int)(H(6) * 3) + (grove > (map.Season == "winter" ? -1.1f : map.Season == "wastes" ? 1.3f : 0.35f) ? 3 : 0); // mostly firs in the snow
                            Put(trees[k], true, At(ox, oy, (k < 3 ? 0.70f : 0.76f) + 0.26f * H(7)), H(8), tile);
                        }
                        else if (kind == T.Rock) Put(rocks[(int)(H(6) * 4)], true, At(ox, oy, 0.86f + 0.5f * H(7), 0.05f), H(8), tile);
                        else if (kind == T.Dirt && H(9) < 0.4f || kind == T.Grass && H(9) < 0.035f) Put(pebble, false, At(ox, oy, 0.6f + 0.7f * H(7)), H(8), -2);
                    }
                foreach (var ((mesh, shadow), bed) in beds)
                {
                    // The old renderer takes a missing color for black.
                    bool plain = Main.Renderer == "Compatibility";
                    var mm = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseCustomData = true, UseColors = plain, Mesh = mesh };
                    mm.InstanceCount = bed.List.Count;
                    for (int i = 0; i < bed.List.Count; i++)
                    {
                        mm.SetInstanceTransform(i, bed.List[i].t);
                        mm.SetInstanceCustomData(i, new Color(bed.List[i].seed, 0, 0, 0));
                        if (plain) mm.SetInstanceColor(i, Colors.White);
                        int tile = bed.List[i].tile;
                        if (tile < 0) continue;
                        if (!standing.TryGetValue(tile, out var list)) standing[tile] = list = [];
                        list.Add((mm, i));
                    }
                    AddChild(new MultiMeshInstance3D { Multimesh = mm, CastShadow = shadow ? GeometryInstance3D.ShadowCastingSetting.On : GeometryInstance3D.ShadowCastingSetting.Off });
                }
            }
    }

    static ArrayMesh Tuft(int blades, int seed)
    {
        var rng = new Random(seed);
        float F() => (float)rng.NextDouble();
        var pos = new List<Vector3>();
        var uv = new List<Vector2>();
        var idx = new List<int>();
        for (int b = 0; b < blades; b++)
        {
            float a = F() * Mathf.Tau, q = 0.11f * Mathf.Sqrt(F());
            var root = new Vector3(Mathf.Cos(a) * q, 0, Mathf.Sin(a) * q);
            float turn = F() * Mathf.Tau, tall = 0.11f + 0.12f * F(), wide = 0.010f + 0.006f * F();
            var side = new Vector3(Mathf.Cos(turn), 0, Mathf.Sin(turn)) * wide;
            var lean = new Vector3(Mathf.Cos(a), 0, Mathf.Sin(a)) * tall * (0.15f + 0.5f * F());
            int i = pos.Count;
            var mid = root + lean * 0.35f + Vector3.Up * tall * 0.6f;
            pos.AddRange([root - side, root + side, mid - side * 0.75f, mid + side * 0.75f, root + lean + Vector3.Up * tall]);
            uv.AddRange([new(0, 0), new(1, 0), new(0, 0.6f), new(1, 0.6f), new(0.5f, 1)]);
            idx.AddRange([i, i + 2, i + 1, i + 1, i + 2, i + 3, i + 2, i + 4, i + 3]);
        }
        var arrays = new Godot.Collections.Array();
        arrays.Resize((int)Mesh.ArrayType.Max);
        arrays[(int)Mesh.ArrayType.Vertex] = pos.ToArray();
        var up = new Vector3[pos.Count];
        Array.Fill(up, Vector3.Up);
        arrays[(int)Mesh.ArrayType.Normal] = up;
        arrays[(int)Mesh.ArrayType.TexUV] = uv.ToArray();
        arrays[(int)Mesh.ArrayType.Index] = idx.ToArray();
        var mesh = new ArrayMesh();
        mesh.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, arrays);
        return mesh;
    }

    /// <summary>Grass on every open tile, as dense as the settings say.</summary>
    public void Sow()
    {
        foreach (var g in grass) g.QueueFree();
        grass.Clear();
        int dense = Settings.GrassPerTile;
        if (dense == 0) return;
        var tuft = Tuft(Settings.Quality >= 2 ? 7 : 5, 3);
        var material = Look.Make("grass");
        var list = new List<(Transform3D, Color)>();
        for (int cy = 0; cy < h; cy += PATCH)
            for (int cx = 0; cx < w; cx += PATCH)
            {
                list.Clear();
                for (int y = cy; y < Math.Min(cy + PATCH, h); y++)
                    for (int x = cx; x < Math.Min(cx + PATCH, w); x++)
                        for (int k = 0; k < dense; k++)
                        {
                            int id = (y * w + x) * 64 + k;
                            float px = x + Look.Hash(id * 5), py = y + Look.Hash(id * 5 + 1);
                            int ci = ((int)(py * R) * w * R + (int)(px * R)) * 4;
                            float rag = (Look.Hash(id * 5 + 2) - 0.5f) * 0.5f;
                            if (control[ci] / 255f + rag > 0.55f || control[ci + 1] / 255f + rag * 0.8f > 0.38f || control[ci + 2] / 255f + rag > 0.6f || shore[ci / 4] < 0.42f + rag * 0.5f) continue;
                            float size = 0.55f + 0.75f * Look.Hash(id * 5 + 3);
                            var basis = Basis.Identity.Rotated(Vector3.Up, Look.Hash(id * 5 + 4) * Mathf.Tau).Scaled(Vector3.One * size);
                            list.Add((new Transform3D(basis, new Vector3(px, Height(px, py), py)), new Color(Look.Hash(id * 5 + 6), Look.Hash(id * 5 + 7), 0, 0)));
                        }
                if (list.Count == 0) continue;
                var mm = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseCustomData = true, Mesh = tuft };
                mm.InstanceCount = list.Count;
                for (int i = 0; i < list.Count; i++)
                {
                    mm.SetInstanceTransform(i, list[i].Item1);
                    mm.SetInstanceCustomData(i, list[i].Item2);
                }
                var node = new MultiMeshInstance3D { Multimesh = mm, MaterialOverride = material, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off };
                grass.Add(node);
                AddChild(node);
            }
    }

    // ---- what changes ----------------------------------------------------------------------------------

    /// <summary>Takes in the tiles that the rules have changed: felled trees topple and leave a stump.</summary>
    public void Update(double delta, Puffs puffs)
    {
        if (map.Dirty.Count > 0)
        {
            foreach (int tile in map.Dirty) Fell(tile);
            Drown();
            map.Dirty.Clear();
        }
        for (int i = falling.Count - 1; i >= 0; i--)
        {
            var f = falling[i];
            f.T += (float)delta;
            float t = Math.Min(1, f.T / 1.15f);
            float angle = 1.5f * t * t * t + (t >= 1 ? 0.03f * Mathf.Sin((f.T - 1.15f) * 18) * Mathf.Exp(-(f.T - 1.15f) * 6) : 0);
            f.Node.Basis = new Basis(f.Axis, angle) * (Basis)f.Node.GetMeta("rest");
            if (f.T is > 1.13f and < 1.2f && !f.Node.HasMeta("down"))
            {
                f.Node.SetMeta("down", true);
                var way = f.Axis.Cross(Vector3.Up) * -1;
                for (int k = 0; k < 10; k++) puffs?.Dust(f.Node.Position + way * (0.4f + 0.15f * k) + Vector3.Up * 0.1f, 0.35f);
            }
            if (f.T > 3.2f) f.Node.Position += Vector3.Down * (float)delta * 0.5f;
            if (f.T < 4.4f) continue;
            f.Node.QueueFree();
            falling.RemoveAt(i);
        }
    }

    /// <summary>Takes in all changes at once, without anything toppling: for looking in later on a battle.</summary>
    public void Settle()
    {
        foreach (int tile in map.Dirty) Fell(tile, false);
        Drown();
        map.Dirty.Clear();
        controlImage.SetData(w * R, h * R, false, Image.Format.Rgba8, control);
        controlTex.Update(controlImage);
    }

    /// <summary>Where the sea has come in, the shore and the ground are made anew.</summary>
    void Drown()
    {
        bool any = false;
        foreach (int tile in map.Dirty) any |= map.Tiles[tile] == T.Water;
        if (!any) return;
        FindShore();
        PaintControl();
        foreach (var g in ground) g.QueueFree();
        ground.Clear();
        BuildGround();
        BuildWater();
        Sow();
    }

    void Fell(int tile, bool topple = true)
    {
        if (!standing.Remove(tile, out var list)) return;
        int x = tile % w, y = tile / w;
        // Only a tree falls over and leaves a stump: a rock is blown to bits.
        bool tree = map.Tiles[tile] == T.Stump;
        topple &= tree;
        foreach (var (mm, i) in list)
        {
            var t = mm.GetInstanceTransform(i);
            var mesh = (ArrayMesh)mm.Mesh;
            float a = Look.Hash(tile) * Mathf.Tau;
            if (topple)
            {
                var node = new MeshInstance3D { Mesh = mesh, Transform = t };
                node.SetMeta("rest", t.Basis);
                AddChild(node);
                falling.Add(new Falling { Node = node, Axis = new Vector3(Mathf.Cos(a), 0, Mathf.Sin(a)) });
            }
            mm.SetInstanceTransform(i, new Transform3D(Basis.Identity.Scaled(Vector3.One * 0.0001f), t.Origin + Vector3.Down * 3));
            if (tree) AddChild(new MeshInstance3D { Mesh = stump, Position = t.Origin, Rotation = new Vector3(0, a, 0), Scale = Vector3.One * (0.85f + 0.3f * Look.Hash(tile + 9)) });
        }
        for (int py = (y - 1) * R; py < (y + 2) * R; py++) for (int px = (x - 1) * R; px < (x + 2) * R; px++) if (px >= 0 && py >= 0 && px < w * R && py < h * R) PaintTexel(px, py);
    }
}
