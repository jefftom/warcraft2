// Small glossy things put together in code: loose bricks, studs, hearts, stars, notes and what is shot.
// Unlike the Sculptor's, their edges are rounded and their light is that of plastic (shaders/toy.gdshaderinc).
using System;
using System.Collections.Generic;
using Godot;

namespace Kop;

/// <summary>What a face of a small toy is made of; goes into UV.x.</summary>
public enum Stuff { Plastic, Gold, Glow, Rubber, Clear, Paper, Chrome, Crystal }

public sealed class Toy
{
    readonly List<Vector3> pos = [], nor = [];
    readonly List<Color> col = [];
    readonly List<Vector2> uv = [];
    readonly List<int> idx = [];
    /// <summary>Where the next parts go.</summary>
    public Transform3D At = Transform3D.Identity;

    public static Color Hex(string hex, float shade = 1)
    {
        var c = new Color(hex).SrgbToLinear();
        return new Color(c.R * shade, c.G * shade, c.B * shade);
    }

    int V(Vector3 p, Vector3 n, Color c, Stuff s)
    {
        pos.Add(At * p);
        nor.Add((At.Basis.Inverse().Transposed() * n).Normalized());
        col.Add(c);
        uv.Add(new Vector2((int)s, 0));
        return pos.Count - 1;
    }

    /// <summary>A triangle that is seen from the side its corners' normals point to.</summary>
    void T(int a, int b, int c)
    {
        var face = (pos[b] - pos[a]).Cross(pos[c] - pos[a]);
        if (face.LengthSquared() < 1e-16f) return;
        if (face.Dot(nor[a] + nor[b] + nor[c]) > 0) (b, c) = (c, b); // Godot's front is clockwise
        idx.Add(a);
        idx.Add(b);
        idx.Add(c);
    }

    void Q(int a, int b, int c, int d)
    {
        T(a, b, c);
        T(a, c, d);
    }

    public Toy Move(float x, float y, float z)
    {
        At = new Transform3D(Basis.Identity, new Vector3(x, y, z));
        return this;
    }

    public Toy Place(Vector3 at, Vector3 turn, float size = 1)
    {
        At = new Transform3D(Basis.FromEuler(turn).Scaled(Vector3.One * size), at);
        return this;
    }

    public Toy Place(Vector3 at, Vector3 turn, Vector3 size)
    {
        At = new Transform3D(Basis.FromEuler(turn) * Basis.FromScale(size), at);
        return this;
    }

    /// <summary>A box with rounded edges around the middle.</summary>
    public Toy Box(float w, float h, float d, Color c, float r = 0.012f, Stuff s = Stuff.Plastic)
    {
        var o = new Vector3(w, h, d) / 2;
        r = Math.Min(r, Math.Min(o.X, Math.Min(o.Y, o.Z)) * 0.9f);
        var v = new int[8, 3];
        for (int i = 0; i < 8; i++)
        {
            var g = new Vector3((i & 1) == 0 ? -1 : 1, (i & 2) == 0 ? -1 : 1, (i & 4) == 0 ? -1 : 1);
            v[i, 0] = V(new Vector3(g.X * o.X, g.Y * (o.Y - r), g.Z * (o.Z - r)), new Vector3(g.X, 0, 0), c, s);
            v[i, 1] = V(new Vector3(g.X * (o.X - r), g.Y * o.Y, g.Z * (o.Z - r)), new Vector3(0, g.Y, 0), c, s);
            v[i, 2] = V(new Vector3(g.X * (o.X - r), g.Y * (o.Y - r), g.Z * o.Z), new Vector3(0, 0, g.Z), c, s);
            T(v[i, 0], v[i, 1], v[i, 2]);
        }
        for (int a = 0; a < 3; a++)
        {
            int p = 1 << ((a + 1) % 3), q = 1 << ((a + 2) % 3), self = 1 << a;
            foreach (int side in new[] { 0, self }) Q(v[side, a], v[side | p, a], v[side | p | q, a], v[side | q, a]);
            // The edges that run along this axis join the other two pairs of faces.
            int m = (a + 1) % 3, n = (a + 2) % 3;
            foreach (int e in new[] { 0, p, q, p | q }) Q(v[e, m], v[e | self, m], v[e | self, n], v[e, n]);
        }
        return this;
    }

    /// <summary>Turned on a lathe around the Y axis: pairs of radius and height, from the bottom up.</summary>
    public Toy Lathe(float[] profile, int sides, Color c, Stuff s = Stuff.Plastic, float crease = 0.6f)
    {
        int n = profile.Length / 2;
        Vector2 P(int i) => new(profile[i * 2], profile[i * 2 + 1]);
        for (int i = 0; i + 1 < n; i++)
        {
            Vector2 a = P(i), b = P(i + 1);
            if ((b - a).LengthSquared() < 1e-12f) continue;
            Vector2 N(int k) => k < 0 || k + 1 >= n ? Vector2.Zero : new Vector2(P(k + 1).Y - P(k).Y, P(k).X - P(k + 1).X).Normalized();
            var own = N(i);
            Vector2 na = own, nb = own;
            if (N(i - 1).Dot(own) > crease) na = (own + N(i - 1)).Normalized();
            if (N(i + 1).Dot(own) > crease) nb = (own + N(i + 1)).Normalized();
            int first = pos.Count;
            for (int k = 0; k <= sides; k++)
            {
                float t = k * Mathf.Tau / sides, x = Mathf.Cos(t), z = Mathf.Sin(t);
                V(new Vector3(a.X * x, a.Y, a.X * z), new Vector3(na.X * x, na.Y, na.X * z), c, s);
                V(new Vector3(b.X * x, b.Y, b.X * z), new Vector3(nb.X * x, nb.Y, nb.X * z), c, s);
            }
            for (int k = 0; k < sides; k++) Q(first + k * 2, first + k * 2 + 1, first + k * 2 + 3, first + k * 2 + 2);
        }
        return this;
    }

    /// <summary>A ball, or an egg.</summary>
    public Toy Ball(float rx, float ry, float rz, Color c, Stuff s = Stuff.Plastic, int sides = 12, int rings = 8)
    {
        int first = pos.Count;
        for (int i = 0; i <= rings; i++)
            for (int k = 0; k <= sides; k++)
            {
                float a = Mathf.Pi * i / rings, b = Mathf.Tau * k / sides;
                var d = new Vector3(Mathf.Sin(a) * Mathf.Cos(b), Mathf.Cos(a), Mathf.Sin(a) * Mathf.Sin(b));
                V(d * new Vector3(rx, ry, rz), d / new Vector3(rx, ry, rz), c, s);
            }
        for (int i = 0; i < rings; i++)
            for (int k = 0; k < sides; k++)
            {
                int a = first + i * (sides + 1) + k;
                Q(a, a + 1, a + sides + 2, a + sides + 1);
            }
        return this;
    }

    public Toy Ball(float r, Color c, Stuff s = Stuff.Plastic, int sides = 12, int rings = 8) => Ball(r, r, r, c, s, sides, rings);

    /// <summary>A tube through points, with a radius at each and closed ends. Its color may run over into another.</summary>
    public Toy Tube(Vector3[] at, float[] r, int sides, Color c, Stuff s = Stuff.Plastic, Color? to = null)
    {
        int first = pos.Count;
        var x = Vector3.Zero;
        for (int i = 0; i < at.Length; i++)
        {
            var dir = (at[Math.Min(i + 1, at.Length - 1)] - at[Math.Max(i - 1, 0)]).Normalized();
            x = i == 0 ? dir.Cross(Math.Abs(dir.Y) > 0.9f ? Vector3.Right : Vector3.Up).Normalized() : (x - dir * x.Dot(dir)).Normalized();
            var y = dir.Cross(x);
            for (int k = 0; k <= sides; k++)
            {
                float a = k * Mathf.Tau / sides;
                var n = x * Mathf.Cos(a) + y * Mathf.Sin(a);
                V(at[i] + n * r[i], n, to is { } other ? c.Lerp(other, i / (at.Length - 1f)) : c, s);
            }
        }
        for (int i = 0; i + 1 < at.Length; i++)
            for (int k = 0; k < sides; k++)
            {
                int a = first + i * (sides + 1) + k;
                Q(a, a + 1, a + sides + 2, a + sides + 1);
            }
        foreach (int end in new[] { 0, at.Length - 1 })
        {
            var way = (end == 0 ? at[0] - at[1] : at[^1] - at[^2]).Normalized();
            int row = first + end * (sides + 1);
            var rim = new Vector3[sides];
            for (int k = 0; k < sides; k++) rim[k] = At.AffineInverse() * pos[row + k];
            var tint = end > 0 && to is { } last ? last : c;
            int mid = V(at[end], way, tint, s);
            for (int k = 0; k < sides; k++) V(rim[k], way, tint, s);
            for (int k = 0; k < sides; k++) T(mid, mid + 1 + k, mid + 1 + (k + 1) % sides);
        }
        return this;
    }

    /// <summary>A flat shape, cut out along x and y, `d` thick along z, puffed up toward its middle if asked for.</summary>
    public Toy Cut(Vector2[] edge, float d, Color c, Stuff s = Stuff.Plastic, float r = 0.02f, float puff = 0)
    {
        int n = edge.Length;
        float turn = 0;
        var mid = Vector2.Zero;
        for (int i = 0; i < n; i++)
        {
            turn += edge[i].Cross(edge[(i + 1) % n]);
            mid += edge[i] / n;
        }
        if (turn < 0) edge = [.. System.Linq.Enumerable.Reverse(edge)];
        var outward = new Vector2[n];
        for (int i = 0; i < n; i++)
        {
            Vector2 a = (edge[i] - edge[(i + n - 1) % n]).Normalized(), b = (edge[(i + 1) % n] - edge[i]).Normalized();
            var m = new Vector2(a.Y + b.Y, -a.X - b.X).Normalized();
            outward[i] = m / Math.Max(0.45f, m.Dot(new Vector2(b.Y, -b.X)));
        }
        var inner = new Vector2[n];
        for (int i = 0; i < n; i++) inner[i] = edge[i] - outward[i] * r;
        var tris = Geometry2D.TriangulatePolygon(inner);
        foreach (int side in new[] { 1, -1 })
        {
            float h = d / 2;
            int first = pos.Count;
            for (int i = 0; i < n; i++) V(new Vector3(inner[i].X, inner[i].Y, h * side), puff > 0 ? new Vector3(outward[i].X * 0.8f, outward[i].Y * 0.8f, side) : new Vector3(0, 0, side), c, s);
            if (puff > 0)
            {
                int top = V(new Vector3(mid.X, mid.Y, (h + puff) * side), new Vector3(0, 0, side), c, s);
                for (int i = 0; i < n; i++) T(top, first + i, first + (i + 1) % n);
            }
            else for (int i = 0; i + 2 < tris.Length; i += 3) T(first + tris[i], first + tris[i + 1], first + tris[i + 2]);
            int rim = pos.Count;
            for (int i = 0; i < n; i++)
            {
                V(new Vector3(inner[i].X, inner[i].Y, h * side), new Vector3(outward[i].X * 0.35f, outward[i].Y * 0.35f, side), c, s);
                V(new Vector3(edge[i].X, edge[i].Y, 0), new Vector3(outward[i].X, outward[i].Y, side * 0.1f), c, s);
            }
            for (int i = 0; i < n; i++)
            {
                int k = (i + 1) % n;
                Q(rim + i * 2, rim + i * 2 + 1, rim + k * 2 + 1, rim + k * 2);
            }
        }
        return this;
    }

    public static Vector2[] Star(int points, float outer, float inner)
    {
        var p = new Vector2[points * 2];
        for (int i = 0; i < p.Length; i++)
        {
            float a = Mathf.Pi / 2 + i * Mathf.Pi / points;
            p[i] = new Vector2(Mathf.Cos(a), Mathf.Sin(a)) * (i % 2 == 0 ? outer : inner);
        }
        return p;
    }

    public static Vector2[] Heart(float size, int n = 26)
    {
        var p = new Vector2[n];
        for (int i = 0; i < n; i++)
        {
            float a = Mathf.Tau * (i + 0.5f) / n, s = Mathf.Sin(a);
            p[i] = new Vector2(16 * s * s * s, 13 * Mathf.Cos(a) - 5 * Mathf.Cos(2 * a) - 2 * Mathf.Cos(3 * a) - Mathf.Cos(4 * a)) / 17 * size;
        }
        return p;
    }

    public ArrayMesh Build(Material material, ArrayMesh into = null)
    {
        var arrays = new Godot.Collections.Array();
        arrays.Resize((int)Mesh.ArrayType.Max);
        arrays[(int)Mesh.ArrayType.Vertex] = pos.ToArray();
        arrays[(int)Mesh.ArrayType.Normal] = nor.ToArray();
        arrays[(int)Mesh.ArrayType.Color] = col.ToArray();
        arrays[(int)Mesh.ArrayType.TexUV] = uv.ToArray();
        arrays[(int)Mesh.ArrayType.Index] = idx.ToArray();
        into ??= new ArrayMesh();
        into.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, arrays);
        into.SurfaceSetMaterial(into.GetSurfaceCount() - 1, material);
        return into;
    }

    // ---- bricks ------------------------------------------------------------------------

    /// <summary>The width of one stud, and the heights of a brick and a plate, in tiles.</summary>
    public const float PITCH = 0.2f, BRICK = 0.24f, PLATE = 0.08f, STUD = 0.042f;

    /// <summary>A brick of w by d studs and so many plates high, around its middle, studs and all.</summary>
    public Toy Brick(int w, int d, int plates, Color c, bool round = false)
    {
        float h = plates * PLATE, low = -(h + STUD) / 2;
        var dark = new Color(c.R * 0.3f, c.G * 0.3f, c.B * 0.3f);
        if (round)
        {
            float r = PITCH / 2 - 0.004f;
            Move(0, low, 0).Lathe([0, 0.004f, r * 0.72f, 0.004f, r * 0.76f, 0, r - 0.01f, 0, r, 0.01f, r, h - 0.014f, r - 0.014f, h, 0, h], 14, c);
        }
        else
        {
            Move(0, low + h / 2, 0).Box(w * PITCH - 0.006f, h - 0.003f, d * PITCH - 0.006f, c, 0.014f);
            // It is hollow, seen from below.
            Move(0, low - 0.0005f, 0).Box(w * PITCH - 0.06f, 0.004f, d * PITCH - 0.06f, dark, 0.0001f);
            for (int i = 0; i + 1 < w; i++) for (int k = 0; k + 1 < d; k++) Move((i + 1 - w / 2f) * PITCH, low - 0.002f, (k + 1 - d / 2f) * PITCH).Lathe([0.066f, 0.004f, 0.066f, 0, 0.044f, 0, 0.044f, 0.004f], 10, c);
        }
        for (int i = 0; i < w; i++)
            for (int k = 0; k < d; k++)
                Move((i + 0.5f - w / 2f) * PITCH, low + h - 0.002f, (k + 0.5f - d / 2f) * PITCH).Lathe([0.06f, 0, 0.06f, STUD - 0.008f, 0.053f, STUD, 0, STUD], 10, c);
        return this;
    }

    /// <summary>A roof brick: one stud, and a slant.</summary>
    public Toy Slope(Color c)
    {
        float h = BRICK, low = -(h + STUD) / 2, w = PITCH / 2 - 0.003f;
        Move(0, low, 0);
        // The outline from the side, given thickness: (z, y).
        Vector2[] edge = [new(-PITCH, 0), new(PITCH - 0.01f, 0), new(PITCH - 0.01f, 0.05f), new(0, h), new(-PITCH, h)];
        At = new Transform3D(new Basis(Vector3.Up, -Mathf.Pi / 2), new Vector3(0, low, 0));
        Cut(edge, w * 2, c, Stuff.Plastic, 0.012f);
        return Move(0, low + h - 0.002f, -PITCH / 2).Lathe([0.06f, 0, 0.06f, STUD - 0.008f, 0.053f, STUD, 0, STUD], 10, c);
    }

    /// <summary>Two pointed ends and flat faces between: a cut gem, standing upright.</summary>
    public Toy Gem(float r, float up, float down, int sides, Color c, Stuff s = Stuff.Crystal)
    {
        for (int k = 0; k < sides; k++)
        {
            float a = k * Mathf.Tau / sides, b = (k + 1) * Mathf.Tau / sides;
            Vector3 p = new(Mathf.Cos(a) * r, 0, Mathf.Sin(a) * r), q = new(Mathf.Cos(b) * r, 0, Mathf.Sin(b) * r);
            foreach (float y in new[] { up, -down })
            {
                var tip = new Vector3(0, y, 0);
                var n = (p - tip).Cross(q - tip).Normalized();
                if (n.Dot(p + q) < 0) n = -n;
                T(V(p, n, c, s), V(q, n, c, s), V(tip, n, c, s));
            }
        }
        return this;
    }

    /// <summary>A golden stud, worth a coin: it stands on its edge and shows its face along z.</summary>
    public Toy Stud(Color c, Stuff s = Stuff.Gold)
    {
        foreach (int side in new[] { 1, -1 })
        {
            At = new Transform3D(new Basis(Vector3.Right, side * Mathf.Pi / 2), Vector3.Zero);
            Lathe([0.12f, 0, 0.12f, 0.018f, 0.108f, 0.03f, 0.084f, 0.03f, 0.078f, 0.022f, 0.066f, 0.022f, 0.062f, 0.044f, 0.054f, 0.05f, 0, 0.05f], 18, c, s);
        }
        return this;
    }
}
