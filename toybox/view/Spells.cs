// More of what is in the air: spells, guns, water thrown up, and what trails behind ships,
// riders and fuses. The basics are in Puffs.cs.
using System;
using System.Collections.Generic;
using Godot;
using Kop.Rules;

namespace Kop;

public sealed partial class Puffs
{
    // Light that blooms: above 1 it glows.
    static readonly Color FIRE = new(2.4f, 1.0f, 0.22f), GOLDEN = new(2.2f, 1.6f, 0.45f), HEALING = new(0.7f, 2.2f, 0.7f), RAGE = new(2.4f, 0.35f, 0.15f), STORM = new(1.1f, 1.7f, 2.8f), MOON = new(1.2f, 1.1f, 2.4f), BOG = new(0.7f, 1.3f, 0.2f), BONE = new(1.1f, 1.8f, 1.4f);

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

    /// <summary>A handful of sparks in all directions.</summary>
    public void Burst(Vector3 at, Color c, int n, float speed, float size = 0.06f)
    {
        for (int i = 0; i < n; i++) Spark(at + new Vector3(S(), S(), S()) * 0.1f, c, speed, size);
    }

    /// <summary>A mote of light that rises, drifts and goes out.</summary>
    void Mote(Vector3 at, Color c, float rise, float size, float life)
    {
        Emit(new Puff { At = at, V = new Vector3(S() * 0.15f, rise * (0.7f + 0.6f * F()), S() * 0.15f), Life = life * (0.7f + 0.6f * F()), Size = size, Size1 = size * 0.2f, Turn = F(), Drag = 0.6f, C = c, C1 = new Color(c.R, c.G, c.B, 0), Light = true, Soft = 0.8f });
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

    /// <summary>What a spell, a shell or a hero's ability looks like. `at` is on the ground.</summary>
    public void Effect(in GameEvent e, Vector3 at)
    {
        float r = (float)e.Radius, life = (float)e.Life;
        string name = e.Name;
        var c = Glow(name);
        switch (name)
        {
            case "explosion":
                break; // the blast that comes with it is enough
            case "blast":
                {
                    bool keg = e.Text == "keg";
                    float k = keg ? 1.7f : 1;
                    for (int i = 0; i < 16 * k; i++) Fire(at + new Vector3(S(), F() * 0.6f, S()) * r * 0.5f, 0.55f * k);
                    for (int i = 0; i < 12 * k; i++) Spark(at + Vector3.Up * 0.25f, new Color(2.8f, 1.5f, 0.5f), 3.6f * k, 0.06f);
                    for (int i = 0; i < 12 * k; i++) Dust(at + new Vector3(S(), 0.2f, S()) * r * 0.6f, 0.6f * k, 1.6f);
                    for (int i = 0; i < 5 * k; i++) Smoke(at + new Vector3(S(), 0.4f, S()) * r * 0.4f, 0.5f * k, 0.7f, 1.1f);
                    battle.Marks.Wave(at, FIRE, r * 1.6f, 0.35f);
                    if (keg) battle.Rig.Shake(0.35f, at);
                    break;
                }
            case "splash":
                Splash(at, 1, 16);
                break;
            case "flood":
                Around(at, r * 1.2f, 90, p => Splash(p, 0.8f, 1));
                break;
            case "lightning":
                for (int k = 0; k < 3; k++) Bolt(at + new Vector3(S(), 0, S()) * r * 0.6f, 0.02f * k);
                Around(at, r, 24, p => Spark(p + Vector3.Up * 0.2f, STORM, 2.4f, 0.06f));
                battle.Marks.Wave(at, c, r * 2, 0.4f);
                battle.Rig.Shake(0.15f, at);
                break;
            case "lightfall":
                Around(at, r, 60, p => Emit(new Puff { At = p + new Vector3(0, 2.5f + 2 * F(), 0), V = new Vector3(0, -6 - 3 * F(), 0), Life = 0.5f + 0.2f * F(), Size = 0.10f, Size1 = 0.16f, Turn = F(), C = GOLDEN, C1 = FIRE, Light = true, Soft = 0.5f }));
                Around(at, r, 26, p => Fire(p + Vector3.Up * 0.1f, 0.4f));
                battle.Marks.Wave(at, c, r * 2, 0.6f);
                break;
            case "volley":
                Around(at, r, 46, p => Emit(new Puff { At = p + new Vector3(0, 2 + 3 * F(), 0), V = new Vector3(0, -9, 0), Life = 0.35f + 0.3f * F(), Size = 0.045f, Size1 = 0.045f, Turn = F(), C = new Color(0.9f, 1.3f, 0.6f), C1 = new Color(0.7f, 1, 0.4f), Light = true }));
                Around(at, r, 14, p => Dust(p, 0.25f, 0.4f));
                battle.Marks.Wave(at, new Color(0.7f, 1.4f, 0.4f), r * 2, 0.5f);
                break;
            case "powder":
                for (int i = 0; i < 22; i++) Fire(at + new Vector3(S(), F() * 0.6f, S()) * r * 0.45f, 0.6f);
                for (int i = 0; i < 12; i++) Smoke(at + new Vector3(S(), 0.3f, S()) * r * 0.5f, 0.6f, 0.6f, 1);
                Burst(at + Vector3.Up * 0.3f, FIRE, 24, 4);
                battle.Marks.Wave(at, FIRE, r * 2, 0.4f);
                battle.Rig.Shake(0.2f, at);
                break;
            case "mire":
                battle.Marks.Wave(at, c, r * 2, 0.8f);
                Around(at, r, 40, p => Emit(new Puff { At = p + Vector3.Up * 0.05f, V = new Vector3(S() * 0.05f, 0.05f + 0.1f * F(), S() * 0.05f), Life = life * (0.5f + 0.5f * F()), Size = 0.5f, Size1 = 0.75f, Turn = F(), C = new Color(0.10f, 0.13f, 0.03f, 0.5f), C1 = new Color(0.10f, 0.13f, 0.03f, 0), Soft = 1 }));
                break;
            case "hush":
                Around(at, r, 40, p => Emit(new Puff { At = p + Vector3.Up * 0.3f, V = new Vector3(S() * 0.3f, 0.12f, S() * 0.3f), Life = 1.6f + F(), Size = 0.4f, Size1 = 0.9f, Turn = F(), Drag = 0.8f, C = new Color(0.55f, 0.6f, 0.8f, 0.32f), C1 = new Color(0.6f, 0.65f, 0.85f, 0), Soft = 1 }));
                break;
            case "duck":
                for (int i = 0; i < 9; i++) Smoke(at + new Vector3(S() * 0.2f, 0.4f, S() * 0.2f), 0.3f, 0, 0.6f);
                break;
            default:
                // A ring of light runs outward, and motes rise where it has been.
                battle.Marks.Wave(at, c, Math.Max(1.4f, r * 2), 0.7f);
                Around(at, Math.Max(0.4f, r), r > 1 ? 44 : 14, p => Mote(p + Vector3.Up * 0.15f, c, 0.9f, 0.075f, 0.9f));
                break;
        }
    }

    /// <summary>A stroke of lightning out of the clouds.</summary>
    void Bolt(Vector3 at, float late)
    {
        var p = at + new Vector3(S(), 7, S() - 1);
        const int N = 26;
        for (int i = 0; i <= N; i++)
        {
            var q = p.Lerp(at, i / (float)N) + new Vector3(S(), 0, S()) * (i == N ? 0 : 0.16f);
            Emit(new Puff { At = q, T = -late, Life = 0.16f + 0.1f * F(), Size = 0.17f, Size1 = 0.05f, Turn = F(), C = STORM * 1.5f, C1 = new Color(STORM.R, STORM.G, STORM.B, 0), Light = true, Soft = 0.6f });
        }
        Burst(at + Vector3.Up * 0.2f, STORM, 10, 2.6f);
    }

    public void Splash(Vector3 at, float size, int n)
    {
        for (int i = 0; i < n; i++)
        {
            float a = F() * Mathf.Tau, v = (0.3f + F() * 0.7f) * size;
            Emit(new Puff { At = at + Vector3.Up * 0.05f, V = new Vector3(MathF.Cos(a) * v, (1 + F() * 1.8f) * size, MathF.Sin(a) * v), Life = 0.5f + 0.4f * F(), Size = 0.10f * size, Size1 = 0.26f * size, Turn = F(), Drag = 0.8f, Pull = 5, C = new Color(0.8f, 0.9f, 0.95f, 0.75f), C1 = new Color(0.8f, 0.92f, 0.96f, 0), Soft = 0.8f });
        }
    }

    /// <summary>A gun's smoke, blown out along `way`.</summary>
    public void Muzzle(Vector3 at, Vector3 way)
    {
        for (int i = 0; i < 6; i++)
            Emit(new Puff { At = at + way * 0.08f * i, V = way * (1.6f - 0.2f * i) + new Vector3(S(), 0.4f, S()) * 0.25f, Life = 0.9f + 0.6f * F(), Size = 0.10f, Size1 = 0.42f, Turn = F(), Drag = 2.6f, C = new Color(0.62f, 0.6f, 0.56f, 0.5f), C1 = new Color(0.7f, 0.69f, 0.66f, 0), Soft = 1 });
        for (int i = 0; i < 3; i++) Fire(at + way * 0.1f, 0.16f);
    }

    /// <summary>A machine or a ship that has had enough.</summary>
    public void Wreck(Vector3 at, bool sea = false)
    {
        for (int i = 0; i < 14; i++) Dust(at + new Vector3(S(), F(), S()) * 0.4f, 0.4f, 1);
        for (int i = 0; i < 9; i++) Fire(at + new Vector3(S(), F() + 0.2f, S()) * 0.3f, 0.35f);
        for (int i = 0; i < 4; i++) Smoke(at + Vector3.Up * 0.4f, 0.4f, 0.8f, 1);
        for (int i = 0; i < 16; i++)
            Emit(new Puff { At = at + Vector3.Up * 0.35f, V = new Vector3(S() * 2.2f, 1.6f + 2 * F(), S() * 2.2f), Life = 0.9f + 0.5f * F(), Size = 0.06f, Size1 = 0.05f, Turn = F(), Pull = 7, C = new Color(0.33f, 0.2f, 0.1f, 1), C1 = new Color(0.2f, 0.13f, 0.07f, 0.8f) });
        if (sea) Splash(at, 1.2f, 22);
    }

    /// <summary>What somebody leaves behind on their way, or has about them: wakes, dust, sparks and spells.</summary>
    public void Trail(Unit u, UnitLook st, FigureModel m, float dt, float clock)
    {
        if (dt <= 0) return;
        var at = new Vector3(st.X, st.Y, st.Z);
        var ahead = new Vector3(Mathf.Sin(st.Yaw), 0, Mathf.Cos(st.Yaw));
        bool Now(float perSecond) => F() < perSecond * dt;
        if (u.Moves == Moves.Sea && m.Size != null)
        {
            if (m.Depth > 0 && st.Rise < 0.5f)
            {
                if (Now(u.Moving ? 9 : 1.2f)) Emit(new Puff { At = new Vector3(st.X + S() * 0.2f, Land.WATER + 0.03f, st.Z + S() * 0.2f) - ahead * 0.3f, V = new Vector3(0, 0.03f, 0), Life = 0.9f, Size = 0.05f, Size1 = 0.15f, Turn = F(), C = new Color(0.8f, 0.93f, 1, 0.7f), C1 = new Color(0.85f, 0.95f, 1, 0), Soft = 0.6f });
                return;
            }
            // Foam along both sides, and a wake behind.
            var side = new Vector3(ahead.Z, 0, -ahead.X);
            if (Now(u.Moving ? 34 : 5))
            {
                float s = F() < 0.5f ? -1 : 1, along = S();
                var p = new Vector3(st.X, Land.WATER + 0.025f, st.Z) + ahead * along * m.Size[0] * 0.9f + side * s * m.Size[1] * (1.05f - 0.35f * Math.Abs(along));
                Emit(new Puff { At = p, V = side * s * (u.Moving ? 0.28f : 0.06f), Life = u.Moving ? 1.5f : 1.1f, Size = 0.09f, Size1 = u.Moving ? 0.34f : 0.18f, Turn = F(), Drag = 0.8f, C = new Color(0.8f, 0.9f, 0.93f, 0.4f), C1 = new Color(0.85f, 0.93f, 0.95f, 0), Soft = 1 });
            }
        }
        else if (m.Mount && u.Moving)
        {
            int beat = (int)(((float)u.WalkAnim / m.Stride + st.Seed) * 2);
            if (beat != st.Beat) for (int i = 0; i < 2; i++) Dust(at - ahead * 0.2f, 0.24f, 0.35f);
            st.Beat = beat;
        }
        if (u.IsBomb && Now(30)) Spark(at + new Vector3(0, 0.62f, 0) + ahead * 0.35f, new Color(2.8f, 1.7f, 0.5f), 0.7f, 0.035f);
        if (m.Lamp != null && Now(3)) Mote(at + new Vector3(0, m.Height, 0) + ahead * 0.2f, new Color(m.Lamp.Value.X, m.Lamp.Value.Y, m.Lamp.Value.Z) * 2, 0.25f, 0.05f, 0.9f);
        if (u.Buff is null or "duck") return;
        if (u.IsAsleep)
        {
            if (Now(1.6f)) Emit(new Puff { At = at + new Vector3(0.1f, m.Height + 0.1f, 0), V = new Vector3(0.14f, 0.3f, 0), Life = 1.5f, Size = 0.05f, Size1 = 0.16f, Turn = 0, C = new Color(0.8f, 0.85f, 1.3f, 0.9f), C1 = new Color(0.8f, 0.85f, 1.3f, 0), Soft = 0.4f });
        }
        else if (Now(7)) Mote(at + new Vector3(S() * 0.3f, 0.1f + 0.3f * F(), S() * 0.3f), Glow(u.Buff), 0.7f, 0.05f, 0.7f);
    }
}
