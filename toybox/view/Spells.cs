// More of what pops: spells, guns, water thrown up, and what trails behind ships and whoever is under
// a spell. The basics are in Puffs.cs. Magic here is transparent plastic with light in it: crystals, plates
// that snap together in the air, beams, and everything still comes in pieces.
using System;
using System.Collections.Generic;
using Godot;
using Kop.Rules;

namespace Kop;

public sealed partial class Puffs
{
    // Light that blooms: above 1 it glows. For twinkles and rings.
    static readonly Color FIRE = new(1.9f, 0.9f, 0.22f), GOLDEN = new(1.9f, 1.45f, 0.45f), HEALING = new(0.6f, 1.9f, 0.5f), RAGE = new(1.9f, 0.45f, 0.2f), STORM = new(0.65f, 1.35f, 2.0f), MOON = new(1.15f, 0.8f, 2.1f), BOG = new(0.8f, 1.5f, 0.25f), BONE = new(1.1f, 1.7f, 1.4f);

    static Color Glow(string kind) => kind switch
    {
        "heal" or "mend" or "bloom" => HEALING,
        "guard" or "bark" or "lightfall" => GOLDEN,
        "warcry" or "frenzy" => RAGE,
        "lightning" => STORM,
        "lullaby" or "hush" => MOON,
        "mire" => BOG,
        "bones" => BONE,
        _ => FIRE,
    };

    /// <summary>A handful of small stars in all directions.</summary>
    public void Burst(Vector3 at, Color c, int n, float speed, float size = 0.06f)
    {
        for (int i = 0; i < n; i++) Spark(at + new Vector3(S(), S(), S()) * 0.1f, c, speed, size);
    }

    /// <summary>A twinkle that rises, drifts and goes out.</summary>
    void Mote(Vector3 at, Color c, float rise, float size, float life)
    {
        Emit(new Puff { Kind = Look2.Twinkle, At = at, V = new Vector3(S() * 0.15f, rise * (0.7f + 0.6f * F()), S() * 0.15f), Life = life * (0.7f + 0.6f * F()), Size = size * 1.6f, Size1 = size, Drag = 0.6f, C = c, C1 = c });
    }

    void Around(Vector3 at, float r, int n, Action<Vector3> put)
    {
        for (int i = 0; i < n; i++)
        {
            float a = F() * Mathf.Tau, d = MathF.Sqrt(F()) * r;
            float x = at.X + MathF.Cos(a) * d, z = at.Z + MathF.Sin(a) * d;
            put(new Vector3(x, Math.Max(battle.Land.Height(x, z), Land.WATER), z));
        }
    }

    // ---- props: things that appear for a spell and do something for a moment -------------------------

    sealed class Prop
    {
        public string What;
        public Vector3 At;
        public float T, Life, Size, Turn;
        public bool Struck;
        public MeshInstance3D Node;
    }

    readonly List<Prop> props = [];

    Prop Add(string what, Vector3 at, float size, float life, float late = 0)
    {
        var p = new Prop { What = what, At = at, Size = size, Life = life, T = -late, Turn = F() * Mathf.Tau };
        props.Add(p);
        return p;
    }

    static float Pop(float t, float over)
    {
        float k = Math.Clamp(t / over, 0, 1) - 1;
        return 1 + 2.7f * k * k * k + 1.7f * k * k;
    }

    void Act(float dt, float clock)
    {
        for (int i = props.Count - 1; i >= 0; i--)
        {
            var p = props[i];
            p.T += dt;
            if (p.T > p.Life)
            {
                p.Node?.QueueFree();
                props.RemoveAt(i);
                continue;
            }
            if (p.T < 0) continue;
            float left = p.Life - p.T, grow = Math.Max(0.001f, Pop(p.T, 0.3f) * Math.Clamp(left / 0.3f, 0, 1));
            switch (p.What)
            {
                case "cloud":
                    // A thunderhead of bricks gathers, grumbles and is gone.
                    if (battle.SeesPlace(p.At.X, p.At.Z)) Show("stormcloud", new Transform3D(new Basis(Vector3.Up, 0.2f * Mathf.Sin(p.T * 3)).Scaled(new Vector3(1 + 0.05f * Mathf.Sin(p.T * 17), 1, 1) * p.Size * grow), p.At + Vector3.Up * 0.05f * Mathf.Sin(p.T * 8)), null, 0.9f * MathF.Pow(Math.Max(0, Mathf.Sin(p.T * 23) * Mathf.Sin(p.T * 7)), 4));
                    if (dt > 0 && F() < dt * 40) battle.Rubble.Throw(Bit.Drop, Way.Bounce, p.At + new Vector3(S(), -0.05f, S()) * p.Size * 0.8f, Vector3.Down * 2, new Color("#7fd4ff"), 0.7f, 1, 0, 9, 1);
                    break;
                case "bolt":
                    {
                        // A jagged piece of lightning is rammed into the ground, quivers and is gone.
                        float down = Math.Min(1, p.T / 0.09f), up = Math.Max(0, 1 - left / 0.12f);
                        var at = p.At + Vector3.Up * (2.4f * (1 - down * down) + 2 * up * up);
                        if (battle.SeesPlace(p.At.X, p.At.Z)) Show("bolt", new Transform3D(new Basis(Vector3.Up, battle.Rig.Yaw) * new Basis(Vector3.Back, 0.12f * Mathf.Sin(p.T * 55) * MathF.Exp(-p.T * 7)).Scaled(new Vector3(1, 1 - up * 0.6f, 1) * p.Size), at));
                        if (down >= 1 && !p.Struck)
                        {
                            p.Struck = true;
                            Emit(new Puff { Kind = Look2.Light, At = p.At + Vector3.Up * 0.2f, Life = 0.35f, Size = 1.1f, Size1 = 0.6f, Number = 0.4f, C = new Color(0.12f, 0.5f, 1.4f, 0.8f), C1 = new Color(0.1f, 0.3f, 1.2f, 0) });
                            Twinkle(p.At + Vector3.Up * 0.15f, STORM, 0.9f, 0.3f);
                            for (int k = 0; k < 7; k++) battle.Rubble.Throw(Bit.Shard, Way.Bounce, p.At + Vector3.Up * 0.1f, new Vector3(S() * 2.4f, 2 + 2 * F(), S() * 2.4f), new Color("#7fd4ff"), 0.4f + 0.5f * F(), 0.7f + 0.6f * F(), 0, 9, 9, 0.4f);
                            for (int k = 0; k < 3; k++) battle.Rubble.Throw(k == 0 ? Bit.Plate2 : Bit.Plate, Way.Bounce, p.At + Vector3.Up * 0.1f, new Vector3(S() * 1.6f, 2.4f + 1.6f * F(), S() * 1.6f), EARTH[rng.Next(EARTH.Length)], 0.7f, 2 + F());
                            for (int k = 0; k < 4; k++) Cotton(p.At, new Vector3(S(), 0.4f, S()) * 1.2f, DUST, 0.08f, 0.22f, 0.6f);
                        }
                        break;
                    }
                case "dome":
                    ((ShaderMaterial)p.Node.MaterialOverride).SetShaderParameter("rise", Math.Clamp(p.T / 0.7f, 0, 1));
                    ((ShaderMaterial)p.Node.MaterialOverride).SetShaderParameter("strength", Math.Clamp(left / 0.6f, 0, 1));
                    break;
                case "beam":
                    ((ShaderMaterial)p.Node.MaterialOverride).SetShaderParameter("strength", Math.Clamp(p.T / 0.15f, 0, 1) * Math.Clamp(left / 0.5f, 0, 1));
                    break;
                case "soup":
                    ((ShaderMaterial)p.Node.MaterialOverride).SetShaderParameter("spread", Math.Clamp(Pop(p.T, 0.55f), 0, 1.05f) * Mathf.SmoothStep(0, 1.1f, left));
                    ((ShaderMaterial)p.Node.MaterialOverride).SetShaderParameter("clock", clock);
                    if (dt > 0 && left > 1.2f && F() < dt * 9) Around(p.At, p.Size * 0.8f, 1, q => Bubble(q + Vector3.Up * 0.07f, new Vector3(0, 0.12f, 0), 0.06f + 0.09f * F(), new Color(0.55f, 1.0f, 0.2f), 0.8f));
                    break;
            }
        }
    }

    /// <summary>A patch of ground that something is spilled on: a mesh that follows the ground.</summary>
    MeshInstance3D Spill(Vector3 at, float r, ShaderMaterial look)
    {
        const int N = 20;
        var pos = new Vector3[(N + 1) * (N + 1)];
        var uv = new Vector2[pos.Length];
        var idx = new List<int>();
        for (int j = 0; j <= N; j++)
            for (int i = 0; i <= N; i++)
            {
                float u = i * 2f / N - 1, v = j * 2f / N - 1, h = battle.Land.Height(at.X + u * r, at.Z + v * r);
                int k = j * (N + 1) + i;
                pos[k] = new Vector3(u * r, Math.Max(h, Land.WATER) + 0.03f - at.Y, v * r);
                uv[k] = new Vector2(u, v);
                if (i < N && j < N) idx.AddRange([k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1]);
            }
        var a = new Godot.Collections.Array();
        a.Resize((int)Mesh.ArrayType.Max);
        a[(int)Mesh.ArrayType.Vertex] = pos;
        a[(int)Mesh.ArrayType.TexUV] = uv;
        a[(int)Mesh.ArrayType.Index] = idx.ToArray();
        var mesh = new ArrayMesh();
        mesh.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, a);
        var node = new MeshInstance3D { Mesh = mesh, MaterialOverride = look, Position = at, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off };
        AddChild(node);
        return node;
    }

    static ArrayMesh cone, dome;

    /// <summary>A shield of light snaps together over a place, plate by plate.</summary>
    void Dome(Vector3 at, float r, Color c, float life)
    {
        if (dome == null)
        {
            const int AROUND = 48, UP = 14;
            var (pos, nor, uv, idx) = (new List<Vector3>(), new List<Vector3>(), new List<Vector2>(), new List<int>());
            for (int j = 0; j <= UP; j++)
                for (int i = 0; i <= AROUND; i++)
                {
                    float a = i * Mathf.Tau / AROUND, b = j * Mathf.Pi / 2 / UP;
                    var d = new Vector3(Mathf.Cos(a) * Mathf.Cos(b), Mathf.Sin(b), Mathf.Sin(a) * Mathf.Cos(b));
                    pos.Add(d);
                    nor.Add(d);
                    uv.Add(new Vector2((float)i / AROUND, (float)j / UP));
                    int k = j * (AROUND + 1) + i;
                    if (i < AROUND && j < UP) idx.AddRange([k, k + 1, k + AROUND + 1, k + 1, k + AROUND + 2, k + AROUND + 1]);
                }
            var arrays = new Godot.Collections.Array();
            arrays.Resize((int)Mesh.ArrayType.Max);
            arrays[(int)Mesh.ArrayType.Vertex] = pos.ToArray();
            arrays[(int)Mesh.ArrayType.Normal] = nor.ToArray();
            arrays[(int)Mesh.ArrayType.TexUV] = uv.ToArray();
            arrays[(int)Mesh.ArrayType.Index] = idx.ToArray();
            dome = new ArrayMesh();
            dome.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, arrays);
        }
        var look = Look.Make("dome");
        look.SetShaderParameter("color", new Vector3(c.R, c.G, c.B));
        look.SetShaderParameter("around", MathF.Round(Mathf.Tau * r / 0.42f));
        look.SetShaderParameter("rows", MathF.Round(Mathf.Pi / 2 * r / 0.26f));
        look.RenderPriority = 4;
        var p = Add("dome", at, r, life);
        p.Node = new MeshInstance3D { Mesh = dome, MaterialOverride = look, Transform = new Transform3D(Basis.FromScale(new Vector3(r, r * 0.72f, r)), at), CastShadow = GeometryInstance3D.ShadowCastingSetting.Off };
        AddChild(p.Node);
    }

    /// <summary>Crystals shoot out of the ground in a ring, stand and sink back.</summary>
    void Crystals(Vector3 at, float r, int n, Color c, float size, float life)
    {
        for (int i = 0; i < n; i++)
        {
            float a = (i + 0.4f * S()) * Mathf.Tau / n;
            var p = at + new Vector3(Mathf.Cos(a), 0, Mathf.Sin(a)) * r * (0.92f + 0.12f * S());
            p.Y = Math.Max(battle.Land.Height(p.X, p.Z), Land.WATER) + 0.08f * size;
            battle.Rubble.Throw(Bit.Shard, Way.Stand, p, Vector3.Zero, c, size * (0.7f + 0.8f * F()), life * (0.8f + 0.3f * F()), 0.02f * i, 0, 0.2f, 0.2f);
        }
    }

    static readonly Color[] EARTH = [new("#c9a26a"), new("#8a6a42"), new("#5b8f3a"), new("#a3a2a4")];

    /// <summary>A shaft of light from above, falling on a round spot.</summary>
    void Beam(Vector3 at, float r, Color c, float life)
    {
        cone ??= new Toy().Lathe([1, 0, 0.28f, 1], 40, Colors.White).Build(null);
        var look = Look.Make("beam");
        look.SetShaderParameter("color", c);
        look.SetShaderParameter("strength", 0f);
        look.RenderPriority = 4;
        var p = Add("beam", at, r, life);
        p.Node = new MeshInstance3D { Mesh = cone, MaterialOverride = look, Transform = new Transform3D(Basis.FromScale(new Vector3(r, 7, r)), at), CastShadow = GeometryInstance3D.ShadowCastingSetting.Off };
        AddChild(p.Node);
    }

    static readonly Color[] FLOWERS = [new("#ffffff"), new("#b98cff"), new("#ffd23f"), new("#ff8c3a"), new("#5ab4ff")], LEAVES = [new("#5fb83f"), new("#8fcf4a"), new("#3f9a3a"), new("#c7d94a")], NIGHT = [new("#a06bff"), new("#6b8cff"), new("#c89bff"), new("#5cc8ff")];

    Color Any(Color[] of) => of[rng.Next(of.Length)];

    /// <summary>What a spell, a shell or a hero's ability looks like. `at` is on the ground.</summary>
    public void Effect(in GameEvent e, Vector3 at)
    {
        float r = (float)e.Radius, life = (float)e.Life;
        var c = Glow(e.Name);
        var loose = battle.Rubble;
        switch (e.Name)
        {
            case "explosion":
                break; // the blast that comes with it is enough
            case "blast":
                Blast(at, r, e.Text, e.Owner);
                break;
            case "splash":
                Splash(at, 1.2f, 18);
                Say(Sign.Splat, at, 0.12f);
                break;
            case "flood":
                Around(at, r * 1.2f, 80, p =>
                {
                    Splash(p, 0.9f, 1);
                    if (F() < 0.4f) Bubble(p + Vector3.Up * 0.1f, new Vector3(S() * 0.3f, 0.5f + 0.4f * F(), S() * 0.3f), 0.1f + 0.14f * F(), FOAM, 1.4f + F());
                });
                break;
            case "lightning":
                {
                    Add("cloud", at + new Vector3(0, 4.3f, -0.4f), 0.75f + r * 0.36f, 1.7f);
                    for (int i = 0; i < 6; i++)
                    {
                        float a = i * 2.4f, d = i == 0 ? 0 : r * (0.35f + 0.5f * F());
                        var p = at + new Vector3(Mathf.Cos(a) * d, 0, Mathf.Sin(a) * d);
                        p.Y = Math.Max(battle.Land.Height(p.X, p.Z), Land.WATER);
                        Add("bolt", p, 1.9f + 0.4f * F(), 0.42f, 0.10f + i * 0.13f);
                    }
                    battle.Marks.Wave(at, c, r * 2, 0.5f);
                    battle.Rig.Shake(0.22f, at);
                    break;
                }
            case "lightfall":
                Beam(at, r * 1.05f, new Color(1.0f, 0.55f, 0.10f), 1.9f);
                Beam(at, r * 0.45f, new Color(1.0f, 0.78f, 0.32f), 1.6f);
                Around(at, r, 34, p => loose.Throw(Bit.Shard, Way.Bounce, p + new Vector3(0, 4.5f + 2.5f * F(), 0), new Vector3(S() * 0.4f, -6, S() * 0.4f), new Color(F() < 0.7f ? "#ffc62e" : "#fff0a8"), 0.8f + 0.9f * F(), 1.4f + 0.7f * F(), 0.8f * F(), 9, 6, 0.5f));
                Around(at, r, 24, p => Twinkle(p + new Vector3(0, 0.2f + 1.8f * F(), 0), GOLDEN, 0.16f + 0.16f * F(), 0.6f, 1.0f * F()));
                Crystals(at, r, 14, new Color("#ffc62e"), 1.7f, 1.9f);
                battle.Marks.Wave(at, c, r * 2, 0.7f);
                break;
            case "volley":
                Around(at, r, 74, p =>
                {
                    // Arrows out of the sky, some with a glint at the tip.
                    float late = 0.6f * F();
                    loose.Throw(Bit.Leafarrow, Way.Dart, p + new Vector3(-2.2f + S() * 0.3f, 5 + 3 * F(), S() * 0.3f), new Vector3(3.6f + 0.4f * S(), -9, 0.3f * S()), Colors.White, 1.5f, 2 + F(), late, 6, 0);
                    if (F() < 0.4f) Twinkle(p + Vector3.Up * 0.1f, GOLDEN, 0.2f, 0.25f, late + 0.45f);
                });
                Around(at, r, 26, p => loose.Throw(Bit.Leaf, Way.Flutter, p + Vector3.Up * 2.4f, new Vector3(S(), 0, S()) * 0.4f, Any(LEAVES), 0.9f, 2.2f + F(), 0.4f * F(), 1.8f, 6));
                Around(at, r, 12, p => Dust(p, 0.3f, 0.6f));
                battle.Marks.Wave(at, new Color(0.7f, 1.4f, 0.4f), r * 2, 0.5f);
                break;
            case "powder":
                Keg(at, r);
                break;
            case "mire":
                {
                    // The ground turns to bog: green slime, bubbles, and crystals of the witches' light around it.
                    var look = Look.Make("soup");
                    look.SetShaderParameter("noise_tex", Look.Noise);
                    look.SetShaderParameter("spread", 0f);
                    look.SetShaderParameter("seed", F() * 10);
                    var p = Add("soup", at, r, life);
                    p.Node = Spill(at, r * 1.12f, look);
                    battle.Marks.Wave(at, c, r * 2, 0.8f);
                    Crystals(at, r * 0.98f, 12, new Color("#7be01e"), 1.5f, 1.8f);
                    Around(at, r * 0.8f, 16, q => loose.Throw(Bit.Roundlet, Way.Stand, q + Vector3.Up * 0.07f, Vector3.Zero, new Color(F() < 0.6f ? "#4f7d1c" : "#9ccc3a"), 0.8f + 0.7f * F(), Math.Max(1, life - 0.9f), 0.3f + 0.4f * F(), 0, 0));
                    for (int i = 0; i < 30; i++) loose.Throw(Bit.Drop, Way.Bounce, at + Vector3.Up * 0.3f, new Vector3(S() * 2.4f, 2 + 2 * F(), S() * 2.4f), new Color("#8fd62c"), 1.1f, 0.9f, 0, 9, 2);
                    Say(Sign.Splat, at + Vector3.Up * 0.5f, 0.7f, 1.2f);
                    break;
                }
            case "hush":
                {
                    if (Extras.On("comic")) Put(Sign.Shh, at + Vector3.Up * 0.9f, 0.75f, 1.7f, 0.08f, 0.02f);
                    // A dome of night closes over them, and only mist is left.
                    Dome(at, r, new Color(0.26f, 0.12f, 1.0f), 1.7f);
                    int n = 18;
                    for (int i = 0; i < n; i++)
                    {
                        float a = i * Mathf.Tau / n;
                        var way = new Vector3(Mathf.Cos(a), 0, Mathf.Sin(a));
                        Emit(new Puff { Kind = Look2.Light, At = at + way * r * 0.75f + Vector3.Up * 0.2f, V = way * -0.7f + new Vector3(-way.Z, 0.1f, way.X) * 0.8f, Life = 1.3f + 0.6f * F(), Size = 0.4f, Size1 = 0.75f, Turn = F(), Number = 1.6f, C = new Color(0.10f, 0.05f, 0.42f, 0.7f), C1 = new Color(0.08f, 0.05f, 0.4f, 0) });
                    }
                    Around(at, r, 22, p => Twinkle(p + Vector3.Up * (0.3f + 1.2f * F()), MOON, 0.15f, 0.7f, F()));
                    break;
                }
            case "duck":
                {
                    for (int i = 0; i < 12; i++) Cotton(at + new Vector3(S() * 0.16f, 0.15f + 0.6f * F(), S() * 0.16f), new Vector3(S() * 1.1f, 0.5f + F() * 0.6f, S() * 1.1f), i % 3 == 0 ? new Color(1.05f, 0.92f, 0.45f) : COTTON, 0.12f, 0.32f, 0.7f + 0.5f * F(), 2.4f, 0.4f);
                    for (int i = 0; i < 8; i++) loose.Throw(Bit.Feather, Way.Flutter, at + Vector3.Up * 0.5f, new Vector3(S() * 2, 2.4f + 1.6f * F(), S() * 2), F() < 0.7f ? new Color("#ffd93b") : Colors.White, 0.7f + 0.4f * F(), 2.2f + F(), 0, 0.7f, 4);
                    for (int i = 0; i < 6; i++) Spark(at + Vector3.Up * 0.5f, YELLOW, 2, 0.06f);
                    Say(Sign.Quack, at + Vector3.Up * 0.7f, 1, 1.2f);
                    break;
                }
            case "mend":
                Heal(at + Vector3.Up * 0.7f, 4);
                if (Extras.On("comic")) Patch(at);
                Beam(at, 0.42f, new Color(0.2f, 1.0f, 0.12f), 0.9f);
                battle.Marks.Wave(at, c, 1.3f, 0.6f);
                for (int i = 0; i < 9; i++) Mote(at + new Vector3(S() * 0.3f, 0.2f + 0.7f * F(), S() * 0.3f), HEALING, 0.8f, 0.07f, 0.8f);
                break;
            case "heal":
                // Stand Fast: a golden shield over everybody close by.
                Dome(at, r, new Color(1.0f, 0.46f, 0.05f), 1.8f);
                battle.Marks.Wave(at, GOLDEN, r * 2, 0.8f);
                Around(at, r, 12, p => Heal(p + Vector3.Up * 0.5f, 1));
                Around(at, r, 34, p => Mote(p + Vector3.Up * 0.2f, GOLDEN, 0.9f, 0.08f, 1));
                break;
            case "bloom":
                battle.Marks.Wave(at, new Color(0.6f, 1.2f, 0.4f), r * 2, 0.9f);
                Around(at, r, 46, p =>
                {
                    if (p.Y > Land.WATER + 0.02f) loose.Throw(Bit.Flower, Way.Stand, p + Vector3.Up * 0.14f, Vector3.Zero, Any(FLOWERS), 0.9f + 0.7f * F(), 4 + 4 * F(), 0.8f * p.DistanceTo(at) / r + 0.15f * F(), 0, 0.15f);
                });
                Around(at, r, 44, p => loose.Throw(Bit.Leaf, Way.Flutter, p + Vector3.Up * 0.3f, new Vector3(S(), 2.5f + 2 * F(), S()), Any(LEAVES), 0.9f, 2.4f + F(), 0.6f * F(), 0.9f, 5));
                Around(at, r, 40, p => Mote(p + Vector3.Up * 0.2f, HEALING, 1.1f, 0.08f, 1.3f));
                Beam(at, 0.8f, new Color(0.25f, 1.0f, 0.15f), 1.5f);
                break;
            case "warcry" or "frenzy":
                {
                    // Rage: flames shoot up out of the ground in a ring that runs outward.
                    bool all = r > 1;
                    battle.Marks.Wave(at, c, Math.Max(1.6f, r * 2), 0.6f);
                    int n = all ? 26 : 8;
                    for (int i = 0; i < n; i++)
                    {
                        float a = i * Mathf.Tau / n;
                        var way = new Vector3(Mathf.Cos(a), 0, Mathf.Sin(a));
                        Fire(at + way * 0.36f + Vector3.Up * 0.1f, all ? 0.6f : 0.42f);
                        loose.Throw(Bit.Flame, Way.Bounce, at + way * 0.3f + Vector3.Up * 0.2f, way * (all ? r * 0.9f : 0.6f) + Vector3.Up * (2 + F()), Colors.White, all ? 1.7f : 1, 0.9f + 0.3f * F(), 0, 9, 3);
                    }
                    // For everybody close by, rings of fire run outward one after the other.
                    if (all) for (int ring = 1; ring <= 4; ring++)
                    {
                        int m = 9 * ring;
                        for (int i = 0; i < m; i++)
                        {
                            float a = (i + 0.3f * S()) * Mathf.Tau / m;
                            var p = at + new Vector3(Mathf.Cos(a), 0, Mathf.Sin(a)) * r * ring / 4;
                            p.Y = Math.Max(battle.Land.Height(p.X, p.Z), Land.WATER) + 0.2f;
                            Fire(p, 0.5f + 0.35f * F(), ring * 0.13f);
                        }
                    }
                    Around(at, all ? r : 0.4f, all ? 30 : 8, p => Mote(p + Vector3.Up * 0.4f, RAGE, 1.1f, 0.08f, 0.9f));
                    if (Extras.On("comic")) Around(at, all ? r : 0.35f, all ? 14 : 3, p => loose.Throw(Bit.Chili, Way.Rise, p + Vector3.Up * (0.6f + 0.3f * F()), new Vector3(S() * 0.4f, 0.8f, 0), Colors.White, 1 + 0.4f * F(), 1.2f + 0.4f * F(), 0.35f * F(), 0, 3));
                    // Steam out of the nose.
                    if (!all) foreach (int side in new[] { -1, 1 }) for (int k = 0; k < 4; k++) Cotton(at + new Vector3(0.18f * side, 0.85f, 0), new Vector3((1.5f - 0.2f * k) * side, 0.4f + 0.12f * k, 0), COTTON, 0.04f, 0.12f, 0.45f + 0.1f * k, 2.4f);
                    break;
                }
            case "bones":
                // The ground breaks open with a green light, and bones hop out of it.
                Beam(at, 0.95f, new Color(0.35f, 1.0f, 0.55f), 1.5f);
                Crystals(at, 0.95f, 9, new Color("#4fe08a"), 1.4f, 1.5f);
                for (int i = 0; i < 18; i++) loose.Throw(Bit.Bone, Way.Bounce, at + new Vector3(S(), 0.02f, S()) * 0.5f, new Vector3(S() * 1.1f, 2.6f + 2.2f * F(), S() * 1.1f), new Color("#f4ead0"), 0.75f + 0.35f * F(), 1.7f + F(), 0.25f * F(), 9, 9);
                for (int i = 0; i < 12; i++) loose.Throw(F() < 0.5f ? Bit.Plate2 : Bit.Plate, Way.Bounce, at + new Vector3(S(), 0.02f, S()) * 0.6f, new Vector3(S() * 1.6f, 2 + 1.6f * F(), S() * 1.6f), Any(EARTH), 0.7f, 2 + F(), 0.1f * F());
                for (int i = 0; i < 12; i++) Dust(at + new Vector3(S(), 0, S()) * 0.6f, 0.5f, 0.9f);
                Around(at, 1, 14, p => Mote(p + Vector3.Up * F(), BONE, 0.8f, 0.09f, 0.9f));
                battle.Marks.Wave(at, c, 2.4f, 0.6f);
                break;
            case "bark":
                // Bark and leaves wind around somebody from foot to head.
                for (int i = 0; i < 20; i++)
                {
                    float a = i * 0.9f, h = 0.05f + i * 0.048f;
                    loose.Throw(i % 2 == 0 ? Bit.Plate2 : Bit.Leaf, Way.Rise, at + new Vector3(Mathf.Cos(a) * 0.36f, h, Mathf.Sin(a) * 0.36f), new Vector3(Mathf.Sin(a) * -0.5f, 0.1f, Mathf.Cos(a) * 0.5f), i % 2 == 0 ? new Color(i % 4 == 0 ? "#7a4c26" : "#a8713f") : Any(LEAVES), i % 2 == 0 ? 0.62f : 0.95f, 0.8f + 0.3f * F(), i * 0.025f, 0, 5);
                }
                Dome(at, 0.62f, new Color(0.55f, 0.9f, 0.2f), 1.1f);
                for (int i = 0; i < 7; i++) Mote(at + new Vector3(S() * 0.3f, 0.2f + 0.7f * F(), S() * 0.3f), GOLDEN, 0.5f, 0.09f, 0.8f);
                battle.Marks.Wave(at, c, 1.4f, 0.5f);
                break;
            case "lullaby":
                battle.Marks.Wave(at, c, r * 2, 1);
                battle.Marks.Wave(at, c, r * 1.3f, 1.4f);
                Around(at, r, 24, p => loose.Throw(Bit.Note, Way.Rise, p + Vector3.Up * (0.3f + 0.5f * F()), new Vector3(S() * 0.5f, 0.6f, 0), Any(NIGHT), 1.2f + 0.6f * F(), 1.6f + 0.8f * F(), 0.7f * F(), 0, 2, 0.9f));
                Around(at, r, 30, p => Mote(p + Vector3.Up * 0.2f, MOON, 0.5f, 0.09f, 1.4f));
                for (int i = 0; i < 12; i++)
                {
                    float a = i * Mathf.Tau / 12;
                    Emit(new Puff { Kind = Look2.Light, At = at + new Vector3(Mathf.Cos(a), 0.1f, Mathf.Sin(a)) * r * 0.6f, V = new Vector3(-Mathf.Sin(a), 0.1f, Mathf.Cos(a)) * 1.1f, Life = 1.6f + 0.6f * F(), Size = 0.45f, Size1 = 0.8f, Turn = F(), Number = 1.6f, C = new Color(0.20f, 0.10f, 0.75f, 0.8f), C1 = new Color(0.1f, 0.1f, 0.6f, 0) });
                }
                break;
            default:
                battle.Marks.Wave(at, c, Math.Max(1.4f, r * 2), 0.7f);
                Around(at, Math.Max(0.4f, r), r > 1 ? 44 : 14, p => Mote(p + Vector3.Up * 0.15f, c, 0.9f, 0.075f, 0.9f));
                break;
        }
    }

    /// <summary>In a comic, whoever is mended gets a sticking-plaster as well.</summary>
    void Patch(Vector3 at)
    {
        for (int i = 0; i < 3; i++) battle.Rubble.Throw(Bit.Plaster, Way.Rise, at + new Vector3((i - 1) * 0.25f + S() * 0.05f, 0.75f + 0.25f * F(), 0.15f), new Vector3(S() * 0.15f, 0.35f, 0), new Color("#f2b98a"), 1.15f, 1.2f + 0.3f * F(), i * 0.13f, 0, 1);
    }

    /// <summary>A barrel of powder goes up: planks, hoops, fire, and a hole in everybody's plans.</summary>
    void Keg(Vector3 at, float r)
    {
        var loose = battle.Rubble;
        Bang(at, r * 1.15f, YELLOW, 16, null, 22);
        loose.Burst(at, 0.8f, 0.6f, 26, [new("#7a4c26"), new("#a8713f"), new("#a8713f"), new("#4a4f55")], 1.9f);
        loose.Burst(at, r, 0.2f, 14, EARTH, 1.3f);
        for (int i = 0; i < 7; i++) Smoke(at + new Vector3(S(), 0.4f, S()) * r * 0.4f, 0.8f, 0.6f, 1.5f);
        for (int i = 0; i < 22; i++) Fire(at + new Vector3(S(), 0.35f, S()) * r * 0.5f, 0.5f + 0.5f * F(), 0.12f * F());
        if (Extras.On("confetti")) loose.Confetti(at + Vector3.Up * 0.3f, 190, 1.6f);
        battle.Marks.Wave(at, FIRE, r * 2.4f, 0.4f);
        battle.Rig.Shake(0.35f, at);
        Say(Sign.Pow, at + Vector3.Up, 1, 1.7f);
    }

    /// <summary>Something thrown bursts where it lands, each kind in its own way.</summary>
    void Blast(Vector3 at, float r, string kind, int owner)
    {
        var loose = battle.Rubble;
        string side = owner >= 0 && owner < battle.Game.Players.Length ? battle.Game.Players[owner].Faction : "human";
        string toy = kind == "keg" || kind == null ? kind : ToyOf(new Projectile { Kind = kind }, side);
        void Loose(Bit what, Color? c, int n, float size, float speed, float life = 2.6f, Way way = Way.Bounce)
        {
            for (int i = 0; i < n; i++)
            {
                float a = F() * Mathf.Tau, v = speed * (0.4f + 0.8f * F());
                loose.Throw(what, way, at + Vector3.Up * 0.2f, new Vector3(MathF.Cos(a) * v, 2 + 2.4f * F(), MathF.Sin(a) * v), c ?? Colors.White, size * (0.8f + 0.4f * F()), life + F(), 0, way == Way.Flutter ? 0.8f : 9, 8);
            }
        }
        switch (toy)
        {
            case "keg":
                Keg(at, r);
                return;
            case "boulder" or "hotrock":
                // It comes apart into what it was built of and tears up the ground.
                Bang(at, r * 0.8f, YELLOW, 10, null, toy == "hotrock" ? 7 : 0);
                loose.Burst(at, 0.4f, 0.3f, 14, toy == "hotrock" ? [new("#4a4d52"), new("#2f3236"), new("#ff7a12")] : [new("#a3a2a4"), new("#8a8d90"), new("#c3c2c0")], 1.3f);
                Loose(Bit.Plate, Any(EARTH), 3, 0.7f, 1.7f);
                Loose(Bit.Plate2, Any(EARTH), 2, 0.7f, 1.5f);
                battle.Rig.Shake(0.08f, at);
                Say(Sign.Pow, at + Vector3.Up * 0.4f, 0.1f);
                break;
            case "cannonball":
                Bang(at, r * 0.85f, YELLOW, 8, null, 9);
                Loose(Bit.Plate, Any(EARTH), 4, 0.7f, 2);
                Loose(Bit.Brick, Any(EARTH), 2, 0.6f, 1.8f);
                Smoke(at + Vector3.Up * 0.4f, 0.7f, 0.6f, 1);
                Smoke(at + Vector3.Up * 0.3f, 0.6f, 0.4f, 1);
                Say(Sign.Pow, at + Vector3.Up * 0.4f, 0.1f);
                break;
            case "moonball":
                Bang(at, r * 0.7f, new Color(0.5f, 1.0f, 1.1f), 6, new Color(0.55f, 0.75f, 0.8f));
                Loose(Bit.Shard, new Color("#48d8e0"), 14, 0.9f, 2, 1.1f);
                Around(at, r * 0.7f, 8, p => Twinkle(p + Vector3.Up * 0.4f * F(), STORM, 0.2f, 0.4f, 0.2f * F()));
                break;
            case "thistle":
                Bang(at, r * 0.7f, new Color(0.9f, 0.6f, 1.15f), 6);
                Loose(Bit.Shard, new Color("#b978ff"), 16, 0.7f, 2.3f, 1.4f);
                Loose(Bit.Leaf, new Color("#3f7d3a"), 6, 0.9f, 1.4f, 2, Way.Flutter);
                break;
            case "tennis":
                Bang(at, r * 0.75f, YELLOW, 8);
                Loose(Bit.Tennis, null, 1, 1, 1.6f, 3);
                Say(Sign.Boing, at + Vector3.Up * 0.4f, 0.12f);
                break;
            case "cabbage":
                Bang(at, r * 0.7f, new Color(0.75f, 1.05f, 0.25f), 6);
                Loose(Bit.Petal, new Color("#a9d65a"), 12, 2, 1.8f, 2, Way.Flutter);
                Loose(Bit.Petal, new Color("#e2f2b0"), 6, 1.6f, 1.6f, 2, Way.Flutter);
                Say(Sign.Splat, at + Vector3.Up * 0.4f, 0.1f);
                break;
            case "paperball":
                Bang(at, r * 0.7f, new Color(0.55f, 0.9f, 1.15f), 6);
                loose.Confetti(at + Vector3.Up * 0.2f, 26, 0.75f);
                Loose(Bit.Paperball, null, 1, 0.9f, 1.2f);
                break;
            case "berry":
                Bang(at, r * 0.7f, PINK, 6, new Color(1.0f, 0.72f, 0.84f));
                Loose(Bit.Drop, new Color("#ff5b9a"), 14, 1.2f, 2, 0.9f);
                break;
            case "acorn":
                Bang(at, r * 0.75f, new Color(1.1f, 0.62f, 0.18f), 7);
                Loose(Bit.Acorn, null, 7, 0.9f, 1.8f);
                Loose(Bit.Leaf, new Color("#5fb83f"), 8, 0.9f, 1.4f, 2, Way.Flutter);
                Loose(Bit.Plate, new Color("#7a4c26"), 6, 0.7f, 1.8f);
                break;
            case "fluff":
                Bang(at, r * 0.6f, new Color(1.0f, 0.98f, 0.8f), 10);
                Loose(Bit.Feather, Colors.White, 18, 0.55f, 1.6f, 2.6f, Way.Flutter);
                break;
            case "lantern":
                Bang(at, r * 0.7f, new Color(1.15f, 0.6f, 0.12f), 6, null, 8);
                Loose(Bit.Shard, new Color("#ff9a2a"), 9, 0.8f, 1.8f, 1.2f);
                Around(at, r * 0.6f, 9, p => Fire(p + Vector3.Up * 0.15f, 0.42f));
                break;
            case "balloon" or "balloon2":
                Splash(at, 1.2f, 22);
                Loose(Bit.Balloonskin, new Color(toy == "balloon" ? "#2f9bff" : "#8ed02f"), 4, 1, 1.4f, 1.6f);
                Bang(at, r * 0.5f, new Color(0.5f, 0.85f, 1.15f), 5, FOAM);
                Say(Sign.Splat, at + Vector3.Up * 0.4f, 0.12f);
                break;
            case "chicken":
                Bang(at, r * 0.7f, YELLOW, 7);
                Loose(Bit.Feather, new Color("#ffd93b"), 14, 0.8f, 1.8f, 2.4f, Way.Flutter);
                Say(Sign.Bonk, at + Vector3.Up * 0.4f, 0.1f);
                break;
            default:
                Bang(at, r, YELLOW, 10, null, 9);
                break;
        }
        if (Extras.On("confetti")) loose.Confetti(at + Vector3.Up * 0.3f, 40, 1);
        battle.Marks.Wave(at, toy switch { "moonball" or "balloon" => STORM, "thistle" => MOON, "acorn" or "cabbage" => BOG, _ => FIRE }, r * 1.6f, 0.35f);
    }

    /// <summary>Water thrown up: drops that fall back, and suds.</summary>
    public void Splash(Vector3 at, float size, int n)
    {
        for (int i = 0; i < n; i++)
        {
            float a = F() * Mathf.Tau, v = (0.3f + F() * 0.8f) * size;
            var way = new Vector3(MathF.Cos(a) * v, 0, MathF.Sin(a) * v);
            if (i % 3 != 2) battle.Rubble.Throw(Bit.Drop, Way.Bounce, at + Vector3.Up * 0.05f, way + Vector3.Up * (1.4f + F() * 2.2f) * Math.Min(1.3f, 0.5f + 0.5f * size), F() < 0.6f ? new Color("#8fdcff") : new Color("#e6f8ff"), 0.6f + 0.5f * size * F(), 0.75f, 0, 8, 1);
            else Cotton(at + Vector3.Up * 0.05f, way * 0.8f + Vector3.Up * (0.4f + 0.5f * F()), FOAM, 0.05f * size, 0.15f * size, 0.45f + 0.35f * F(), 1.6f);
        }
    }

    /// <summary>A gun has gone off: a tongue of flame and smoke, blown out along `way`.</summary>
    public void Muzzle(Vector3 at, Vector3 way)
    {
        Boom(at + way * 0.12f, 0.2f, YELLOW, 0.1f, 7);
        for (int i = 0; i < 3; i++) battle.Rubble.Throw(Bit.Flame, Way.Flutter, at + way * 0.1f * i, way * (2.2f + F()) + new Vector3(S(), S(), S()) * 0.3f, Colors.White, 1.2f - 0.25f * i, 0.16f + 0.06f * F(), 0, 0, 4);
        for (int i = 0; i < 5; i++) Cotton(at + way * 0.08f * i, way * (1.7f - 0.22f * i) + new Vector3(S(), 0.4f, S()) * 0.25f, new Color(0.42f, 0.41f, 0.40f), 0.05f + 0.01f * i, 0.17f, 0.55f + 0.4f * F(), 2.6f);
        if (Extras.On("confetti")) for (int i = 0; i < 5; i++) battle.Rubble.Throw(Bit.Paper, Way.Flutter, at, way * (1.6f + 1.6f * F()) + new Vector3(S(), 1.2f * F(), S()) * 0.7f, Rubble.Party[rng.Next(8)], 0.8f, 1.2f + 0.8f * F(), 0, 0.9f, 10);
    }

    /// <summary>A machine or a ship that has had enough. Its bricks are thrown by whoever draws it.</summary>
    public void Wreck(Vector3 at, bool sea = false)
    {
        Bang(at, 0.95f, YELLOW, 10, null, 8);
        for (int i = 0; i < 5; i++) Smoke(at + Vector3.Up * 0.4f, 0.6f, 0.6f, 1);
        battle.Rubble.Studs(at + Vector3.Up * 0.3f, 5);
        Say(F() < 0.5f ? Sign.Oops : Sign.Boing, at + Vector3.Up * 0.6f, 0.35f);
        if (sea)
        {
            Splash(at, 1.4f, 26);
            for (int i = 0; i < 12; i++) Bubble(at + new Vector3(S() * 0.5f, 0.1f, S() * 0.5f), new Vector3(S() * 0.3f, 0.5f + 0.5f * F(), S() * 0.3f), 0.07f + 0.12f * F(), FOAM, 1 + F());
        }
    }

    /// <summary>What somebody leaves behind on their way, or has about them: foam, dust, twinkles and spells.</summary>
    public void Trail(Unit u, UnitLook st, FigureModel m, float dt, float clock)
    {
        if (dt <= 0) return;
        Live(u, st, m, dt);
        var at = new Vector3(st.X, st.Y, st.Z);
        var ahead = new Vector3(Mathf.Sin(st.Yaw), 0, Mathf.Cos(st.Yaw));
        bool Now(float perSecond) => F() < perSecond * dt;
        if (u.Moves == Moves.Sea && m.Size != null)
        {
            if (m.Depth > 0 && st.Rise < 0.5f)
            {
                if (Now(u.Moving ? 9 : 1.2f)) Bubble(new Vector3(st.X + S() * 0.2f, Land.WATER + 0.05f, st.Z + S() * 0.2f) - ahead * 0.3f, new Vector3(S() * 0.05f, 0.1f, 0), 0.05f + 0.06f * F(), FOAM, 0.9f);
                return;
            }
            // Foam along both sides.
            var side = new Vector3(ahead.Z, 0, -ahead.X);
            if (Now(u.Moving ? 30 : 4))
            {
                float s = F() < 0.5f ? -1 : 1, along = S();
                var p = new Vector3(st.X, Land.WATER + 0.03f, st.Z) + ahead * along * m.Size[0] * 0.9f + side * s * m.Size[1] * (1.05f - 0.35f * Math.Abs(along));
                Cotton(p, side * s * (u.Moving ? 0.28f : 0.06f), FOAM, 0.045f, u.Moving ? 0.13f : 0.075f, u.Moving ? 1.1f : 0.9f, 0.8f);
            }
            if (u.Moving && Now(4)) battle.Rubble.Throw(Bit.Roundlet, Way.Stand, new Vector3(st.X, Land.WATER - 0.02f, st.Z) - ahead * m.Size[0] * (0.9f + 0.3f * F()) + side * S() * m.Size[1] * 0.6f, Vector3.Zero, new Color("#e8f8ff"), 0.4f + 0.4f * F(), 0.8f + 0.5f * F(), 0, 0, 1);
        }
        else if (m.Mount && u.Moving)
        {
            int beat = (int)(((float)u.WalkAnim / m.Stride + st.Seed) * 2);
            if (beat != st.Beat) for (int i = 0; i < 2; i++) Dust(at - ahead * 0.2f, 0.3f, 0.35f);
            st.Beat = beat;
        }
        if (u.IsBomb && Now(26)) Spark(at + new Vector3(0, 0.62f, 0) + ahead * 0.35f, Toned(), 0.9f, 0.035f);
        if (m.Lamp != null && Now(3)) Mote(at + new Vector3(0, m.Height, 0) + ahead * 0.2f, new Color(m.Lamp.Value.X, m.Lamp.Value.Y, m.Lamp.Value.Z) * 2, 0.25f, 0.05f, 0.9f);
        if (u.Buff is null or "duck") return;
        switch (u.Buff)
        {
            case "sleep":
                if (Now(1.5f)) Put(Sign.Z, at + new Vector3(0.12f, m.Height + 0.08f, 0), 0.10f + 0.07f * F(), 1.6f, 0.36f, 0.05f, 0.16f);
                break;
            case "warcry":
                if (Now(5)) Fire(at + new Vector3(S() * 0.22f, 0.08f, S() * 0.22f), 0.17f);
                if (Now(2)) Cotton(at + new Vector3(S() * 0.15f, m.Height * 0.95f, 0), new Vector3(S() * 0.7f, 0.5f, 0), COTTON, 0.03f, 0.09f, 0.45f);
                break;
            case "mire":
                if (Now(4)) Bubble(at + new Vector3(S() * 0.25f, 0.08f, S() * 0.25f), new Vector3(0, 0.3f, 0), 0.05f + 0.04f * F(), new Color(0.55f, 1.0f, 0.2f), 0.7f);
                break;
            case "bloom":
                if (Now(1.4f)) Heal(at + Vector3.Up * m.Height * 0.6f, 1);
                if (Now(3)) Mote(at + new Vector3(S() * 0.3f, 0.2f, S() * 0.3f), HEALING, 0.8f, 0.06f, 0.8f);
                break;
            case "guard":
                if (Now(3)) Twinkle(at + new Vector3(S() * 0.3f, 0.2f + 0.7f * F(), S() * 0.3f), GOLDEN, 0.13f, 0.5f);
                break;
            default:
                if (Now(3)) Mote(at + new Vector3(S() * 0.3f, 0.1f + 0.3f * F(), S() * 0.3f), Glow(u.Buff), 0.6f, 0.06f, 0.7f);
                break;
        }
    }
}
