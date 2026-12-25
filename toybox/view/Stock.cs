// The small things that stand and lie about on the bedroom floor, made in code: pencils for woods,
// dice, blocks and marbles for rocks, and what a child has left lying there.
using System;
using System.Collections.Generic;
using Godot;

namespace Kop;

/// <summary>What a toy is made of, as shaders/trinket.gdshader knows it.</summary>
public enum Matter { Plastic, Vinyl, Wood, Glass, Wool, Metal, Glow }

public static class Stock
{
    // What a part of a pencil is, as shaders/pencil.gdshader knows it.
    const int PAINT = 0, WOOD = 1, CORE = 2, PAPER = 3, WAX = 4, FERRULE = 5, HAIR = 6, CAP = 7;

    // ---- pencils ---------------------------------------------------------------------------

    /// <summary>A stick that stands with its foot in the origin, before it is leaned over.</summary>
    static Transform3D Lean(float x, float z, float tilt, float to, float turn) =>
        new(new Basis(new Vector3(Mathf.Cos(to), 0, Mathf.Sin(to)).Normalized(), tilt) * new Basis(Vector3.Up, turn), new Vector3(x, -0.04f, z));

    /// <summary>Rings of points around the middle, joined to a skin. Each gives its height and radius at an angle.</summary>
    static void Turned(Sculptor s, in Transform3D at, int number, float[] angles, Func<float, float>[] height, Func<float, float>[] radius, Func<float, float> facing, float slant, int part)
    {
        int first = s.Count, n = angles.Length;
        for (int i = 0; i < height.Length; i++)
            for (int k = 0; k <= n; k++)
            {
                float a = angles[k % n] + (k == n ? Mathf.Tau : 0), r = radius[i](a), f = facing(a);
                var normal = new Vector3(Mathf.Cos(f), slant, Mathf.Sin(f)).Normalized();
                s.Vertex(at * new Vector3(Mathf.Cos(a) * r, height[i](a), Mathf.Sin(a) * r), at.Basis * normal, new Color((part + 0.5f) / 8, (number + 0.5f) / 8, i / Math.Max(1f, height.Length - 1), 1), new Vector2(a / Mathf.Tau, height[i](a)));
            }
        for (int i = 0; i + 1 < height.Length; i++)
            for (int k = 0; k < n; k++)
            {
                int a = first + i * (n + 1) + k, b = a + n + 1;
                s.Triangle(a, a + 1, b);
                s.Triangle(b, a + 1, b + 1);
            }
    }

    static readonly float[] HEX = Six(), ROUND = Even(10);

    static float[] Even(int n)
    {
        var a = new float[n];
        for (int i = 0; i < n; i++) a[i] = i * Mathf.Tau / n;
        return a;
    }

    /// <summary>The angles of a hexagon with its corners a little rounded: two at each corner, one amid each side.</summary>
    static float[] Six()
    {
        var a = new List<float>();
        for (int i = 0; i < 6; i++)
        {
            float mid = i * Mathf.Tau / 6;
            a.AddRange([mid - 0.43f, mid, mid + 0.43f]);
        }
        return [.. a];
    }

    /// <summary>How far out the side of a hexagon is at an angle, its corners being at 1.</summary>
    static float Side(float a)
    {
        float t = Mathf.PosMod(a + Mathf.Pi / 6, Mathf.Pi / 3) - Mathf.Pi / 6;
        return 0.866f / Mathf.Cos(t);
    }

    static float Face(float a) => Mathf.Round(a / (Mathf.Pi / 3)) * Mathf.Pi / 3;

    static void Pencil(Sculptor s, Transform3D at, float r, float tall, int number, bool tip = true)
    {
        // Where a cone cuts a hexagon, the paint ends in arches.
        float cone = r * 2.5f, foot = tall - cone;
        float Arch(float a) => foot + cone * (1 - Side(a));
        Turned(s, at, number, HEX, [_ => 0, _ => foot * 0.6f, Arch], [a => Side(a) * r, a => Side(a) * r, a => Side(a) * r], Face, 0, PAINT);
        if (!tip) return;
        Turned(s, at, number, HEX, [Arch, _ => tall - cone * 0.30f], [a => Side(a) * r, _ => r * 0.30f], a => a, 0.4f, WOOD);
        Turned(s, at, number, ROUND, [_ => tall - cone * 0.30f, _ => tall - cone * 0.06f, _ => tall - cone * 0.02f], [_ => r * 0.30f, _ => r * 0.075f, _ => 0.001f], a => a, 0.4f, CORE);
    }

    static void Crayon(Sculptor s, Transform3D at, float r, float tall, int number)
    {
        float neck = tall - r * 1.9f;
        Turned(s, at, number, ROUND, [_ => 0, _ => neck], [_ => r, _ => r], a => a, 0, PAPER);
        Turned(s, at, number, ROUND, [_ => neck, _ => neck], [_ => r, _ => r * 0.88f], a => a, 5, WAX);
        Turned(s, at, number, ROUND, [_ => neck, _ => neck + r * 0.35f, _ => tall - 0.04f], [_ => r * 0.88f, _ => r * 0.84f, _ => r * 0.42f], a => a, 0.3f, WAX);
        Turned(s, at, number, ROUND, [_ => tall - 0.04f, _ => tall], [_ => r * 0.42f, _ => 0.001f], a => a, 3, WAX);
    }

    static void Pen(Sculptor s, Transform3D at, float r, float tall, int number)
    {
        float cap = tall - r * 3.4f;
        Turned(s, at, number, ROUND, [_ => 0, _ => cap], [_ => r * 0.9f, _ => r * 0.9f], a => a, 0, CAP);
        Turned(s, at, number, ROUND, [_ => cap, _ => cap], [_ => r * 0.9f, _ => r * 1.06f], a => a, -5, PAINT);
        Turned(s, at, number, ROUND, [_ => cap, _ => tall - 0.05f], [_ => r * 1.06f, _ => r * 1.0f], a => a, 0.05f, PAINT);
        Turned(s, at, number, ROUND, [_ => tall - 0.05f, _ => tall, _ => tall + 0.005f], [_ => r, _ => r * 0.8f, _ => 0.001f], a => a, 2.5f, PAINT);
    }

    static void Brush(Sculptor s, Transform3D at, float r, float tall, int number)
    {
        float hair = tall - r * 3.2f, sleeve = hair - r * 2.6f;
        Turned(s, at, number, ROUND, [_ => 0, _ => sleeve * 0.55f, _ => sleeve], [_ => r * 0.5f, _ => r * 0.95f, _ => r * 0.62f], a => a, 0, PAINT);
        Turned(s, at, number, ROUND, [_ => sleeve, _ => hair], [_ => r * 0.64f, _ => r * 0.86f], a => a, 0, FERRULE);
        Turned(s, at, number, ROUND, [_ => hair, _ => hair + r * 1.0f, _ => tall - r * 0.8f, _ => tall], [_ => r * 0.84f, _ => r * 1.02f, _ => r * 0.6f, _ => 0.001f], a => a, 0.25f, HAIR);
    }

    /// <summary>What stands on a tile of wood: four clumps of nothing but pencils, then some with other things among them.</summary>
    public static ArrayMesh[] Pencils(int season)
    {
        var all = new ArrayMesh[8];
        for (int k = 0; k < all.Length; k++)
        {
            var rng = new Random(400 + k);
            float F() => (float)rng.NextDouble();
            var s = new Sculptor();
            int n = k % 2 == 0 ? 4 : 5;
            float turn = F() * Mathf.Tau;
            for (int i = 0; i < n; i++)
            {
                float a = turn + i * Mathf.Tau / n + (F() - 0.5f) * 0.5f, q = 0.27f + 0.08f * F();
                float r = 0.150f + 0.045f * F(), tall = 1.25f + 0.85f * F();
                var at = Lean(Mathf.Cos(a) * q, Mathf.Sin(a) * q, 0.03f + 0.09f * F(), F() * Mathf.Tau, F() * 3);
                bool odd = i == 1 && k >= 4;
                if (odd && k < 6) Crayon(s, at, r * 1.08f, tall * 0.8f, i);
                else if (odd && k == 6) Pen(s, at, r * 1.1f, tall * 0.92f, i);
                else if (odd) Brush(s, at, r * 0.95f, tall * 1.08f, i);
                else Pencil(s, at, r, tall, i);
            }
            all[k] = s.Build(Look.Pencil);
        }
        return all;
    }

    /// <summary>What is left of a clump: two stubs, broken off, and curls from the sharpener.</summary>
    public static ArrayMesh Stub()
    {
        var s = new Sculptor();
        foreach (var (x, z, r, tall, number) in new[] { (-0.12f, 0.1f, 0.17f, 0.17f, 0), (0.24f, -0.17f, 0.15f, 0.12f, 2) })
        {
            var at = Lean(x, z, 0.05f, x * 9, x * 5);
            Turned(s, at, number, HEX, [_ => 0, a => tall + 0.02f * Mathf.Sin(a * 3)], [a => Side(a) * r, a => Side(a) * r], Face, 0, PAINT);
            Turned(s, at, number, HEX, [a => tall + 0.02f * Mathf.Sin(a * 3), a => tall + 0.03f + 0.025f * Mathf.Sin(a * 7), _ => tall + 0.05f], [a => Side(a) * r, _ => r * 0.6f, _ => r * 0.25f], a => a, 1.5f, WOOD);
            Turned(s, at, number, ROUND, [_ => tall + 0.05f, _ => tall + 0.09f], [_ => r * 0.25f, _ => 0.001f], a => a, 1, CORE);
        }
        // A curl is a piece of a flat cone with a painted rim.
        void Curl(float x, float z, float size, float turn, float sweep, int number)
        {
            const int N = 14;
            var at = new Transform3D(new Basis(Vector3.Up, turn) * new Basis(Vector3.Right, 0.35f), new Vector3(x, 0.03f, z));
            foreach (int side in new[] { 1, -1 })
            {
                int first = s.Count;
                for (int i = 0; i <= N; i++)
                {
                    float a = i * sweep / N, wave = 1 + 0.06f * Mathf.Sin(a * 6);
                    var o = new Vector3(Mathf.Cos(a), 0, Mathf.Sin(a));
                    var nn = at.Basis * ((Vector3.Up - o * 0.5f).Normalized() * side);
                    foreach (var (r, y, part) in new[] { (0.05f, 0f, WOOD), (0.19f * wave, 0.05f, WOOD), (0.19f * wave, 0.05f, PAINT), (0.225f * wave, 0.062f, PAINT) })
                        s.Vertex(at * ((o * r + Vector3.Up * (y + i * 0.002f)) * size), nn, new Color((part + 0.5f) / 8, (number + 0.5f) / 8, 0, 1), new Vector2(a, r));
                }
                for (int i = 0; i < N; i++)
                    foreach (int k in new[] { 0, 2 })
                    {
                        int a = first + i * 4 + k, b = a + 4;
                        if (side > 0)
                        {
                            s.Triangle(a, a + 1, b);
                            s.Triangle(b, a + 1, b + 1);
                        }
                        else
                        {
                            s.Triangle(a, b, a + 1);
                            s.Triangle(b, b + 1, a + 1);
                        }
                    }
            }
        }
        Curl(0.22f, 0.26f, 1.0f, 0.6f, 4.6f, 0);
        Curl(-0.28f, -0.24f, 0.8f, 3.4f, 3.8f, 2);
        Curl(-0.36f, 0.32f, 0.6f, 1.9f, 5.2f, 1);
        return s.Build(Look.Pencil);
    }

    // ---- rocks --------------------------------------------------------------------------------

    static Rect2 Cell(int i, int wide = 1) => new((i % 8 + 0.02f) / 8f, (i / 8 + 0.02f) / 8f, (wide - 0.04f) / 8f, 0.96f / 8f);
    static readonly Rect2 PLAIN = new(6.4f / 8, 0.4f / 8, 0.1f / 8, 0.1f / 8);

    static Transform3D Put(float x, float y, float z, float turn = 0, float tiltX = 0, float tiltZ = 0) =>
        new(Basis.FromEuler(new Vector3(tiltX, turn, tiltZ)), new Vector3(x, y, z));

    /// <summary>A die standing on (x, z), showing `up`; the sides opposite each other make seven.</summary>
    static void Die(Sculptor s, float size, Transform3D at, string color, int up = 5)
    {
        int front = up is 1 or 6 ? 2 : 1, right = up is 1 or 6 ? 3 : up is 2 or 5 ? 3 : 2;
        int[] sides = [front, 7 - front, right, 7 - right, up, 7 - up];
        s.RoundBox(Vector3.One * size, size * 0.15f, at.TranslatedLocal(Vector3.Up * size / 2), Sculptor.Trinket(Matter.Plastic, color), Array.ConvertAll(sides, n => Cell(n - 1)), 3);
    }

    static void Block(Sculptor s, float size, Transform3D at, int first) =>
        s.RoundBox(Vector3.One * size, size * 0.055f, at.TranslatedLocal(Vector3.Up * size / 2), Sculptor.Trinket(Matter.Wood, "#ffffff"), [Cell(8 + first % 16), Cell(8 + (first + 5) % 16), Cell(8 + (first + 3) % 16), Cell(8 + (first + 9) % 16), Cell(8 + (first + 6) % 16), PLAIN], 2);

    static void Cube(Sculptor s, float size, Transform3D at) =>
        s.RoundBox(Vector3.One * size, size * 0.05f, at.TranslatedLocal(Vector3.Up * size / 2), Sculptor.Trinket(Matter.Plastic, "#ffffff"), [Cell(32), Cell(33), Cell(34), Cell(35), Cell(36), Cell(37)], 2);

    static void Domino(Sculptor s, float size, Transform3D at, int look)
    {
        var body = Sculptor.Trinket(Matter.Plastic, "#ffffff");
        var edge = Cell(24 + look * 2);
        edge = new Rect2(edge.Position + edge.Size * 0.02f, edge.Size * 0.04f);
        s.RoundBox(new Vector3(size * 2, size, size * 0.3f), size * 0.06f, at.TranslatedLocal(Vector3.Up * size / 2), body, [Cell(24 + look * 2, 2), edge, edge, edge, edge, edge], 2);
    }

    static void Marble(Sculptor s, float r, float x, float z, string color, float y = 0) =>
        s.Ball(new Vector3(x, y + r, z), Vector3.One * r, Sculptor.Trinket(Matter.Glass, color), 12, 18);

    /// <summary>What lies on a tile of rock.</summary>
    public static ArrayMesh[] Rocks()
    {
        var all = new List<ArrayMesh>();
        void Add(Action<Sculptor> make)
        {
            var s = new Sculptor();
            make(s);
            all.Add(s.Build(Look.Trinket));
        }
        Add(s =>
        {
            Block(s, 0.78f, Put(-0.05f, 0, -0.06f, 0.2f), 0);
            Block(s, 0.46f, Put(-0.10f, 0.78f, -0.08f, 0.9f), 6);
            Marble(s, 0.17f, 0.36f, 0.38f, "#3fae8a");
        });
        Add(s =>
        {
            Die(s, 0.74f, Put(-0.10f, 0, -0.10f, 0.35f), "#fbf8f0", 5);
            Die(s, 0.40f, Put(0.34f, 0, 0.30f, -0.5f), "#f3b93a", 3);
            Marble(s, 0.14f, -0.32f, 0.40f, "#5a8fd8");
        });
        Add(s =>
        {
            Marble(s, 0.36f, -0.12f, -0.10f, "#4aa7c9");
            Marble(s, 0.24f, 0.34f, 0.16f, "#e0a23c");
            Marble(s, 0.19f, -0.18f, 0.38f, "#6cba6a");
            Domino(s, 0.32f, Put(0.22f, 0.02f, -0.34f, 0.7f, -1.45f), 0);
        });
        Add(s =>
        {
            Cube(s, 0.80f, Put(-0.02f, 0, -0.05f, 0.55f));
            Marble(s, 0.13f, 0.40f, 0.36f, "#b58be0");
        });
        Add(s =>
        {
            Block(s, 0.66f, Put(-0.14f, 0, -0.12f, -0.25f), 3);
            Block(s, 0.50f, Put(0.30f, 0, 0.28f, 0.5f), 9);
            Die(s, 0.34f, Put(-0.12f, 0.66f, -0.1f, 0.6f), "#4fb3a6", 6);
        });
        Add(s =>
        {
            for (int i = 0; i < 4; i++) Domino(s, 0.38f, Put(-0.02f, 0.01f, -0.34f + i * 0.21f, 0.1f, 0.10f + 0.12f * i), (i + 1) % 4);
            Marble(s, 0.16f, 0.10f, 0.42f, "#58b7a0");
        });
        return [.. all];
    }

    /// <summary>For the middle of a hill of rocks: the same, piled up high.</summary>
    public static ArrayMesh[] Heaps()
    {
        var all = new List<ArrayMesh>();
        for (int k = 0; k < 4; k++)
        {
            var s = new Sculptor();
            Block(s, 0.92f, Put(0, 0, 0, 0.15f * k), k * 3 + 1);
            if (k == 0) Block(s, 0.76f, Put(0.05f, 0.92f, -0.03f, 0.7f), 4);
            else if (k == 1) Die(s, 0.72f, Put(-0.04f, 0.92f, 0.02f, 0.4f), "#fbf8f0", 4);
            else if (k == 2) Cube(s, 0.74f, Put(0.02f, 0.92f, 0.02f, -0.5f));
            else Block(s, 0.80f, Put(-0.03f, 0.92f, 0.04f, 1.1f), 12);
            if (k == 0) Die(s, 0.44f, Put(0.02f, 1.68f, 0, 0.3f), "#8cc45a", 6);
            if (k == 3) Block(s, 0.56f, Put(0.02f, 1.72f, 0, 0.4f), 7);
            all.Add(s.Build(Look.Trinket));
        }
        return [.. all];
    }

    static ArrayMesh bubbles;

    /// <summary>A raft of soap bubbles three tiles wide, the big ones in the middle.</summary>
    public static ArrayMesh Bubbles()
    {
        if (bubbles != null) return bubbles;
        List<Vector3> pos = [], nor = [];
        List<Vector2> uv = [];
        List<int> idx = [];
        var spots = new List<(float x, float z, float r)>();
        for (int i = 0; i < 1400 && spots.Count < 95; i++)
        {
            float a = Look.Hash(i * 3 + 7) * Mathf.Tau, q = 1.42f * Mathf.Sqrt(Look.Hash(i * 3 + 8)), r = Mathf.Lerp(0.34f, 0.07f, Mathf.Clamp(i / 260f + q * 0.25f, 0, 1)) * (0.75f + 0.5f * Look.Hash(i * 3 + 9));
            float x = q * Mathf.Cos(a), z = q * Mathf.Sin(a);
            bool free = true;
            foreach (var o in spots) free &= new Vector2(o.x - x, o.z - z).Length() > (o.r + r) * 0.80f;
            if (free) spots.Add((x, z, r));
        }
        for (int b = 0; b < spots.Count; b++)
        {
            var (x, z, r) = spots[b];
            int rings = r > 0.15f ? 7 : 4, sides = r > 0.15f ? 16 : 10, first = pos.Count;
            for (int i = 0; i <= rings; i++)
                for (int k = 0; k <= sides; k++)
                {
                    float up = Mathf.Pi * 0.55f * i / rings, a = Mathf.Tau * k / sides;
                    var n = new Vector3(Mathf.Sin(up) * Mathf.Cos(a), Mathf.Cos(up), Mathf.Sin(up) * Mathf.Sin(a));
                    pos.Add(new Vector3(x, r * 0.12f, z) + n * r);
                    nor.Add(n);
                    uv.Add(new Vector2(Look.Hash(b * 5 + 3), 0));
                }
            for (int i = 0; i < rings; i++)
                for (int k = 0; k < sides; k++)
                {
                    int a = first + i * (sides + 1) + k, c = a + sides + 1;
                    idx.AddRange([a, a + 1, c, c, a + 1, c + 1]);
                }
        }
        var arrays = new Godot.Collections.Array();
        arrays.Resize((int)Mesh.ArrayType.Max);
        arrays[(int)Mesh.ArrayType.Vertex] = pos.ToArray();
        arrays[(int)Mesh.ArrayType.Normal] = nor.ToArray();
        arrays[(int)Mesh.ArrayType.TexUV2] = uv.ToArray();
        arrays[(int)Mesh.ArrayType.Index] = idx.ToArray();
        bubbles = new ArrayMesh();
        bubbles.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, arrays);
        bubbles.SurfaceSetMaterial(0, Look.Make("bubbles"));
        return bubbles;
    }

    // ---- what lies about --------------------------------------------------------------------------

    static void Scrap(Sculptor s, float x, float z, float size, float turn, Color c, Rect2 cell, float y = 0.012f, float tilt = 0)
    {
        var at = Put(x, y, z, turn, tilt);
        Vector3 P(float a, float b) => at * new Vector3(a * size, 0, b * size);
        s.Quad(P(-1, 1), P(1, 1), P(1, -1), P(-1, -1), at.Basis.Y, c, cell);
    }

    /// <summary>Two by two studs; one stud is a fifth of a tile.</summary>
    static void Brick(Sculptor s, Transform3D at, string color, int wide, int deep, float stud = 0.15f)
    {
        var c = Sculptor.Trinket(Matter.Plastic, color);
        var size = new Vector3(wide * stud, stud * 1.15f, deep * stud);
        s.RoundBox(size, stud * 0.08f, at.TranslatedLocal(Vector3.Up * size.Y / 2), c, null, 2);
        for (int i = 0; i < wide; i++)
            for (int j = 0; j < deep; j++)
            {
                var foot = new Vector3((i + 0.5f - wide / 2f) * stud, size.Y, (j + 0.5f - deep / 2f) * stud);
                s.Tube([at * foot, at * (foot + Vector3.Up * stud * 0.2f)], [stud * 0.31f, stud * 0.30f], 10, c);
            }
    }

    /// <summary>What a child has left lying about: a mesh, its share, and whether it lies too flat for a shadow.</summary>
    public static (ArrayMesh mesh, float share, bool flat, bool snap)[] Litter(int season)
    {
        var all = new List<(ArrayMesh, float, bool, bool)>();
        void Add(float share, bool flat, Action<Sculptor> make)
        {
            var s = new Sculptor();
            make(s);
            all.Add((s.Build(Look.Trinket), share, flat, false));
        }
        static float H(int i) => Look.Hash(i * 7 + 31);
        string[] tints = season == 1 ? ["#eef4fa", "#a9cfe6", "#d8e6f2", "#c3b6e4"] : season == 2 ? ["#d9a441", "#a8552e", "#7f8a3c", "#e8d3a0"] : ["#ffd34d", "#46b8c8", "#f48fb1", "#7cc55c"];
        // Paper confetti.
        Add(season == 1 ? 0.12f : 0.20f, true, s =>
        {
            for (int i = 0; i < 7; i++) Scrap(s, (H(i) - 0.5f) * 0.8f, (H(i + 20) - 0.5f) * 0.8f, 0.030f + 0.015f * H(i + 40), H(i + 60) * 6, Sculptor.Trinket(Matter.Wool, tints[i % 4]), PLAIN, 0.014f + 0.01f * H(i + 80), (H(i + 90) - 0.5f) * 0.5f);
        });
        // Crumbs of a biscuit.
        Add(season == 2 ? 0.26f : 0.16f, false, s =>
        {
            for (int i = 0; i < 8; i++) s.Lump(new Vector3((H(i + 100) - 0.5f) * 0.5f, 0.005f, (H(i + 120) - 0.5f) * 0.5f), Vector3.One * (0.018f + 0.035f * H(i + 140)), 90 + i, 0.35f, Sculptor.Trinket(Matter.Wool, i % 3 == 0 ? "#8a5a32" : "#d6a263"), 4, 6);
        });
        // Stickers; in winter, snowflakes cut from paper. Which one is up to the shader.
        Add(season == 1 ? 0.30f : 0.14f, true, s => Scrap(s, 0, 0, 0.36f, 0, Sculptor.Trinket(Matter.Wool, "#ffffff"), season == 1 ? Cell(48) : Cell(40)));
        // A button with four holes.
        Add(0.12f, false, s =>
        {
            var c = Sculptor.Trinket(Matter.Plastic, season == 1 ? "#8fb8d8" : season == 2 ? "#a86a3a" : "#5cc0b0");
            var dark = Sculptor.Trinket(Matter.Wool, "#2a2620");
            s.Tube([new(0, 0, 0), new(0, 0.045f, 0), new(0, 0.06f, 0)], [0.155f, 0.16f, 0.14f], 20, c, false);
            s.Tube([new(0, 0.06f, 0), new(0, 0.045f, 0)], [0.14f, 0.11f], 20, c);
            for (int i = 0; i < 4; i++)
            {
                var at = new Vector3(i % 2 * 0.07f - 0.035f, 0.045f, i / 2 * 0.07f - 0.035f);
                s.Tube([at, at + Vector3.Up * 0.002f], [0.018f, 0.018f], 8, dark);
            }
        });
        // A paper clip.
        Add(0.13f, false, s =>
        {
            var line = new List<Vector3>();
            void Bend(float x, float z, float r, float from, float to)
            {
                for (int i = 0; i <= 7; i++)
                {
                    float a = Mathf.DegToRad(Mathf.Lerp(from, to, i / 7f));
                    line.Add(new Vector3(x + r * Mathf.Cos(a), 0.018f + line.Count * 0.0006f, z + r * Mathf.Sin(a)));
                }
            }
            line.Add(new Vector3(-0.055f, 0.018f, 0.10f));
            Bend(0, -0.13f, 0.055f, 180, 360);
            Bend(-0.015f, 0.14f, 0.07f, 0, 180);
            Bend(0, -0.19f, 0.085f, 180, 360);
            line.Add(new Vector3(0.085f, 0.035f, 0.08f));
            var r = new float[line.Count];
            Array.Fill(r, 0.013f);
            s.Tube([.. line], r, 6, Sculptor.Trinket(Matter.Metal, "#c9d0d8"));
        });
        // Loose bricks.
        Add(0.13f, false, s => Brick(s, Put(0, 0, 0), tints[0], 2, 2));
        Add(0.10f, false, s =>
        {
            Brick(s, Put(0, 0, 0), tints[1], 4, 2, 0.13f);
            Brick(s, Put(0.36f, 0, 0.2f, 0.8f), tints[3], 1, 1, 0.13f);
        });
        // A ball of wool and a marble.
        Add(0.07f, false, s => s.Ball(new Vector3(0, 0.13f, 0), Vector3.One * 0.14f, Sculptor.Trinket(Matter.Wool, tints[2]), 8, 12));
        Add(0.06f, false, s => Marble(s, 0.12f, 0, 0, season == 2 ? "#c98a3c" : "#4aa7d9"));
        return [.. all];
    }
}
