// Rings under whoever is picked, bars over the hurt, and marks where an order goes.
using System;
using System.Collections.Generic;
using Godot;
using Kop.Rules;

namespace Kop;

public sealed partial class Marks : Node3D
{
    readonly Battle battle;
    readonly Swarm rings, bars;
    readonly List<(Vector3 at, Color c, float t, float size)> notes = [];

    public Marks(Battle battle, int w, int h)
    {
        this.battle = battle;
        Name = "Marks";
        var box = new Aabb(new Vector3(-10, -2, -10), new Vector3(w + 20, 14, h + 20));
        var ring = Look.Make("mark");
        ring.RenderPriority = 2;
        // Rings lie on the ground, so what stands there hides them.
        var ringShader = new Shader { Code = ring.Shader.Code.Replace(", depth_test_disabled", "") };
        rings = new Swarm(new PlaneMesh { Size = Vector2.One }, 64, box, new ShaderMaterial { Shader = ringShader, RenderPriority = 2 });
        var bar = Look.Make("mark");
        bar.RenderPriority = 110;
        bars = new Swarm(new PlaneMesh { Size = Vector2.One }, 64, box, bar);
        foreach (var s in new[] { rings, bars })
        {
            s.Node.CastShadow = GeometryInstance3D.ShadowCastingSetting.Off;
            AddChild(s.Node);
        }
    }

    /// <summary>A ring of light that runs outward and fades.</summary>
    public void Wave(Vector3 at, Color c, float size, float life) => waves.Add((at, c, 0, size, life));

    readonly List<(Vector3 at, Color c, float t, float size, float life)> waves = [];

    static Color? Spell(string buff) => buff switch
    {
        "guard" => new Color(1.0f, 0.8f, 0.3f, 0.7f),
        "warcry" => new Color(1.0f, 0.25f, 0.12f, 0.7f),
        "bloom" => new Color(0.4f, 1.0f, 0.4f, 0.7f),
        "mire" => new Color(0.45f, 0.5f, 0.1f, 0.8f),
        "sleep" or "hush" => new Color(0.55f, 0.55f, 1.0f, 0.6f),
        _ => null,
    };

    /// <summary>Shows for one frame how far something would reach.</summary>
    public void Show(Vector3 at, float size) => reach = (at, size);

    (Vector3 at, float size)? reach;

    public void Note(Vector3 at, Color c, float size = 0.9f) => notes.Add((at, c, 0, size));

    static readonly Color Good = new(0.02f, 0.42f, 0.04f), Fair = new(0.62f, 0.34f, 0.01f), Poor = new(0.62f, 0.02f, 0.01f);

    void Ring(float x, float z, float size, Color c, float thick, int kind = 0, float share = 0, int pieces = 0)
    {
        // Leans with the ground.
        float y = battle.Land.Height(x, z);
        float gx = (battle.Land.Height(x + 0.4f, z) - battle.Land.Height(x - 0.4f, z)) / 0.8f, gz = (battle.Land.Height(x, z + 0.4f) - battle.Land.Height(x, z - 0.4f)) / 0.8f;
        var basis = new Basis(new Vector3(size, gx * size, 0), new Vector3(0, 1, 0), new Vector3(0, gz * size, size));
        rings.Add(new Transform3D(basis, new Vector3(x, Math.Max(y, Land.WATER) + 0.035f, z)), c, kind, share, thick, pieces);
    }

    void Bar(Vector3 at, float wide, float share)
    {
        var c = share > 0.6f ? Good : share > 0.3f ? Fair : Poor;
        float px = battle.Rig.Distance / 25;
        bars.Add(new Transform3D(Basis.Identity.Scaled(new Vector3(wide, 1, 0.125f * Math.Max(0.8f, px))), at), c, 1, share, 0, (int)Math.Clamp(wide * 8, 5, 24));
    }

    public void Draw(float dt, float clock)
    {
        rings.Begin();
        bars.Begin();
        var pick = battle.Controls.Selected;
        int me = battle.Game.LocalPlayer;
        Color Side(int owner) => owner == me ? new Color(0.25f, 1.0f, 0.35f) : owner < 0 ? new Color(1, 0.85f, 0.3f) : new Color(1, 0.22f, 0.15f);
        foreach (var u in battle.Game.Units)
        {
            if (!battle.Crowd.Looks.TryGetValue(u.Id, out var st) || !st.Seen) continue;
            bool picked = pick.Contains(u.Id), over = battle.Controls.Hover == u.Id;
            float wide = FigureModel.Of(u.Faction, u.Type) is { Size: { } hull } ? hull[0] * 1.9f : FigureModel.Of(u.Faction, u.Type) is { Mount: true } or { Engine: true } ? 1.25f : 1;
            if (Spell(u.Buff) is Color spell) Ring(st.X, st.Z, wide * (0.86f + 0.04f * Mathf.Sin(clock * 5 + u.Id)), spell, 0.09f);
            if (picked) Ring(st.X, st.Z, wide, Side(u.Owner), 0.13f);
            else if (over) Ring(st.X, st.Z, wide, Side(u.Owner) * new Color(1, 1, 1, 0.5f), 0.1f);
            if (picked || over || (u.Hp < u.MaxHp && battle.ShowBars)) Bar(new Vector3(st.X, st.Y + 0.21f + FigureModel.Of(u.Faction, u.Type).Height, st.Z), 0.62f, (float)Math.Clamp(u.Hp / u.MaxHp, 0, 1));
        }
        foreach (var b in battle.Game.Buildings)
        {
            if (!battle.Knows(b)) continue;
            bool picked = pick.Contains(b.Id), over = battle.Controls.Hover == b.Id;
            float cx = b.X + b.Size / 2f, cz = b.Y + b.Size / 2f;
            if (picked) Ring(cx, cz, b.Size * 1.36f, Side(b.Owner), 0.05f);
            else if (over) Ring(cx, cz, b.Size * 1.36f, Side(b.Owner) * new Color(1, 1, 1, 0.5f), 0.04f);
            if (b.Owner >= 0 && (picked || over || (battle.ShowBars && b.Hp < b.MaxHp * 0.98))) Bar(new Vector3(cx, battle.Houses.Top(b) + 0.35f, cz), b.Size * 0.62f, (float)Math.Clamp(b.Hp / b.MaxHp, 0, 1));
            if (picked && b.HasRally && b.Owner == me)
            {
                float fx = b.Rally.X + 0.5f, fz = b.Rally.Y + 0.5f;
                Ring(fx, fz, 0.62f + 0.05f * Mathf.Sin(clock * 4), new Color(1, 0.72f, 0.1f), 0.2f);
                battle.Puffs.Flag(new Vector3(fx, Math.Max(battle.Land.Height(fx, fz), Land.WATER), fz), Look.Team(b.Owner), clock);
            }
        }
        for (int i = notes.Count - 1; i >= 0; i--)
        {
            var (at, c, t, size) = notes[i];
            t += dt;
            if (t > 0.55f)
            {
                notes.RemoveAt(i);
                continue;
            }
            notes[i] = (at, c, t, size);
            float k = t / 0.55f;
            c.A = 1 - k * k;
            Ring(at.X, at.Z, size * 1.7f, c, 0, 2, 0.52f * (1 - k) * (1 - k) + 0.04f);
        }
        if (reach is var (spot, wide2)) Ring(spot.X, spot.Z, wide2, new Color(1, 0.85f, 0.4f, 0.9f), 0.05f);
        reach = null;
        for (int i = waves.Count - 1; i >= 0; i--)
        {
            var (at, c, t, size, life) = waves[i];
            t += dt;
            waves[i] = (at, c, t, size, life);
            if (t > life)
            {
                waves.RemoveAt(i);
                continue;
            }
            float k = t / life;
            // Its color as strong as it can be: colors above 1 would all come out white.
            float most = Math.Max(c.R, Math.Max(c.G, c.B));
            c = new Color(MathF.Pow(c.R / most, 1.7f), MathF.Pow(c.G / most, 1.7f), MathF.Pow(c.B / most, 1.7f), (1 - k) * 0.9f);
            float wide = size * (0.25f + 0.75f * MathF.Sqrt(k));
            Ring(at.X, at.Z, wide, c, Math.Min(0.22f, 0.30f / wide) * (1 - 0.6f * k) + 0.01f, 3, 0, (int)Math.Clamp(size * Mathf.Pi / 0.5f, 8, 60));
        }
        rings.End();
        bars.End();
    }
}
