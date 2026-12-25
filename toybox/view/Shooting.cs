// What people shoot at each other, all of plastic: arrows, spinning axes, boulders of bricks, cannonballs,
// fire, crystals. With the silly switches on it is plungers, cabbages, water balloons and rubber chickens.
// The rules only know the kind of shot; what flies is decided by whose it is.
using System;
using System.Collections.Generic;
using Godot;
using Kop.Rules;

namespace Kop;

public sealed partial class Puffs
{
    /// <summary>A shot in the air, as long as the rules have it.</summary>
    sealed class Flying
    {
        public string Toy;
        public Vector3 At, Way;
        public int Target, Seen;
        public float Due;
        public bool Wet;
    }

    /// <summary>An arrow or a plunger that has hit and holds on for a moment.</summary>
    sealed class Stuck
    {
        public string Toy;
        public Vector3 At, Off;
        public Basis Turn;
        public int Target;
        public float T, Yaw;
    }

    readonly Dictionary<string, Swarm> shots = [];
    readonly Dictionary<int, Flying> flying = [];
    readonly List<Stuck> stuck = [];
    static readonly Dictionary<string, (Mesh mesh, Material look)> toys = [];
    static ShaderMaterial plastic;

    static readonly Vector3[] Three = [new(0, 0.05f, 0.16f), new(0.13f, -0.03f, -0.08f), new(-0.13f, 0, -0.13f)];

    static string ToyOf(Projectile p, string side) => Extras.On("chickens") ? "chicken" : Extras.On("plungers") ? Silly(p, side) : p.Kind switch
    {
        "arrow" => side == "elf" ? "leafarrow" : "arrow",
        "axe" => "axe",
        "bolt" => "arrow",
        "spear" => side == "elf" ? "leafspear" : "spear",
        "rock" => side == "orc" ? "hotrock" : "boulder",
        "shell" => side == "elf" ? "moonball" : "cannonball",
        "ball" or "broadside" => "cannonball",
        "shot" => "bullet",
        "spark" => side == "orc" ? "bogfire" : side == "elf" ? "moonlight" : "sunlight",
        "storm" => "thunder",
        "torpedo" => "torpedo",
        "acorn" => "acorn",
        "thistle" => "thistle",
        "lantern" => "lantern",
        "fire" => "firebolt",
        _ => "cannonball",
    };

    static string Silly(Projectile p, string side) => p.Kind switch
    {
        "arrow" => side == "elf" ? "pea" : "plunger",
        "axe" => "chicken",
        "bolt" => "plunger",
        "spear" => side == "elf" ? "dandelion" : "plane",
        "rock" => side == "orc" ? "cabbage" : "tennis",
        "shell" => side == "orc" ? "cabbage" : side == "elf" ? "berry" : "paperball",
        "ball" or "broadside" => side == "orc" ? "balloon2" : "balloon",
        "shot" => "cork",
        "spark" => side == "orc" ? "soup" : side == "elf" ? "note" : "star",
        "storm" => "cloud",
        "torpedo" => "fish",
        "acorn" => "acorn",
        "thistle" => "fluff",
        "lantern" => "lantern",
        "fire" => "fire",
        _ => "paperball",
    };

    /// <summary>The models. They fly along +Z.</summary>
    public static (Mesh, Material) Model(string toy)
    {
        if (toys.TryGetValue(toy, out var known)) return known;
        plastic ??= Look.Make("toy");
        if (toy is "chicken" or "fish")
        {
            var root = GD.Load<PackedScene>($"res://assets/effects/{toy}.glb").Instantiate();
            MeshInstance3D part = null;
            foreach (var n in root.FindChildren("*", "MeshInstance3D", true, false)) part = (MeshInstance3D)n;
            var mesh = part.Mesh;
            var skin = Look.Make("toy_skin");
            skin.SetShaderParameter("skin", ((BaseMaterial3D)mesh.SurfaceGetMaterial(0)).AlbedoTexture);
            root.QueueFree();
            return toys[toy] = (mesh, skin);
        }
        var t = new Toy();
        static Color H(string h, float k = 1) => Toy.Hex(h, k);
        var ahead = new Vector3(Mathf.Pi / 2, 0, 0); // turns up to forward
        switch (toy)
        {
            case "arrow" or "leafarrow":
                {
                    bool leaf = toy == "leafarrow";
                    t.Tube([new(0, 0, -0.30f), new(0, 0, 0.22f)], [0.014f, 0.014f], 8, H(leaf ? "#e9dcb4" : "#a8713f"));
                    t.Place(new Vector3(0, 0, 0.20f), ahead);
                    if (leaf) t.Lathe([0.014f, 0, 0.034f, 0.035f, 0.026f, 0.075f, 0, 0.14f], 4, H("#f0b92c"), Stuff.Gold);
                    else t.Lathe([0.014f, -0.01f, 0.045f, -0.01f, 0.03f, 0.05f, 0, 0.12f], 4, H("#c6ccd2"));
                    foreach (float a in new[] { 0f, 2.094f, 4.189f })
                    {
                        t.At = new Transform3D(new Basis(Vector3.Back, a) * new Basis(Vector3.Up, -Mathf.Pi / 2), Vector3.Zero);
                        t.Cut([new(-0.31f, 0.01f), new(-0.35f, 0.06f), new(-0.25f, 0.062f), new(-0.17f, 0.01f)], 0.012f, H(leaf ? "#6fd84a" : "#f4f4ee"), Stuff.Plastic, 0.004f);
                    }
                    break;
                }
            case "spear" or "leafspear":
                {
                    bool leaf = toy == "leafspear";
                    t.Tube([new(0, 0, -0.42f), new(0, 0, 0.26f)], [0.022f, 0.022f], 8, H(leaf ? "#f1e8cf" : "#7a4c26"));
                    t.Place(new Vector3(0, 0, 0.24f), ahead, new Vector3(1, 1, 0.45f)).Lathe([0.02f, -0.02f, 0.085f, 0.05f, 0.06f, 0.13f, 0, 0.28f], leaf ? 12 : 4, H(leaf ? "#f0b92c" : "#c6ccd2"), leaf ? Stuff.Gold : Stuff.Plastic, 0.9f);
                    t.Place(new Vector3(0, 0, 0.22f), ahead).Lathe([0.036f, -0.03f, 0.036f, 0.02f, 0, 0.02f], 10, H(leaf ? "#3fae4a" : "#4a4f55"));
                    t.Place(new Vector3(0, 0, -0.42f), ahead).Lathe([0, -0.05f, 0.032f, -0.01f, 0.032f, 0.03f, 0, 0.03f], 8, H(leaf ? "#f0b92c" : "#4a4f55"));
                    break;
                }
            case "axe":
                {
                    // Two blades on a wrapped handle, as the orcs carry them; it lies in the y and z plane and turns about x.
                    var turn = new Basis(Vector3.Up, -Mathf.Pi / 2);
                    t.Tube([new(0, 0, -0.27f), new(0, 0, 0.20f)], [0.024f, 0.024f], 8, H("#6b4326"));
                    foreach (float z in new[] { -0.17f, -0.10f, -0.03f }) t.Place(new Vector3(0, 0, z), ahead).Lathe([0.029f, -0.018f, 0.031f, 0, 0.029f, 0.018f], 8, H("#3a2416"));
                    t.Move(0, 0, 0.15f).Box(0.066f, 0.075f, 0.13f, H("#4c5258"), 0.012f);
                    t.Place(new Vector3(0, 0, 0.21f), ahead).Lathe([0.028f, 0, 0, 0.08f], 4, H("#aeb6bd"), Stuff.Chrome);
                    foreach (int up in new[] { 1, -1 })
                    {
                        t.At = new Transform3D(turn, Vector3.Zero);
                        t.Cut([new(0.10f, 0.03f * up), new(0.09f, 0.10f * up), new(0.0f, 0.185f * up), new(0.07f, 0.215f * up), new(0.15f, 0.225f * up), new(0.23f, 0.215f * up), new(0.30f, 0.185f * up), new(0.21f, 0.10f * up), new(0.20f, 0.03f * up)], 0.034f, H("#9aa3ab"), Stuff.Plastic, 0.02f);
                    }
                    break;
                }
            case "boulder" or "hotrock":
                {
                    // Bricks snapped together into something nearly round.
                    bool hot = toy == "hotrock";
                    Color a = H(hot ? "#4a4d52" : "#a3a2a4"), b = H(hot ? "#2f3236" : "#8a8d90"), c = H(hot ? "#ff7a12" : "#c3c2c0");
                    int n = 0;
                    for (int x = -1; x <= 1; x++)
                        for (int y = -2; y <= 2; y++)
                            for (int z = -1; z <= 1; z++)
                            {
                                float far = new Vector3(x * 0.115f, y * 0.07f, z * 0.115f).Length();
                                if (far > 0.175f || (x == 0 && z == 0 && Math.Abs(y) < 2)) continue;
                                n++;
                                bool glows = hot && n % 5 == 0;
                                t.Move(x * 0.113f * (y % 2 == 0 ? 1 : 0.93f), y * 0.07f, z * 0.113f * (y % 2 == 0 ? 1 : 0.93f)).Box(0.112f, 0.068f, 0.112f, glows ? c : n % 3 == 0 ? b : n % 7 == 0 && !hot ? c : a, 0.01f, glows ? Stuff.Crystal : Stuff.Plastic);
                            }
                    // Studs stick out on every side.
                    foreach (var (d, turn) in new[] { (Vector3.Up, Vector3.Zero), (Vector3.Down, new Vector3(Mathf.Pi, 0, 0)), (Vector3.Right, new Vector3(0, 0, -Mathf.Pi / 2)), (Vector3.Left, new Vector3(0, 0, Mathf.Pi / 2)), (Vector3.Back, new Vector3(Mathf.Pi / 2, 0, 0)), (Vector3.Forward, new Vector3(-Mathf.Pi / 2, 0, 0)) })
                        t.Place(d * 0.168f, turn).Lathe([0.036f, 0, 0.036f, 0.022f, 0.03f, 0.028f, 0, 0.028f], 8, b);
                    break;
                }
            case "cannonball":
                t.Ball(0.105f, H("#23262a"), Stuff.Plastic, 14, 9);
                t.Move(0, 0.098f, 0).Lathe([0.04f, 0, 0.04f, 0.022f, 0.034f, 0.028f, 0, 0.028f], 10, H("#23262a"));
                t.Lathe([0.106f, -0.106f, 0.109f, -0.098f, 0.106f, -0.09f], 14, H("#3c4147"));
                break;
            case "bullet":
                t.Ball(0.05f, 0.05f, 0.06f, H("#f0b92c"), Stuff.Gold, 10, 7);
                t.Move(0, 0, -0.2f).Tube([new(0, 0, -0.22f), new(0, 0, 0.2f)], [0.002f, 0.03f], 7, H("#ff7a12"), Stuff.Crystal, H("#ffd84a"));
                break;
            case "moonball":
                t.Ball(0.10f, H("#48d8e0"), Stuff.Crystal, 12, 8);
                foreach (float a in new[] { 0f, 1.571f }) t.Place(Vector3.Zero, new Vector3(0, a, Mathf.Pi / 2)).Lathe([0.103f, -0.014f, 0.112f, 0, 0.103f, 0.014f], 16, H("#f0b92c"), Stuff.Gold);
                break;
            case "sunlight" or "moonlight" or "bogfire":
                {
                    // A crystal with splinters around it.
                    var c = H(toy == "sunlight" ? "#ffc62e" : toy == "moonlight" ? "#a06bff" : "#7be01e");
                    t.Place(Vector3.Zero, ahead).Gem(0.062f, 0.17f, 0.12f, 6, c);
                    for (int i = 0; i < 3; i++)
                    {
                        float a = i * 2.094f;
                        t.Place(new Vector3(Mathf.Cos(a) * 0.10f, Mathf.Sin(a) * 0.10f, -0.08f), ahead).Gem(0.026f, 0.075f, 0.06f, 4, c);
                    }
                    break;
                }
            case "thunder":
                {
                    var c = H("#5cc8ff");
                    t.Ball(0.075f, H("#c8f2ff"), Stuff.Glow, 10, 7);
                    for (int i = 0; i < 5; i++)
                    {
                        // Splinters of lightning in all directions.
                        float y = 1 - (i + 0.5f) / 2.5f, r = Mathf.Sqrt(1 - y * y), a = i * 2.4f;
                        var d = new Vector3(Mathf.Cos(a) * r, y, Mathf.Sin(a) * r);
                        var s = d.Cross(new Vector3(0.3f, 0.5f, 0.8f)).Normalized();
                        t.Move(0, 0, 0).Tube([d * 0.05f, d * 0.12f + s * 0.035f, d * 0.15f - s * 0.03f, d * 0.24f], [0.02f, 0.018f, 0.015f, 0.002f], 5, c, Stuff.Crystal);
                    }
                    break;
                }
            case "flame":
                {
                    // A toy flame: three tongues out of one foot. It is 1 high.
                    Color foot = H("#ffb400"), mid = H("#ff6a00"), tip = H("#ff2c00");
                    t.Tube([new(0, 0, 0), new(0, 0.18f, 0), new(0.03f, 0.40f, 0), new(-0.03f, 0.66f, 0.02f), new(0.05f, 0.88f, 0), new(0.10f, 1.02f, 0)], [0.10f, 0.185f, 0.19f, 0.125f, 0.05f, 0.004f], 9, foot, Stuff.Crystal, tip);
                    t.Tube([new(0.08f, 0.05f, 0.03f), new(0.19f, 0.25f, 0.05f), new(0.21f, 0.45f, 0.04f), new(0.28f, 0.64f, 0.02f)], [0.06f, 0.095f, 0.06f, 0.004f], 7, foot, Stuff.Crystal, mid);
                    t.Tube([new(-0.08f, 0.05f, -0.02f), new(-0.18f, 0.22f, -0.04f), new(-0.19f, 0.38f, -0.03f), new(-0.27f, 0.54f, 0)], [0.06f, 0.09f, 0.055f, 0.004f], 7, foot, Stuff.Crystal, mid);
                    return toys[toy] = (t.Build(null), Look.Make("flame"));
                }
            case "firebolt":
                {
                    // Flames laid back by the wind around a core of light.
                    Color foot = H("#ffb81a"), tip = H("#ff3400");
                    t.Move(0, 0, 0.05f).Ball(0.085f, 0.085f, 0.11f, foot, Stuff.Crystal, 10, 7);
                    for (int i = 0; i < 5; i++)
                    {
                        float a = i * 1.2566f, l = 0.30f + 0.10f * (i % 2);
                        var d = new Vector3(Mathf.Cos(a), Mathf.Sin(a), 0);
                        t.Move(0, 0, 0).Tube([d * 0.03f + new Vector3(0, 0, 0.09f), d * 0.085f, d * 0.08f - new Vector3(0, 0, l * 0.55f), d * 0.13f - new Vector3(0, 0, l)], [0.03f, 0.055f, 0.035f, 0.002f], 6, foot, Stuff.Crystal, tip);
                    }
                    break;
                }
            case "flagpole":
                t.Lathe([0, 0, 0.15f, 0, 0.16f, 0.01f, 0.16f, 0.07f, 0.15f, 0.08f, 0.06f, 0.08f, 0.06f, 0.12f, 0, 0.12f], 14, H("#8a8d90"));
                t.Tube([new(0, 0.08f, 0), new(0, 1.12f, 0)], [0.022f, 0.022f], 8, H("#7a4c26"));
                t.Move(0, 1.14f, 0).Ball(0.045f, H("#f0b92c"), Stuff.Gold, 10, 7);
                break;
            case "flagcloth":
                // Three plates of cloth, each a little turned, as if there were wind.
                for (int i = 0; i < 3; i++) t.Place(new Vector3(0.11f + i * 0.155f, 0.03f - 0.012f * i, i % 2 == 0 ? 0.02f : -0.02f), new Vector3(0, i % 2 == 0 ? 0.28f : -0.28f, 0)).Box(0.165f, 0.33f - 0.05f * i, 0.022f, Colors.White, 0.006f);
                break;
            case "torpedo":
                t.Place(Vector3.Zero, ahead).Lathe([0, -0.25f, 0.035f, -0.25f, 0.075f, -0.16f, 0.08f, -0.1f, 0.08f, 0.12f], 14, H("#5b6670"));
                t.Lathe([0.081f, 0.06f, 0.081f, 0.10f], 14, H("#ffcf2e"));
                t.Lathe([0.08f, 0.12f, 0.072f, 0.18f, 0.045f, 0.23f, 0, 0.25f], 14, H("#ff8a1f"));
                foreach (float a in new[] { 0f, 1.571f, 3.142f, 4.712f }) t.Place(new Basis(Vector3.Back, a) * new Vector3(0, 0.08f, -0.19f), new Vector3(0, 0, a)).Box(0.014f, 0.08f, 0.09f, H("#3c4147"), 0.005f);
                foreach (float a in new[] { 0.5f, 2.594f, 4.689f }) t.Place(new Basis(Vector3.Back, a) * new Vector3(0, 0.045f, -0.27f), new Vector3(0, 0.6f, a)).Box(0.045f, 0.075f, 0.01f, H("#f0b92c"), 0.004f, Stuff.Gold);
                break;
            case "thistle":
                t.Ball(0.085f, H("#3f7d3a"), Stuff.Plastic, 12, 8);
                for (int i = 0; i < 22; i++)
                {
                    float y = 1 - (i + 0.5f) / 11, r = Mathf.Sqrt(1 - y * y), a = i * 2.4f;
                    var d = new Vector3(Mathf.Cos(a) * r, y, Mathf.Sin(a) * r);
                    t.Move(0, 0, 0).Tube([d * 0.075f, d * 0.155f], [0.02f, 0.001f], 5, H("#b978ff"), Stuff.Plastic, H("#f0d8ff"));
                }
                break;
            case "plunger":
                t.Tube([new(0, 0, -0.27f), new(0, 0, 0.17f)], [0.021f, 0.021f], 9, H("#ffcf2e"));
                t.Place(new Vector3(0, 0, 0.15f), ahead).Lathe([0.028f, 0, 0.034f, 0.02f, 0.034f, 0.05f, 0.05f, 0.062f, 0.082f, 0.10f, 0.094f, 0.15f, 0.099f, 0.152f, 0.099f, 0.166f, 0.088f, 0.168f, 0.05f, 0.12f, 0, 0.11f], 16, H("#e8402a"), Stuff.Rubber);
                foreach (float a in new[] { 0f, 2.094f, 4.189f })
                    t.Place(new Basis(Vector3.Back, a) * new Vector3(0, 0.055f, -0.2f), new Vector3(0, 0, a)).Box(0.012f, 0.075f, 0.13f, H("#ffffff"), 0.005f);
                break;
            case "pea":
                foreach (var (z, r) in new[] { (0.12f, 0.055f), (0, 0.05f), (-0.11f, 0.043f) }) t.Move(0, 0, z).Ball(r, H("#7ddc3c"), Stuff.Plastic, 10, 7);
                break;
            case "plane":
                {
                    // A paper plane: two wings and a keel.
                    var white = H("#fdfdf6");
                    t.Place(new Vector3(0, 0, 0), new Vector3(0, 0, 0.12f)).Place(new Vector3(0.0f, 0.02f, 0), new Vector3(Mathf.Pi / 2, 0, 0));
                    t.Cut([new(0, 0.3f), new(0.19f, -0.2f), new(0.03f, -0.2f), new(0, -0.16f), new(-0.03f, -0.2f), new(-0.19f, -0.2f)], 0.012f, white, Stuff.Paper, 0.004f);
                    t.Place(new Vector3(0, 0.02f, 0), new Vector3(0, Mathf.Pi / 2, 0));
                    t.Cut([new(-0.3f, 0), new(0.2f, 0), new(0.2f, -0.08f)], 0.012f, H("#e8eaf2"), Stuff.Paper, 0.004f);
                    foreach (float x in new[] { 0.06f, -0.06f }) t.Move(x, 0.028f, -0.12f).Box(0.018f, 0.004f, 0.12f, H("#3aa0ff"), 0.001f, Stuff.Paper);
                    break;
                }
            case "dandelion":
                t.Tube([new(0, 0, -0.34f), new(0, 0.015f, -0.1f), new(0, 0, 0.18f)], [0.012f, 0.015f, 0.018f], 8, H("#59b83f"));
                t.Move(0, 0, 0.24f).Ball(0.045f, H("#f3a81c"));
                for (int i = 0; i < 12; i++)
                {
                    float a = i * Mathf.Tau / 12;
                    t.Place(new Vector3(Mathf.Cos(a) * 0.065f, Mathf.Sin(a) * 0.065f, 0.225f + 0.012f * (i % 2)), new Vector3(0, 0, a)).Ball(0.045f, 0.02f, 0.014f, H(i % 2 == 0 ? "#ffd92e" : "#ffc01c"), Stuff.Plastic, 8, 5);
                }
                break;
            case "tennis":
                t.Ball(0.13f, H("#d3ee2f"), Stuff.Rubber, 16, 11);
                // The white seam winds around it like a wave.
                {
                    var p = new Vector3[33];
                    var r = new float[33];
                    for (int i = 0; i < 33; i++)
                    {
                        float a = i * Mathf.Tau / 32, y = 0.62f * Mathf.Sin(2 * a), q = Mathf.Sqrt(1 - y * y);
                        (p[i], r[i]) = (new Vector3(Mathf.Cos(a) * q, y, Mathf.Sin(a) * q) * 0.127f, 0.011f);
                    }
                    t.Move(0, 0, 0).Tube(p, r, 6, H("#fbfbf4"), Stuff.Rubber);
                }
                break;
            case "cabbage":
                t.Ball(0.12f, 0.115f, 0.12f, H("#a9d65a"), Stuff.Plastic, 12, 8);
                for (int i = 0; i < 7; i++)
                {
                    // Leaves lie around it, each a little open.
                    float a = i * 2.4f, b = 0.5f + 1.5f * (i / 7f);
                    var d = new Vector3(Mathf.Sin(b) * Mathf.Cos(a), Mathf.Cos(b), Mathf.Sin(b) * Mathf.Sin(a));
                    t.At = new Transform3D(new Basis(new Quaternion(Vector3.Up, d)) * Basis.FromScale(new Vector3(1, 0.34f, 1)), d * 0.092f);
                    t.Ball(0.095f, H(i % 3 == 0 ? "#cdeb8c" : i % 3 == 1 ? "#7fbf3f" : "#94cd4c"), Stuff.Plastic, 9, 6);
                }
                break;
            case "paperball":
                {
                    // Crumpled: a ball pushed in here and there, with flat faces and a scribble.
                    var white = H("#f7f5ec");
                    for (int i = 0; i < 9; i++) t.Place(Vector3.Zero, new Vector3(i * 1.3f, i * 2.1f, i * 0.7f)).Box(0.165f - 0.008f * (i % 4), 0.165f - 0.01f * (i % 3), 0.165f - 0.007f * (i % 5), i % 4 == 0 ? H("#dfe5f0") : white, 0.012f, Stuff.Paper);
                    break;
                }
            case "berry":
                for (int i = 0; i < 20; i++)
                {
                    float y = 1 - (i + 0.5f) / 10, r = Mathf.Sqrt(1 - y * y), a = i * 2.4f;
                    t.Move(Mathf.Cos(a) * r * 0.085f, y * 0.1f, Mathf.Sin(a) * r * 0.085f).Ball(0.042f, H(i % 3 == 0 ? "#ff5b9a" : "#e8347f"), Stuff.Plastic, 7, 5);
                }
                foreach (float a in new[] { 0f, 1.57f, 3.14f, 4.71f }) t.Place(new Vector3(Mathf.Cos(a) * 0.05f, 0.125f, Mathf.Sin(a) * 0.05f), new Vector3(0, -a, -0.3f)).Ball(0.055f, 0.012f, 0.026f, H("#4fae3a"), Stuff.Plastic, 8, 5);
                break;
            case "balloon" or "balloon2":
                {
                    var c = H(toy == "balloon" ? "#2f9bff" : "#8ed02f");
                    t.Place(Vector3.Zero, ahead).Lathe([0, -0.15f, 0.022f, -0.15f, 0.014f, -0.125f, 0.06f, -0.085f, 0.105f, -0.02f, 0.112f, 0.035f, 0.09f, 0.085f, 0.05f, 0.112f, 0, 0.12f], 14, c, Stuff.Clear);
                    break;
                }
            case "cork":
                t.Place(Vector3.Zero, ahead).Lathe([0, -0.085f, 0.05f, -0.085f, 0.056f, -0.078f, 0.07f, 0.07f, 0.064f, 0.08f, 0, 0.08f], 12, H("#d9a566"), Stuff.Rubber);
                for (int i = 0; i < 6; i++) t.Place(new Vector3(Mathf.Cos(i * 2.2f) * 0.062f, Mathf.Sin(i * 2.2f) * 0.062f, -0.04f + i * 0.02f), Vector3.Zero).Ball(0.009f, H("#8a5a2c"), Stuff.Rubber, 5, 4);
                break;
            case "star": t.Cut(Toy.Star(5, 0.15f, 0.072f), 0.05f, H("#ffd84a"), Stuff.Glow, 0.02f, 0.035f); break;
            case "soup":
                t.Ball(0.095f, H("#8fe02c"), Stuff.Clear, 12, 8);
                t.Move(0.05f, 0.06f, 0.03f).Ball(0.035f, H("#d5ff7a"), Stuff.Clear, 8, 6);
                t.Move(-0.07f, 0.02f, -0.06f).Ball(0.045f, H("#b8f55a"), Stuff.Clear, 8, 6);
                break;
            case "note":
                t.Place(new Vector3(-0.07f, -0.1f, 0), new Vector3(0, 0, 0.35f)).Ball(0.06f, 0.045f, 0.035f, H("#ff7ad9"), Stuff.Glow);
                t.Place(new Vector3(0.09f, -0.07f, 0), new Vector3(0, 0, 0.35f)).Ball(0.06f, 0.045f, 0.035f, H("#ff7ad9"), Stuff.Glow);
                t.Move(-0.02f, 0.02f, 0).Box(0.022f, 0.24f, 0.022f, H("#ff7ad9"), 0.006f, Stuff.Glow);
                t.Move(0.14f, 0.05f, 0).Box(0.022f, 0.24f, 0.022f, H("#ff7ad9"), 0.006f, Stuff.Glow);
                t.Place(new Vector3(0.06f, 0.155f, 0), new Vector3(0, 0, 0.18f)).Box(0.18f, 0.05f, 0.026f, H("#ffa6e8"), 0.01f, Stuff.Glow);
                break;
            case "stormcloud":
                {
                    // A thunderhead of round dark bricks, 2 wide.
                    var rng = new Random(4);
                    for (int i = 0; i < 46; i++)
                    {
                        float a = i * 2.4f, d = MathF.Sqrt((i + 0.5f) / 46), r = 0.19f + 0.07f * (float)rng.NextDouble();
                        float y = 0.26f * (1 - d * d) * (float)rng.NextDouble() + 0.1f * (float)rng.NextDouble();
                        t.Move(Mathf.Cos(a) * d * 0.95f, y, Mathf.Sin(a) * d * 0.72f).Lathe([0, -0.12f, r - 0.02f, -0.12f, r, -0.10f, r, 0.10f, r - 0.02f, 0.12f, r * 0.62f, 0.12f, r * 0.62f, 0.165f, r * 0.55f, 0.18f, 0, 0.18f], 10, H(i % 4 == 0 ? "#5a6172" : i % 4 == 1 ? "#2c303a" : "#3d4351"));
                    }
                    break;
                }
            case "cloud":
                foreach (var (x, y, z, r) in new[] { (0f, 0.02f, 0f, 0.14f), (0.14f, -0.01f, 0.02f, 0.10f), (-0.14f, -0.01f, -0.01f, 0.105f), (0.05f, 0.06f, 0.07f, 0.09f), (-0.06f, 0.05f, -0.07f, 0.095f), (0.0f, -0.02f, 0.12f, 0.09f), (0.02f, -0.02f, -0.12f, 0.09f) })
                    t.Move(x, y, z).Ball(r, r * 0.8f, r, H(y > 0.03f ? "#8f9ab8" : "#77829f"), Stuff.Paper, 10, 7);
                goto case "bolt";
            case "bolt":
                {
                    // Lightning cut out of golden foil; its tip is at the bottom.
                    float s = toy == "bolt" ? 3.2f : 0.8f, y = toy == "bolt" ? 0.62f : -0.18f;
                    t.At = new Transform3D(Basis.FromScale(Vector3.One * s), new Vector3(0, y, 0));
                    t.Cut([new(0.03f, 0.2f), new(-0.075f, 0.0f), new(-0.012f, 0.0f), new(-0.055f, -0.2f), new(0.075f, 0.045f), new(0.012f, 0.045f), new(0.09f, 0.2f)], 0.022f, H(toy == "bolt" ? "#9be4ff" : "#ffd21e"), Stuff.Glow, 0.008f);
                    break;
                }
            case "acorn":
                t.Lathe([0, -0.15f, 0.03f, -0.125f, 0.085f, -0.05f, 0.096f, 0.02f], 14, H("#d1903f"));
                t.Lathe([0.108f, 0.005f, 0.118f, 0.03f, 0.10f, 0.075f, 0.05f, 0.105f, 0.018f, 0.112f, 0.016f, 0.16f, 0, 0.165f], 14, H("#7a4c26"));
                break;
            case "fluff":
                t.Ball(0.05f, H("#c9a86a"));
                for (int i = 0; i < 26; i++)
                {
                    float y = 1 - (i + 0.5f) / 13, r = Mathf.Sqrt(1 - y * y), a = i * 2.4f;
                    var d = new Vector3(Mathf.Cos(a) * r, y, Mathf.Sin(a) * r);
                    t.Move(0, 0, 0).Tube([d * 0.04f, d * 0.12f], [0.005f, 0.005f], 4, H("#f2efe2"));
                    t.Move(d.X * 0.13f, d.Y * 0.13f, d.Z * 0.13f).Ball(0.026f, H("#ffffff"), Stuff.Paper, 6, 4);
                }
                break;
            case "lantern":
                t.Lathe([0.05f, -0.12f, 0.09f, -0.10f, 0.125f, -0.04f, 0.125f, 0.04f, 0.09f, 0.10f, 0.05f, 0.12f], 14, H("#ff9a2a"), Stuff.Crystal);
                foreach (float y in new[] { -0.13f, 0.13f }) t.Move(0, y, 0).Box(0.10f, 0.03f, 0.10f, H("#7a4c26"), 0.01f);
                foreach (float y in new[] { -0.045f, 0.045f }) t.Move(0, y, 0).Lathe([0.126f, -0.006f, 0.131f, 0, 0.126f, 0.006f], 14, H("#ffd06a"));
                break;
        }
        return toys[toy] = (t.Build(null), plastic);
    }

    Swarm Of(string toy)
    {
        if (shots.TryGetValue(toy, out var s)) return s;
        var (mesh, look) = Model(toy);
        shots[toy] = s = new Swarm(mesh, 16, box, look);
        s.Node.CustomAabb = box;
        if (toy is "flame" or "firebolt" or "bolt" or "sunlight" or "moonlight" or "bogfire" or "thunder" or "moonball" or "bullet") s.Node.CastShadow = GeometryInstance3D.ShadowCastingSetting.Off; // light throws no shadow
        AddChild(s.Node);
        s.Begin();
        return s;
    }

    /// <summary>Puts one of the models into the picture, for this frame.</summary>
    void Show(string toy, in Transform3D at, Color? c = null, float glow = 0, float swing = 0, float number = 0) => Of(toy).Add(at, c ?? Colors.White, glow, swing, number, 0);

    /// <summary>The flag where new soldiers gather, for this frame.</summary>
    public void Flag(Vector3 at, Color team, float clock)
    {
        Show("flagpole", new Transform3D(Basis.Identity, at));
        Show("flagcloth", new Transform3D(new Basis(Vector3.Up, 0.18f * Mathf.Sin(clock * 2.3f)), at + new Vector3(0, 0.86f, 0)), team.SrgbToLinear());
    }

    void EndShots()
    {
        foreach (var s in shots.Values)
        {
            s.End();
            s.Begin();
        }
    }

    /// <summary>A shot in the air: it follows an arc from the shooter to the target.</summary>
    Vector3 Arc(Projectile p, double x, double y, Land land)
    {
        if (p.Kind == "torpedo") return new Vector3((float)(x / Util.TILE), Land.WATER - 0.02f, (float)(y / Util.TILE));
        double all = Util.Length(p.Tx - p.Sx, p.Ty - p.Sy), done = Util.Length(x - p.Sx, y - p.Sy);
        float k = all < 1 ? 1 : (float)Math.Min(1, done / all);
        // From the hand, the deck or the tower that it left, to whoever it follows.
        float from = 0.72f, to = 0.5f;
        if (battle.Game.Get(p.Src) is Building b) from = battle.Houses.Top(b) * 0.8f;
        else if (battle.Crowd.Looks.TryGetValue(p.Src, out var st)) from = st.Y - land.Height(st.X, st.Z) + (st.Y > 1.5f ? 0.1f : 0.72f);
        if (p.Target != 0 && battle.Crowd.Looks.TryGetValue(p.Target, out var goal)) to = goal.Y - land.Height(goal.X, goal.Z) + 0.45f;
        float high = p.Kind == "axe" ? 0.5f : (RuleData.Current.Projectiles[p.Kind].Splash > 0 ? 0.3f : 0.12f) * (float)(all / Util.TILE);
        float px = (float)(x / Util.TILE), py = (float)(y / Util.TILE);
        return new Vector3(px, Math.Max(land.Height(px, py), Land.WATER) + Mathf.Lerp(from, to, k) + high * 4 * k * (1 - k), py);
    }

    void Shoot(float dt, float ahead, float clock)
    {
        foreach (var p in battle.Game.Projectiles)
        {
            if (!battle.SeesAt(p.X, p.Y)) continue;
            double dx = p.Tx - p.X, dy = p.Ty - p.Y, l = Math.Max(1, Util.Length(dx, dy));
            double step = Math.Min(l, p.Speed * ahead);
            double x = p.X + dx / l * step, y = p.Y + dy / l * step;
            var at = Arc(p, x, y, battle.Land);
            var way = Arc(p, x + dx / l * 4, y + dy / l * 4, battle.Land) - at;
            if (!flying.TryGetValue(p.Id, out var f)) flying[p.Id] = f = new Flying { Toy = ToyOf(p, battle.Game.Players[p.Owner].Faction), Target = p.Target };
            (f.At, f.Seen, f.Wet) = (at, frame, p.Kind is "ball" or "broadside");
            if (way.LengthSquared() < 1e-6f) way = f.Way;
            else f.Way = way = way.Normalized();
            if (dt > 0) Leave(f, at, dt);
            if (f.Toy == "fire" || way.LengthSquared() < 0.5f) continue;
            float t = clock + p.Id * 0.37f;
            var basis = Basis.LookingAt(-way, Math.Abs(way.Y) > 0.98f ? Vector3.Right : Vector3.Up);
            switch (f.Toy)
            {
                case "chicken" or "axe": basis *= new Basis(Vector3.Right, t * (f.Toy == "axe" ? 17 : 13)); break;
                case "tennis" or "cabbage" or "acorn" or "berry" or "paperball" or "fluff" or "boulder" or "hotrock" or "thistle" or "cannonball" or "moonball" or "thunder": basis *= new Basis(new Vector3(0.9f, 0.3f, 0.3f).Normalized(), t * 9); break;
                case "plunger" or "dandelion" or "cork" or "pea" or "arrow" or "leafarrow" or "spear" or "leafspear" or "torpedo" or "sunlight" or "moonlight" or "bogfire" or "firebolt": basis *= new Basis(Vector3.Back, t * 6); break;
                case "plane": basis *= new Basis(Vector3.Back, 0.35f * Mathf.Sin(t * 7)); break;
                case "fish": basis *= new Basis(Vector3.Up, 0.22f * Mathf.Sin(t * 16)) * new Basis(Vector3.Back, 0.15f * Mathf.Sin(t * 9)); break;
                case "star" or "note": basis = Facing() * new Basis(Vector3.Back, f.Toy == "star" ? t * 6 : 0.3f * Mathf.Sin(t * 9)); break;
                case "cloud": basis = new Basis(Vector3.Up, battle.Rig.Yaw); break;
                case "lantern": basis = new Basis(new Vector3(way.Z, 0, -way.X).Normalized(), 0.3f + 0.2f * Mathf.Sin(t * 8)); break;
                case "balloon" or "balloon2":
                    // Water sloshes about in it.
                    float q = 0.14f * Mathf.Sin(t * 21);
                    basis *= Basis.FromScale(new Vector3(1 + q, 1 - q, 1 + q * 0.4f));
                    break;
            }
            if (p.Kind == "broadside") foreach (var o in Three) Show(f.Toy, new Transform3D(basis, at + basis * o));
            else Show(f.Toy, new Transform3D(basis, at));
        }
        List<int> gone = null;
        foreach (var (id, f) in flying)
        {
            if (f.Seen == frame) continue;
            (gone ??= []).Add(id);
            Land_(f);
        }
        if (gone != null) foreach (int id in gone) flying.Remove(id);

        for (int i = stuck.Count - 1; i >= 0; i--)
        {
            var s = stuck[i];
            s.T += dt;
            if (s.T > 1.5f)
            {
                // It comes loose and drops.
                battle.Rubble.Throw(s.Toy == "plunger" ? Bit.Plunger : s.Toy == "arrow" ? Bit.Arrow : Bit.Leafarrow, Way.Bounce, s.At, s.Turn * new Vector3(S() * 0.3f, 0.6f, -0.9f) + Vector3.Up * 1.2f, Colors.White, 1, 2.2f, 0, 9, 7);
                if (s.Toy == "plunger") battle.Sounds?.At("pop", s.At);
                stuck.RemoveAt(i);
                continue;
            }
            if (s.Target != 0 && battle.Crowd.Looks.TryGetValue(s.Target, out var st) && st.Seen)
            {
                // Holds on to whoever it hit, wherever they turn.
                var turned = new Basis(Vector3.Up, st.Yaw - s.Yaw);
                s.At = new Vector3(st.X, st.Y, st.Z) + turned * s.Off;
                if (battle.SeesPlace(s.At.X, s.At.Z)) Show(s.Toy, new Transform3D(turned * s.Turn, s.At), null, 0, 1.1f * MathF.Exp(-3.2f * s.T) * MathF.Sin(s.T * 46));
            }
            else if (battle.SeesPlace(s.At.X, s.At.Z)) Show(s.Toy, new Transform3D(s.Turn, s.At), null, 0, 1.1f * MathF.Exp(-3.2f * s.T) * MathF.Sin(s.T * 46));
        }
    }

    /// <summary>Turned to whoever looks, for flat things.</summary>
    Basis Facing() => battle.Rig.Camera.GlobalBasis;

    /// <summary>What a shot leaves behind it in the air.</summary>
    void Leave(Flying f, Vector3 at, float dt)
    {
        bool Now(float perSecond) => F() < perSecond * dt;
        // Whatever is thrown far leaves a thin streak, so that the eye can follow it.
        switch (f.Toy)
        {
            case "fire":
                Fire(at, 0.26f);
                if (Now(14)) Smoke(at, 0.22f, 0.35f, 0.5f);
                break;
            case "lantern":
                if (Now(30)) Fire(at + Vector3.Down * 0.12f, 0.14f);
                break;
            case "star":
                if (Now(45)) Twinkle(at + new Vector3(S(), S(), S()) * 0.05f, new Color(1.6f, 1.2f, 0.35f), 0.09f + 0.06f * F(), 0.4f);
                break;
            case "note":
                if (Now(38)) Twinkle(at + new Vector3(S(), S(), S()) * 0.05f, new Color(1.6f, 0.6f, 1.4f), 0.08f + 0.06f * F(), 0.4f);
                break;
            case "soup":
                if (Now(30)) Bubble(at, new Vector3(S() * 0.2f, 0.25f, S() * 0.2f), 0.035f + 0.03f * F(), new Color(0.6f, 1.1f, 0.25f), 0.4f);
                break;
            case "cloud":
                if (Now(26)) Twinkle(at + new Vector3(S(), S(), S()) * 0.12f, new Color(1.4f, 1.2f, 0.4f), 0.1f, 0.22f);
                break;
            case "fish":
                if (Now(34)) Bubble(at - f.Way * 0.3f + new Vector3(S() * 0.06f, 0.05f, S() * 0.06f), new Vector3(S() * 0.1f, 0.12f, S() * 0.1f), 0.04f + 0.05f * F(), FOAM, 0.6f);
                if (Now(16)) Cotton(at - f.Way * 0.25f + Vector3.Up * 0.03f, Vector3.Zero, FOAM, 0.04f, 0.10f, 0.6f);
                break;
            case "balloon" or "balloon2":
                if (Now(14)) battle.Rubble.Throw(Bit.Drop, Way.Bounce, at, f.Way * 0.6f, new Color("#7fd4ff"), 0.6f, 0.9f, 0, 9, 1);
                break;
            case "firebolt":
                if (Now(34)) Fire(at - f.Way * 0.1f + new Vector3(S(), S(), S()) * 0.05f, 0.2f);
                if (Now(12)) Smoke(at, 0.2f, 0.5f, 0.4f);
                break;
            case "sunlight" or "moonlight" or "bogfire" or "thunder" or "moonball":
                {
                    var (paint, light) = f.Toy switch { "sunlight" => ("#ffc62e", GOLDEN), "bogfire" => ("#7be01e", BOG), "moonlight" => ("#a06bff", MOON), _ => ("#5cc8ff", STORM) };
                    if (Now(46)) Twinkle(at + new Vector3(S(), S(), S()) * 0.06f, light, 0.09f + 0.07f * F(), 0.4f);
                    if (Now(16)) battle.Rubble.Throw(Bit.Shard, Way.Rise, at, f.Way * 0.4f, new Color(paint), 0.3f + 0.2f * F(), 0.55f, 0, 0, 5);
                    break;
                }
            case "bullet":
                if (Now(50)) Twinkle(at, GOLDEN, 0.07f, 0.2f);
                break;
            case "boulder" or "hotrock":
                // It draws a streak of dust behind it and loses crumbs.
                if (Now(38)) Cotton(at + new Vector3(S(), S(), S()) * 0.07f, f.Way * 0.3f, DUST, 0.06f, 0.12f, 0.75f, 1, 0.2f);
                if (Now(7)) battle.Rubble.Throw(Bit.Roundlet, Way.Bounce, at, f.Way * 1.2f, new Color(f.Toy == "boulder" ? "#a3a2a4" : "#4a4d52"), 0.6f, 1.6f, 0, 9, 6);
                if (f.Toy == "hotrock" && Now(26)) Fire(at, 0.2f);
                break;
            case "cannonball":
                if (Now(30)) Cotton(at, Vector3.Zero, new Color(0.32f, 0.32f, 0.34f), 0.04f, 0.10f, 0.6f, 1, 0.2f);
                break;
            case "torpedo":
                if (Now(40)) Bubble(at - f.Way * 0.28f + new Vector3(S() * 0.05f, 0.04f, S() * 0.05f), new Vector3(S() * 0.1f, 0.1f, S() * 0.1f), 0.03f + 0.04f * F(), FOAM, 0.6f);
                if (Now(26)) Cotton(at - f.Way * 0.25f + Vector3.Up * 0.03f, Vector3.Zero, FOAM, 0.04f, 0.11f, 0.7f);
                break;
            case "thistle":
                if (Now(20)) Twinkle(at, MOON, 0.09f, 0.35f);
                break;
            case "paperball" or "tennis" or "cabbage" or "berry" or "acorn" or "cork":
                if (Now(16)) Cotton(at, Vector3.Zero, COTTON, 0.03f, 0.06f, 0.3f);
                break;
            case "fluff":
                if (Now(24)) battle.Rubble.Throw(Bit.Feather, Way.Flutter, at, new Vector3(S(), 0.2f, S()) * 0.4f, Colors.White, 0.35f, 1.1f, 0, 0.6f, 4);
                break;
        }
    }

    /// <summary>A shot has arrived. What hits a whole place comes with an effect of its own; here is what the toy does.</summary>
    void Land_(Flying f)
    {
        if (!battle.SeesPlace(f.At.X, f.At.Z)) return;
        var back = new Vector3(-f.Way.X, 0, -f.Way.Z);
        void Bounce(Bit what, float size = 1, float life = 2.6f) => battle.Rubble.Throw(what, Way.Bounce, f.At, back * (0.7f + 0.7f * F()) + new Vector3(S() * 0.6f, 1.8f + 1.2f * F(), S() * 0.6f), Colors.White, size, life + F(), 0, 9, 9);
        switch (f.Toy)
        {
            case "axe": Bounce(Bit.Axe, 0.95f, 1.8f); break;
            case "spear": Bounce(Bit.Spear, 0.9f, 1.8f); break;
            case "leafspear": Bounce(Bit.Leafspear, 0.9f, 1.8f); break;
            case "bullet": Bounce(Bit.Roundlet, 0.8f, 1.2f); break;
            case "sunlight" or "moonlight" or "bogfire" or "thunder":
                {
                    var (paint, light) = f.Toy switch { "sunlight" => ("#ffc62e", GOLDEN), "moonlight" => ("#a06bff", MOON), "bogfire" => ("#7be01e", BOG), _ => ("#5cc8ff", STORM) };
                    Twinkle(f.At, light, 0.42f, 0.24f);
                    for (int i = 0; i < 6; i++) battle.Rubble.Throw(Bit.Shard, Way.Bounce, f.At, new Vector3(S() * 1.7f, 1.4f + 1.4f * F(), S() * 1.7f), new Color(paint), 0.45f + 0.35f * F(), 0.7f + 0.5f * F(), 0, 9, 8);
                    for (int i = 0; i < 4; i++) Mote(f.At, light, 0.6f, 0.05f, 0.45f);
                    break;
                }
            case "cannonball":
                Bounce(Bit.Cannonball, 0.95f, 2);
                break;
            case "torpedo":
                Splash(f.At, 1.3f, 20);
                for (int i = 0; i < 5; i++) battle.Rubble.Throw(i < 2 ? Bit.Round : Bit.Plate, Way.Bounce, f.At, new Vector3(S(), 3 + 2 * F(), S()), new Color(i < 2 ? "#ff8a1f" : "#5b6670"), 0.7f, 2.2f, 0, 9, 9);
                break;
            case "arrow" or "leafarrow" when battle.Game.Get(f.Target) is Unit u && FigureModel.Of(u.Faction, u.Type) is { Engine: false, Size: null }:
                Bounce(f.Toy == "arrow" ? Bit.Arrow : Bit.Leafarrow, 0.95f, 1.3f); // it rattles off armor
                break;
            case "plunger" or "arrow" or "leafarrow":
                {
                    if (stuck.Count > 90) stuck.RemoveAt(0);
                    var s = new Stuck { Toy = f.Toy, At = f.At - f.Way * 0.22f, Turn = Basis.LookingAt(-f.Way, Vector3.Up) };
                    if (battle.Crowd.Looks.TryGetValue(f.Target, out var st) && st.Seen)
                    {
                        (s.Target, s.Yaw) = (f.Target, st.Yaw);
                        // On the outside of whoever it is, not in the middle.
                        s.At = new Vector3(st.X, st.Y + 0.42f + 0.34f * F(), st.Z) - f.Way * 0.46f + new Vector3(S(), 0, S()) * 0.07f;
                        s.Off = s.At - new Vector3(st.X, st.Y, st.Z);
                    }
                    else if (battle.Game.Get(f.Target) is Building b) s.At -= new Vector3(f.Way.X, 0, f.Way.Z).Normalized() * (b.Size * 0.5f - 0.15f); // in its wall, not in the middle
                    stuck.Add(s);
                    break;
                }
            case "chicken":
                Bounce(Bit.Chicken, 0.9f, 2.2f);
                for (int i = 0; i < 3; i++) battle.Rubble.Throw(Bit.Feather, Way.Flutter, f.At, new Vector3(S() * 1.6f, 2 + F(), S() * 1.6f), i == 0 ? new Color("#fff3b0") : new Color("#ffd93b"), 0.55f + 0.3f * F(), 1.8f + F(), 0, 0.8f, 4);
                battle.Sounds?.At("squeak", f.At);
                break;
            case "pea":
                for (int i = 0; i < 2; i++) Bounce(Bit.Pea, 0.9f, 1.4f);
                break;
            case "cork": Bounce(Bit.Cork, 1, 1.8f); break;
            case "plane": Bounce(Bit.Plane, 0.9f, 1.6f); break;
            case "dandelion":
                for (int i = 0; i < 6; i++) battle.Rubble.Throw(Bit.Petal, Way.Flutter, f.At, new Vector3(S() * 1.4f, 1.5f + F(), S() * 1.4f), new Color("#ffd92e"), 1, 1.6f + F(), 0, 0.8f, 5);
                break;
            case "star" or "note" or "soup":
                Boom(f.At, 0.3f, f.Toy == "star" ? YELLOW : f.Toy == "note" ? PINK : new Color(0.6f, 1.0f, 0.25f), 0.25f, 8);
                for (int i = 0; i < 5; i++) Spark(f.At, f.Toy == "star" ? YELLOW : f.Toy == "note" ? PINK : new Color(0.6f, 1.0f, 0.25f), 1.8f, 0.05f);
                break;
            case "balloon" or "balloon2": Splash(f.At, 0.8f, 8); break;
            case "fish":
                Splash(f.At, 1.1f, 14);
                battle.Rubble.Throw(Bit.Fish, Way.Bounce, f.At, back * 0.5f + Vector3.Up * 4, Colors.White, 0.9f, 2.2f, 0, 9, 10);
                break;
            case "cloud":
                Boom(f.At, 0.42f, YELLOW, 0.25f, 9);
                for (int i = 0; i < 4; i++) Cotton(f.At, new Vector3(S(), 0.6f, S()) * 0.7f, new Color(0.62f, 0.66f, 0.80f), 0.07f, 0.17f, 0.6f);
                break;
            case "fire" or "firebolt":
                for (int i = 0; i < 5; i++) Fire(f.At + new Vector3(S(), S(), S()) * 0.12f, 0.34f);
                for (int i = 0; i < 4; i++) Bounce(Bit.Flame, 0.9f, 0.5f);
                break;
        }
    }
}
