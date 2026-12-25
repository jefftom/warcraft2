// The other place to play in: the floor of a bedroom, with foam mats, floorboards, felt, rugs and a
// paddling pool. What stands on it is made in Stock.cs.
using System;
using System.Collections.Generic;
using Godot;
using Kop.Rules;

namespace Kop;

public sealed partial class Land
{
    /// <summary>The bare floorboards; the mats' upper side is at 0.</summary>
    public const float FLOOR = -0.1f;
    /// <summary>So many tiles of bare floor lie around the map.</summary>
    public const int RIM = 44;
    const int MAT = 6;      // tiles to a mat of one color

    byte[] tiles;
    ImageTexture tileTex;
    Image tileImage;
    ShaderMaterial floor;

    void LayFloor()
    {
        tiles = new byte[w * h * 4];
        for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) PaintTile(x, y);
        tileImage = Image.CreateFromData(w, h, false, Image.Format.Rgba8, tiles);
        tileTex = ImageTexture.CreateFromImage(tileImage);
        floor = Look.Make("bedroom");
        floor.SetShaderParameter("tiles", tileTex);
        LayRugs();
        Sheet(null, -RIM, -RIM, w + 2 * RIM, RIM, 0, null);
        Sheet(null, -RIM, h, w + 2 * RIM, RIM, 0, null);
        Sheet(null, -RIM, 0, RIM, h, 0, null);
        Sheet(null, w, 0, RIM, h, 0, null);
    }

    void UploadTiles()
    {
        tileImage.SetData(w, h, false, Image.Format.Rgba8, tiles);
        tileTex.Update(tileImage);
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

    float FloorHeight(float x, float y)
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

    void FloorChunk(List<Node> into, int cx, int cy)
    {
        Vector3 Up(float x, float z) => new Vector3(Under(x - 0.15f, z) - Under(x + 0.15f, z), 0.3f, Under(x, z - 0.15f) - Under(x, z + 0.15f)).Normalized();
        // Finer where there is a pool; elsewhere the floor is flat.
        bool wet = false;
        for (int y = Math.Max(0, cy - 2); y < Math.Min(h, cy + CHUNK + 2); y++) for (int x = Math.Max(0, cx - 2); x < Math.Min(w, cx + CHUNK + 2); x++) wet |= map.Tiles[y * w + x] == T.Water;
        Sheet(into, cx, cy, Math.Min(CHUNK, w - cx), Math.Min(CHUNK, h - cy), wet ? 6 : 1, wet ? Up : null);
    }

    /// <summary>What there is below mats and water: floorboards and the bottom of the pool.</summary>
    float Under(float x, float y) => x <= 0 || y <= 0 || x >= w || y >= h ? FLOOR : Bed(ShoreAt(x, y));

    void Sheet(List<Node> into, int cx, int cy, int sx, int sy, int fine, Func<float, float, Vector3> up)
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
        if (into == null) AddChild(node);
        else Put(into, node);
    }

    // ---- the paddling pool ------------------------------------------------------------------

    void BuildPool()
    {
        var plane = new PlaneMesh { Size = new Vector2(w, h) };
        var sea = new MeshInstance3D { Mesh = plane, Position = new Vector3(w / 2f, WATER, h / 2f), MaterialOverride = Look.Make("bath"), CastShadow = GeometryInstance3D.ShadowCastingSetting.Off };
        Put(waters, sea);
        var s = new Sculptor();
        foreach (var line in Coast()) Wall(s, line);
        if (s.Count == 0) return;
        var wall = new MeshInstance3D { Mesh = s.Build(Look.Trinket) };
        Put(waters, wall);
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
        for (int k = 0; k < 4; k++) paint[k] = Sculptor.Trinket(Matter.Vinyl, VINYL[season][k]);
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

    // ---- what stands on the floor ------------------------------------------------------------

    static Plant[] pencils, rocks, heaps;
    static int pencilsFor = -1;

    /// <summary>Pencils for trees, and boulders of dice, blocks and marbles.</summary>
    (Plant, Transform3D, Color)? Clutter(int x, int y)
    {
        if (!map.InBounds(x, y) || map.Tiles[y * w + x] is not (T.Tree or T.Rock)) return null;
        static Plant[] Of(ArrayMesh[] all) => Array.ConvertAll(all, m => new Plant(m));
        if (pencilsFor != season) (pencils, pencilsFor) = (Of(Stock.Pencils(season)), season);
        rocks ??= Of(Stock.Rocks());
        heaps ??= Of(Stock.Heaps());
        int id = (y + 50) * 997 + x + 50;
        float H(int k) => Look.Hash(id * 13 + k);
        float ox = x + 0.5f + (H(1) - 0.5f) * 0.2f, oy = y + 0.5f + (H(2) - 0.5f) * 0.2f, size, turn, tall;
        Plant plant;
        if (map.Tiles[y * w + x] == T.Tree)
        {
            // The woods rise and fall gently, and here and there something else than a pencil stands in them.
            float swell = 0.5f + 0.25f * Mathf.Sin(x * 0.9f + y * 0.35f) + 0.25f * Mathf.Sin(y * 0.8f - x * 0.3f);
            int k = (int)(H(6) * 14);
            plant = pencils[k < pencils.Length ? k : k % 4];
            (size, tall, turn) = (0.97f + 0.12f * H(7), 0.80f + 0.22f * swell + 0.2f * H(4), H(3) * Mathf.Tau);
        }
        else
        {
            int around = 0;
            for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) if (map.Get(x + i, y + j) == T.Rock) around++;
            plant = around >= 8 && H(5) < 0.65f ? heaps[(int)(H(6) * heaps.Length)] : rocks[(int)(H(6) * rocks.Length)];
            size = tall = 0.94f + 0.16f * H(7);
            turn = (int)(H(3) * 4) * Mathf.Pi / 2 + (H(4) - 0.5f) * 0.9f;
        }
        return (plant, new Transform3D(Basis.Identity.Rotated(Vector3.Up, turn).Scaled(new Vector3(size, tall, size)), new Vector3(ox, Height(ox, oy), oy)), new Color(H(8), H(9), 0, 0));
    }
}
