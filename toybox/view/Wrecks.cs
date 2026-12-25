// Machines and ships that have burst: each brick of theirs flies its own way (shaders/wreck.gdshader).
using System;
using System.Collections.Generic;
using Godot;
using Kop.Rules;

namespace Kop;

public sealed partial class Wrecks : Node3D
{
    struct Wreck
    {
        public FigureModel Model;
        public Transform3D At;
        public Color Team;
        public float Row, Lift, Swims, T;
    }

    const float STAYS = 5.5f;
    readonly Battle battle;
    readonly Dictionary<FigureModel, (Swarm swarm, ShaderMaterial paint)> swarms = [];
    readonly List<Wreck> list = [];

    public Wrecks(Battle battle)
    {
        this.battle = battle;
        Name = "Wrecks";
    }

    /// <summary>Whether a whole machine of this kind can burst by itself.</summary>
    public static bool Can(FigureModel m) => m.Poses != null;

    public void Add(FigureModel m, Vector3 at, float yaw, Color team, float row, Moves moves)
    {
        float ground = battle.Land.Height(at.X, at.Z);
        bool wet = moves == Moves.Sea || (moves == Moves.Air && ground < Land.WATER);
        float bed = wet ? Land.WATER : ground;
        team.A = 1;
        list.Add(new Wreck { Model = m, At = new Transform3D(new Basis(Vector3.Up, yaw), new Vector3(at.X, bed, at.Z)), Team = team, Row = row, Lift = at.Y - bed, Swims = wet ? m.Afloat : -1 });
        if (list.Count > 40) list.RemoveAt(0);
    }

    /// <summary>Makes the last one older than it is, for pictures.</summary>
    public void Age(float t) => list[^1] = list[^1] with { T = t };

    public void Draw(float dt)
    {
        if (list.Count == 0 && swarms.Count == 0) return;
        foreach (var (s, _) in swarms.Values) s.Begin();
        bool moon = Extras.On("moonjump");
        float stays = moon ? STAYS * 2 : STAYS;
        for (int i = list.Count - 1; i >= 0; i--)
        {
            var w = list[i];
            w.T += dt;
            list[i] = w;
            if (w.T > stays * 1.3f + 0.5f)
            {
                list.RemoveAt(i);
                continue;
            }
            if (!battle.Rig.View.Holds(w.At.Origin.X, w.At.Origin.Y + 1, w.At.Origin.Z, 4)) continue;
            if (!swarms.TryGetValue(w.Model, out var k))
            {
                var paint = Look.Make("wreck");
                paint.SetShaderParameter("poses", w.Model.Poses);
                var box = new Aabb(new Vector3(-10, -2, -10), new Vector3(battle.Game.Map.W + 20, 12, battle.Game.Map.H + 20));
                swarms[w.Model] = k = (new Swarm(w.Model.Full, 4, box, paint), paint);
                AddChild(k.swarm.Node);
                k.swarm.Begin();
            }
            k.paint.SetShaderParameter("force", w.Model.Force);
            k.paint.SetShaderParameter("pull", moon ? 1.9f : 11f);
            k.paint.SetShaderParameter("stays", stays);
            k.swarm.Node.CastShadow = Settings.Shadows ? GeometryInstance3D.ShadowCastingSetting.On : GeometryInstance3D.ShadowCastingSetting.Off;
            k.swarm.Add(w.At, w.Team, w.Row, w.Lift, w.T, w.Swims);
        }
        foreach (var (s, _) in swarms.Values) s.End();
    }
}
