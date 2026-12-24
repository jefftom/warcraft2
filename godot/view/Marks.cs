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

    public void Note(Vector3 at, Color c, float size = 0.9f) => notes.Add((at, c, 0, size));

    static readonly Color Good = new(0.02f, 0.42f, 0.04f), Fair = new(0.62f, 0.34f, 0.01f), Poor = new(0.62f, 0.02f, 0.01f);

    void Ring(float x, float z, float size, Color c, float thick)
    {
        // Leans with the ground.
        float y = battle.Land.Height(x, z);
        float gx = (battle.Land.Height(x + 0.4f, z) - battle.Land.Height(x - 0.4f, z)) / 0.8f, gz = (battle.Land.Height(x, z + 0.4f) - battle.Land.Height(x, z - 0.4f)) / 0.8f;
        var basis = new Basis(new Vector3(size, gx * size, 0), new Vector3(0, 1, 0), new Vector3(0, gz * size, size));
        rings.Add(new Transform3D(basis, new Vector3(x, Math.Max(y, Land.WATER) + 0.035f, z)), c, 0, 0, thick, 0);
    }

    void Bar(Vector3 at, float wide, float share)
    {
        var c = share > 0.6f ? Good : share > 0.3f ? Fair : Poor;
        float px = battle.Rig.Distance / 25;
        bars.Add(new Transform3D(Basis.Identity.Scaled(new Vector3(wide, 1, 0.11f * Math.Max(0.8f, px))), at), c, 1, share, 0, 0);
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
            if (picked) Ring(st.X, st.Z, 1.0f, Side(u.Owner), 0.13f);
            else if (over) Ring(st.X, st.Z, 1.0f, Side(u.Owner) * new Color(1, 1, 1, 0.5f), 0.1f);
            if (picked || over || (u.Hp < u.MaxHp && battle.ShowBars)) Bar(new Vector3(st.X, st.Y + 1.16f, st.Z), 0.62f, (float)Math.Clamp(u.Hp / u.MaxHp, 0, 1));
        }
        foreach (var b in battle.Game.Buildings)
        {
            if (!battle.Knows(b)) continue;
            bool picked = pick.Contains(b.Id), over = battle.Controls.Hover == b.Id;
            float cx = b.X + b.Size / 2f, cz = b.Y + b.Size / 2f;
            if (picked) Ring(cx, cz, b.Size * 1.36f, Side(b.Owner), 0.05f);
            else if (over) Ring(cx, cz, b.Size * 1.36f, Side(b.Owner) * new Color(1, 1, 1, 0.5f), 0.04f);
            if (b.Owner >= 0 && (picked || over || (battle.ShowBars && b.Hp < b.MaxHp * 0.98))) Bar(new Vector3(cx, battle.Houses.Top(b) + 0.35f, cz), b.Size * 0.62f, (float)Math.Clamp(b.Hp / b.MaxHp, 0, 1));
            if (picked && b.HasRally && b.Owner == me) Ring(b.Rally.X + 0.5f, b.Rally.Y + 0.5f, 0.7f + 0.1f * Mathf.Sin(clock * 4), new Color(1, 0.85f, 0.3f), 0.2f);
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
            Ring(at.X, at.Z, size * (1.25f - 0.8f * k), c, 0.16f);
        }
        rings.End();
        bars.End();
    }
}
