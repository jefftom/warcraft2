// The buildings: models from the current game, refined in Blender (tools/buildings.py) and
// drawn with patterns for stone, wood, thatch and tiles.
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
        public Node3D Root, Spin, Swing, Scaffold;
        public int Tier;
        public double Cooldown;
        public float Aim, Kick;
        public List<MeshInstance3D> Parts;
        public Places At;
        public float Next, SpinY, Shake, Sound;
        public double Hp;
        public bool Known;
    }

    static Dictionary<string, Places> places;
    static readonly Dictionary<string, (Mesh mesh, string name, Vector3 at)[]> models = [];
    static readonly Dictionary<string, ShaderMaterial> materials = [];

    readonly Battle battle;
    readonly Dictionary<int, House> houses = [];
    readonly List<(Node3D node, float t)> ruins = [];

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

    static (Mesh, string, Vector3)[] Model(string key)
    {
        if (models.TryGetValue(key, out var m)) return m;
        var root = GD.Load<PackedScene>($"res://assets/buildings/{key}.glb").Instantiate();
        m = root.GetChildren().OfType<MeshInstance3D>().Select(x => (x.Mesh, (string)x.Name, x.Position)).ToArray();
        root.Free();
        var material = Look.Make("building");
        material.SetShaderParameter("ao_tex", GD.Load<Texture2D>($"res://assets/buildings/{key}_ao.webp"));
        material.SetShaderParameter("tents", key.StartsWith("orc"));
        materials[key] = material;
        return models[key] = m;
    }

    static Places PlacesOf(string key)
    {
        places ??= JsonSerializer.Deserialize<Dictionary<string, Places>>(FileAccess.GetFileAsString("res://data/buildings.json"));
        return places[key];
    }

    /// <summary>A building as a node, for the map, for the preview of a site, and for its picture.</summary>
    public static (Node3D root, List<MeshInstance3D> parts, Node3D spin) Build(string faction, string type, int owner, int tier = 1)
    {
        if (type == "oilpatch") return Slick();
        string key = Key(faction, type, tier);
        var root = new Node3D();
        var parts = new List<MeshInstance3D>();
        Node3D spin = null;
        foreach (var (mesh, name, at) in Model(key))
        {
            var p = new MeshInstance3D { Name = name, Mesh = mesh, MaterialOverride = name == "glass" ? Look.Glass : materials[key], Position = at, CastShadow = name == "glow" ? GeometryInstance3D.ShadowCastingSetting.Off : GeometryInstance3D.ShadowCastingSetting.On };
            if (name == "glass")
            {
                p.CastShadow = GeometryInstance3D.ShadowCastingSetting.Off;
                root.AddChild(p);
                continue;
            }
            p.SetInstanceShaderParameter("team", owner >= 0 ? Look.Team(owner) : new Color("#b8a36a"));
            if (name == "cloth") p.SetInstanceShaderParameter("cloth", 1f);
            if (name == "spin") spin = p;
            root.AddChild(p);
            parts.Add(p);
        }
        return (root, parts, spin);
    }

    /// <summary>Oil comes up here: a dark skin on the water.</summary>
    static (Node3D, List<MeshInstance3D>, Node3D) Slick()
    {
        var root = new Node3D();
        root.AddChild(new MeshInstance3D { Mesh = new PlaneMesh { Size = Vector2.One * 2.9f }, MaterialOverride = Look.Make("slick"), Position = new Vector3(0, Land.WATER + 0.04f, 0), CastShadow = GeometryInstance3D.ShadowCastingSetting.Off });
        return (root, [], null);
    }

    /// <summary>How high a building's floor lies. Those on the water stand on piles.</summary>
    float Floor(Building b) => b.Def.Site != null || b.Def.Flat ? 0 : battle.Land.Height(b.X + b.Size / 2f, b.Y + b.Size / 2f) - 0.02f;

    public float Top(Building b) => !houses.TryGetValue(b.Id, out var h) ? 1 : b.Constructing ? Math.Max(0.7f, h.At.height * (float)b.Progress + 0.3f) : h.At.height;

    static Node3D Scaffold(int size, float height, bool orc)
    {
        var s = new Sculptor();
        var pole = Sculptor.Paint(Kind.Wood, orc ? "#6b4a2c" : "#a67f55");
        var board = Sculptor.Paint(Kind.Wood, orc ? "#8a6238" : "#bd9768");
        float e = size / 2f - 0.06f;
        int n = size + 1;
        float top = Math.Min(height * 0.8f, 2.3f);
        for (int side = 0; side < 4; side++)
        {
            var turn = new Basis(Vector3.Up, side * Mathf.Pi / 2);
            for (int i = 0; i < n; i++)
            {
                float x = Mathf.Lerp(-e, e, i / (float)n);
                s.Beam(turn * new Vector3(x, -0.05f, e), turn * new Vector3(x, top + 0.12f + 0.1f * Look.Hash(i + side * 7), e), 0.055f, pole);
            }
            for (float y = 0.55f; y < top; y += 0.62f)
            {
                s.Beam(turn * new Vector3(-e, y, e), turn * new Vector3(e, y, e), 0.045f, pole);
                s.Box(new Vector3(size - 0.2f, 0.025f, 0.2f), new Transform3D(turn, turn * new Vector3(0, y + 0.035f, e - 0.1f)), board);
            }
            s.Beam(turn * new Vector3(-e, 0.05f, e + 0.03f), turn * new Vector3(0, top, e + 0.03f), 0.035f, pole);
        }
        return new MeshInstance3D { Mesh = s.Build(Look.Solid) };
    }

    /// <summary>Everything that stands, stood until just now, or is thought to stand.</summary>
    public void Update(float dt, float clock)
    {
        bool changed = false;
        foreach (var b in battle.Game.Buildings)
        {
            houses.TryGetValue(b.Id, out var h);
            if (h != null && h.Tier != b.Tier)
            {
                // It has grown.
                h.Root.QueueFree();
                h.Scaffold?.QueueFree();
                h = null;
                battle.Puffs.Finished(new Vector3(b.X + b.Size / 2f, 0.1f, b.Y + b.Size / 2f), b.Size);
            }
            if (h == null)
            {
                var (root, parts, spin) = Build(b.Faction, b.Type, b.Owner, b.Tier);
                root.Position = new Vector3(b.X + b.Size / 2f, Floor(b), b.Y + b.Size / 2f);
                h = new House { B = b, Tier = b.Tier, Root = root, Parts = parts, Spin = spin, Swing = parts.Find(p => p.Name == "swing"), At = b.Def.Flat ? new Places { height = 0.4f } : PlacesOf(Key(b.Faction, b.Type, b.Tier)), Hp = b.Hp, SpinY = spin?.Position.Y ?? 0 };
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
            h.Scaffold?.QueueFree();
            if (h.Known && !h.B.Def.Flat) ruins.Add((h.Root, 0));
            else h.Root.QueueFree();
            changed = true;
        }
        if (gone != null) foreach (int id in gone) houses.Remove(id);
        if (changed) battle.Land.SetBuilt(battle.Game.Buildings);
        for (int i = heaps.Count - 1; i >= 0; i--)
        {
            var (node, t) = heaps[i];
            t += dt;
            heaps[i] = (node, t);
            if (t < 1.2f && dt > 0 && Look.Hash((int)(t * 40) + i) < 0.5f) battle.Puffs.Smoke(node.Position + new Vector3(Look.Hash((int)(t * 31)) - 0.5f, 0.1f, Look.Hash((int)(t * 37)) - 0.5f) * 2, 0.4f, 0.6f, 0.9f);
            if (t < 50) continue;
            node.Position += Vector3.Down * dt * 0.12f;
            if (t < 54) continue;
            node.QueueFree();
            heaps.RemoveAt(i);
        }
        for (int i = ruins.Count - 1; i >= 0; i--)
        {
            var (node, t) = ruins[i];
            t += dt;
            ruins[i] = (node, t);
            // Goes down into its own dust.
            node.Position += Vector3.Down * dt * (0.6f + t * 3.2f);
            node.Rotation = new Vector3(0.05f * Mathf.Sin(t * 23), 0, 0.05f * Mathf.Sin(t * 19 + 1));
            if (t < 1.4f) continue;
            node.QueueFree();
            ruins.RemoveAt(i);
        }
    }

    readonly List<(Node3D node, float t)> heaps = [];
    static readonly Dictionary<(int, string), ArrayMesh> heapMeshes = [];

    /// <summary>What is left lying where a building stood, for a minute.</summary>
    public void Heap(Vector3 at, int size, string side)
    {
        if (at.Y < Land.WATER + 0.05f) return; // the sea keeps it
        bool orc = side != "human";
        if (!heapMeshes.TryGetValue((size, side), out var mesh))
        {
            var s = new Sculptor();
            float H(int k) => Look.Hash(size * 1000 + k);
            for (int i = 0; i < size * 7; i++)
            {
                float a = H(i * 5) * Mathf.Tau, r = Mathf.Sqrt(H(i * 5 + 1)) * size * 0.44f, big = 0.16f + 0.26f * H(i * 5 + 2);
                s.Lump(new Vector3(Mathf.Cos(a) * r, 0, Mathf.Sin(a) * r), new Vector3(big, big * 0.8f, big * 0.9f), 700 + i, 0.4f, Sculptor.Paint(orc ? Kind.Dirt : Kind.Stone, orc ? "#6a5138" : "#938b7e"), 4, 7);
            }
            for (int i = 0; i < size * 4; i++)
            {
                float a = H(i * 7 + 300) * Mathf.Tau, r = Mathf.Sqrt(H(i * 7 + 301)) * size * 0.36f, b = H(i * 7 + 302) * Mathf.Tau, l = 0.35f + 0.5f * H(i * 7 + 303);
                var c = new Vector3(Mathf.Cos(a) * r, 0.05f, Mathf.Sin(a) * r);
                var d = new Vector3(Mathf.Cos(b) * l * 0.5f, 0.12f * H(i * 7 + 304), Mathf.Sin(b) * l * 0.5f);
                s.Beam(c - d * new Vector3(1, 0, 1), c + d, 0.07f, Sculptor.Paint(Kind.Wood, "#3a2a1c"));
            }
            heapMeshes[(size, side)] = mesh = s.Build(Look.Solid);
        }
        var node = new MeshInstance3D { Mesh = mesh, Position = at };
        AddChild(node);
        heaps.Add((node, 0));
    }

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
            if (!p.Name.ToString().StartsWith("gun")) continue;
            if (!p.HasMeta("at")) p.SetMeta("at", p.Position);
            p.Rotation = new Vector3(0, h.Aim, 0);
            p.Position = (Vector3)p.GetMeta("at") + new Basis(Vector3.Up, h.Aim) * Vector3.Forward * h.Kick * 0.12f;
        }
    }

    void Dress(House h, float dt, float clock)
    {
        var b = h.B;
        float height = h.At.height;
        foreach (var p in h.Parts)
        {
            p.SetInstanceShaderParameter("cut", b.Constructing ? (float)b.Progress * (height + 0.1f) - 0.02f - p.Position.Y : 100f);
            p.SetInstanceShaderParameter("hurt", b.Owner >= 0 && !b.Constructing ? Math.Clamp(0.9f - 1.4f * (float)(b.Hp / b.MaxHp), 0, 0.8f) : 0f);
        }
        if (b.Constructing && h.Scaffold == null && !b.Def.Wall)
        {
            h.Scaffold = Scaffold(b.Size, height, b.Faction != "human");
            h.Scaffold.Position = h.Root.Position;
            AddChild(h.Scaffold);
        }
        if (h.Scaffold != null)
        {
            h.Scaffold.Visible = true;
            if (!b.Constructing)
            {
                h.Scaffold.QueueFree();
                h.Scaffold = null;
            }
        }
        if (b.Hp < h.Hp - 0.5) h.Shake = 0.15f;
        h.Hp = b.Hp;
        h.Shake = Math.Max(0, h.Shake - dt);
        h.Root.Rotation = new Vector3(0, 0, h.Shake * 0.06f * Mathf.Sin(clock * 70));
        if (h.Spin != null && !b.Constructing)
        {
            if (h.At.stroke > 0) h.Spin.Position = h.Spin.Position with { Y = h.SpinY + Mathf.Sin(clock * 5) * h.At.stroke };
            else h.Spin.Rotation = new Vector3(0, 0, -clock * 6.5f);
        }
        if (h.Swing != null) h.Swing.Rotation = new Vector3(0, 0, 0.16f * Mathf.Sin(clock * 1.7f + b.Id));
        if (b.Def.Attack != null) Point(h, dt);
        if (dt <= 0 || !battle.Rig.View.Holds(h.Root.Position.X, 1, h.Root.Position.Z, b.Size)) return;
        h.Next -= dt;
        if (h.Next > 0) return;
        h.Next = 0.11f;
        Vector3 P(float[] v) => h.Root.Position + new Vector3(v[0], v[1], v[2]);
        if (b.Constructing)
        {
            if (Look.Hash((int)(clock * 9) + b.Id) < 0.25f) battle.Puffs.Dust(h.Root.Position + new Vector3(Look.Hash((int)(clock * 31)) - 0.5f, 0.1f, Look.Hash((int)(clock * 37)) - 0.5f) * b.Size, 0.3f);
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
        int fires = share < 0.25 ? 4 : share < 0.45 ? 2 : share < 0.65 ? 1 : 0;
        for (int i = 0; i < Math.Min(fires, h.At.fires.Length); i++)
        {
            battle.Puffs.Fire(P(h.At.fires[i]), 0.42f);
            battle.Puffs.Fire(P(h.At.fires[i]), 0.34f);
            if (Look.Hash(turn * 7 + i) < 0.5f) battle.Puffs.Smoke(P(h.At.fires[i]) + Vector3.Up * 0.3f, 0.34f, 0.92f, 1.1f);
        }
    }
}
