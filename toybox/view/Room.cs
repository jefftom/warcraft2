// The bedroom around the battlefield: walls, furniture and the giant toys that look on. Every map gets
// another arrangement, drawn from its own tiles, but always out of small scenes that belong together.
// Only to be looked at: the rules know nothing of it, and nothing of it ever stands on the map.
using System;
using System.Collections.Generic;
using System.Linq;
using Godot;
using Kop.Rules;

namespace Kop;

public sealed partial class Room : Node3D
{
    /// <summary>The boards of the floor lie a little lower than the mats that people walk on.</summary>
    public const float FLOOR = -0.1f;
    const float RAIL = 3.3f, BEND = 6; // how far from the map the railway runs, and how tight its corners are
    const float NEAR = 5.4f;           // from here on outwards toys may stand
    const float WALL = 62;

    readonly int w, h, season;
    readonly Random rng;
    readonly float[] deep = new float[4]; // how far away the walls are: north, east, south, west

    /// <summary>A toy that somebody may click.</summary>
    sealed class Toy
    {
        public string Name;
        public MeshInstance3D Node;
        public Transform3D Rest;
        public Vector3 Middle;
        public float Reach, T = 9;
    }

    readonly List<Toy> toys = [];

    public Room(int w, int h, string season, int seed)
    {
        this.w = w;
        this.h = h;
        this.season = season switch { "winter" => 1, "wastes" => 2, _ => 0 };
        rng = new Random(seed);
        Name = "Room";
    }

    /// <summary>The room for a map: the same map always lies in the same room.</summary>
    public static Room For(GameMap map)
    {
        int seed = map.W * 31 + map.H;
        for (int i = 0; i < map.Tiles.Length; i += 7) seed = unchecked(seed * 31 + (int)map.Tiles[i]);
        return new Room(map.W, map.H, map.Season, seed);
    }

    float F(float a = 0, float b = 1) => a + (b - a) * (float)rng.NextDouble();

    void Shuffle<X>(IList<X> list)
    {
        for (int i = list.Count - 1; i > 0; i--)
        {
            int j = rng.Next(i + 1);
            (list[i], list[j]) = (list[j], list[i]);
        }
    }

    // ---- the four sides ----------------------------------------------------------------------

    enum Side { North, East, South, West }

    /// <summary>A place beside the map: `s` along its edge from west to east or north to south, `d` away from it.</summary>
    Vector3 At(Side side, float s, float d, float y = 0) => side switch
    {
        Side.North => new Vector3(s, FLOOR + y, -d),
        Side.South => new Vector3(s, FLOOR + y, h + d),
        Side.West => new Vector3(-d, FLOOR + y, s),
        _ => new Vector3(w + d, FLOOR + y, s),
    };

    /// <summary>Which way something looks that stands square to a side and faces the map.</summary>
    static float Facing(Side side) => side switch { Side.North => 0, Side.South => Mathf.Pi, Side.West => Mathf.Pi / 2, _ => -Mathf.Pi / 2 };

    MeshInstance3D Put(string name, Vector3 at, float yaw, float scale = 1, bool shadow = true, bool toy = true)
    {
        if (!Props.Has(name)) return null;
        var node = Props.Node(name, at, yaw, scale, shadow);
        AddChild(node);
        if (toy)
        {
            var size = Props.Size(name) * scale;
            toys.Add(new Toy { Name = name, Node = node, Rest = node.Transform, Middle = at + Vector3.Up * size.Y * 0.5f, Reach = Math.Max(size.Y, (size.X + size.Z) / 2) * 0.5f });
        }
        return node;
    }

    /// <summary>
    /// Furniture. Its real shadow would lie over half the map, so there is only a soft dark spot on the floor.
    /// </summary>
    void Heavy(string name, Vector3 at, float yaw)
    {
        Put(name, at, yaw, shadow: false, toy: false);
        var size = Props.Size(name);
        gloom ??= new StandardMaterial3D
        {
            Transparency = BaseMaterial3D.TransparencyEnum.Alpha, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded, AlbedoTexture = Paper("paper_gloom"),
        };
        AddChild(new MeshInstance3D
        {
            Mesh = new PlaneMesh { Size = new Vector2(size.X + 7, size.Z + 7), Material = gloom }, Position = at + Vector3.Up * 0.03f, Rotation = new Vector3(0, yaw, 0),
            CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
        });
    }

    StandardMaterial3D gloom;

    // ---- small scenes ----------------------------------------------------------------------------

    /// <summary>One thing in a scene: along the edge, away from it, turned by so many degrees, so big, so high up.</summary>
    readonly record struct Thing(string Name, float S, float D, float Turn = 0, float Size = 1, float Y = 0);

    sealed record Scene(float Width, Thing[] Things);

    // Whatever is tall enough to be looked up to. D counts from behind the railway.
    static readonly Scene[] TALL =
    [
        new(23, [new("teddy", 0, 4.6f, 0, 1.2f), new("book_stack", -9.2f, 4.6f, 24, 0.85f), new("beach_ball", 8.6f, 3.6f, 30, 0.75f), new("block_a", 5.6f, 0.9f, 20, 0.8f), new("block_c", -5.4f, 1.0f, -14, 0.8f), new("block_b", -4.4f, 1.1f, 32, 0.7f, 2.08f)]),
        new(22, [new("robot", 0, 3.4f, 4, 1.2f), new("toy_drum", -8.4f, 4.4f, 20), new("nutcracker", 7.2f, 3.4f, -12, 0.9f), new("block_d", 4.4f, 0.6f, 12, 0.7f)]),
        new(27, [new("rubber_duck", 0, 4.2f, -16, 1.15f), new("swim_ring", 10.2f, 6, -24), new("bubble_bottle", -7.2f, 3.2f, 14, 1.05f), new("toy_boat", -12.4f, 5.6f, 40)]),
        new(24, [new("dinosaur", 0, 6.4f, 0, 1.2f), new("cactus_pot", 9.4f, 3.6f, -14, 0.95f), new("pillar", -7, 2.2f, 0, 1), new("arch", -8.6f, 4.8f, 38, 1), new("roof", -4.6f, 0.9f, 74, 0.9f)]),
        new(23, [new("rocket", 0, 4.4f, 0, 1.3f), new("snow_globe", 8.8f, 3.8f, -16, 1), new("spinning_top", -8, 4, 0, 1)]),
        new(27, [new("toy_chest", 0, 5.4f, 0, 1.35f), new("jack_in_the_box", -12.6f, 3.4f, 22, 1), new("piggy_bank", 12, 4.2f, -24, 0.9f), new("block_b", 6.2f, 0.7f, 40, 0.75f), new("crayon_a", -5, 0.7f, 24, 0.75f), new("crayon_d", -4.2f, 1.7f, -10, 0.75f)]),
        new(24, [new("lunchbox", 0, 4.4f, 0, 1.1f), new("juice_box", -7.6f, 3.2f, 16, 1), new("milk_carton", -11, 5.4f, 30, 1.05f), new("donut", 7.6f, 2.4f, 0, 1.1f), new("cookie", 10.4f, 4.6f, 30, 1.3f)]),
        new(26, [new("backpack", 0, 6.4f, 0, 1), new("alarm_clock", -9.6f, 3.4f, 18, 1.05f), new("book_stack", 10.6f, 5, -20, 0.95f), new("pencil_sharpener", 7, 0.9f, -50, 1.1f), new("crayon_b", -5.4f, 0.8f, 14, 0.75f)]),
        new(25, [new("dollhouse", 0, 6, 0, 1.1f), new("night_light", -11.4f, 3.2f, 20, 0.95f), new("garden_gnome", 10.8f, 2.8f, -18, 0.9f)]),
        new(25, [new("toy_airplane", 0, 6.4f, 24, 1.25f), new("race_car", 11, 4, -36, 0.95f), new("block_c", -9.4f, 3, 10), new("block_a", -10.8f, 5.6f, 50), new("block_d", -9.8f, 3.6f, 28, 1, 2.6f)]),
        new(23, [new("garden_gnome", 0, 3.2f, 0, 1.15f), new("cactus_pot", 7.4f, 4.4f, -16, 1.1f), new("teapot", -7.4f, 3.6f, 30, 1.6f)]),
    ];

    // For the side where the camera stands: nothing that gets into its way.
    static readonly Scene[] LOW =
    [
        new(38, [new("road_rug", 0, 12, 0, 1), new("race_car", -7, 6.2f, 96, 0.8f, 0.3f), new("train_wagon", 7, 13, 60, 0.7f, 0.3f), new("block_a", 13, 5, 20, 0.8f, 0.3f)]),
        new(18, [new("robot_vacuum", 0, 7, 180, 1)]),
        new(22, [new("xylophone", 0, 4, 170, 1.1f), new("spinning_top", 9, 5, 0, 0.7f), new("block_c", -8, 2, 30, 0.8f)]),
        new(22, [new("sneaker", -2, 3.8f, 200, 1), new("sneaker", 4, 9.6f, 250, 1), new("crayon_c", 9, 2, 60, 0.8f)]),
        new(16, [new("cookie", -4, 2, 0, 1.4f), new("donut", 2.4f, 2.6f, 0, 1.2f), new("juice_box", 7, 5.4f, 150, 0.7f)]),
        new(18, [new("crayon_a", -5, 1.4f, 10, 0.9f), new("crayon_b", -1, 3.6f, 62, 0.9f), new("crayon_d", 4, 1.6f, -24, 0.9f), new("crayon_c", 6, 4.4f, 100, 0.9f), new("pencil_sharpener", -3.6f, 6, 40, 1.4f)]),
    ];

    public override void _Ready()
    {
        // What stands along the wall behind each side decides how far away it is.
        bool bedNorth = rng.Next(2) == 0;
        deep[(int)Side.North] = bedNorth ? 28 : 18.5f;
        deep[(int)Side.East] = bedNorth ? 19.5f : 29;
        deep[(int)Side.West] = 26;
        deep[(int)Side.South] = 36;
        BuildWalls();
        BuildFloor();
        LayTrack();
        var tall = TALL.ToList();
        Shuffle(tall);
        var low = LOW.ToList();
        Shuffle(low);
        if (bedNorth)
        {
            Stand(Side.North, "bed", F(0.3f, 0.7f), tall);
            Stand(Side.East, "shelf", F(0.1f, 0.5f), tall);
        }
        else
        {
            Stand(Side.North, "shelf", F(0.25f, 0.75f), tall);
            Stand(Side.East, "bed", F(0.15f, 0.4f), tall);
        }
        Stand(Side.West, "desk", 0.12f, tall);
        Row(Side.South, -6, w + 6, low);
        Strew();
    }

    /// <summary>Puts a big piece of furniture along a side, and small scenes to the left and right of it.</summary>
    void Stand(Side side, string piece, float where, List<Scene> scenes)
    {
        bool wide = side == Side.North;
        float from = wide ? -9 : 2, to = wide ? w + 9 : h - 2;
        var size = Props.Has(piece) ? Props.Size(piece) : new Vector3(20, 1, 10);
        float at = Mathf.Lerp(from + size.X / 2, to - size.X / 2, where);
        float wall = deep[(int)side];
        float flip = side == Side.West ? -1 : 1;
        Heavy(piece, At(side, at, wall - size.Z / 2 - 0.3f), Facing(side));
        float front = wall - size.Z - 0.3f;
        switch (piece)
        {
            case "bed":
                // What everybody has under their bed.
                Put("sneaker", At(side, at - 9, front + 5), Facing(side) + 0.6f, 0.9f);
                Put("beach_ball", At(side, at + 6, front + 6.5f), 1, 0.42f);
                Put("teddy", At(side, at + 12 * flip, front + 8, 9.2f), Facing(side) + 0.3f, 0.6f);
                break;
            case "desk":
                Put("desk_lamp", At(side, at - 9, wall - 9, size.Y), Facing(side) + 0.5f, 0.9f);
                Put("book_stack", At(side, at + 6, wall - 7, size.Y), Facing(side) - 0.2f, 0.8f);
                Put("backpack", At(side, at + size.X / 2 + 7.5f, wall - 9), Facing(side) + 0.35f, 0.9f);
                break;
            case "shelf":
                Heavy("dresser", At(side, at + size.X / 2 + 12, wall - 5), Facing(side));
                Put("night_light", At(side, at + size.X / 2 + 9.5f, wall - 5, Props.Size("dresser").Y), Facing(side), 0.9f);
                Put("snow_globe", At(side, at + size.X / 2 + 15.5f, wall - 5.5f, Props.Size("dresser").Y), Facing(side) + 0.2f, 0.7f);
                break;
        }
        float reach = size.X / 2 + (piece == "shelf" ? 21 : piece == "desk" ? 15 : 2);
        // A handful of small things right in front of it.
        var small = new[] { "block_a", "block_b", "block_c", "block_d", "roof", "arch", "pillar", "crayon_a", "crayon_b", "crayon_d", "cookie" };
        for (int i = 0; i < 4; i++) Put(small[rng.Next(small.Length)], At(side, at + (i - 1.5f) * size.X * 0.24f + F(-1.5f, 1.5f), NEAR + F(0.8f, Math.Max(1, front - NEAR - 1.5f))), F(0, 6.28f), F(0.7f, 1));
        Row(side, from, at - size.X / 2 - 2, scenes);
        Row(side, at + reach, to, scenes);
    }

    /// <summary>Fills a stretch beside the map with scenes, spread out evenly.</summary>
    void Row(Side side, float from, float to, List<Scene> scenes)
    {
        var row = new List<Scene>();
        float used = 0;
        for (int i = 0; i < scenes.Count;)
        {
            if (used + scenes[i].Width > to - from)
            {
                i++;
                continue;
            }
            used += scenes[i].Width;
            row.Add(scenes[i]);
            scenes.RemoveAt(i);
        }
        float gap = (to - from - used) / (row.Count + 1), s = from + gap;
        foreach (var scene in row)
        {
            float middle = s + scene.Width / 2 + F(-0.3f, 0.3f) * gap;
            s += scene.Width + gap;
            // From where the camera usually is, what stands to the left and right is seen from the side:
            // so it turns a little towards us.
            float lean = side == Side.West ? -0.7f : side == Side.East ? 0.7f : 0;
            int mirror = side == Side.South || side == Side.West ? -1 : 1;
            foreach (var t in scene.Things)
            {
                bool flat = t.Name.EndsWith("rug");
                Put(t.Name, At(side, middle + t.S * mirror, NEAR + t.D, t.Y), Facing(side) + lean + Mathf.DegToRad(t.Turn + F(-6, 6)) + (side == Side.South ? Mathf.Pi : 0), t.Size, !flat, !flat);
            }
        }
    }

    /// <summary>Small things here and there, many of a kind in one go.</summary>
    void Strew()
    {
        // A rug in one of the corners.
        var corner = rng.Next(2) == 0 ? new Vector3(-13, FLOOR, h + 11) : new Vector3(w + 13, FLOOR, h + 11);
        Put("round_rug", corner, 0, 1, false, false);
        Put("teapot", corner + new Vector3(-3, 0.38f, -2), 0.5f, 1.2f);
        Put("cookie", corner + new Vector3(4, 0.38f, 1), 0.5f, 1.2f);
        var names = new[] { "crayon_a", "crayon_b", "crayon_c", "crayon_d", "block_a", "block_b", "block_c", "block_d", "roof", "plank" };
        foreach (var name in names)
        {
            if (!Props.Has(name)) continue;
            int n = 3 + rng.Next(3);
            var mm = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = Props.Mesh(name) };
            mm.InstanceCount = n;
            for (int i = 0; i < n; i++)
            {
                var side = (Side)rng.Next(4);
                bool wide = side is Side.North or Side.South;
                float size = F(0.45f, 0.75f);
                // Between the railway and the giants, or far out behind them.
                var at = At(side, F(-4, (wide ? w : h) + 4), rng.Next(3) == 0 ? F(NEAR, NEAR + 1) : F(15, 24));
                mm.SetInstanceTransform(i, new Transform3D(Basis.Identity.Rotated(Vector3.Up, F(0, 6.28f)).Scaled(Vector3.One * size), at));
            }
            AddChild(new MultiMeshInstance3D { Multimesh = mm });
        }
    }

    // ---- what is built here ---------------------------------------------------------------------

    static Texture2D Paper(string name) => GD.Load<Texture2D>($"res://assets/props/{name}.webp");

    void BuildWalls()
    {
        float x0 = -deep[(int)Side.West], x1 = w + deep[(int)Side.East], z0 = -deep[(int)Side.North], z1 = h + deep[(int)Side.South];
        var paper = new StandardMaterial3D { AlbedoTexture = Paper($"paper_{season}"), Roughness = 0.95f, MetallicSpecular = 0.2f, TextureFilter = BaseMaterial3D.TextureFilterEnum.LinearWithMipmapsAnisotropic };
        var white = new StandardMaterial3D { AlbedoColor = new Color("#f7f2e6"), Roughness = 0.35f };
        Vector3[] corners = [new(x0, FLOOR, z0), new(x1, FLOOR, z0), new(x1, FLOOR, z1), new(x0, FLOOR, z1)];
        for (int i = 0; i < 4; i++)
        {
            Vector3 a = corners[i], b = corners[(i + 1) % 4];
            var along = (b - a).Normalized();
            var inward = Vector3.Up.Cross(along) * -1;
            float length = (b - a).Length();
            var s = new Strip();
            s.Quad(a, b, a + Vector3.Up * WALL, new Vector2(length / 26, WALL / 26), inward);
            AddChild(new MeshInstance3D { Mesh = s.Build(paper), CastShadow = GeometryInstance3D.ShadowCastingSetting.Off });
            // The skirting board, with a round top.
            s = new Strip();
            s.Pull([new(0, 3.4f), new(0.35f, 3.4f), new(0.6f, 3.2f), new(0.7f, 2.9f), new(0.7f, 2.55f), new(0.95f, 2.4f), new(0.95f, 0)], [a, b], inward);
            AddChild(new MeshInstance3D { Mesh = s.Build(white), CastShadow = GeometryInstance3D.ShadowCastingSetting.Off });
        }
        // The window that the morning comes in through is at the upper left.
        float at = Math.Min(26, h * 0.35f);
        var wall = new Vector3(x0 + 0.05f, FLOOR, at);
        var view = new StandardMaterial3D { ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded, AlbedoTexture = Paper($"view_{season}"), AlbedoColor = season == 2 ? Colors.White : new Color(1.6f, 1.6f, 1.6f) };
        AddChild(new MeshInstance3D { Mesh = new QuadMesh { Size = new Vector2(26, 26), Material = view }, Position = wall + new Vector3(0.05f, 30, 0), Rotation = new Vector3(0, Mathf.Pi / 2, 0), CastShadow = GeometryInstance3D.ShadowCastingSetting.Off });
        foreach (var name in new[] { "window", "curtains" })
        {
            float up = name == "window" ? 15.4f : 5.5f; // they stand on the ground in their files
            if (Put(name, wall + Vector3.Up * up, Mathf.Pi / 2, shadow: false, toy: false) is { } n) n.CastShadow = GeometryInstance3D.ShadowCastingSetting.Off;
        }
    }

    void BuildFloor()
    {
        var wood = new StandardMaterial3D { AlbedoTexture = Paper("paper_wood"), AlbedoColor = new Color("#d9a878"), Roughness = 0.4f, Uv1Scale = new Vector3(12, 40, 1) };
        AddChild(new MeshInstance3D { Mesh = new PlaneMesh { Size = new Vector2(w + 90, h + 90), Material = wood }, Position = new Vector3(w / 2f, FLOOR - 0.03f, h / 2f), CastShadow = GeometryInstance3D.ShadowCastingSetting.Off });
    }

    /// <summary>Where the train is after so many tiles of its way around the map, and which way it goes.</summary>
    public (Vector3 at, float yaw) OnTrack(float along)
    {
        float a = w + 2 * RAIL - 2 * BEND, b = h + 2 * RAIL - 2 * BEND, c = Mathf.Pi / 2 * BEND;
        along = Mathf.PosMod(along, Around);
        float x0 = -RAIL, z0 = -RAIL, x1 = w + RAIL, z1 = h + RAIL;
        (Vector3, float) Bend(float cx, float cz, float t, float start)
        {
            float g = start + t / BEND;
            return (new Vector3(cx + Mathf.Cos(g) * BEND, FLOOR, cz + Mathf.Sin(g) * BEND), -g);
        }
        // Clockwise as seen from above, from the upper left.
        if (along < a) return (new Vector3(x0 + BEND + along, FLOOR, z0), Mathf.Pi / 2);
        if ((along -= a) < c) return Bend(x1 - BEND, z0 + BEND, along, -Mathf.Pi / 2);
        if ((along -= c) < b) return (new Vector3(x1, FLOOR, z0 + BEND + along), 0);
        if ((along -= b) < c) return Bend(x1 - BEND, z1 - BEND, along, 0);
        if ((along -= c) < a) return (new Vector3(x1 - BEND - along, FLOOR, z1), -Mathf.Pi / 2);
        if ((along -= a) < c) return Bend(x0 + BEND, z1 - BEND, along, Mathf.Pi / 2);
        if ((along -= c) < b) return (new Vector3(x0, FLOOR, z1 - BEND - along), Mathf.Pi);
        return Bend(x0 + BEND, z0 + BEND, along - b, Mathf.Pi);
    }

    public float Around => 2 * (w + h + 4 * RAIL - 4 * BEND) + Mathf.Tau * BEND;

    /// <summary>The wooden railway: boards with two grooves, put together piece by piece.</summary>
    void LayTrack()
    {
        const float HALF = 1.25f, HIGH = 0.34f;
        var wood = new StandardMaterial3D { AlbedoTexture = Paper("paper_wood"), Roughness = 0.55f, TextureFilter = BaseMaterial3D.TextureFilterEnum.LinearWithMipmapsAnisotropic };
        int pieces = Mathf.RoundToInt(Around / 5.5f);
        float piece = Around / pieces;
        Vector2[] across = [new(-HALF, 0), new(-HALF, HIGH - 0.06f), new(-HALF + 0.06f, HIGH), new(-0.86f, HIGH), new(-0.82f, HIGH - 0.14f), new(-0.56f, HIGH - 0.14f), new(-0.52f, HIGH), new(0.52f, HIGH), new(0.56f, HIGH - 0.14f), new(0.82f, HIGH - 0.14f), new(0.86f, HIGH), new(HALF - 0.06f, HIGH), new(HALF, HIGH - 0.06f), new(HALF, 0)];
        var s = new Strip();
        int from = 0;
        for (int i = 0; i < pieces; i++)
        {
            var way = new Vector3[7];
            for (int k = 0; k < way.Length; k++) way[k] = OnTrack(i * piece + 0.035f + (piece - 0.07f) * k / (way.Length - 1)).at;
            s.Pull(across, way, null, 8, 0.37f * i);
            // So long a mesh is seen from everywhere: a stretch at a time can be left out.
            if (i + 1 < pieces && i - from < 11) continue;
            AddChild(new MeshInstance3D { Mesh = s.Build(wood) });
            s = new Strip();
            from = i + 1;
        }
    }

    /// <summary>Meshes out of an outline that is pulled along a way.</summary>
    sealed class Strip
    {
        readonly List<Vector3> pos = [], nor = [];
        readonly List<Vector2> uv = [];
        readonly List<int> idx = [];

        public void Quad(Vector3 a, Vector3 b, Vector3 up, Vector2 repeat, Vector3 n)
        {
            int i = pos.Count;
            pos.AddRange([a, b, b + up - a, up]);
            nor.AddRange([n, n, n, n]);
            uv.AddRange([new(0, repeat.Y), new(repeat.X, repeat.Y), new(repeat.X, 0), new(0, 0)]);
            Face(i, i + 1, i + 2, n);
            Face(i, i + 2, i + 3, n);
        }

        void Face(int a, int b, int c, Vector3 n)
        {
            // Godot shows the side from which the corners run clockwise.
            if ((pos[b] - pos[a]).Cross(pos[c] - pos[a]).Dot(n) > 0) (b, c) = (c, b);
            idx.AddRange([a, b, c]);
        }

        /// <summary>`outline` is sideways and up; sideways is `side`, or right of the way.</summary>
        public void Pull(Vector2[] outline, Vector3[] way, Vector3? side = null, float wide = 8, float begin = 0)
        {
            float gone = begin * wide, round = 0;
            for (int e = 0; e + 1 < outline.Length; e++)
            {
                Vector2 p = outline[e], q = outline[e + 1];
                float along = gone, width = p.DistanceTo(q);
                int first = pos.Count;
                for (int k = 0; k < way.Length; k++)
                {
                    var dir = (way[Math.Min(k + 1, way.Length - 1)] - way[Math.Max(k - 1, 0)]).Normalized();
                    var x = side ?? dir.Cross(Vector3.Up).Normalized();
                    var n = (x * (p.Y - q.Y) * -1 + Vector3.Up * (q.X - p.X)).Normalized();
                    if (side != null) n = (x * (p.Y - q.Y) + Vector3.Up * (q.X - p.X)).Normalized();
                    if (k > 0) along += way[k].DistanceTo(way[k - 1]);
                    pos.Add(way[k] + x * p.X + Vector3.Up * p.Y);
                    pos.Add(way[k] + x * q.X + Vector3.Up * q.Y);
                    nor.AddRange([n, n]);
                    uv.AddRange([new(along / wide, round / wide), new(along / wide, (round + width) / wide)]);
                    if (k == 0) continue;
                    int i = first + k * 2;
                    Face(i - 2, i - 1, i, n);
                    Face(i - 1, i, i + 1, n);
                }
                round += width;
            }
        }

        public ArrayMesh Build(Material material)
        {
            var arrays = new Godot.Collections.Array();
            arrays.Resize((int)Mesh.ArrayType.Max);
            arrays[(int)Mesh.ArrayType.Vertex] = pos.ToArray();
            arrays[(int)Mesh.ArrayType.Normal] = nor.ToArray();
            arrays[(int)Mesh.ArrayType.TexUV] = uv.ToArray();
            arrays[(int)Mesh.ArrayType.Index] = idx.ToArray();
            var mesh = new ArrayMesh();
            mesh.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, arrays);
            mesh.SurfaceSetMaterial(0, material);
            return mesh;
        }
    }

    // ---- somebody clicks on it --------------------------------------------------------------------

    /// <summary>The toy under the mouse, if there is one, wobbles; says what it is so that it can be heard.</summary>
    public string Poke(Vector3 from, Vector3 way)
    {
        Toy best = null;
        float near = 1e9f;
        foreach (var t in toys)
        {
            float along = (t.Middle - from).Dot(way);
            if (along < 0 || along > near || (from + way * along).DistanceTo(t.Middle) > t.Reach) continue;
            (best, near) = (t, along);
        }
        if (best == null) return null;
        best.T = 0;
        return best.Name;
    }

    public void Draw(float dt)
    {
        foreach (var t in toys)
        {
            if (t.T > 2) continue;
            t.T += dt;
            // Squeezed, and then it swings to rest.
            float k = Mathf.Exp(-t.T * 3.2f) * (t.T > 2 ? 0 : 1), a = Mathf.Sin(t.T * 17) * k;
            var basis = Basis.Identity.Scaled(new Vector3(1 - a * 0.07f, 1 + a * 0.10f, 1 - a * 0.07f)).Rotated(Vector3.Back, Mathf.Sin(t.T * 11) * k * 0.10f);
            t.Node.Transform = new Transform3D(t.Rest.Basis * basis, t.Rest.Origin);
        }
    }
}
