// The buildings: every one is made of real toy bricks (tools/export_bricks.mjs) that snap together one
// by one while it is built, pop off when it is hurt, and all fly apart when it falls (shaders/bricks.gdshaderinc).
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using Godot;
using Kop.Rules;

namespace Kop;

public sealed partial class Houses : Node3D
{
    sealed class Places
    {
        public float height { get; set; }
        public float[][] fires { get; set; } = [];
        public float[][] chimneys { get; set; } = [];
        public float[][] torches { get; set; } = [];
        public float[] forge { get; set; }
        public float[][] runes { get; set; } = [];
        public float[][] lamps { get; set; } = [];
        public float[][] brews { get; set; } = [];
        public float[][] lanterns { get; set; } = [];
        public float[] muzzle { get; set; } // how high, and how far out
        public float stroke { get; set; }
    }

    sealed class House
    {
        public Building B;
        public Node3D Root, Spin;
        public BrickHouse Model;
        public int Tier;
        public double Cooldown;
        public float Aim, Kick;
        public List<MeshInstance3D> Parts;
        public Places At;
        public float Next, SpinY, Shake;
        public double Hp;
        public bool Known;
        // How far the bricks have got: `Built` runs from 0 to 1 and stays 2 once all is done.
        public float Built = -1, Pace, Raise = -1;
        // The share of bricks that are missing: before, now, and how far the change has come.
        public Vector3 Hurt;
        public float Fallen = -1;
        public Vector2 Jolt, Push;
        public int Hoard; // the most gold it was seen with
    }

    static Dictionary<string, Places> places;
    static readonly Dictionary<string, ShaderMaterial> materials = [];
    static readonly StringName BUILD = "build", PACE = "pace", HURT = "hurt", FALL = "fall", ORIGIN = "origin", JOLT = "jolt", TEAM = "team", HIDDEN = "hidden";

    readonly Battle battle;
    readonly Dictionary<int, House> houses = [];
    readonly List<House> ruins = [];

    public Houses(Battle battle)
    {
        this.battle = battle;
        Name = "Houses";
    }

    /// <summary>Which model a building has: a keep and a tower with a gun have their own, and some are the same for all.</summary>
    static string Key(string faction, string type, int tier = 1)
    {
        if (tier == 2) type = type == "townhall" ? "keep" : "guntower";
        return type is "goldmine" or "belltower" or "cannon" ? $"human_{type}" : $"{faction}_{type}";
    }

    static BrickHouse Model(string key) => BrickHouse.Load($"res://assets/buildings/{key}.bricks");

    static ShaderMaterial Paint(string shader)
    {
        if (!materials.TryGetValue(shader, out var m)) materials[shader] = m = Look.Make(shader);
        m.SetShaderParameter("rainbow", Extras.On("rainbow"));
        return m;
    }

    static Places PlacesOf(string key)
    {
        places ??= JsonSerializer.Deserialize<Dictionary<string, Places>>(FileAccess.GetFileAsString("res://data/buildings.json"));
        return places[key];
    }

    /// <summary>
    /// A building as a node, for the map, for the preview of a site (`ghost`), and for its picture.
    /// Its parts are named after what they do: see Move. "hidden" and "shade" belong to the part before them.
    /// </summary>
    public static (Node3D root, List<MeshInstance3D> parts, Node3D spin) Build(string faction, string type, int owner, int tier = 1, bool ghost = false)
    {
        if (type == "oilpatch") return Slick();
        var root = new Node3D();
        var parts = new List<MeshInstance3D>();
        Node3D spin = null;
        var team = owner >= 0 ? Look.Team(owner) : new Color("#b8a36a");
        MeshInstance3D Put(string name, Mesh mesh, string paint, GeometryInstance3D.ShadowCastingSetting shadow, BrickHouse.Part part)
        {
            var p = new MeshInstance3D { Name = name, Mesh = mesh, MaterialOverride = Paint(paint), Position = part.At, CastShadow = shadow, ExtraCullMargin = 2.5f, GIMode = GeometryInstance3D.GIModeEnum.Disabled };
            p.SetInstanceShaderParameter(TEAM, team);
            p.SetInstanceShaderParameter(ORIGIN, new Vector4(part.At.X, part.At.Y, part.At.Z, 0));
            root.AddChild(p);
            parts.Add(p);
            p.SetMeta("at", part.At);
            // "glow_scan2" looks about and is lit: what counts is the last word, without its number.
            string does = part.Name.TrimEnd('0', '1', '2', '3', '4', '5', '6', '7', '8', '9').Split('_')[^1];
            if (does.StartsWith("gun")) p.SetMeta("gun", true);
            else if (does is "spin" or "spiny" or "swing" or "bob" or "beat" or "scan") p.SetMeta("does", does);
            else if (does == "hoard") p.SetMeta("hoard", part.Name[^1] - '0');
            return p;
        }
        foreach (var part in Model(Key(faction, type, tier)).Parts)
        {
            string paint = ghost ? "bricks_ghost" : part.Name.StartsWith("glass") ? "bricks_glass" : "bricks";
            var p = Put(part.Name, part.Seen, paint, GeometryInstance3D.ShadowCastingSetting.Off, part);
            if (part.Name == "spin") spin = p;
            if (ghost) continue;
            if (part.Hidden != null)
            {
                var under = Put($"hidden_{part.Name}", part.Hidden, paint, GeometryInstance3D.ShadowCastingSetting.Off, part);
                under.SetMeta(HIDDEN, true);
                under.Visible = false;
            }
            if (part.Shade != null && !part.Name.StartsWith("glass") && !part.Name.StartsWith("glow")) Put($"shade_{part.Name}", part.Shade, "bricks_shade", GeometryInstance3D.ShadowCastingSetting.ShadowsOnly, part);
        }
        return (root, parts, spin);
    }

    /// <summary>Oil comes up here and floats on the water; on the bath water it is a raft of soap bubbles.</summary>
    static (Node3D, List<MeshInstance3D>, Node3D) Slick()
    {
        var root = new Node3D();
        root.AddChild(new MeshInstance3D { Mesh = Land.Bedroom ? Stock.Bubbles() : Scenery.Oil(), Position = new Vector3(0, Land.WATER, 0), CastShadow = GeometryInstance3D.ShadowCastingSetting.Off });
        return (root, [], null);
    }

    /// <summary>How high a building's floor lies. Those on the water stand on piles.</summary>
    float Floor(Building b) => b.Def.Site != null || b.Def.Flat ? 0 : battle.Land.Height(b.X + b.Size / 2f, b.Y + b.Size / 2f) - 0.02f;

    public float Top(Building b) => !houses.TryGetValue(b.Id, out var h) ? 1 : b.Constructing ? Math.Max(0.7f, h.At.height * (float)b.Progress + 0.6f) : h.At.height;

    /// <summary>Everything that stands, stood until just now, or is thought to stand.</summary>
    public void Update(float dt, float clock)
    {
        bool changed = false;
        foreach (var b in battle.Game.Buildings)
        {
            houses.TryGetValue(b.Id, out var h);
            bool grown = h != null && h.Tier != b.Tier;
            if (grown)
            {
                // It is put together again as something bigger, from the walls up.
                h.Root.QueueFree();
                h = null;
                battle.Puffs.Finished(new Vector3(b.X + b.Size / 2f, 0.1f, b.Y + b.Size / 2f), b.Size);
            }
            if (h == null)
            {
                var (root, parts, spin) = Build(b.Faction, b.Type, b.Owner, b.Tier);
                root.Position = new Vector3(b.X + b.Size / 2f, Floor(b), b.Y + b.Size / 2f);
                h = new House { B = b, Tier = b.Tier, Root = root, Parts = parts, Spin = spin, Model = b.Def.Flat ? null : Model(Key(b.Faction, b.Type, b.Tier)), At = b.Def.Flat ? new Places { height = 0.4f } : PlacesOf(Key(b.Faction, b.Type, b.Tier)), Hp = b.Hp, SpinY = spin?.Position.Y ?? 0 };
                if (grown) h.Raise = 0.35f;
                houses[b.Id] = h;
                AddChild(root);
                changed = true;
            }
            h.Known = battle.Knows(b);
            h.Root.Visible = h.Known;
            if (!h.Known) continue;
            Dress(h, dt, clock);
        }
        List<int> gone = null;
        foreach (var (id, h) in houses)
        {
            if (!h.B.Dead) continue;
            (gone ??= []).Add(id);
            if (h.Known && !h.B.Def.Flat) Topple(h);
            else h.Root.QueueFree();
            changed = true;
        }
        if (gone != null) foreach (int id in gone) houses.Remove(id);
        if (changed) battle.Land.SetBuilt(battle.Game.Buildings);
        for (int i = ruins.Count - 1; i >= 0; i--)
        {
            var h = ruins[i];
            h.Fallen += dt * (Extras.On("moonjump") ? 0.45f : 1);
            var c = h.Root.GetMeta("blast").AsVector3();
            foreach (var p in h.Parts) p.SetInstanceShaderParameter(FALL, new Vector4(c.X, c.Y, c.Z, h.Fallen));
            if (h.Fallen < 14) continue;
            h.Root.QueueFree();
            ruins.RemoveAt(i);
        }
    }

    /// <summary>All its bricks fly apart, lie about, and are tidied away.</summary>
    void Topple(House h)
    {
        h.Fallen = 0;
        h.Root.Rotation = Vector3.Zero;
        // It bursts from low down, a little off the middle.
        h.Root.SetMeta("blast", new Vector3((Look.Hash(h.B.Id * 3) - 0.5f) * h.B.Size * 0.4f, 0.3f, (Look.Hash(h.B.Id * 5) - 0.5f) * h.B.Size * 0.4f));
        bool wet = h.Root.Position.Y < Land.WATER + 0.06f && battle.Land.Height(h.Root.Position.X, h.Root.Position.Z) < Land.WATER;
        foreach (var p in h.Parts)
        {
            string name = p.Name;
            // What half stood falls as it stands.
            if (name.StartsWith("hidden")) p.Visible = true;
            p.ExtraCullMargin = 6;
            p.SetInstanceShaderParameter(ORIGIN, new Vector4(p.Position.X, p.Position.Y, p.Position.Z, wet ? 1 : 0));
            p.SetInstanceShaderParameter(JOLT, Vector2.Zero);
        }
        ruins.Add(h);
    }

    /// <summary>The bricks of the building itself are what is left lying: nothing more to do.</summary>
    public void Heap(Vector3 at, int size, string side) { }

    /// <summary>A gun on a tower turns to whoever it aims at, and jumps back when it fires.</summary>
    void Point(House h, float dt)
    {
        var b = h.B;
        if (b.Cooldown > h.Cooldown + 0.1 && h.At.muzzle != null)
        {
            h.Kick = 1;
            var turned = new Basis(Vector3.Up, h.Aim);
            battle.Puffs.Muzzle(h.Root.Position + turned * new Vector3(0, h.At.muzzle[0], h.At.muzzle[1]), turned * Vector3.Back);
        }
        h.Cooldown = b.Cooldown;
        h.Kick = Math.Max(0, h.Kick - dt * 2.5f);
        if (battle.Game.Get(b.Target) is { } t)
        {
            float goal = Mathf.Atan2((float)(t.Px - b.Px), (float)(t.Py - b.Py));
            h.Aim += Mathf.Wrap(goal - h.Aim, -Mathf.Pi, Mathf.Pi) * Math.Min(1, dt * 6);
        }
        foreach (var p in h.Parts)
        {
            if (!p.HasMeta("gun")) continue;
            if (!p.HasMeta("at")) p.SetMeta("at", p.Position);
            p.Rotation = new Vector3(0, h.Aim, 0);
            p.Position = (Vector3)p.GetMeta("at") + new Basis(Vector3.Up, h.Aim) * Vector3.Forward * h.Kick * 0.12f;
        }
    }

    static void Tell(House h, StringName what, Variant v)
    {
        foreach (var p in h.Parts) p.SetInstanceShaderParameter(what, v);
    }

    /// <summary>Brings the bricks to where they belong: those still to come, those that are loose, those that are missing.</summary>
    void Bricks(House h, float dt)
    {
        var b = h.B;
        float built = 2;
        if (b.Constructing) built = Math.Min(0.999f, (float)b.Progress);
        else if (h.Raise >= 0)
        {
            h.Raise += dt / 2.6f;
            built = h.Raise;
            if (h.Raise > 1.12f) h.Raise = -1;
        }
        else if (h.Built is >= 0 and < 1.2f) built = h.Built + dt * 0.35f; // the last ones drop in
        if (built != h.Built)
        {
            // A brick takes about a third of a second to drop, however fast the work goes.
            if (dt > 0 && built < 1.5f && h.Built >= 0) h.Pace = Mathf.Lerp(h.Pace, Math.Clamp((built - h.Built) / dt * 0.34f, 0.7f / h.Model.Bricks, 0.2f), 0.08f);
            if (h.Pace == 0) h.Pace = 2f / h.Model.Bricks;
            Tell(h, BUILD, built < 1.5f ? built : 2f);
            Tell(h, PACE, new Vector2(h.Pace, Math.Max(h.Pace * 0.6f, 2.5f / h.Model.Bricks)));
            h.Built = built;
        }
        double share = b.Hp / b.MaxHp;
        // In steps, so that a few bricks pop off together.
        float missing = b.Owner >= 0 && !b.Constructing ? MathF.Floor(Math.Clamp(1.12f - 1.3f * (float)share, 0, 0.9f) * 10) / 10 * 0.52f : 0;
        var hurt = h.Hurt;
        if (hurt.Z >= 1 || hurt.X == hurt.Y) hurt = new Vector3(hurt.Y, missing, hurt.Y == missing ? 1 : 0);
        else hurt.Z = Math.Min(1, hurt.Z + dt / 1.3f);
        if (hurt != h.Hurt)
        {
            h.Hurt = hurt;
            Tell(h, HURT, hurt);
        }
        bool inside = built < 1.5f || hurt.X > 0 || hurt.Y > 0;
        foreach (var p in h.Parts) if (p.HasMeta(HIDDEN) && p.Visible != inside) p.Visible = inside;
    }

    /// <summary>Parts that move by themselves, by their names.</summary>
    static void Move(House h, float clock)
    {
        foreach (var p in h.Parts)
        {
            if (!p.HasMeta("does")) continue;
            float own = clock + h.B.Id * 1.7f;
            switch ((string)p.GetMeta("does"))
            {
                case "spin" when h.At.stroke > 0: p.Position = p.Position with { Y = h.SpinY + Mathf.Sin(clock * 5) * h.At.stroke }; break;
                case "spin": p.Rotation = new Vector3(0, 0, -clock * 2.2f); break;
                case "spiny": p.Rotation = new Vector3(0, own * 0.9f, 0); break;
                case "swing": p.Rotation = new Vector3(0, 0, 0.16f * Mathf.Sin(own * 1.7f)); break;
                case "scan": p.Rotation = new Vector3(0, 0.9f * Mathf.Sin(own * 0.5f) + 0.25f * Mathf.Sin(own * 1.3f), 0); break;
                case "beat":
                    // Slowly up, a short wait, and down with a bang; it hops once.
                    float beat = own * 0.7f % 1;
                    float lift = beat < 0.55f ? Mathf.SmoothStep(0, 1, beat / 0.55f) : beat < 0.68f ? 1 : beat < 0.76f ? 1 - (beat - 0.68f) * (beat - 0.68f) / 0.0064f : 0.12f * Mathf.Max(0, Mathf.Sin((beat - 0.76f) * 26) * (1 - (beat - 0.76f) * 5));
                    p.Rotation = new Vector3(0, 0, -0.85f * lift);
                    break;
                case "bob": p.Position = (Vector3)p.GetMeta("at") + Vector3.Up * 0.06f * Mathf.Sin(own * 2.1f); break;
            }
        }
    }

    void Dress(House h, float dt, float clock)
    {
        var b = h.B;
        if (h.Model != null) Bricks(h, dt);
        if (b.Hp < h.Hp - 0.5)
        {
            // A blow: it leans away and swings back.
            float a = Look.Hash((int)(clock * 60) + b.Id) * Mathf.Tau;
            h.Push += new Vector2(Mathf.Cos(a), Mathf.Sin(a)) * Math.Min(1.4f, 0.5f + (float)((h.Hp - b.Hp) / b.MaxHp) * 12);
        }
        h.Hp = b.Hp;
        if (h.Jolt != Vector2.Zero || h.Push != Vector2.Zero)
        {
            h.Push += (-h.Jolt * 420 - h.Push * 9) * Math.Min(dt, 0.02f);
            h.Jolt += h.Push * Math.Min(dt, 0.02f) * 6;
            if (h.Jolt.LengthSquared() + h.Push.LengthSquared() < 1e-4f) (h.Jolt, h.Push) = (Vector2.Zero, Vector2.Zero);
            Tell(h, JOLT, h.Jolt.LimitLength(0.5f));
        }
        if (!b.Constructing) Move(h, clock);
        if (b.Type == "goldmine")
        {
            // The heaps beside a mine go down with what is left in it.
            h.Hoard = Math.Max(h.Hoard, b.Gold);
            foreach (var p in h.Parts) if (p.HasMeta("hoard")) p.Visible = b.Gold * 4 > h.Hoard * (int)p.GetMeta("hoard") && b.Gold > 0;
        }
        if (b.Def.Attack != null) Point(h, dt);
        if (dt <= 0 || !battle.Rig.View.Holds(h.Root.Position.X, 1, h.Root.Position.Z, b.Size)) return;
        h.Next -= dt;
        if (h.Next > 0) return;
        h.Next = 0.11f;
        Vector3 P(float[] v) => h.Root.Position + new Vector3(v[0], v[1], v[2]);
        if (b.Constructing)
        {
            if (Look.Hash((int)(clock * 9) + b.Id) < 0.06f) battle.Puffs.Dust(h.Root.Position + new Vector3(Look.Hash((int)(clock * 31)) - 0.5f, 0.1f, Look.Hash((int)(clock * 37)) - 0.5f) * b.Size, 0.3f);
            return;
        }
        int turn = (int)(clock * 9);
        foreach (var c in h.At.chimneys) if (Look.Hash(turn * 3 + b.Id) < 0.42f) battle.Puffs.Smoke(P(c), 0.17f, c.Length > 3 && c[3] > 0 ? 0.55f : 0.08f, 0.55f);
        if (b.Def.Flat)
        {
            if (Look.Hash((int)(clock * 9) + b.Id) < 0.12f) battle.Puffs.Splash(h.Root.Position + new Vector3(Look.Hash((int)(clock * 31)) - 0.5f, Land.WATER, Look.Hash((int)(clock * 37)) - 0.5f) * 1.6f, 0.2f, 2);
            return;
        }
        foreach (var l in h.At.runes) if (Look.Hash(turn * 11 + (int)(l[0] * 90)) < 0.06f) battle.Puffs.Spark(P(l), new Color(0.9f, 1.8f, 2.4f), 0.5f, 0.04f);
        foreach (var l in h.At.brews) if (Look.Hash(turn * 13 + (int)(l[0] * 90)) < 0.16f) battle.Puffs.Spark(P(l), new Color(0.8f, 2.2f, 0.6f), 0.4f, 0.05f);
        foreach (var t in h.At.torches) battle.Puffs.Fire(P(t), 0.1f);
        if (h.At.forge != null && Look.Hash(turn * 5 + b.Id) < 0.25f) battle.Puffs.Spark(P(h.At.forge), new Color(2.6f, 1.1f, 0.3f, 1), 1.1f, 0.03f);
        if (b.Owner < 0) return;
        double share = b.Hp / b.MaxHp;
        int fires = share < 0.2 ? 2 : share < 0.42 ? 1 : 0;
        for (int i = 0; i < Math.Min(fires, h.At.fires.Length); i++)
        {
            battle.Puffs.Fire(P(h.At.fires[i]), 0.3f);
            if (Look.Hash(turn * 7 + i) < 0.25f) battle.Puffs.Smoke(P(h.At.fires[i]) + Vector3.Up * 0.3f, 0.26f, 0.7f, 0.8f);
        }
    }
}
