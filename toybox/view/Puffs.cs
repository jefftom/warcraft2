// Smoke, dust, sparks and what flies through the air.
using System;
using System.Collections.Generic;
using Godot;
using Kop.Rules;

namespace Kop;

public sealed partial class Puffs : Node3D
{
    struct Puff
    {
        public Vector3 At, V;
        public float T, Life, Size, Size1, Turn, Drag, Pull;
        public Color C, C1;
        public bool Light;
        public float Soft;
    }

    readonly Puff[] list = new Puff[2400];
    int count;
    readonly Swarm swarm;
    readonly Dictionary<string, Swarm> shots = [];
    readonly Random rng = new(5);
    readonly Battle battle;

    float F() => (float)rng.NextDouble();
    float S() => (float)rng.NextDouble() * 2 - 1;

    public Puffs(Battle battle, int w, int h)
    {
        this.battle = battle;
        Name = "Puffs";
        var box = new Aabb(new Vector3(-10, -2, -10), new Vector3(w + 20, 14, h + 20));
        swarm = new Swarm(new PlaneMesh { Size = Vector2.One * 2 }, 512, box, Look.Make("puff"));
        swarm.Node.CastShadow = GeometryInstance3D.ShadowCastingSetting.Off;
        swarm.Node.SortingOffset = 20;
        AddChild(swarm.Node);
        foreach (var kind in RuleData.Current.Projectiles.Keys)
        {
            if (ShotMesh(kind) is not { } mesh) continue; // nothing but light
            shots[kind] = new Swarm(mesh, 32, box);
            AddChild(shots[kind].Node);
        }
    }

    static ArrayMesh ShotMesh(string kind)
    {
        var s = new Sculptor();
        if (kind == "axe")
        {
            s.Tube([new(0, 0, -0.2f), new(0, 0, 0.16f)], [0.02f, 0.02f], 6, Sculptor.Paint(Kind.Wood, "#6a4a2c"));
            var iron = Sculptor.Paint(Kind.Metal, "#aeb6bd");
            s.Box(new Vector3(0.02f, 0.13f, 0.12f), new Transform3D(Basis.Identity, new Vector3(0, 0.07f, 0.12f)), iron);
            s.Box(new Vector3(0.012f, 0.05f, 0.18f), new Transform3D(Basis.Identity, new Vector3(0, 0.14f, 0.12f)), iron);
        }
        else if (kind is "fire" or "storm" or "spark") return null;
        else if (kind is "rock") s.Lump(Vector3.Zero, new Vector3(0.13f, 0.13f, 0.13f), 3, 0.35f, Sculptor.Paint(Kind.Rock, "#8f8a80"));
        else if (kind is "acorn" or "thistle") s.Lump(Vector3.Zero, new Vector3(0.10f, 0.10f, 0.13f), 5, 0.08f, Sculptor.Paint(Kind.Wood, kind == "acorn" ? "#9a6a35" : "#7f8f3f"));
        else if (kind is "lantern") s.Lump(Vector3.Zero, new Vector3(0.09f, 0.11f, 0.09f), 6, 0.05f, Sculptor.Paint(Kind.Glow, "#ffcf6a"));
        else if (kind is "torpedo")
        {
            s.Tube([new(0, 0, -0.24f), new(0, 0, -0.14f), new(0, 0, 0.14f), new(0, 0, 0.26f)], [0.02f, 0.06f, 0.06f, 0.01f], 8, Sculptor.Paint(Kind.Metal, "#b98a45"));
            s.Box(new Vector3(0.16f, 0.01f, 0.07f), new Transform3D(Basis.Identity, new Vector3(0, 0, -0.2f)), Sculptor.Paint(Kind.Metal, "#8a6530"));
        }
        else if (kind is "shell" or "ball" or "broadside" or "shot")
        {
            float r = kind switch { "shell" => 0.085f, "broadside" => 0.075f, "shot" => 0.03f, _ => 0.06f };
            s.Lump(Vector3.Zero, new Vector3(r, r, r), 1, 0.02f, Sculptor.Paint(Kind.Metal, "#3a3d42"));
        }
        else
        {
            float k = kind switch { "bolt" => 1.5f, "spear" => 1.7f, _ => 1 };
            s.Tube([new(0, 0, -0.26f * k), new(0, 0, 0.2f * k)], [0.011f * k, 0.011f * k], 5, Sculptor.Paint(Kind.Wood, "#9a744a"));
            s.Tube([new(0, 0, 0.18f * k), new(0, 0, 0.29f * k)], [0.032f * k, 0.002f], 5, Sculptor.Paint(Kind.Metal, "#cfd6dc"));
            foreach (float a in new[] { 0f, 2.1f, 4.2f })
                s.Box(new Vector3(0.004f, 0.045f * k, 0.1f * k), new Transform3D(new Basis(Vector3.Back, a), new Basis(Vector3.Back, a) * new Vector3(0, 0.03f * k, -0.2f * k)), Sculptor.Paint(Kind.Plaster, "#eee6d4"));
        }
        return s.Build(Look.Solid);
    }

    void Emit(in Puff p)
    {
        if (count < list.Length) list[count++] = p;
        else list[rng.Next(list.Length)] = p;
    }

    public void Dust(Vector3 at, float size, float push = 0.4f)
    {
        var c = new Color(0.42f, 0.34f, 0.24f, 0.42f);
        Emit(new Puff { At = at + new Vector3(S(), 0, S()) * 0.12f, V = new Vector3(S() * push, 0.25f + 0.3f * F(), S() * push), Life = 0.8f + 0.7f * F(), Size = size * 0.5f, Size1 = size * 1.5f, Turn = F(), Drag = 2.2f, C = c, C1 = new Color(c.R, c.G, c.B, 0), Soft = 1 });
    }

    public void Smoke(Vector3 at, float size, float dark, float rise = 0.7f)
    {
        float g = Mathf.Lerp(0.62f, 0.05f, dark);
        Emit(new Puff { At = at + new Vector3(S(), 0, S()) * 0.05f, V = new Vector3(0.18f + 0.1f * S(), rise * (0.8f + 0.4f * F()), 0.08f + 0.1f * S()), Life = 2.4f + 1.2f * F(), Size = size * 0.45f, Size1 = size * 2.1f, Turn = F(), Drag = 0.35f, C = new Color(g, g, g * 1.02f, 0.30f + 0.3f * dark), C1 = new Color(g * 1.1f, g * 1.1f, g * 1.1f, 0), Soft = 1 });
    }

    public void Fire(Vector3 at, float size)
    {
        Emit(new Puff { At = at + new Vector3(S(), 0, S()) * size * 0.3f, V = new Vector3(S() * 0.1f, 0.9f + 0.6f * F(), S() * 0.1f), Life = 0.45f + 0.3f * F(), Size = size * 0.55f, Size1 = size * 0.12f, Turn = F(), C = new Color(1.7f, 0.52f, 0.05f, 0.8f), C1 = new Color(0.9f, 0.08f, 0.0f, 0), Light = true, Soft = 0.7f });
    }

    public void Spark(Vector3 at, Color c, float speed, float size)
    {
        Emit(new Puff { At = at, V = new Vector3(S(), 0.4f + F(), S()) * speed, Life = 0.22f + 0.25f * F(), Size = size, Size1 = size * 0.2f, Turn = F(), Drag = 1.5f, Pull = 7, C = c, C1 = new Color(c.R, c.G, c.B, 0), Light = true });
    }

    public void Chips(Vector3 at)
    {
        for (int i = 0; i < 4; i++)
            Emit(new Puff { At = at, V = new Vector3(S(), 0.9f + F(), S()) * 1.1f, Life = 0.4f + 0.2f * F(), Size = 0.035f, Size1 = 0.03f, Turn = F(), Pull = 8, C = new Color(0.75f, 0.52f, 0.28f, 1), C1 = new Color(0.7f, 0.5f, 0.28f, 0.6f) });
    }

    public void Hit(Vector3 at, bool building)
    {
        int n = building ? 5 : 3;
        for (int i = 0; i < n; i++) Spark(at, new Color(2.4f, 1.6f, 0.7f, 0.9f), 1.5f, 0.045f);
        if (building || F() < 0.35f) Dust(at, 0.22f, 0.5f);
    }

    public void Collapse(Vector3 at, int size)
    {
        for (int i = 0; i < 26 * size; i++)
        {
            var p = at + new Vector3(S(), 0, S()) * size * 0.5f;
            Dust(p + Vector3.Up * F() * 1.2f, 0.9f, 1.4f);
        }
        for (int i = 0; i < 10 * size; i++) Fire(at + new Vector3(S(), F(), S()) * size * 0.4f, 0.5f);
        for (int i = 0; i < 12 * size; i++) Spark(at + Vector3.Up * 0.8f, new Color(2.8f, 1.3f, 0.4f, 1), 3.4f, 0.07f);
    }

    public void Finished(Vector3 at, int size)
    {
        for (int i = 0; i < 9 * size; i++)
        {
            float a = i * Mathf.Tau / (9 * size);
            Dust(at + new Vector3(Mathf.Cos(a), 0.1f, Mathf.Sin(a)) * size * 0.52f, 0.5f, 0.5f);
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
        float high = p.Kind == "axe" ? 0.35f : (RuleData.Current.Projectiles[p.Kind].Splash > 0 ? 0.3f : 0.12f) * (float)(all / Util.TILE);
        float px = (float)(x / Util.TILE), py = (float)(y / Util.TILE);
        return new Vector3(px, land.Height(px, py) + Mathf.Lerp(from, to, k) + high * 4 * k * (1 - k), py);
    }

    public void Draw(float dt, float ahead, float clock)
    {
        foreach (var s in shots.Values) s.Begin();
        foreach (var p in battle.Game.Projectiles)
        {
            if (!battle.SeesAt(p.X, p.Y)) continue;
            shots.TryGetValue(p.Kind, out var s);
            double dx = p.Tx - p.X, dy = p.Ty - p.Y, l = Math.Max(1, Util.Length(dx, dy));
            double step = Math.Min(l, p.Speed * ahead);
            double x = p.X + dx / l * step, y = p.Y + dy / l * step;
            var at = Arc(p, x, y, battle.Land);
            var next = Arc(p, x + dx / l * 4, y + dy / l * 4, battle.Land);
            var way = next - at;
            if (dt > 0)
            {
                // Whatever burns, glows or smokes leaves a trail.
                if (p.Kind is "fire" or "lantern") Fire(at, 0.3f);
                else if (p.Kind is "storm") Mote(at, STORM, 0, 0.13f, 0.25f);
                else if (p.Kind is "spark") Mote(at, GOLDEN, 0, 0.11f, 0.25f);
                else if (p.Kind is "torpedo") Splash(at, 0.25f, 1);
                else if (p.Kind is "shell" or "broadside" or "ball" && F() < dt * 40) Emit(new Puff { At = at, Life = 0.5f, Size = 0.05f, Size1 = 0.13f, Turn = F(), C = new Color(0.55f, 0.54f, 0.5f, 0.35f), C1 = new Color(0.6f, 0.59f, 0.56f, 0), Soft = 1 });
            }
            if (s == null || way.LengthSquared() < 1e-6f) continue;
            var basis = Basis.LookingAt(-way.Normalized(), Vector3.Up);
            if (p.Kind is "axe" or "rock" or "acorn" or "thistle") basis *= new Basis(Vector3.Right, clock * 17 + p.Id);
            s.Add(new Transform3D(basis, at), Colors.White, 0.5f, 0, 0, 0);
        }
        foreach (var s in shots.Values) s.End();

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
            p.V *= Math.Max(0, 1 - p.Drag * dt);
            p.V.Y -= p.Pull * dt;
            p.At += p.V * dt;
        }
        for (int i = 0; i < count; i++)
        {
            ref var p = ref list[i];
            if (!battle.SeesPlace(p.At.X, p.At.Z)) continue;
            float k = p.T / p.Life;
            var c = p.C.Lerp(p.C1, k);
            if (!p.Light) c.A *= Math.Min(1, p.T * 6);
            float s = Mathf.Lerp(p.Size, p.Size1, 1 - (1 - k) * (1 - k));
            swarm.Add(new Transform3D(Basis.Identity.Scaled(Vector3.One * s), p.At), c, p.Light ? 1 : 0, p.Soft, p.Turn + k * 0.1f, k);
        }
        swarm.End();
    }
}
