// The land that everything stands on: ground, water, woods and rocks, and what lies about on it.
// It comes in two kinds: a landscape of studded plates (Terrain.cs, its things in Scenery.cs), and the
// floor of a bedroom (Bedroom.cs, Stock.cs). Here is what both share.
using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Godot;
using Kop.Rules;

namespace Kop;

public sealed partial class Land : Node3D
{
    /// <summary>Whether the next battle is fought on the floor of a bedroom rather than in the open.</summary>
    public static bool Bedroom;

    public const float WATER = -0.2f;
    const int R = 4;        // texels of the ground map to a tile
    /// <summary>The land is made in squares of so many tiles, each of which can be made anew.</summary>
    public const int CHUNK = 16;

    readonly GameMap map;
    readonly int w, h, season;
    readonly bool room = Bedroom;
    bool[] wet;
    float[] shore; // distance to the water's edge in tiles, negative in the water; R to a tile
    byte[] control;
    ImageTexture controlTex, builtTex;
    Image controlImage, builtImage;

    // What stands on a tile, for taking it away again, and the nodes each chunk consists of.
    readonly Dictionary<int, List<(MultiMesh mm, int i)>> standing = [];
    readonly Dictionary<int, List<Node>> groundOf = [], plantsOf = [], litterOf = [];
    readonly List<Node> waters = [];
    readonly Dictionary<int, (MultiMesh mm, int n)> stubs = []; // by chunk
    ArrayMesh stub;
    readonly List<Falling> falling = [];

    sealed class Falling
    {
        public Node3D Node;
        public float T;
        public Vector3 Axis;
        public float Tall;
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
        if (room) LayFloor();
        else LayPlates();
        Chunks(GroundChunk);
        BuildWater();
        Chunks(PlantChunk);
        Sow();
    }

    /// <summary>Every chunk of the map, and those around it that lie beyond the edge.</summary>
    void Chunks(Action<int, int> make)
    {
        int rim = room ? 0 : CHUNK;
        for (int cy = -rim; cy < h + rim; cy += CHUNK) for (int cx = -rim; cx < w + rim; cx += CHUNK) make(cx, cy);
    }

    /// <summary>The nodes of a chunk, with those it had before gone.</summary>
    static List<Node> Fresh(Dictionary<int, List<Node>> of, int cx, int cy)
    {
        int key = (cy + 64) * 4096 + cx + 64;
        if (of.TryGetValue(key, out var old)) foreach (var n in old) n.QueueFree();
        return of[key] = [];
    }

    void Put(List<Node> into, Node node)
    {
        into.Add(node);
        AddChild(node);
    }

    /// <summary>Makes the ground of one chunk anew; cx and cy are its first tile.</summary>
    public void GroundChunk(int cx, int cy)
    {
        var into = Fresh(groundOf, cx, cy);
        if (room) FloorChunk(into, cx, cy);
        else PlateChunk(into, cx, cy);
    }

    /// <summary>Makes the water anew, all of it.</summary>
    public void BuildWater()
    {
        foreach (var n in waters) n.QueueFree();
        waters.Clear();
        if (Array.IndexOf(map.Tiles, T.Water) < 0) return;
        if (room) BuildPool();
        else BuildSea();
    }

    /// <summary>The height of the ground at a place in tiles.</summary>
    public float Height(float x, float y) => room ? FloorHeight(x, y) : PlateHeight(x, y);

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
        wet = new bool[w * R * h * R];
        shore = new float[wet.Length];
        FindShore(0, 0, w, h);
    }

    /// <summary>Works out the shore anew around the tiles from (x0, y0) up to (x1, y1) that have changed.</summary>
    public void FindShore(int x0, int y0, int x1, int y1)
    {
        const int FAR = 4;
        int W = w * R, H = h * R;
        // A tile sways the water's line two tiles away, and that the distances four tiles further.
        int Low(int v, int by) => Math.Max(0, (v - by) * R);
        int High(int v, int by, int most) => Math.Min(most, (v + by) * R);
        Parallel.For(Low(y0, 2), High(y1, 2, H), y =>
        {
            for (int x = Low(x0, 2); x < High(x1, 2, W); x++)
            {
                float px = (x + 0.5f) / R, py = (y + 0.5f) / R;
                // The shore winds about rather than follow the tiles.
                float wx = 0.22f * Mathf.Sin(py * 2.3f + px * 0.7f) + 0.13f * Mathf.Sin(py * 5.1f + 1.3f), wy = 0.22f * Mathf.Sin(px * 2.1f - py * 0.6f + 2) + 0.13f * Mathf.Sin(px * 4.7f + 0.4f);
                wet[y * W + x] = Round(px + wx, py + wy) > 0.5f;
            }
        });
        int ax = Low(x0, 11), ay = Low(y0, 11), bx = High(x1, 11, W), by = High(y1, 11, H), nw = bx - ax, nh = by - ay;
        float[] Distance(bool to)
        {
            var d = new float[nw * nh];
            for (int y = 0; y < nh; y++) for (int x = 0; x < nw; x++) d[y * nw + x] = wet[(y + ay) * W + x + ax] == to ? 0 : FAR * R;
            for (int pass = 0; pass < 2; pass++)
            {
                int s = pass == 0 ? 1 : -1;
                for (int yy = 0; yy < nh; yy++)
                    for (int xx = 0; xx < nw; xx++)
                    {
                        int x = pass == 0 ? xx : nw - 1 - xx, y = pass == 0 ? yy : nh - 1 - yy;
                        int i = y * nw + x;
                        void From(int dx, int dy, float c)
                        {
                            int nx = x + dx, ny = y + dy;
                            if (nx >= 0 && ny >= 0 && nx < nw && ny < nh) d[i] = Math.Min(d[i], d[ny * nw + nx] + c);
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
        for (int y = Low(y0, 6); y < High(y1, 6, H); y++)
            for (int x = Low(x0, 6); x < High(x1, 6, W); x++)
            {
                int i = y * W + x, k = (y - ay) * nw + x - ax;
                float land = toLand[k];
                // A paddling pool ends at the edge of the map.
                if (room) land = Math.Min(land, 1 + Math.Min(Math.Min(x, W - 1 - x), Math.Min(y, H - 1 - y)));
                shore[i] = (wet[i] ? 0.5f - land : toWater[k] - 0.5f) / R;
            }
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

    void PaintControl()
    {
        control = new byte[w * R * h * R * 4];
        PaintControl(0, 0, w, h);
        controlImage = Image.CreateFromData(w * R, h * R, false, Image.Format.Rgba8, control);
        controlTex = ImageTexture.CreateFromImage(controlImage);
        builtImage ??= Image.CreateEmpty(w * 2, h * 2, false, Image.Format.R8);
        builtTex = ImageTexture.CreateFromImage(builtImage);
        RenderingServer.GlobalShaderParameterSet("map_size", new Vector2(w, h));
        RenderingServer.GlobalShaderParameterSet("ground_map", controlTex);
        RenderingServer.GlobalShaderParameterSet("built_map", builtTex);
    }

    /// <summary>Writes down for the shaders what there is around the tiles from (x0, y0) up to (x1, y1).</summary>
    public void PaintControl(int x0, int y0, int x1, int y1) =>
        Parallel.For(Math.Max(0, (y0 - 6) * R), Math.Min(h * R, (y1 + 6) * R), y =>
        {
            for (int x = Math.Max(0, (x0 - 6) * R); x < Math.Min(w * R, (x1 + 6) * R); x++) PaintTexel(x, y);
        });

    /// <summary>Hands what has been painted over to the graphics card.</summary>
    public void Upload()
    {
        controlImage.SetData(w * R, h * R, false, Image.Format.Rgba8, control);
        controlTex.Update(controlImage);
        if (room) UploadTiles();
        else UploadPlates();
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

    /// <summary>Where a building stands, nothing grows; around it the ground is paved.</summary>
    public void SetBuilt(IEnumerable<Building> buildings)
    {
        builtImage.Fill(Colors.Black);
        var all = new List<Building>();
        foreach (var b in buildings) if (!b.Dead) all.Add(b);
        foreach (var b in all) if (b.Def.Site == null && !b.Def.Flat) builtImage.FillRect(new Rect2I(b.X * 2 - 1, b.Y * 2 - 1, b.Size * 2 + 2, b.Size * 2 + 2), new Color(0.3f, 0, 0));
        foreach (var b in all) builtImage.FillRect(new Rect2I(b.X * 2, b.Y * 2, b.Size * 2, b.Size * 2), Colors.White);
        builtTex.Update(builtImage);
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

    /// <summary>What stands in one chunk: woods and rocks.</summary>
    public void PlantChunk(int cx, int cy)
    {
        var into = Fresh(plantsOf, cx, cy);
        var beds = new Dictionary<Plant, List<(Transform3D t, Color seed, int tile)>>();
        for (int y = cy; y < cy + CHUNK; y++)
            for (int x = cx; x < cx + CHUNK; x++)
            {
                int tile = map.InBounds(x, y) ? y * w + x : -1;
                if (tile >= 0) standing.Remove(tile);
                if ((room ? Clutter(x, y) : Growth(x, y)) is not var (plant, at, seed)) continue;
                if (!beds.TryGetValue(plant, out var bed)) beds[plant] = bed = [];
                bed.Add((at, seed, tile));
            }
        foreach (var (plant, bed) in beds)
        {
            MultiMesh Bed(Mesh mesh)
            {
                var mm = Copies(mesh, bed.Count);
                for (int i = 0; i < bed.Count; i++)
                {
                    mm.SetInstanceTransform(i, bed[i].t);
                    mm.SetInstanceCustomData(i, bed[i].seed);
                    if (bed[i].tile < 0) continue;
                    if (!standing.TryGetValue(bed[i].tile, out var list)) standing[bed[i].tile] = list = [];
                    list.Add((mm, i));
                }
                return mm;
            }
            if (plant.Far == null)
            {
                Put(into, new MultiMeshInstance3D { Multimesh = Bed(plant.Near) });
                continue;
            }
            // From afar, and for the shadow, a simpler one will do.
            const float NEAR = 46;
            MultiMesh near = Settings.Quality > 0 ? Bed(plant.Near) : null, far = Bed(plant.Far);
            if (near == null)
            {
                Put(into, new MultiMeshInstance3D { Multimesh = far });
                continue;
            }
            Put(into, new MultiMeshInstance3D { Multimesh = near, VisibilityRangeEnd = NEAR, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off });
            Put(into, new MultiMeshInstance3D { Multimesh = far, VisibilityRangeEnd = NEAR, CastShadow = GeometryInstance3D.ShadowCastingSetting.ShadowsOnly });
            Put(into, new MultiMeshInstance3D { Multimesh = far, VisibilityRangeBegin = NEAR });
        }
    }

    /// <summary>What stands on a tile, and what does for it from afar; Tall is for its fall.</summary>
    public sealed record Plant(ArrayMesh Near, ArrayMesh Far = null, float Tall = 1.6f);

    /// <summary>What lies about, as much as the settings say; none of it where something stands.</summary>
    public void Sow() => Chunks(SowChunk);

    /// <summary>What lies about in one chunk.</summary>
    public void SowChunk(int cx, int cy)
    {
        var into = Fresh(litterOf, cx, cy);
        float much = Settings.Litter;
        if (much <= 0 || cx < 0 || cy < 0 || cx >= w || cy >= h) return;
        var stock = room ? Stock.Litter(season) : Scenery.Litter(season);
        var beds = new List<(Transform3D, Color)>[stock.Length];
        for (int k = 0; k < stock.Length; k++) beds[k] = [];
        for (int y = cy; y < Math.Min(cy + CHUNK, h); y++)
            for (int x = cx; x < Math.Min(cx + CHUNK, w); x++)
            {
                if (map.Tiles[y * w + x] is not (T.Grass or T.Dirt)) continue;
                int id = y * w + x + 7000;
                float px = x + Look.Hash(id * 11 + 1), py = y + Look.Hash(id * 11 + 2);
                // It gathers in some places and leaves others clean.
                float messy = 0.5f + 0.5f * Mathf.Sin(x * 0.31f + 1.7f) * Mathf.Cos(y * 0.27f + 0.6f) + 0.35f * Mathf.Sin((x + y) * 0.17f);
                int ci = (Math.Min((int)(py * R), h * R - 1) * w * R + Math.Min((int)(px * R), w * R - 1)) * 4;
                if (control[ci] > 60 || control[ci + 2] > 60 || shore[ci / 4] < (room ? 0.7f : 0.35f)) continue;
                bool bank = shore[ci / 4] < 1.1f, edge = control[ci] > 6 || control[ci + 2] > 6;
                if (!room) messy = bank ? 1.5f : edge ? 1.9f : messy * (map.Tiles[y * w + x] == T.Dirt ? 0.35f : 1);
                if (Look.Hash(id * 11 + 3) > 0.42f * much * messy) continue;
                float pick = Look.Hash(id * 11 + 4);
                int kind = 0;
                while (kind < stock.Length - 1 && (pick -= stock[kind].share) > 0) kind++;
                if (!room && bank && Look.Hash(id * 11 + 9) < 0.6f) kind = 0; // reeds
                else if (!room && kind == 0) kind = 1;
                float size = 0.85f + 0.3f * Look.Hash(id * 11 + 5), turn = Look.Hash(id * 11 + 6) * Mathf.Tau;
                // Plates sit on the studs.
                if (stock[kind].snap) (size, turn, px, py) = (1, Mathf.Floor(turn / Mathf.Tau * 4) * Mathf.Pi / 2, Mathf.Floor(px * 5 + 0.5f) / 5, Mathf.Floor(py * 5 + 0.5f) / 5);
                var basis = Basis.Identity.Rotated(Vector3.Up, turn).Scaled(Vector3.One * size);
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
            Put(into, new MultiMeshInstance3D { Multimesh = mm, VisibilityRangeEnd = 70, CastShadow = stock[k].flat ? GeometryInstance3D.ShadowCastingSetting.Off : GeometryInstance3D.ShadowCastingSetting.On });
        }
    }

    // ---- what changes ----------------------------------------------------------------------------------

    /// <summary>Takes in the tiles that the rules have changed: felled trees topple, fall apart and leave a stump.</summary>
    public void Update(double delta, Puffs puffs, Rubble rubble = null)
    {
        if (map.Dirty.Count > 0) Change(true, rubble);
        for (int i = falling.Count - 1; i >= 0; i--)
        {
            var f = falling[i];
            f.T += (float)delta;
            float t = Math.Min(1, f.T / 1.05f);
            f.Node.Basis = new Basis(f.Axis, 1.5f * t * t * t) * (Basis)f.Node.GetMeta("rest");
            if (t < 1) continue;
            var way = f.Axis.Cross(Vector3.Up) * -1;
            for (int k = 0; k < 10; k++) puffs?.Dust(f.Node.Position + way * (f.Tall * (0.2f + 0.08f * k)) + Vector3.Up * 0.1f, 0.35f);
            if (rubble != null)
            {
                rubble.Burst(f.Node.Position + way * f.Tall * 0.35f, 0.7f, 0.35f, 7, Bits(true), 0.55f);
                rubble.Burst(f.Node.Position + way * f.Tall * 0.75f, 0.7f, 0.35f, 7, Bits(true), 0.55f);
            }
            f.Node.QueueFree();
            falling.RemoveAt(i);
        }
    }

    /// <summary>Takes in all changes at once, without anything toppling: for looking in later on a battle.</summary>
    public void Settle() => Change(false, null);

    void Change(bool seen, Rubble rubble)
    {
        if (map.Dirty.Count == 0) return;
        int x0 = w, y0 = h, x1 = 0, y1 = 0;
        bool flood = false, dug = false;
        foreach (int tile in map.Dirty)
        {
            (x0, y0, x1, y1) = (Math.Min(x0, tile % w), Math.Min(y0, tile / w), Math.Max(x1, tile % w + 1), Math.Max(y1, tile / w + 1));
            flood |= map.Tiles[tile] == T.Water;
            // Woods and stumps stand on the same ground; whatever else changes, changes the ground.
            dug |= map.Tiles[tile] != T.Stump;
            Fell(tile, seen, rubble);
        }
        if (flood) FindShore(x0, y0, x1, y1);
        if (flood || dug)
        {
            PaintControl(x0, y0, x1, y1);
            Regrow(x0, y0, x1, y1);
            Upload();
            if (flood)
            {
                BuildWater();
                Sow();
            }
        }
        map.Dirty.Clear();
    }

    /// <summary>Makes the ground anew around the tiles from (x0, y0) up to (x1, y1).</summary>
    public void Regrow(int x0, int y0, int x1, int y1)
    {
        if (room) for (int y = y0; y < y1; y++) for (int x = x0; x < x1; x++) PaintTile(x, y);
        else LayPlates(x0, y0, x1, y1);
        for (int cy = -CHUNK; cy < h + CHUNK; cy += CHUNK)
            for (int cx = -CHUNK; cx < w + CHUNK; cx += CHUNK)
                if (cx < x1 + 7 && cx + CHUNK > x0 - 7 && cy < y1 + 7 && cy + CHUNK > y0 - 7 && (!room || map.InBounds(cx, cy))) GroundChunk(cx, cy);
    }

    /// <summary>The colors of the bricks that a felled tree or a rock falls apart into.</summary>
    Color[] Bits(bool tree) => Array.ConvertAll(room ? tree ? ["#2f8f4a", "#e0862c", "#d9a86a"] : ["#fbf8f0", "#d9a86a", "#4aa7c9"] : Scenery.Bits(season, tree), c => new Color(c));

    void Fell(int tile, bool seen, Rubble rubble)
    {
        if (!standing.Remove(tile, out var list)) return;
        // Only woods fall over and leave a stump: a rock is blown to bits.
        bool tree = map.Tiles[tile] == T.Stump;
        for (int k = 0; k < list.Count; k++)
        {
            var (mm, i) = list[k];
            var t = mm.GetInstanceTransform(i);
            var seed = mm.GetInstanceCustomData(i);
            mm.SetInstanceTransform(i, new Transform3D(Basis.Identity.Scaled(Vector3.One * 0.0001f), t.Origin + Vector3.Down * 3));
            if (k > 0) continue; // the same thing as seen from afar
            float a = Look.Hash(tile) * Mathf.Tau;
            if (seen && tree)
            {
                var one = Copies(mm.Mesh, 1);
                one.SetInstanceTransform(0, Transform3D.Identity);
                one.SetInstanceCustomData(0, seed);
                var node = new MultiMeshInstance3D { Multimesh = one, Transform = t };
                node.SetMeta("rest", t.Basis);
                AddChild(node);
                falling.Add(new Falling { Node = node, Axis = new Vector3(Mathf.Cos(a), 0, Mathf.Sin(a)), Tall = mm.Mesh.GetAabb().End.Y * t.Basis.Scale.Y });
            }
            if (tree) Leave(tile, new Transform3D(Basis.Identity.Rotated(Vector3.Up, a).Scaled(Vector3.One * (0.9f + 0.25f * Look.Hash(tile + 9))), t.Origin), seed);
        }
        if (seen && !tree) rubble?.Burst(new Vector3(tile % w + 0.5f, 0, tile / w + 0.5f), 0.9f, 0.7f, 26, Bits(false), 1.4f);
    }

    /// <summary>A stump where a tree stood; all stumps of a part of the map are one mesh many times over.</summary>
    void Leave(int tile, Transform3D at, Color seed)
    {
        int chunk = tile / w / CHUNK * 1000 + tile % w / CHUNK;
        if (!stubs.TryGetValue(chunk, out var s))
        {
            s = (Copies(stub ??= room ? Stock.Stub() : Scenery.Stump(season), CHUNK * CHUNK), 0);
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
