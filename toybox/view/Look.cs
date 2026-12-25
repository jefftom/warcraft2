// Materials, textures and small meshes that everything in the picture shares.
using System;
using System.Collections.Generic;
using Godot;
using Kop.Rules;

namespace Kop;

public enum Kind { Stone, Wood, Thatch, TeamRoof, TeamCloth, Plaster, Metal, Gold, Cloth, Leaf, Rock, Dirt, Glow, Slate, Bone, Skin }

public static class Look
{
    public static Texture2D Noise, Waves, Suds;
    static Texture2D foam, felt, boards, inlays, toys;
    static Texture2DArray stuff;
    static readonly Dictionary<string, Shader> shaders = [];

    public static void Load()
    {
        if (Noise != null) return;
        Texture2D T(string n) => GD.Load<Texture2D>($"res://assets/textures/{n}.webp");
        Noise = T("noise");
        Waves = T("waves");
        Suds = T("suds");
        (foam, felt, boards, inlays, toys) = (T("foam"), T("felt"), T("boards"), T("inlays"), T("toys"));
        stuff = Stack(["stuff_stone", "stuff_wood", "stuff_thatch", "stuff_tiles", "stuff_cloth", "stuff_plaster", "stuff_metal", "stuff_rock"]);
    }

    static Texture2DArray Stack(string[] names)
    {
        var images = new Godot.Collections.Array<Image>();
        foreach (var n in names) images.Add(GD.Load<Texture2D>($"res://assets/textures/{n}.webp").GetImage());
        var a = new Texture2DArray();
        a.CreateFromImages(images);
        return a;
    }

    public static ShaderMaterial Make(string shader)
    {
        if (!shaders.TryGetValue(shader, out var s)) shaders[shader] = s = GD.Load<Shader>($"res://shaders/{shader}.gdshader");
        var m = new ShaderMaterial { Shader = s };
        switch (shader)
        {
            case "bedroom":
                m.SetShaderParameter("foam_tex", foam);
                m.SetShaderParameter("felt_tex", felt);
                m.SetShaderParameter("boards_tex", boards);
                m.SetShaderParameter("inlays_tex", inlays);
                m.SetShaderParameter("waves", Waves);
                break;
            case "ground" or "water":
                m.SetShaderParameter("waves", Waves);
                break;
            case "bath":
                m.SetShaderParameter("waves", Waves);
                m.SetShaderParameter("suds", Suds);
                break;
            case "trinket":
                m.SetShaderParameter("faces", toys);
                break;
            case "solid":
                m.SetShaderParameter("stuff_tex", stuff);
                break;
        }
        if (shader == "engine") m.SetShaderParameter("stuff_tex", stuff);
        if (Asks(s, "noise_tex")) m.SetShaderParameter("noise_tex", Noise);
        return m;
    }

    /// <summary>Whether a shader has a uniform of that name.</summary>
    static bool Asks(Shader s, string name)
    {
        foreach (var u in s.GetShaderUniformList()) if (u.AsGodotDictionary()["name"].AsString() == name) return true;
        return false;
    }

    static ShaderMaterial solid;
    public static ShaderMaterial Solid => solid ??= Make("solid");

    static ShaderMaterial trinket, pencil;
    /// <summary>For things of plastic, wood, glass and wool whose mesh says which by the alpha of its color: see Matter.</summary>
    public static ShaderMaterial Trinket => trinket ??= Make("trinket");
    public static ShaderMaterial Pencil => pencil ??= Make("pencil");

    static StandardMaterial3D glass;
    public static StandardMaterial3D Glass => glass ??= new StandardMaterial3D { Transparency = BaseMaterial3D.TransparencyEnum.Alpha, AlbedoColor = new Color(0.7f, 0.95f, 0.85f, 0.28f), Roughness = 0.08f, Metallic = 0.1f, MetallicSpecular = 0.8f, CullMode = BaseMaterial3D.CullModeEnum.Disabled };

    public static Color Hex(string hex) => new(hex);
    public static Color Team(int owner) => Hex(RuleData.Current.TeamColors[owner.ToString()].Main);
    public static Color TeamLine(int owner) => Hex(RuleData.Current.TeamColors[owner.ToString()].Line ?? "#e8d9a8");
    /// <summary>The team's color as it should come out on cloth and roofs: linear, a little deeper.</summary>
    public static Color TeamPaint(int owner)
    {
        var c = Team(owner).SrgbToLinear();
        return new Color(c.R, c.G, c.B);
    }

    /// <summary>Deterministic numbers from 0 to 1, for scattering things.</summary>
    public static float Hash(int n)
    {
        unchecked
        {
            uint h = (uint)n * 2654435761u;
            h ^= h >> 15;
            h *= 2246822519u;
            h ^= h >> 13;
            h *= 3266489917u;
            h ^= h >> 16;
            return h / 4294967296f;
        }
    }
}

/// <summary>Puts a mesh together from simple parts; the alpha of each color says what stuff it is.</summary>
public sealed class Sculptor
{
    readonly List<Vector3> pos = [], nor = [];
    readonly List<Color> col = [];
    readonly List<Vector2> uv = [];
    readonly List<int> idx = [];

    public static Color Paint(Kind k, string hex, float shade = 1)
    {
        var c = new Color(hex).SrgbToLinear();
        return new Color(c.R * shade, c.G * shade, c.B * shade, ((int)k + 0.5f) / 16f);
    }

    /// <summary>The same for toys, drawn with Look.Trinket.</summary>
    public static Color Trinket(Matter k, string hex)
    {
        var c = new Color(hex).SrgbToLinear();
        return new Color(c.R, c.G, c.B, ((int)k + 0.5f) / 8f);
    }

    public int Count => pos.Count;

    public int Vertex(Vector3 p, Vector3 n, Color c, Vector2 t = default)
    {
        pos.Add(p);
        nor.Add(n);
        col.Add(c);
        uv.Add(t);
        return pos.Count - 1;
    }

    public void Triangle(int a, int b, int c)
    {
        idx.Add(a);
        idx.Add(b);
        idx.Add(c);
    }

    public void Quad(Vector3 a, Vector3 b, Vector3 c, Vector3 d, Vector3 n, Color k, Rect2? t = null)
    {
        var r = t ?? new Rect2(0, 0, 1, 1);
        int i = Vertex(a, n, k, r.Position + new Vector2(0, r.Size.Y));
        Vertex(b, n, k, r.End);
        Vertex(c, n, k, r.Position + new Vector2(r.Size.X, 0));
        Vertex(d, n, k, r.Position);
        Triangle(i, i + 2, i + 1);
        Triangle(i, i + 3, i + 2);
    }

    /// <summary>A tube through points, with a radius at each.</summary>
    public void Tube(Vector3[] at, float[] r, int sides, Color c, bool cap = true)
    {
        int first = Count;
        for (int i = 0; i < at.Length; i++)
        {
            var dir = (at[Math.Min(i + 1, at.Length - 1)] - at[Math.Max(i - 1, 0)]).Normalized();
            var x = dir.Cross(Math.Abs(dir.Y) > 0.9f ? Vector3.Right : Vector3.Up).Normalized();
            var y = dir.Cross(x);
            for (int s = 0; s < sides; s++)
            {
                float a = s * Mathf.Tau / sides;
                var n = x * Mathf.Cos(a) + y * Mathf.Sin(a);
                Vertex(at[i] + n * r[i], n, c);
            }
        }
        for (int i = 0; i + 1 < at.Length; i++)
            for (int s = 0; s < sides; s++)
            {
                int a = first + i * sides + s, b = first + i * sides + (s + 1) % sides;
                Triangle(a, a + sides, b);
                Triangle(b, a + sides, b + sides);
            }
        if (!cap) return;
        var top = (at[^1] - at[^2]).Normalized();
        int mid = Vertex(at[^1], top, c);
        int ring = Count;
        for (int s = 0; s < sides; s++) Vertex(pos[first + (at.Length - 1) * sides + s], top, c);
        for (int s = 0; s < sides; s++) Triangle(mid, ring + (s + 1) % sides, ring + s);
    }

    public void Box(Vector3 size, Transform3D at, Color c)
    {
        var h = size / 2;
        foreach (var n in new[] { Vector3.Right, Vector3.Left, Vector3.Up, Vector3.Down, Vector3.Back, Vector3.Forward })
        {
            var u = Math.Abs(n.Y) > 0.5f ? Vector3.Right : n.Cross(Vector3.Up);
            var v = n.Cross(u);
            Vector3 P(float a, float b) => at * ((n + u * a + v * b) * h);
            var nn = (at.Basis * n).Normalized();
            int i = Vertex(P(-1, -1), nn, c);
            Vertex(P(1, -1), nn, c);
            Vertex(P(1, 1), nn, c);
            Vertex(P(-1, 1), nn, c);
            Triangle(i, i + 2, i + 1);
            Triangle(i, i + 3, i + 2);
        }
    }

    /// <summary>A box with rounded edges. Its faces, front back right left top bottom, may each have a part of the picture.</summary>
    public void RoundBox(Vector3 size, float r, Transform3D at, Color c, Rect2[] faces = null, int steps = 2)
    {
        var h = size / 2;
        var inner = h - Vector3.One * r;
        int f = 0;
        // Points across a side: `steps` around each edge, the flat part between them.
        int n = steps * 2 + 2;
        foreach (var way in new[] { Vector3.Back, Vector3.Forward, Vector3.Right, Vector3.Left, Vector3.Up, Vector3.Down })
        {
            var u = Math.Abs(way.Y) > 0.5f ? Vector3.Right : Vector3.Up.Cross(way);
            var v = way.Y > 0.5f ? Vector3.Forward : way.Y < -0.5f ? Vector3.Back : Vector3.Up;
            float hu = Math.Abs(u.Dot(h)), hv = Math.Abs(v.Dot(h));
            var part = faces?[f++] ?? new Rect2(6.4f / 8, 0.4f / 8, 0.1f / 8, 0.1f / 8);
            int first = Count;
            float At(int i, float half) => i <= steps ? -half + r * (1 - Mathf.Tan(Mathf.Pi / 4 * (1 - i / (float)steps))) : half - r * (1 - Mathf.Tan(Mathf.Pi / 4 * (1 - (n - 1 - i) / (float)steps)));
            for (int j = 0; j < n; j++)
                for (int i = 0; i < n; i++)
                {
                    float a = At(i, hu), b = At(j, hv);
                    var p = way * Math.Abs(way.Dot(h)) + u * a + v * b;
                    var core = p.Clamp(-inner, inner);
                    var nn = (p - core).Normalized();
                    Vertex(at * (core + nn * r), (at.Basis * nn).Normalized(), c, part.Position + new Vector2((a / hu + 1) / 2, (1 - b / hv) / 2) * part.Size);
                }
            for (int j = 0; j + 1 < n; j++)
                for (int i = 0; i + 1 < n; i++)
                {
                    int a = first + j * n + i, b = a + n;
                    Triangle(a, b, a + 1);
                    Triangle(b, b + 1, a + 1);
                }
        }
    }

    public void Ball(Vector3 at, Vector3 size, Color c, int rings = 8, int sides = 12)
    {
        int first = Count;
        for (int i = 0; i <= rings; i++)
            for (int k = 0; k <= sides; k++)
            {
                float a = Mathf.Pi * i / rings, b = Mathf.Tau * k / sides;
                var n = new Vector3(Mathf.Sin(a) * Mathf.Cos(b), Mathf.Cos(a), Mathf.Sin(a) * Mathf.Sin(b));
                Vertex(at + n * size, n, c, new Vector2(6.45f / 8, 0.45f / 8));
            }
        for (int i = 0; i < rings; i++)
            for (int k = 0; k < sides; k++)
            {
                int a = first + i * (sides + 1) + k, b = a + sides + 1;
                Triangle(a, a + 1, b);
                Triangle(b, a + 1, b + 1);
            }
    }

    public void Beam(Vector3 a, Vector3 b, float w, Color c)
    {
        var d = (b - a).Normalized();
        var x = d.Cross(Math.Abs(d.Y) > 0.9f ? Vector3.Right : Vector3.Up).Normalized();
        Box(new Vector3(w, (b - a).Length(), w), new Transform3D(new Basis(x, d, x.Cross(d)), (a + b) / 2), c);
    }

    /// <summary>A lump: a ball pushed in and out, flattened at the bottom.</summary>
    public void Lump(Vector3 at, Vector3 size, int seed, float rough, Color c, int rings = 7, int sides = 10)
    {
        int first = Count;
        Vector3 At(int i, int s)
        {
            float th = Mathf.Pi * i / rings, ph = Mathf.Tau * (s % sides) / sides;
            var d = new Vector3(Mathf.Sin(th) * Mathf.Cos(ph), Mathf.Cos(th), Mathf.Sin(th) * Mathf.Sin(ph));
            float r = 1;
            // A few flat cuts make a stone of it.
            for (int k = 0; k < 9; k++)
            {
                var n = new Vector3(Look.Hash(seed * 31 + k * 3) - 0.5f, Look.Hash(seed * 31 + k * 3 + 1) - 0.35f, Look.Hash(seed * 31 + k * 3 + 2) - 0.5f).Normalized();
                float cut = 1 - rough * (0.35f + 0.65f * Look.Hash(seed * 17 + k));
                float along = d.Dot(n);
                if (along > 0.01f) r = Math.Min(r, cut / along);
            }
            var p = d * r * size;
            if (p.Y < 0) p.Y *= 0.35f;
            return at + p;
        }
        for (int i = 0; i <= rings; i++)
            for (int s = 0; s <= sides; s++)
            {
                var p = At(i, s);
                var a = At(Math.Clamp(i + 1, 0, rings), s) - At(Math.Clamp(i - 1, 0, rings), s);
                var b = At(i == 0 ? 1 : i == rings ? rings - 1 : i, s + 1) - At(i == 0 ? 1 : i == rings ? rings - 1 : i, s + sides - 1);
                var n = i == 0 ? Vector3.Up : i == rings ? Vector3.Down : b.Cross(a).Normalized();
                if (n.Dot(p - at) < 0) n = -n;
                Vertex(p, n, c);
            }
        int row = sides + 1;
        for (int i = 0; i < rings; i++)
            for (int s = 0; s < sides; s++)
            {
                int a = first + i * row + s;
                Triangle(a, a + 1, a + row);
                Triangle(a + 1, a + row + 1, a + row);
            }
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
}

/// <summary>Many copies of a mesh whose places and data are written anew every frame.</summary>
public sealed class Swarm
{
    const int STRIDE = 20; // 12 for the place, 4 for the color, 4 for the rest
    public readonly MultiMeshInstance3D Node;
    readonly MultiMesh mm;
    float[] data;
    public int Count;

    public Swarm(Mesh mesh, int capacity, Aabb box, Material material = null)
    {
        mm = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseColors = true, UseCustomData = true, Mesh = mesh, CustomAabb = box };
        mm.InstanceCount = capacity;
        mm.VisibleInstanceCount = 0;
        data = new float[capacity * STRIDE];
        Node = new MultiMeshInstance3D { Multimesh = mm, MaterialOverride = material, GIMode = GeometryInstance3D.GIModeEnum.Disabled };
    }

    public void Begin() => Count = 0;

    public Span<float> Next()
    {
        if (Count * STRIDE == data.Length)
        {
            Array.Resize(ref data, data.Length * 2);
            mm.InstanceCount = data.Length / STRIDE;
        }
        return data.AsSpan(Count++ * STRIDE, STRIDE);
    }

    public static void Place(Span<float> d, in Transform3D t)
    {
        d[0] = t.Basis.X.X; d[1] = t.Basis.Y.X; d[2] = t.Basis.Z.X; d[3] = t.Origin.X;
        d[4] = t.Basis.X.Y; d[5] = t.Basis.Y.Y; d[6] = t.Basis.Z.Y; d[7] = t.Origin.Y;
        d[8] = t.Basis.X.Z; d[9] = t.Basis.Y.Z; d[10] = t.Basis.Z.Z; d[11] = t.Origin.Z;
    }

    public static void Paint(Span<float> d, Color c, float x, float y, float z, float w)
    {
        d[12] = c.R; d[13] = c.G; d[14] = c.B; d[15] = c.A;
        d[16] = x; d[17] = y; d[18] = z; d[19] = w;
    }

    public void Add(in Transform3D t, Color c, float x, float y, float z, float w)
    {
        var d = Next();
        Place(d, t);
        Paint(d, c, x, y, z, w);
    }

    public void CopyFrom(Swarm other)
    {
        if (data.Length != other.data.Length)
        {
            data = new float[other.data.Length];
            mm.InstanceCount = data.Length / STRIDE;
        }
        other.data.AsSpan(0, other.Count * STRIDE).CopyTo(data);
        Count = other.Count;
    }

    public void End()
    {
        mm.VisibleInstanceCount = Count;
        Node.Visible = Count > 0;
        if (Count > 0) RenderingServer.MultimeshSetBuffer(mm.GetRid(), data);
    }
}
