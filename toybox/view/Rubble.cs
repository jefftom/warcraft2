// Loose bricks and other small things: whatever breaks here falls apart into them. They fly, bounce, lie
// about for a while and are gone. Only to be looked at: the rules know nothing of them.
// Each is written down once, when it is thrown; from then on the graphics card works out by itself where
// it is (shaders/bits.gdshader), so that thousands of them cost the processor nothing.
using System;
using System.Collections.Generic;
using Godot;

namespace Kop;

/// <summary>What can be thrown.</summary>
public enum Bit { Brick, Brick2, Brick4, Plate, Plate2, Round, Slope, Stud, Heart, Star, Paper, Note, Plaster, Chili, Feather, Petal, Shaving, Drop, Bone, Acorn, Bubble, Flower, Carrot, Chicken, Fish, Plunger, Pea, Cork, Plane, Tennis, Cabbage, Paperball, Berry, Arrow, Leafarrow, Axe, Spear, Leafspear, Cannonball, Balloonskin, Flame, Roundlet, Shard, Cross, Leaf }

/// <summary>How it moves: see shaders/bits.gdshader.</summary>
public enum Way { Bounce, Hop, Rise, Flutter, Stand, Home, Dart }

public sealed partial class Rubble : Node3D
{
    const int STRIDE = 20;

    /// <summary>All copies of one shape, in a ring: when it is full, the oldest make room.</summary>
    sealed class Bin
    {
        public MultiMeshInstance3D Node;
        public MultiMesh Mesh;
        public ShaderMaterial Look;
        public float[] Data;
        public int Next, Used;
        public float Until, High;
        public bool Fresh;
    }

    readonly Battle battle;
    readonly Bin[] bins = new Bin[Enum.GetValues<Bit>().Length];
    readonly Random rng = new(11);
    readonly List<(float at, Vector3 where, float size)> plops = [];
    float now;

    float F() => (float)rng.NextDouble();
    float S() => (float)rng.NextDouble() * 2 - 1;

    /// <summary>How much of everything there is, by the quality chosen.</summary>
    static float Plenty => new[] { 0.35f, 0.65f, 1, 1 }[Settings.Quality];
    static bool Moon => Extras.On("moonjump");

    public Rubble(Battle battle)
    {
        this.battle = battle;
        Name = "Rubble";
    }

    static readonly Dictionary<Bit, (Mesh mesh, Vector3 extent)> shapes = [];

    static int Room(Bit b) => b switch
    {
        Bit.Brick or Bit.Brick2 => 1000,
        Bit.Brick4 or Bit.Plate or Bit.Plate2 or Bit.Paper => 700,
        Bit.Round or Bit.Stud or Bit.Drop or Bit.Roundlet or Bit.Shard => 500,
        Bit.Slope or Bit.Shaving or Bit.Petal or Bit.Flame or Bit.Leaf => 300,
        _ => 160,
    };

    static (Mesh, Vector3) Shape(Bit b)
    {
        if (shapes.TryGetValue(b, out var s)) return s;
        if (b >= Bit.Chicken && b < Bit.Balloonskin)
        {
            // The same toy that has just been shot.
            var shot = Puffs.Model(b.ToString().ToLowerInvariant()).Item1;
            return shapes[b] = (shot, shot.GetAabb().Size / 2);
        }
        var t = new Toy();
        var w = Colors.White;
        switch (b)
        {
            case Bit.Brick: t.Brick(1, 1, 3, w); break;
            case Bit.Brick2: t.Brick(1, 2, 3, w); break;
            case Bit.Brick4: t.Brick(2, 2, 3, w); break;
            case Bit.Plate: t.Brick(1, 1, 1, w); break;
            case Bit.Plate2: t.Brick(1, 2, 1, w); break;
            case Bit.Round: t.Brick(1, 1, 3, w, true); break;
            case Bit.Slope: t.Slope(w); break;
            case Bit.Stud: t.Stud(w); break;
            case Bit.Heart: t.Cut(Toy.Heart(0.12f), 0.05f, w, Stuff.Plastic, 0.03f, 0.022f); break;
            case Bit.Star: t.Cut(Toy.Star(5, 0.13f, 0.062f), 0.045f, w, Stuff.Plastic, 0.02f, 0.03f); break;
            case Bit.Paper: t.Box(0.07f, 0.045f, 0.004f, w, 0.001f, Stuff.Paper); break;
            case Bit.Note:
                t.Place(new Vector3(-0.05f, -0.08f, 0), new Vector3(0, 0, 0.35f)).Ball(0.05f, 0.037f, 0.03f, w);
                t.Move(-0.008f, 0.03f, 0).Box(0.018f, 0.23f, 0.018f, w, 0.006f);
                t.Place(new Vector3(0.03f, 0.105f, 0), new Vector3(0, 0, -0.6f)).Box(0.1f, 0.036f, 0.02f, w, 0.01f);
                break;
            case Bit.Plaster:
                // Two sticking-plasters crossed, each with its pad.
                foreach (float a in new[] { 0.785f, -0.785f })
                {
                    float z = a > 0 ? 0 : 0.012f;
                    t.Place(new Vector3(0, 0, z), new Vector3(0, 0, a)).Box(0.26f, 0.085f, 0.014f, w, 0.006f, Stuff.Rubber);
                }
                t.Place(new Vector3(0, 0, 0.022f), new Vector3(0, 0, -0.785f)).Box(0.085f, 0.075f, 0.012f, new Color(1.25f, 1.35f, 1.5f), 0.004f, Stuff.Paper);
                break;
            case Bit.Chili:
                t.Tube([new(0, 0.10f, 0), new(0.005f, 0.06f, 0), new(0.01f, 0.0f, 0), new(0.0f, -0.07f, 0), new(-0.035f, -0.125f, 0), new(-0.07f, -0.15f, 0)], [0.02f, 0.042f, 0.044f, 0.032f, 0.017f, 0.003f], 9, new Color(0.75f, 0.02f, 0.01f));
                t.Tube([new(0, 0.095f, 0), new(0, 0.11f, 0), new(0.012f, 0.16f, 0)], [0.034f, 0.016f, 0.009f], 7, new Color(0.05f, 0.3f, 0.03f));
                break;
            case Bit.Feather:
                t.Cut([new(0, -0.13f), new(0.03f, -0.06f), new(0.042f, 0.03f), new(0.022f, 0.11f), new(0, 0.13f), new(-0.03f, 0.09f), new(-0.038f, 0), new(-0.022f, -0.07f)], 0.008f, w, Stuff.Paper, 0.004f);
                break;
            case Bit.Petal: t.Cut([new(0, -0.05f), new(0.034f, -0.01f), new(0.036f, 0.03f), new(0.012f, 0.05f), new(-0.02f, 0.046f), new(-0.038f, 0.015f), new(-0.026f, -0.02f)], 0.008f, w, Stuff.Paper, 0.004f); break;
            case Bit.Shaving:
                // A curl from the pencil sharpener: wood with a rim of paint.
                {
                    var at = new Vector3[9];
                    var r = new float[9];
                    for (int i = 0; i < 9; i++)
                    {
                        float a = i * 0.62f;
                        (at[i], r[i]) = (new Vector3(Mathf.Cos(a) * (0.03f + i * 0.004f), Mathf.Sin(a) * (0.03f + i * 0.004f), i * 0.004f), 0.011f);
                    }
                    t.Place(Vector3.Zero, Vector3.Zero, new Vector3(1.2f, 1.2f, 2.2f)).Tube(at, r, 4, w, Stuff.Paper);
                    break;
                }
            case Bit.Drop: t.Lathe([0, -0.05f, 0.03f, -0.038f, 0.042f, -0.008f, 0.03f, 0.03f, 0.012f, 0.062f, 0, 0.08f], 8, w, Stuff.Clear); break;
            case Bit.Bone:
                t.Tube([new(-0.09f, 0, 0), new(0.09f, 0, 0)], [0.026f, 0.026f], 8, w);
                foreach (var p in new Vector3[] { new(-0.1f, 0.03f, 0), new(-0.1f, -0.03f, 0), new(0.1f, 0.03f, 0), new(0.1f, -0.03f, 0) }) t.Move(p.X, p.Y, p.Z).Ball(0.038f, w, Stuff.Plastic, 8, 6);
                break;
            case Bit.Acorn:
                t.Lathe([0, -0.075f, 0.02f, -0.06f, 0.045f, -0.02f, 0.048f, 0.01f], 10, Toy.Hex("#c98a3c"));
                t.Lathe([0.056f, 0.0f, 0.062f, 0.018f, 0.045f, 0.045f, 0.012f, 0.058f, 0.01f, 0.085f, 0, 0.087f], 10, Toy.Hex("#6b4423"));
                break;
            case Bit.Flower:
                t.Tube([new(0, -0.14f, 0), new(0.01f, 0, 0), new(0, 0.09f, 0)], [0.013f, 0.013f, 0.013f], 6, new Color(0.10f, 0.42f, 0.06f));
                t.Place(new Vector3(0.05f, -0.05f, 0), new Vector3(0, 0, 0.5f)).Ball(0.05f, 0.012f, 0.025f, new Color(0.14f, 0.5f, 0.08f), Stuff.Plastic, 8, 5);
                for (int i = 0; i < 6; i++) t.Place(new Vector3(Mathf.Cos(i * 1.047f) * 0.058f, 0.10f, Mathf.Sin(i * 1.047f) * 0.058f), new Vector3(0, -i * 1.047f, 0.25f)).Ball(0.045f, 0.014f, 0.032f, w, Stuff.Plastic, 8, 5);
                t.Move(0, 0.112f, 0).Ball(0.036f, 0.026f, 0.036f, new Color(1.0f, 0.62f, 0.02f), Stuff.Plastic, 9, 6);
                break;
            case Bit.Carrot: t.Lathe([0, -0.02f, 0.068f, -0.02f, 0.075f, -0.012f, 0.075f, 0.012f, 0.068f, 0.02f, 0.03f, 0.02f, 0.026f, 0.026f, 0, 0.026f], 14, Toy.Hex("#ff8a1f")); break;
            case Bit.Flame:
                t.Tube([new(0, -0.11f, 0), new(0, -0.06f, 0), new(0.01f, 0, 0), new(-0.012f, 0.06f, 0), new(0.025f, 0.12f, 0)], [0.025f, 0.052f, 0.05f, 0.026f, 0.002f], 8, Toy.Hex("#ffb400"), Stuff.Crystal, Toy.Hex("#ff2c00"));
                break;
            case Bit.Roundlet: t.Move(0, -0.03f, 0).Lathe([0, 0, 0.07f, 0, 0.08f, 0.01f, 0.08f, 0.048f, 0.07f, 0.058f, 0.048f, 0.058f, 0.048f, 0.088f, 0.04f, 0.094f, 0, 0.094f], 12, w); break;
            case Bit.Shard: t.Gem(0.055f, 0.13f, 0.10f, 5, w); break;
            case Bit.Cross:
                t.Cut([new(-0.04f, -0.12f), new(0.04f, -0.12f), new(0.04f, -0.04f), new(0.12f, -0.04f), new(0.12f, 0.04f), new(0.04f, 0.04f), new(0.04f, 0.12f), new(-0.04f, 0.12f), new(-0.04f, 0.04f), new(-0.12f, 0.04f), new(-0.12f, -0.04f), new(-0.04f, -0.04f)], 0.06f, w, Stuff.Crystal, 0.014f);
                break;
            case Bit.Leaf:
                t.Cut([new(0, -0.11f), new(0.045f, -0.045f), new(0.055f, 0.01f), new(0.03f, 0.07f), new(0, 0.12f), new(-0.03f, 0.07f), new(-0.055f, 0.01f), new(-0.045f, -0.045f)], 0.014f, w, Stuff.Plastic, 0.006f, 0.01f);
                t.Move(0, 0, 0).Box(0.01f, 0.2f, 0.034f, w, 0.003f);
                break;
            case Bit.Balloonskin: t.Cut([new(-0.05f, -0.03f), new(0.0f, -0.045f), new(0.055f, -0.015f), new(0.03f, 0.01f), new(0.05f, 0.04f), new(0, 0.03f), new(-0.045f, 0.045f)], 0.01f, w, Stuff.Rubber, 0.004f); break;
            case Bit.Bubble: t.Ball(0.08f, w, Stuff.Clear, 10, 7); break;
        }
        var mesh = t.Build(null);
        var box = mesh.GetAabb();
        return shapes[b] = (mesh, box.Size / 2);
    }

    Bin Of(Bit b)
    {
        if (bins[(int)b] is { } bin) return bin;
        var (mesh, extent) = Shape(b);
        int room = (int)(Room(b) * new[] { 0.3f, 0.6f, 1, 1.4f }[Settings.Quality]);
        var look = Look.Make("bits");
        look.SetShaderParameter("extent", extent);
        if (b is Bit.Chicken or Bit.Fish)
        {
            look.SetShaderParameter("painted", true);
            look.SetShaderParameter("skin", ((ShaderMaterial)Puffs.Model(b.ToString().ToLowerInvariant()).Item2).GetShaderParameter("skin"));
        }
        float w = battle.Game.Map.W, h = battle.Game.Map.H;
        bin = new Bin
        {
            Mesh = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseColors = true, UseCustomData = true, Mesh = mesh, CustomAabb = new Aabb(new Vector3(-10, -2, -10), new Vector3(w + 20, 16, h + 20)), InstanceCount = room, VisibleInstanceCount = 0 },
            Look = look,
            Data = new float[room * STRIDE],
        };
        bool shadow = Settings.Quality > 0 && b is not (Bit.Paper or Bit.Drop or Bit.Bubble or Bit.Note or Bit.Heart or Bit.Flame or Bit.Shard or Bit.Cross);
        bin.Node = new MultiMeshInstance3D { Multimesh = bin.Mesh, MaterialOverride = look, GIMode = GeometryInstance3D.GIModeEnum.Disabled, CastShadow = shadow ? GeometryInstance3D.ShadowCastingSetting.On : GeometryInstance3D.ShadowCastingSetting.Off, Visible = false };
        AddChild(bin.Node);
        return bins[(int)b] = bin;
    }

    /// <summary>Throws one thing. Colors as one writes them, `late` in seconds from now.</summary>
    public void Throw(Bit what, Way way, Vector3 at, Vector3 v, Color c, float size = 1, float life = 4, float late = 0, float pull = 10, float spin = 9, float glow = 0)
    {
        if (!battle.SeesPlace(at.X, at.Z)) return;
        var bin = Of(what);
        if (Moon && way is not (Way.Rise or Way.Stand)) (pull, life, spin) = (pull * 0.13f, life * 2.2f, spin * 0.35f);
        float lands = 0, h1 = 0, h2 = 0;
        if (way is Way.Bounce or Way.Hop or Way.Home or Way.Dart)
        {
            // When it comes down, and on what: two guesses are enough for ground as flat as this.
            float ground = Floor(at.X, at.Z, out _);
            bool wet = false;
            for (int i = 0; i < 2; i++)
            {
                lands = (v.Y + MathF.Sqrt(Math.Max(0, v.Y * v.Y + 2 * pull * Math.Max(0, at.Y - ground)))) / pull;
                h1 = ground = Floor(at.X + v.X * lands, at.Z + v.Z * lands, out wet);
            }
            lands = Math.Max(lands, 0.02f);
            float t2 = 0.8f * (pull * lands - v.Y) / pull;
            h2 = Floor(at.X + v.X * (lands + 0.7f * t2), at.Z + v.Z * (lands + 0.7f * t2), out bool later);
            if (wet) h2 = -100;
            else if (later) h2 = h1;
            // It starts where it was, not half its height above.
            if (wet && F() < 0.4f && plops.Count < 60) plops.Add((now + late + lands, new Vector3(at.X + v.X * lands, Land.WATER, at.Z + v.Z * lands), size));
        }
        else if (way == Way.Flutter)
        {
            h1 = Floor(at.X + v.X * 0.38f, at.Z + v.Z * 0.38f, out bool wet);
            h2 = wet ? -100 : h1;
        }
        var d = bin.Data.AsSpan(bin.Next * STRIDE, STRIDE);
        c = c.SrgbToLinear();
        // Rows of the matrix; the shader reads its columns.
        d[0] = at.X; d[1] = v.X; d[2] = lands; d[3] = now + late;
        d[4] = at.Y; d[5] = v.Y; d[6] = h1; d[7] = life;
        d[8] = at.Z; d[9] = v.Z; d[10] = h2; d[11] = F();
        d[12] = c.R; d[13] = c.G; d[14] = c.B; d[15] = size;
        d[16] = pull; d[17] = (int)way; d[18] = spin * (0.6f + 0.8f * F()); d[19] = glow;
        bin.Next = (bin.Next + 1) % (bin.Data.Length / STRIDE);
        bin.Used = Math.Max(bin.Used, bin.Next == 0 ? bin.Data.Length / STRIDE : bin.Next);
        bin.Until = Math.Max(bin.Until, now + late + life);
        bin.Fresh = true;
    }

    float Floor(float x, float z, out bool wet)
    {
        float h = battle.Land.Height(x, z);
        wet = h < Land.WATER - 0.02f;
        return wet ? Land.WATER : h;
    }

    static readonly Bit[] Small = [Bit.Brick, Bit.Brick, Bit.Brick2, Bit.Plate, Bit.Plate2, Bit.Round], Large = [Bit.Brick, Bit.Brick2, Bit.Brick2, Bit.Brick4, Bit.Brick4, Bit.Plate2, Bit.Slope, Bit.Round];

    /// <summary>
    /// Something falls apart at `at` (the ground under it): `n` bricks out of a heap `size` tiles wide and
    /// `height` high, in these colors (as one writes them, not linear), thrown outwards with `force`
    /// (1 is a soldier, 3 a town hall blown up).
    /// </summary>
    public void Burst(Vector3 at, float size, float height, int n, Color[] colors, float force = 1)
    {
        if (colors == null || colors.Length == 0) return;
        n = (int)MathF.Ceiling(n * Plenty);
        var kinds = force < 1.4f ? Small : Large;
        // A soldier's bricks are small ones, a town hall's as large as it is built of.
        float big = Math.Clamp(0.72f + (size - 0.6f) * 0.2f, 0.6f, 1.1f);
        for (int i = 0; i < n; i++)
        {
            float a = F() * Mathf.Tau, r = MathF.Sqrt(F()) * size * 0.5f, y = F() * height;
            var way = new Vector3(MathF.Cos(a), 0, MathF.Sin(a));
            float go = (0.25f + 1.1f * F()) * (0.45f + 0.65f * force);
            Throw(kinds[rng.Next(kinds.Length)], Way.Bounce, at + way * r + Vector3.Up * y, way * go + Vector3.Up * (1.4f + 2.6f * F()) * (0.62f + 0.38f * force), colors[rng.Next(colors.Length)], big * (0.85f + 0.3f * F()), (4.5f + 4 * F()) * (0.7f + 0.5f * force), F() * 0.05f * force, 10, 9);
        }
    }

    /// <summary>Golden studs hop out of something and are gone after a moment.</summary>
    public void Studs(Vector3 at, int n) => Studs(at, n, false);

    /// <summary>The same, and with `home` they fly to the coins counted at the top of the screen.</summary>
    public void Studs(Vector3 at, int n, bool home)
    {
        for (int i = 0; i < n; i++)
        {
            float a = F() * Mathf.Tau, late = i * 0.045f;
            float kind = F();
            Throw(Bit.Stud, home ? Way.Home : Way.Hop, at + Vector3.Up * 0.1f, new Vector3(MathF.Cos(a) * (0.5f + 0.7f * F()), 2.6f + 1.5f * F(), MathF.Sin(a) * (0.5f + 0.7f * F())), kind < 0.75f ? GOLD : kind < 0.95f ? SILVER : BLUE, 1.2f, 1.7f + 0.5f * F(), late, 9, 7);
        }
    }

    public static readonly Color GOLD = new("#ffc81e");
    static readonly Color SILVER = new("#dfe6ec"), BLUE = new("#3aa0ff");
    public static readonly Color[] Party = [new("#ff4d6d"), new("#ffd23f"), new("#3dccc7"), new("#4d96ff"), new("#9b5de5"), new("#ff8c42"), new("#6bcb77"), new("#ffffff")];

    /// <summary>Paper confetti, thrown up out of a point; `wide` for a whole building.</summary>
    public void Confetti(Vector3 at, int n, float force = 1, float wide = 0)
    {
        n = (int)MathF.Ceiling(n * Plenty);
        for (int i = 0; i < n; i++)
        {
            float a = F() * Mathf.Tau, go = MathF.Sqrt(F()) * 3.4f * force;
            var way = new Vector3(MathF.Cos(a), 0, MathF.Sin(a));
            Throw(Bit.Paper, Way.Flutter, at + way * wide * F(), way * go + Vector3.Up * (3 + 5 * F()) * force, Party[rng.Next(Party.Length)], 1.1f + 0.6f * F(), 2.6f + 1.6f * F(), 0, 0.85f, 11);
        }
    }

    public void Draw(float dt)
    {
        now += dt;
        bool quiet = true;
        foreach (var bin in bins)
        {
            if (bin == null || bin.Used == 0) continue;
            if (now > bin.Until)
            {
                (bin.Used, bin.Next, bin.Until, bin.Fresh) = (0, 0, 0, false);
                bin.Mesh.VisibleInstanceCount = 0;
                bin.Node.Visible = false;
                continue;
            }
            quiet = false;
            if (bin.Fresh)
            {
                RenderingServer.MultimeshSetBuffer(bin.Mesh.GetRid(), bin.Data);
                bin.Mesh.VisibleInstanceCount = bin.Used;
                bin.Node.Visible = true;
                bin.Fresh = false;
            }
            bin.Look.SetShaderParameter("now", now);
        }
        for (int i = plops.Count - 1; i >= 0; i--)
        {
            if (plops[i].at > now) continue;
            battle.Puffs.Splash(plops[i].where, 0.35f + 0.3f * plops[i].size, 3);
            plops.RemoveAt(i);
        }
        if (quiet) now = 0; // so that the numbers stay small and exact
        else if (bins[(int)Bit.Stud] is { Used: > 0 } studs) studs.Look.SetShaderParameter("goal", Counter());
    }

    /// <summary>Where the coins are counted on the screen, as a place in front of the camera.</summary>
    Vector3 Counter()
    {
        var cam = battle.Rig.Camera;
        return cam.ProjectRayOrigin(new Vector2(36, 18)) + cam.ProjectRayNormal(new Vector2(36, 18)) * battle.Rig.Distance * 0.5f;
    }
}
