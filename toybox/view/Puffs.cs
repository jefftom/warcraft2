// What pops, puffs and burns: dust, smoke of puffs and round studs, flames of transparent plastic, small
// stars where something hits, and with the silly switches on, the words of a comic. Spells are in Spells.cs,
// shots in Shooting.cs, loose bricks and other solid bits in Rubble.cs.
using System;
using System.Collections.Generic;
using Godot;
using Kop.Rules;

namespace Kop;

public sealed partial class Puffs : Node3D
{
    /// <summary>What shaders/puff.gdshader can draw.</summary>
    enum Look2 { Cotton, Light, Flame, Boom, Twinkle, Sign, Star, Bubble }

    struct Puff
    {
        public Vector3 At, V;
        public float T, Life, Size, Size1, Turn, Spin, Drag, Pull, Number;
        public Color C, C1;
        public Look2 Kind;
    }

    /// <summary>Signs in assets/effects/stickers.webp, by their place in it.</summary>
    public enum Sign { Bonk, Pow, Splat, Boing, Quack, Clonk, Bop, Tada, Z, Sweat, Shh, Idea, Alert, What, Oops, Pop }

    readonly Puff[] list = new Puff[2400];
    int count;
    readonly Swarm swarm;
    readonly Random rng = new(5);
    readonly Battle battle;
    float silence = 2; // until the next word may pop up

    float F() => (float)rng.NextDouble();
    float S() => (float)rng.NextDouble() * 2 - 1;

    // Paper, cotton and paint, as bright as they come out under this light.
    static readonly Color COTTON = new(0.98f, 0.95f, 0.90f), YELLOW = new(1.15f, 0.82f, 0.10f), PINK = new(1.1f, 0.36f, 0.55f), CREAM = new(1.0f, 0.86f, 0.62f), FOAM = new(0.92f, 1.0f, 1.05f), DUST = new(0.50f, 0.40f, 0.27f);

    public Puffs(Battle battle, int w, int h)
    {
        this.battle = battle;
        Name = "Puffs";
        box = new Aabb(new Vector3(-10, -2, -10), new Vector3(w + 20, 14, h + 20));
        var look = Look.Make("puff");
        look.SetShaderParameter("signs", GD.Load<Texture2D>("res://assets/effects/stickers.webp"));
        look.RenderPriority = 5;
        swarm = new Swarm(new PlaneMesh { Size = Vector2.One * 2 }, 512, box, look);
        swarm.Node.CastShadow = GeometryInstance3D.ShadowCastingSetting.Off;
        swarm.Node.SortingOffset = 20;
        AddChild(swarm.Node);
    }

    readonly Aabb box;

    void Emit(in Puff p)
    {
        if (count < list.Length) list[count++] = p;
        else list[rng.Next(list.Length)] = p;
    }

    /// <summary>A tuft of cotton that swells and is eaten away.</summary>
    void Cotton(Vector3 at, Vector3 v, Color c, float size, float size1, float life, float drag = 2.2f, float stays = 0.35f) =>
        Emit(new Puff { At = at, V = v, Life = life, Size = size, Size1 = size1, Turn = F(), Drag = drag, C = c, C1 = c, Number = stays });

    public void Dust(Vector3 at, float size, float push = 0.4f)
    {
        float k = 0.9f + 0.2f * F();
        Cotton(at + new Vector3(S(), 0, S()) * 0.12f, new Vector3(S() * push, 0.25f + 0.35f * F(), S() * push), new Color(DUST.R * k, DUST.G * k, DUST.B * k), size * 0.24f, size * 0.55f, 0.55f + 0.45f * F());
    }

    /// <summary>`dark` runs from 0, a white puff of steam, to 1, something burning.</summary>
    public void Smoke(Vector3 at, float size, float dark, float rise = 0.7f)
    {
        float g = Mathf.Lerp(0.80f, 0.045f, MathF.Sqrt(dark));
        // Every third is a round stud that drifts up in between.
        if (F() < 0.34f) battle.Rubble.Throw(Bit.Roundlet, Way.Rise, at + new Vector3(S(), 0.5f * F(), S()) * 0.12f, new Vector3(0.35f + 0.25f * S(), rise * (1.1f + 0.7f * F()), 0.15f * S()), new Color(g, g, g * 1.04f).LinearToSrgb(), Math.Clamp(size * (0.7f + 0.7f * F()), 0.3f, 1.3f), 1.3f + 0.9f * F(), 0, 0, 3);
        Cotton(at + new Vector3(S(), 0, S()) * 0.05f, new Vector3(0.22f + 0.12f * S(), rise * (0.8f + 0.4f * F()), 0.08f + 0.1f * S()), new Color(g, g * 0.97f, g * 1.03f), size * 0.28f, size * 0.72f, 1.5f + 0.9f * F(), 0.35f, 0.3f);
    }

    /// <summary>A flame of transparent orange plastic. It rises, sways and shrinks.</summary>
    public void Fire(Vector3 at, float size, float late = 0)
    {
        Emit(new Puff { Kind = Look2.Flame, T = -late, At = at + new Vector3(S(), 0, S()) * size * 0.3f, V = new Vector3(S() * 0.08f, 0.5f + 0.5f * F(), S() * 0.08f), Life = 0.42f + 0.25f * F(), Size = size * (0.9f + 0.5f * F()), Size1 = size * 0.35f, Turn = F(), Number = F(), C = Colors.White, C1 = Colors.White });
    }

    /// <summary>A small star of foil.</summary>
    public void Spark(Vector3 at, Color c, float speed, float size)
    {
        // Callers ask for light that glows; foil is only as bright as its color.
        float most = Math.Max(c.R, Math.Max(c.G, c.B));
        if (most > 1.15f) c = new Color(c.R / most * 1.15f, c.G / most * 1.15f, c.B / most * 1.15f);
        Emit(new Puff { Kind = Look2.Star, At = at, V = new Vector3(S(), 0.5f + F(), S()) * speed, Life = 0.32f + 0.3f * F(), Size = size * 1.7f, Size1 = size * 0.5f, Turn = F(), Spin = 2 * S(), Drag = 1.5f, Pull = 6, C = c with { A = 1 }, C1 = c with { A = 1 } });
    }

    void Twinkle(Vector3 at, Color c, float size, float life = 0.5f, float late = 0) =>
        Emit(new Puff { Kind = Look2.Twinkle, At = at, T = -late, Life = life, Size = size, Size1 = size, Spin = 0.15f * S(), C = c, C1 = c });

    /// <summary>The star of a comic, where something hits something.</summary>
    void Boom(Vector3 at, float size, Color c, float life = 0.24f, int spikes = 9) =>
        Emit(new Puff { Kind = Look2.Boom, At = at, Life = life, Size = size * 0.45f, Size1 = size, Turn = F(), Number = spikes, C = c, C1 = c });

    void Bubble(Vector3 at, Vector3 v, float size, Color c, float life) =>
        Emit(new Puff { Kind = Look2.Bubble, At = at, V = v, Life = life, Size = size * 0.6f, Size1 = size, Turn = F(), Drag = 0.6f, C = c, C1 = c });

    void Put(Sign sign, Vector3 at, float size, float life, float rise = 0.25f, float lean = 0.03f, float side = 0) =>
        Emit(new Puff { Kind = Look2.Sign, At = at, V = new Vector3(side, rise, 0), Life = life, Size = size, Size1 = size, Turn = lean * S(), Number = (int)sign, C = Colors.White, C1 = Colors.White });

    /// <summary>With the comic switched on a word pops up now and then: `chance` is how likely, and there is a pause after each.</summary>
    public void Say(Sign word, Vector3 at, float chance = 1, float size = 1)
    {
        if (!Extras.On("comic") || silence > 0 || F() > chance || !battle.SeesPlace(at.X, at.Z) || !battle.Rig.View.Holds(at.X, at.Y, at.Z, 0)) return;
        silence = 2.6f;
        Put(word, at + new Vector3(0, 0.45f, 0), 0.62f * size * Math.Clamp(battle.Rig.Distance / 20, 0.7f, 1.7f), 0.95f, 0.35f, 0.035f);
    }

    static readonly Color[] SPLINTERS = [new("#a8713f"), new("#c98f55"), new("#6b4326"), new("#3f8f3a"), new("#5fae3f")];

    /// <summary>Trees are felled and beams are hewn: chips of brown and green, and sawdust.</summary>
    public void Chips(Vector3 at)
    {
        for (int i = 0; i < 4; i++)
            battle.Rubble.Throw(i == 0 ? Bit.Shaving : F() < 0.6f ? Bit.Plate : Bit.Roundlet, Way.Bounce, at, new Vector3(S(), 1.6f + 1.4f * F(), S()) * 0.9f, SPLINTERS[rng.Next(SPLINTERS.Length)], i == 0 ? 1 : 0.32f + 0.2f * F(), 1.4f + F(), 0, 9, 12);
        for (int i = 0; i < 2; i++) Cotton(at, new Vector3(S(), 0.4f + F(), S()) * 0.5f, CREAM, 0.05f, 0.13f, 0.4f + 0.2f * F());
    }

    public void Hit(Vector3 at, bool building)
    {
        at += new Vector3(S(), S() * 0.6f, S()) * 0.09f;
        Boom(at + Vector3.Up * 0.05f, building ? 0.42f : 0.31f, YELLOW, 0.14f + 0.06f * F(), 6 + rng.Next(3));
        for (int i = 0; i < 2; i++) Spark(at, F() < 0.7f ? YELLOW : Colors.White, 1.7f, 0.034f);
        if (building || F() < 0.2f) Dust(at, 0.3f, 0.5f);
        // Something always comes off: a stud or a small plate, off a wall a whole brick.
        if (building) battle.Rubble.Throw(F() < 0.4f ? Bit.Plate : F() < 0.5f ? Bit.Brick : Bit.Roundlet, Way.Bounce, at, new Vector3(S() * 1.3f, 1.5f + 1.2f * F(), S() * 1.3f), CHIPS[rng.Next(CHIPS.Length)], 0.55f + 0.3f * F(), 2 + F());
        else for (int i = 0; i < 2; i++) battle.Rubble.Throw(F() < 0.7f ? Bit.Roundlet : Bit.Plate, Way.Bounce, at, new Vector3(S() * 1.2f, 1.6f + 1.2f * F(), S() * 1.2f), CHIPS[rng.Next(CHIPS.Length)], 0.35f + 0.2f * F(), 1.3f + F());
        if (Extras.On("confetti")) battle.Rubble.Confetti(at, 9, 0.5f);
        Say(building ? (F() < 0.5f ? Sign.Clonk : Sign.Pow) : F() < 0.5f ? Sign.Bonk : F() < 0.5f ? Sign.Bop : Sign.Pow, at, 0.012f, 0.9f);
    }

    static readonly Color[] CHIPS = [new("#a3a2a4"), new("#c3c2c0"), new("#7d868e"), new("#a8713f"), new("#f0b92c")];
    static readonly Color[] TONES = [new(1.15f, 0.85f, 0.12f), new(1.1f, 0.42f, 0.5f), new(0.35f, 0.85f, 1.1f), new(0.55f, 1.0f, 0.4f), new(1.1f, 0.6f, 0.15f)];
    Color Toned() => Extras.On("comic") || Extras.On("confetti") ? TONES[rng.Next(TONES.Length)] : F() < 0.7f ? YELLOW : new Color(1.15f, 0.55f, 0.12f);

    /// <summary>A bang: a flash and a ring of dust, and `flames` that are flung about.</summary>
    void Bang(Vector3 at, float r, Color c, int puffs = 9, Color? tuft = null, int flames = 0)
    {
        Boom(at + Vector3.Up * 0.35f, r * 0.8f, c, 0.22f, 9);
        Emit(new Puff { Kind = Look2.Light, At = at + Vector3.Up * 0.35f, Life = 0.22f, Size = r * 0.9f, Size1 = r * 1.3f, Number = 0.4f, C = new Color(c.R * c.R * 1.3f, c.G * c.G * 0.75f, c.B * c.B * 1.2f, 0.55f), C1 = new Color(c.R * c.R * 1.3f, c.G * c.G * 0.6f, c.B * c.B, 0) });
        for (int i = 0; i < flames; i++)
        {
            float a = F() * Mathf.Tau, v = r * (0.7f + 1.3f * F());
            battle.Rubble.Throw(Bit.Flame, Way.Bounce, at + Vector3.Up * 0.25f, new Vector3(Mathf.Cos(a) * v, 1.6f + 2.4f * F(), Mathf.Sin(a) * v), Colors.White, 0.9f + 0.9f * F(), 0.7f + 0.6f * F(), 0, 8, 7);
            if (i % 2 == 0) Fire(at + new Vector3(Mathf.Cos(a), 0.2f, Mathf.Sin(a)) * r * 0.35f * F(), 0.35f + 0.3f * F());
        }
        for (int i = 0; i < puffs; i++)
        {
            float a = (i + F() * 0.6f) * Mathf.Tau / puffs, v = r * (1.6f + 0.6f * F());
            Cotton(at + new Vector3(Mathf.Cos(a), 0.15f, Mathf.Sin(a)) * r * 0.25f, new Vector3(Mathf.Cos(a) * v, 0.5f + 0.5f * F(), Mathf.Sin(a) * v), tuft ?? DUST, r * 0.12f, r * 0.28f, 0.55f + 0.35f * F(), 3.2f);
        }
        for (int i = 0; i < 5 + r * 3; i++) Spark(at + Vector3.Up * 0.3f, Toned(), 2.4f, 0.06f);
    }

    /// <summary>A building has come down.</summary>
    public void Collapse(Vector3 at, int size)
    {
        for (int i = 0; i < 13 * size; i++)
        {
            float a = F() * Mathf.Tau, r = MathF.Sqrt(F()) * size * 0.5f;
            var way = new Vector3(Mathf.Cos(a), 0, Mathf.Sin(a));
            Cotton(at + way * r + Vector3.Up * F() * 0.9f, way * (0.8f + 1.4f * F()) + Vector3.Up * (0.4f + 0.6f * F()), F() < 0.7f ? DUST : new Color(0.34f, 0.33f, 0.32f), 0.16f, 0.42f + 0.2f * F(), 0.8f + 0.7f * F(), 2.6f);
        }
        for (int i = 0; i < size; i++) Boom(at + new Vector3(S() * size * 0.3f, 0.5f + F(), S() * size * 0.3f), 0.6f + 0.3f * F(), YELLOW, 0.2f + 0.1f * i, 9);
        for (int i = 0; i < 7 * size; i++) Spark(at + Vector3.Up * 0.8f, Toned(), 3.4f, 0.08f);
        if (size > 1)
        {
            battle.Rubble.Studs(at + Vector3.Up * 0.5f, 6 * size);
            Say(F() < 0.5f ? Sign.Oops : Sign.Pow, at + Vector3.Up * 1.2f, 0.6f, 1.5f);
        }
    }

    /// <summary>Somebody has cleared up, or a place has been swept: a ring of dust.</summary>
    public void Finished(Vector3 at, int size)
    {
        for (int i = 0; i < 9 * size; i++)
        {
            float a = i * Mathf.Tau / (9 * size);
            var way = new Vector3(Mathf.Cos(a), 0, Mathf.Sin(a));
            Cotton(at + way * size * 0.5f + Vector3.Up * 0.1f, way * 0.9f + Vector3.Up * 0.3f, DUST, 0.1f, 0.28f, 0.5f + 0.4f * F(), 2.8f);
        }
    }

    /// <summary>The rules say that dust settles: over a building that has just been finished, or where one was taken away.</summary>
    public void Settled(Vector3 at, in GameEvent e)
    {
        var (x, y) = (e.X, e.Y);
        var b = battle.Game.Buildings.Find(b => !b.Dead && !b.Constructing && b.Px == x && b.Py == y);
        if (b == null || b.Def.Wall) Finished(at, e.Size);
        else Party(at, e.Size, battle.Houses.Top(b));
    }

    /// <summary>A building stands: golden studs hop up all around it, one after the other, and it gleams.</summary>
    public void Party(Vector3 at, int size, float top)
    {
        Finished(at, size);
        if (size < 2) return;
        if (Extras.On("confetti")) foreach (var c in new Vector3[] { new(-1, 0, -1), new(1, 0, -1), new(-1, 0, 1), new(1, 0, 1) })
            battle.Rubble.Confetti(at + c * size * 0.45f + Vector3.Up * 0.4f, 9 * size, 0.85f);
        int n = 5 * size;
        for (int i = 0; i < n; i++)
        {
            float a = i * Mathf.Tau / n;
            var way = new Vector3(Mathf.Cos(a), 0, Mathf.Sin(a));
            battle.Rubble.Throw(Bit.Stud, Way.Hop, at + way * size * 0.55f + Vector3.Up * 0.1f, way * 0.45f + Vector3.Up * 3.2f, new Color("#ffc81e"), 1.1f, 1.5f, i * 0.035f, 9, 6);
        }
        battle.Marks.Wave(at, GOLDEN, size * 2.1f, 0.8f);
        for (int i = 0; i < 9; i++) Twinkle(at + new Vector3(S() * size * 0.4f, top * (0.4f + 0.7f * F()), S() * size * 0.4f), GOLDEN, 0.3f, 0.6f, i * 0.12f);
        Say(Sign.Tada, at + Vector3.Up * top, size > 2 ? 1 : 0.4f, 1.3f);
    }

    readonly Dictionary<int, Memory> memories = [];

    /// <summary>What was seen of somebody last, to notice what changes.</summary>
    sealed class Memory
    {
        public double Hp;
        public Res Carry;
        public float Idle, Heart;
        public int Step, Frame;
    }

    int frame;

    /// <summary>Somebody gets better: small crosses of green light, or hearts if this is a comic.</summary>
    void Heal(Vector3 at, int n)
    {
        bool hearts = Extras.On("comic");
        for (int i = 0; i < n; i++) battle.Rubble.Throw(hearts ? Bit.Heart : Bit.Cross, Way.Rise, at + new Vector3(S() * 0.26f, 0.22f * F(), S() * 0.2f), new Vector3(S() * 0.2f, 0.55f, 0), new Color(hearts ? "#ff5d8f" : "#58e04a"), 0.75f + 0.45f * F(), 1 + 0.4f * F(), i * 0.12f, 0, 1.5f);
    }

    /// <summary>The little things people do: footsteps, sweat, snoring, coins that jump out of the sack.</summary>
    void Live(Unit u, UnitLook st, FigureModel m, float dt)
    {
        if (!memories.TryGetValue(u.Id, out var k)) memories[u.Id] = k = new Memory { Hp = u.Hp, Carry = u.Carry, Idle = -8 * Look.Hash(u.Id) };
        k.Frame = frame;
        var at = new Vector3(st.X, st.Y, st.Z);
        if (u.Hp > k.Hp + 2 && k.Heart <= 0)
        {
            k.Heart = 0.8f;
            Heal(at + Vector3.Up * m.Height * 0.65f, 2);
        }
        k.Heart -= dt;
        k.Hp = u.Hp;
        if (k.Carry == Res.Gold && u.Carry == Res.None)
            battle.Rubble.Studs(at + Vector3.Up * 0.5f, 3, !battle.Open && u.Owner == battle.Me);
        k.Carry = u.Carry;
        k.Idle = u.Moving || u.Order != null || u.Moves != Moves.Land || u.IsHammering || u.AttackAnim > 0 ? Math.Min(k.Idle, 0) + (k.Idle > 0 ? -8 * F() : 0) : k.Idle + dt;
        bool close = battle.Rig.Distance < 27 && battle.Rig.View.Holds(st.X, st.Y, st.Z, 0.5f);
        // Whoever has nothing to do for long nods off.
        if (k.Idle > 25 && !m.Engine && (u.IsWorker || u.Id % 3 == 0) && F() < dt * 0.55f)
            Put(Sign.Z, at + new Vector3(0.14f, m.Height + 0.08f, 0), 0.10f + 0.05f * F(), 1.7f, 0.32f, 0.05f, 0.13f);
        if (!close) return;
        if (u.IsHammering && F() < dt * 0.8f)
            battle.Rubble.Throw(Bit.Drop, Way.Bounce, at + Vector3.Up * m.Height * 0.95f, new Vector3(S() * 1.2f, 1.9f, S() * 1.2f), new Color("#7fd4ff"), 0.75f, 0.8f, 0, 8, 1);
        if (!u.Moving || u.Moves != Moves.Land || m.Engine) return;
        int step = (int)(((float)u.WalkAnim / m.Stride + st.Seed) * 2);
        if (step != k.Step && F() < 0.7f && battle.Land.Height(st.X, st.Z) > Land.WATER)
        {
            var side = new Vector3(Mathf.Cos(st.Yaw), 0, -Mathf.Sin(st.Yaw)) * (step % 2 == 0 ? 0.09f : -0.09f);
            Cotton(at + side - new Vector3(Mathf.Sin(st.Yaw), 0, Mathf.Cos(st.Yaw)) * 0.1f + Vector3.Up * 0.03f, new Vector3(S() * 0.1f, 0.16f, S() * 0.1f), DUST, 0.035f, 0.085f, 0.32f + 0.12f * F(), 2);
        }
        k.Step = step;
    }

    /// <summary>What goes on by itself: gold glints in the mines.</summary>
    void Glint(float dt)
    {
        foreach (var b in battle.Game.Buildings)
        {
            if (b.Type != "goldmine" || F() > dt * 1.8f || !battle.Knows(b)) continue;
            float cx = b.X + b.Size / 2f, cz = b.Y + b.Size / 2f;
            if (!battle.Rig.View.Holds(cx, 0.5f, cz, 1)) continue;
            Twinkle(new Vector3(cx + S() * b.Size * 0.42f, battle.Land.Height(cx, cz) + 0.2f + 0.5f * F(), cz + b.Size * (0.15f + 0.4f * F())), GOLDEN, 0.13f + 0.09f * F(), 0.6f);
        }
    }

    public void Draw(float dt, float ahead, float clock)
    {
        frame++;
        silence -= dt;
        if (dt > 0) Glint(dt);
        if (frame % 600 == 0) foreach (var (id, k) in memories) if (frame - k.Frame > 600) memories.Remove(id);
        Shoot(dt, ahead, clock);
        Act(dt, clock);

        swarm.Begin();
        for (int i = count - 1; i >= 0; i--)
        {
            ref var p = ref list[i];
            p.T += dt;
            if (p.T >= p.Life)
            {
                p = list[--count];
                continue;
            }
            if (p.T < 0) continue;
            p.V *= Math.Max(0, 1 - p.Drag * dt);
            p.V.Y -= p.Pull * dt;
            p.At += p.V * dt;
            p.Turn += p.Spin * dt;
        }
        for (int i = 0; i < count; i++)
        {
            ref var p = ref list[i];
            if (p.T < 0 || !battle.SeesPlace(p.At.X, p.At.Z)) continue;
            float k = p.T / p.Life;
            if (p.Kind == Look2.Flame)
            {
                // Grows out of nothing, then burns down from its foot.
                float h = Mathf.Lerp(p.Size, p.Size1, k) * Math.Min(1, k * 6) * Math.Min(1, (1 - k) * 4);
                Show("flame", new Transform3D(new Basis(Vector3.Up, p.Turn * Mathf.Tau).Scaled(new Vector3(h * 1.05f, h * 1.35f, h * 1.05f)), p.At - Vector3.Up * h * 0.4f), null, 0.15f, k, p.Number);
                continue;
            }
            float s = Mathf.Lerp(p.Size, p.Size1, 1 - (1 - k) * (1 - k));
            swarm.Add(new Transform3D(new Basis(new Vector3(s, 0, 0), new Vector3(0, s, 0), new Vector3(0, 0, s)), p.At), p.C.Lerp(p.C1, k), (int)p.Kind, p.Number, p.Turn, k);
        }
        swarm.End();
        EndShots();
    }
}
