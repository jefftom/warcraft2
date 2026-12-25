// How a machine moves, in one picture: every clip is a row of it from the clip's beginning to its end, the last row bursts.
//   shot.sh machines out.png scene=strip what=human_catapult clips=Idle,Walk,Attack,burst n=8 cam=12,2.4
// cam: distance and how far to the right; ms=600 shows only so much of each clip, from=200 later on.
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Threading.Tasks;
using Godot;
using Kop.Rules;

namespace Kop;

public static class Strip
{
    static string Arg(string k, string or) => Main.Args.GetValueOrDefault(k, or);
    static float Num(string s) => float.Parse(s, CultureInfo.InvariantCulture);

    public static async Task Show(Main main)
    {
        var what = Arg("what", "human_catapult").Split(',');
        int n = int.Parse(Arg("n", "8"));
        PlayerSetup[] sides = [new() { Faction = "human", Controller = Controller.Idle }, new() { Faction = "orc", Controller = Controller.Idle }];
        bool sea = Arg("sea", "") != "";
        var g = Game.Empty(5, sides, rng =>
        {
            var m = MapMaker.Meadow(rng, 64);
            for (int y = 8; y < 50; y++) for (int x = 6; x < 58; x++) m.Set(x, y, sea ? T.Water : T.Grass);
            return m;
        });
        g.Elimination = false;
        g.Begin(sides);
        foreach (var f in g.Fogs) f.RevealAll();
        var view = main.Show(new Battle(g, true, null));
        view.ShowBars = false;
        view.Clock = 20;
        float wide = Num(Arg("wide", "1.7")), z = 20, middle = 32;
        var wrecks = new Wrecks(view);
        view.AddChild(wrecks);
        int rows = 0;
        foreach (string w in what)
        {
            var m = FigureModel.Of(w.Split('_')[0], w.Split('_')[1]);
            var swarm = new Swarm(m.Full, 64, new Aabb(new Vector3(-10, -2, -10), new Vector3(90, 20, 90)));
            view.AddChild(swarm.Node);
            swarm.Begin();
            foreach (string clip in Arg("clips", string.Join(',', m.Clips.Keys)).Split(','))
            {
                if (clip != "burst" && !m.Clips.ContainsKey(clip)) continue;
                for (int i = 0; i < n; i++)
                {
                    float seconds = clip == "burst" ? 3 : m.Clips[clip].Seconds, from = Num(Arg("from", "0")) / 1000, most = Num(Arg("ms", "99999")) / 1000;
                    float t = from + Math.Min(most, seconds - from) * i / (n - (most < seconds ? 1 : clip == "Attack" ? 1 : 0));
                    float x = middle + (i - (n - 1) / 2f) * wide;
                    float y = sea ? Land.WATER : view.Land.Height(x, z);
                    if (Arg("sky", "") != "") y += Num(Arg("sky", ""));
                    var team = Look.TeamPaint(int.Parse(Arg("team", "0")));
                    float yaw = Num(Arg("yaw", "0.6"));
                    if (clip == "burst")
                    {
                        wrecks.Add(m, new Vector3(x, y, z), yaw, team, m.Row("Idle", 0), sea ? Moves.Sea : Moves.Land);
                        wrecks.Age(t);
                    }
                    else swarm.Add(new Transform3D(new Basis(Vector3.Up, yaw), new Vector3(x, y, z)), team, m.Row(clip, t / seconds), 0, 0, 0);
                }
                z += Num(Arg("deep", "2.4"));
                rows++;
            }
            swarm.End();
            GD.Print($"{w}: {m.Full.SurfaceGetArrayIndexLen(0) / 3} triangles, light {m.Light.SurfaceGetArrayIndexLen(0) / 3}");
        }
        wrecks.Draw(0.0001f);
        var cam = Arg("cam", "13").Split(',').Select(Num).ToArray();
        view.Rig.CentreOn(middle + (cam.Length > 1 ? cam[1] : 0), 20 + (rows - 1) * Num(Arg("deep", "2.4")) / 2 + (cam.Length > 2 ? cam[2] : 0));
        view.Rig.Distance = view.Rig.GoalDistance = cam[0];
        for (int i = 0; i < 3; i++) await main.ToSignal(RenderingServer.Singleton, RenderingServer.SignalName.FramePostDraw);
        wrecks.Draw(0.0001f);
        main.GetViewport().GetTexture().GetImage().SavePng(Arg("out", "user://strip.png"));
        main.Leave();
    }
}
