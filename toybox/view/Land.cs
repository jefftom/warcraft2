// The floor of the bedroom that everything stands on: foam mats, floorboards, felt, the paddling
// pool, and the woods and rocks on it. What stands there is made in Stock.cs.
using System;
using System.Collections.Generic;
using Godot;
using Kop.Rules;

namespace Kop;

public sealed partial class Land : Node3D
{
    /// <summary>The water in the pool, and the bare floorboards: the mats' upper side is at 0.</summary>
    public const float WATER = -0.2f, FLOOR = -0.1f;
    /// <summary>So many tiles of bare floor lie around the map.</summary>
    public const int RIM = 44;
    const int R = 4;        // texels of the ground map to a tile
    const int MAT = 6;      // tiles to a mat of one color
    const int CHUNK = 16;

    readonly GameMap map;
    readonly int w, h, season;
    float[] shore; // distance to the water's edge in tiles, negative in the water; R to a tile
    byte[] control, tiles;
    ImageTexture controlTex, builtTex, tileTex;
    Image controlImage, builtImage, tileImage;
    ShaderMaterial floor;

    // What stands on a tile, for taking it away again.
    readonly Dictionary<int, List<(MultiMesh mm, int i)>> standing = [];
    readonly List<MultiMeshInstance3D> litter = [];
    readonly Dictionary<int, (MultiMesh mm, int n)> stubs = []; // by chunk
    ArrayMesh stub;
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
        season = map.Season == "winter" ? 1 : map.Season == "wastes" ? 2 : 0;
        Name = "Land";
    }

    public override void _Ready()
    {
        FindShore();
        PaintControl();
        floor = Look.Make("bedroom");
        floor.SetShaderParameter("tiles", tileTex);
        LayRugs();
        BuildGround();
        BuildPool();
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
        // Beyond the edge of the map there is floor: the pool ends there.
        for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) toLand[y * W + x] = Math.Min(toLand[y * W + x], 1 + Math.Min(Math.Min(x, W - 1 - x), Math.Min(y, H - 1 - y)));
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

    /// <summary>Whether a mat lies on a tile, or whether the floorboards are bare there.</summary>
    bool Matted(int x, int y)
    {
        if (!map.InBounds(x, y)) return false;
        var t = map.Tiles[y * w + x];
        if (t == T.Dirt) return false;
        // At the edge of the map some pieces are missing.
        return t != T.Grass || x > 0 && y > 0 && x < w - 1 && y < h - 1 || Look.Hash(y * 311 + x * 7 + 5) > 0.3f;
    }

    /// <summary>The height of the ground at a place in tiles.</summary>
    public float Height(float x, float y)
    {
        if (x <= 0 || y <= 0 || x >= w || y >= h) return FLOOR;
        float s = ShoreAt(x, y);
        if (s < 0.1f) return Bed(s);
        x -= 0.5f;
        y -= 0.5f;
        int x0 = Mathf.FloorToInt(x), y0 = Mathf.FloorToInt(y);
        float M(int i, int j) => Matted(x0 + i, y0 + j) ? 1 : 0;
        float on = Blend(Blend(M(0, 0), M(1, 0), x - x0), Blend(M(0, 1), M(1, 1), x - x0), y - y0);
        return FLOOR * (1 - Mathf.SmoothStep(0.3f, 0.7f, on));
    }

    /// <summary>The bottom of the pool: steep at the wall, then even.</summary>
    static float Bed(float s) => s >= 0.1f ? FLOOR : s > -0.4f ? Mathf.Lerp(-0.62f, FLOOR, (s + 0.4f) / 0.5f) : Math.Max(-1.15f, -0.62f + (s + 0.4f) * 0.4f);

    void PaintControl()
    {
        int W = w * R, H = h * R;
        control = new byte[W * H * 4];
        for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) PaintTexel(x, y);
        controlImage = Image.CreateFromData(W, H, false, Image.Format.Rgba8, control);
        controlTex = ImageTexture.CreateFromImage(controlImage);
        tiles = new byte[w * h * 4];
        for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) PaintTile(x, y);
        tileImage = Image.CreateFromData(w, h, false, Image.Format.Rgba8, tiles);
        if (tileTex == null) tileTex = ImageTexture.CreateFromImage(tileImage);
        else tileTex.Update(tileImage);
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

    /// <summary>For the shader: whether there is a mat, its color, what is cut into it and in which color.</summary>
    void PaintTile(int x, int y)
    {
        int i = (y * w + x) * 4, mx = x / MAT, my = y / MAT, k = my * 97 + mx;
        // No two mats side by side have the same color.
        int color = (mx + my * 2 + (Look.Hash(my * 13 + 3) < 0.5f ? 1 : 0)) % 4;
        bool whole = (mx + 1) * MAT <= w && (my + 1) * MAT <= h;
        tiles[i] = (byte)(Matted(x, y) ? 255 : 0);
        tiles[i + 1] = (byte)color;
        tiles[i + 2] = (byte)(whole && Look.Hash(k * 7 + 1) < 0.4f ? 1 + (int)(Look.Hash(k * 7 + 2) * 16) : 0);
        tiles[i + 3] = (byte)((color + 1 + (int)(Look.Hash(k * 7 + 3) * 3)) % 4);
    }

    /// <summary>A few round rugs where there is room.</summary>
    void LayRugs()
    {
        var rugs = new Godot.Collections.Array<Vector4>();
        int want = Math.Clamp(w * h / 1500, 1, 6);
        for (int k = 0; k < 400 && rugs.Count < want; k++)
        {
            float r = 2.6f + 1.8f * Look.Hash(k * 5 + 900), x = r + 1 + Look.Hash(k * 5 + 901) * (w - 2 * r - 2), y = r + 1 + Look.Hash(k * 5 + 902) * (h - 2 * r - 2);
            bool free = true;
            for (int ty = (int)(y - r - 1); ty <= y + r + 1 && free; ty++) for (int tx = (int)(x - r - 1); tx <= x + r + 1 && free; tx++) free = Tile(tx, ty) is T.Grass or T.Dirt || new Vector2(tx + 0.5f - x, ty + 0.5f - y).Length() > r + 1;
            foreach (var o in rugs) free &= new Vector2(o.X - x, o.Y - y).Length() > 16;
            if (free) rugs.Add(new Vector4(x, y, r, (int)(Look.Hash(k * 5 + 903) * 3)));
        }
        while (rugs.Count < 6) rugs.Add(new Vector4(-99, -99, 0, 0));
        floor.SetShaderParameter("rugs", rugs);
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
        Vector3 Up(float x, float z) => new Vector3(Under(x - 0.15f, z) - Under(x + 0.15f, z), 0.3f, Under(x, z - 0.15f) - Under(x, z + 0.15f)).Normalized();
        for (int cy = 0; cy < h; cy += CHUNK)
            for (int cx = 0; cx < w; cx += CHUNK)
            {
                // Finer where there is a pool; elsewhere the floor is flat.
                bool wet = false;
                for (int y = Math.Max(0, cy - 2); y < Math.Min(h, cy + CHUNK + 2); y++) for (int x = Math.Max(0, cx - 2); x < Math.Min(w, cx + CHUNK + 2); x++) wet |= map.Tiles[y * w + x] == T.Water;
                Sheet(cx, cy, Math.Min(CHUNK, w - cx), Math.Min(CHUNK, h - cy), wet ? 6 : 1, wet ? Up : null);
            }
        Sheet(-RIM, -RIM, w + 2 * RIM, RIM, 0, null);
        Sheet(-RIM, h, w + 2 * RIM, RIM, 0, null);
        Sheet(-RIM, 0, RIM, h, 0, null);
        Sheet(w, 0, RIM, h, 0, null);
    }

    /// <summary>What there is below mats and water: floorboards and the bottom of the pool.</summary>
    float Under(float x, float y) => x <= 0 || y <= 0 || x >= w || y >= h ? FLOOR : Bed(ShoreAt(x, y));

    void Sheet(int cx, int cy, int sx, int sy, int fine, Func<float, float, Vector3> up)
    {
        int nx = fine == 0 ? 1 : sx * fine, ny = fine == 0 ? 1 : sy * fine;
        var pos = new Vector3[(nx + 1) * (ny + 1)];
        var nor = new Vector3[pos.Length];
        for (int j = 0; j <= ny; j++)
            for (int i = 0; i <= nx; i++)
            {
                float x = cx + i * sx / (float)nx, z = cy + j * sy / (float)ny;
                pos[j * (nx + 1) + i] = new Vector3(x, up == null ? FLOOR : Under(x, z), z);
                nor[j * (nx + 1) + i] = up == null ? Vector3.Up : up(x, z);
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
        var node = new MeshInstance3D { Mesh = mesh, MaterialOverride = floor, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off };
        ground.Add(node);
        AddChild(node);
    }

    readonly List<Node> ground = [];

    // ---- the paddling pool ------------------------------------------------------------------

    void BuildPool()
    {
        if (Array.IndexOf(map.Tiles, T.Water) < 0) return;
        var plane = new PlaneMesh { Size = new Vector2(w, h) };
        var sea = new MeshInstance3D { Mesh = plane, Position = new Vector3(w / 2f, WATER, h / 2f), MaterialOverride = Look.Make("bath"), CastShadow = GeometryInstance3D.ShadowCastingSetting.Off };
        ground.Add(sea);
        AddChild(sea);
        var s = new Sculptor();
        foreach (var line in Coast()) Wall(s, line);
        if (s.Count == 0) return;
        var wall = new MeshInstance3D { Mesh = s.Build(Look.Trinket) };
        ground.Add(wall);
        AddChild(wall);
    }

    /// <summary>The water's edge as closed lines, a little rounded off.</summary>
    List<Vector2[]> Coast()
    {
        int W = w * R, H = h * R;
        float V(int x, int y) => x < 0 || y < 0 || x >= W || y >= H ? 0.125f : shore[y * W + x] == 0 ? 0.001f : shore[y * W + x];
        // Every side of the grid between a wet and a dry point is crossed once; each square joins two of them.
        var next = new Dictionary<(int, int, int), (int, int, int)>();
        var at = new Dictionary<(int, int, int), Vector2>();
        (int, int, int) Cross(int x, int y, int way)
        {
            var key = (x, y, way);
            if (at.ContainsKey(key)) return key;
            float a = V(x, y), b = way == 0 ? V(x + 1, y) : V(x, y + 1), t = a / (a - b);
            at[key] = new Vector2((x + 0.5f + (way == 0 ? t : 0)) / R, (y + 0.5f + (way == 1 ? t : 0)) / R);
            return key;
        }
        for (int y = -1; y < H; y++)
            for (int x = -1; x < W; x++)
            {
                bool a = V(x, y) < 0, b = V(x + 1, y) < 0, c = V(x + 1, y + 1) < 0, d = V(x, y + 1) < 0;
                if (a == b && b == c && c == d) continue;
                // The water stays on the right hand.
                (int, int, int) top = (x, y, 0), right = (x + 1, y, 1), bottom = (x, y + 1, 0), left = (x, y, 1);
                void Join((int, int, int) from, (int, int, int) to) => next[Cross(from.Item1, from.Item2, from.Item3)] = Cross(to.Item1, to.Item2, to.Item3);
                if (a && !d) Join(left, a && b ? (c ? bottom : right) : top);
                if (b && !a) Join(top, b && c ? (d ? left : bottom) : right);
                if (c && !b) Join(right, c && d ? (a ? top : left) : bottom);
                if (d && !c) Join(bottom, d && a ? (b ? right : top) : left);
            }
        var lines = new List<Vector2[]>();
        while (next.Count > 0)
        {
            (int, int, int) first = default;
            foreach (var k in next.Keys)
            {
                first = k;
                break;
            }
            var line = new List<Vector2>();
            for (var k = first; next.Remove(k, out var to); k = to) line.Add(at[k]);
            if (line.Count < 12) continue;
            var p = line.ToArray();
            for (int pass = 0; pass < 5; pass++)
            {
                var q = new Vector2[p.Length];
                for (int i = 0; i < p.Length; i++) q[i] = p[i] * 0.5f + (p[(i + 1) % p.Length] + p[(i + p.Length - 1) % p.Length]) * 0.25f;
                p = q;
            }
            lines.Add(p);
        }
        return lines;
    }

    static readonly string[][] VINYL = [["#fbf6ea", "#3fb9cf", "#ffd257", "#58c39a"], ["#f4f8fb", "#8cc4de", "#c9d8ea", "#6fa8cf"], ["#f0dfb8", "#c78a3e", "#8fa64a", "#b8683c"]];

    /// <summary>The inflated wall of the pool: a fat tube in pieces of different colors, welded together.</summary>
    void Wall(Sculptor s, Vector2[] line)
    {
        const float THICK = 0.23f, STEP = 0.2f;
        const int SIDES = 10;
        float length = 0;
        for (int i = 0; i < line.Length; i++) length += (line[(i + 1) % line.Length] - line[i]).Length();
        int parts = Math.Max(4, Mathf.RoundToInt(length / 2.4f / 4) * 4), n = Math.Max(parts * 6, (int)(length / STEP / parts) * parts);
        // Points at even distances.
        var p = new Vector2[n];
        float walked = 0;
        for (int i = 0, k = 0; k < n; i++)
        {
            Vector2 a = line[i % line.Length], b = line[(i + 1) % line.Length];
            float l = (b - a).Length();
            while (k < n && walked + l >= length * k / n - 0.0001f)
            {
                p[k] = a.Lerp(b, l < 0.0001f ? 0 : (length * k / n - walked) / l);
                k++;
            }
            walked += l;
            if (i > line.Length * 2) break;
        }
        int per = n / parts, first = s.Count;
        var paint = new Color[4];
        for (int k = 0; k < 4; k++) paint[k] = Sculptor.Trinket(Stuff.Vinyl, VINYL[season][k]);
        for (int i = 0; i <= n; i++)
        {
            Vector2 on = p[i % n], way = (p[(i + 1) % n] - p[(i + n - 1) % n]).Normalized();
            float into = (i % per) / (float)per, pinch = Mathf.Min(into, 1 - into) * per * STEP;
            float r = THICK * (1 - 0.30f * Mathf.Exp(-pinch * pinch * 60));
            // Where one color meets the next, the ring is there twice.
            for (int twice = 0; twice < (i % per == 0 ? 2 : 1); twice++)
            {
                var c = paint[(twice == 0 && i % per == 0 ? i / per + parts - 1 : i / per) % 4];
                for (int k = 0; k <= SIDES; k++)
                {
                    float a = k * Mathf.Tau / SIDES;
                    var nn = new Vector3(-way.Y * Mathf.Cos(a), Mathf.Sin(a), way.X * Mathf.Cos(a));
                    s.Vertex(new Vector3(on.X, -0.03f, on.Y) + nn * new Vector3(r * 1.1f, r, r * 1.1f), nn, c);
                }
            }
        }
        int rings = (s.Count - first) / (SIDES + 1);
        for (int i = 0; i + 1 < rings; i++)
            for (int k = 0; k < SIDES; k++)
            {
                int a = first + i * (SIDES + 1) + k, b = a + SIDES + 1;
                s.Triangle(a, a + 1, b);
                s.Triangle(b, a + 1, b + 1);
            }
    }

    // ---- putting things on the map ----------------------------------------------------------------

    /// <summary>Room for many copies of a mesh.</summary>
    static MultiMesh Copies(Mesh mesh, int n)
    {
        // The old renderer takes a missing color for black.
        var mm = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseCustomData = true, UseColors = Main.Renderer == "Compatibility", Mesh = mesh };
        mm.InstanceCount = n;
        if (mm.UseColors) for (int i = 0; i < n; i++) mm.SetInstanceColor(i, Colors.White);
        return mm;
    }

    /// <summary>Pencils for trees, and boulders of dice, blocks and marbles.</summary>
    void Plant()
    {
        var pencils = Stock.Pencils(season);
        var rocks = Stock.Rocks();
        var heaps = Stock.Heaps();
        for (int cy = 0; cy < h; cy += CHUNK)
            for (int cx = 0; cx < w; cx += CHUNK)
            {
                var beds = new Dictionary<ArrayMesh, List<(Transform3D t, Color seed, int tile)>>();
                for (int y = cy; y < Math.Min(cy + CHUNK, h); y++)
                    for (int x = cx; x < Math.Min(cx + CHUNK, w); x++)
                    {
                        int tile = y * w + x, id = (y + 50) * 997 + x + 50;
                        var kind = map.Tiles[tile];
                        if (kind is not (T.Tree or T.Rock)) continue;
                        float H(int k) => Look.Hash(id * 13 + k);
                        float ox = x + 0.5f + (H(1) - 0.5f) * 0.2f, oy = y + 0.5f + (H(2) - 0.5f) * 0.2f, size, turn, tall;
                        ArrayMesh mesh;
                        if (kind == T.Tree)
                        {
                            // The woods rise and fall gently, and here and there something else than a pencil stands in them.
                            float swell = 0.5f + 0.25f * Mathf.Sin(x * 0.9f + y * 0.35f) + 0.25f * Mathf.Sin(y * 0.8f - x * 0.3f);
                            int k = (int)(H(6) * 14);
                            mesh = pencils[k < pencils.Length ? k : k % 4];
                            (size, tall, turn) = (0.97f + 0.12f * H(7), 0.80f + 0.22f * swell + 0.2f * H(4), H(3) * Mathf.Tau);
                        }
                        else
                        {
                            int around = 0;
                            for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) if (map.Get(x + i, y + j) == T.Rock) around++;
                            mesh = around >= 8 && H(5) < 0.65f ? heaps[(int)(H(6) * heaps.Length)] : rocks[(int)(H(6) * rocks.Length)];
                            (size, tall, turn) = (0.94f + 0.16f * H(7), 0, (int)(H(3) * 4) * Mathf.Pi / 2 + (H(4) - 0.5f) * 0.9f);
                            if (tall == 0) tall = size;
                        }
                        var basis = Basis.Identity.Rotated(Vector3.Up, turn).Scaled(new Vector3(size, tall, size));
                        if (!beds.TryGetValue(mesh, out var bed)) beds[mesh] = bed = [];
                        bed.Add((new Transform3D(basis, new Vector3(ox, Height(ox, oy), oy)), new Color(H(8), H(9), 0, 0), tile));
                    }
                foreach (var (mesh, bed) in beds)
                {
                    var mm = Copies(mesh, bed.Count);
                    for (int i = 0; i < bed.Count; i++)
                    {
                        mm.SetInstanceTransform(i, bed[i].t);
                        mm.SetInstanceCustomData(i, bed[i].seed);
                        if (!standing.TryGetValue(bed[i].tile, out var list)) standing[bed[i].tile] = list = [];
                        list.Add((mm, i));
                    }
                    AddChild(new MultiMeshInstance3D { Multimesh = mm });
                }
            }
    }

    /// <summary>What a child has left lying about, as much as the settings say; none of it where something stands.</summary>
    public void Sow()
    {
        foreach (var g in litter) g.QueueFree();
        litter.Clear();
        float much = Settings.Litter;
        if (much <= 0) return;
        var stock = Stock.Litter(season);
        var beds = new List<(Transform3D, Color)>[stock.Length];
        for (int k = 0; k < stock.Length; k++) beds[k] = [];
        for (int cy = 0; cy < h; cy += CHUNK)
            for (int cx = 0; cx < w; cx += CHUNK)
            {
                foreach (var b in beds) b.Clear();
                for (int y = cy; y < Math.Min(cy + CHUNK, h); y++)
                    for (int x = cx; x < Math.Min(cx + CHUNK, w); x++)
                    {
                        if (map.Tiles[y * w + x] is not (T.Grass or T.Dirt)) continue;
                        int id = y * w + x + 7000;
                        float px = x + Look.Hash(id * 11 + 1), py = y + Look.Hash(id * 11 + 2);
                        // It gathers in some places and leaves others clean.
                        float messy = 0.5f + 0.5f * Mathf.Sin(x * 0.31f + 1.7f) * Mathf.Cos(y * 0.27f + 0.6f) + 0.35f * Mathf.Sin((x + y) * 0.17f);
                        if (Look.Hash(id * 11 + 3) > 0.42f * much * messy) continue;
                        int ci = (Math.Min((int)(py * R), h * R - 1) * w * R + Math.Min((int)(px * R), w * R - 1)) * 4;
                        if (control[ci] > 60 || control[ci + 2] > 60 || shore[ci / 4] < 0.7f) continue;
                        float pick = Look.Hash(id * 11 + 4);
                        int kind = 0;
                        while (kind < stock.Length - 1 && (pick -= stock[kind].share) > 0) kind++;
                        float size = 0.85f + 0.3f * Look.Hash(id * 11 + 5);
                        var basis = Basis.Identity.Rotated(Vector3.Up, Look.Hash(id * 11 + 6) * Mathf.Tau).Scaled(Vector3.One * size);
                        beds[kind].Add((new Transform3D(basis, new Vector3(px, Height(px, py), py)), new Color(Look.Hash(id * 11 + 7), Look.Hash(id * 11 + 8), 1, 0)));
                    }
                for (int k = 0; k < stock.Length; k++)
                {
                    if (beds[k].Count == 0) continue;
                    var mm = Copies(stock[k].mesh, beds[k].Count);
                    for (int i = 0; i < beds[k].Count; i++)
                    {
                        mm.SetInstanceTransform(i, beds[k][i].Item1);
                        mm.SetInstanceCustomData(i, beds[k][i].Item2);
                    }
                    var node = new MultiMeshInstance3D { Multimesh = mm, CastShadow = stock[k].flat ? GeometryInstance3D.ShadowCastingSetting.Off : GeometryInstance3D.ShadowCastingSetting.On };
                    litter.Add(node);
                    AddChild(node);
                }
            }
    }

    // ---- what changes ----------------------------------------------------------------------------------

    /// <summary>Takes in the tiles that the rules have changed: felled pencils topple and leave a stub.</summary>
    public void Update(double delta, Puffs puffs)
    {
        if (map.Dirty.Count > 0)
        {
            foreach (int tile in map.Dirty) Fell(tile);
            Drown();
            Repaint();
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
        Repaint();
        map.Dirty.Clear();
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
        BuildPool();
        Sow();
    }

    void Repaint()
    {
        controlImage.SetData(w * R, h * R, false, Image.Format.Rgba8, control);
        controlTex.Update(controlImage);
        tileImage.SetData(w, h, false, Image.Format.Rgba8, tiles);
        tileTex.Update(tileImage);
    }

    void Fell(int tile, bool topple = true)
    {
        int x = tile % w, y = tile / w;
        PaintTile(x, y);
        for (int py = (y - 1) * R; py < (y + 2) * R; py++) for (int px = (x - 1) * R; px < (x + 2) * R; px++) if (px >= 0 && py >= 0 && px < w * R && py < h * R) PaintTexel(px, py);
        if (!standing.Remove(tile, out var list)) return;
        // Only pencils fall over and leave a stub: a rock is blown to bits.
        bool tree = map.Tiles[tile] == T.Stump;
        topple &= tree;
        foreach (var (mm, i) in list)
        {
            var t = mm.GetInstanceTransform(i);
            var seed = mm.GetInstanceCustomData(i);
            float a = Look.Hash(tile) * Mathf.Tau;
            if (topple)
            {
                var one = Copies(mm.Mesh, 1);
                one.SetInstanceTransform(0, Transform3D.Identity);
                one.SetInstanceCustomData(0, seed);
                var node = new MultiMeshInstance3D { Multimesh = one, Transform = t };
                node.SetMeta("rest", t.Basis);
                AddChild(node);
                falling.Add(new Falling { Node = node, Axis = new Vector3(Mathf.Cos(a), 0, Mathf.Sin(a)) });
            }
            mm.SetInstanceTransform(i, new Transform3D(Basis.Identity.Scaled(Vector3.One * 0.0001f), t.Origin + Vector3.Down * 3));
            if (tree) Leave(tile, new Transform3D(Basis.Identity.Rotated(Vector3.Up, a).Scaled(Vector3.One * (0.9f + 0.25f * Look.Hash(tile + 9))), t.Origin), seed);
        }
    }

    /// <summary>A stub where pencils stood; all stubs of a part of the map are one mesh many times over.</summary>
    void Leave(int tile, Transform3D at, Color seed)
    {
        int chunk = tile / w / CHUNK * 1000 + tile % w / CHUNK;
        if (!stubs.TryGetValue(chunk, out var s))
        {
            s = (Copies(stub ??= Stock.Stub(), CHUNK * CHUNK), 0);
            s.mm.VisibleInstanceCount = 0;
            AddChild(new MultiMeshInstance3D { Multimesh = s.mm, CustomAabb = new Aabb(new Vector3(tile % w / CHUNK * CHUNK, -0.2f, tile / w / CHUNK * CHUNK), new Vector3(CHUNK, 1, CHUNK)) });
        }
        if (s.n >= s.mm.InstanceCount) return;
        s.mm.SetInstanceTransform(s.n, at);
        s.mm.SetInstanceCustomData(s.n, new Color(seed.R, seed.G, 1, 0));
        if (s.mm.UseColors) s.mm.SetInstanceColor(s.n, Colors.White);
        s.mm.VisibleInstanceCount = ++s.n;
        stubs[chunk] = s;
    }
}
