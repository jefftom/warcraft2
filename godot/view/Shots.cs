// Pictures and checks without anybody at the computer:
//   godot --path godot -- scene=battle seed=42 minutes=6 cam=20,20,25 out=/tmp/a.png
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Threading.Tasks;
using Godot;
using Kop.Rules;

namespace Kop;

public sealed class Shots(Main main)
{
    static string Arg(string k, string or) => Main.Args.GetValueOrDefault(k, or);
    static float Num(string s) => float.Parse(s, CultureInfo.InvariantCulture);

    async Task Frames(int n)
    {
        for (int i = 0; i < n; i++)
        {
            if (i < 2) Main.Mark($"frame {i}");
            await main.ToSignal(RenderingServer.Singleton, RenderingServer.SignalName.FramePostDraw);
        }
    }

    async Task Save(string file)
    {
        main.GetViewport().GetTexture().GetImage().SavePng(file);
        GD.Print($"saved {file}: {RenderingServer.GetRenderingInfo(RenderingServer.RenderingInfo.TotalDrawCallsInFrame)} draw calls, {RenderingServer.GetRenderingInfo(RenderingServer.RenderingInfo.TotalPrimitivesInFrame)} triangles");
    }

    /// <summary>`scene`: battle (the computer plays both), play (with the panel) or field (n soldiers).</summary>
    public async Task Run()
    {
        try
        {
            uint seed = uint.Parse(Arg("seed", "42"));
            bool play = Arg("scene", "") == "play";
            Game g;
            if (Arg("scene", "") == "field") g = Stress.Field(int.Parse(Arg("n", "200")), 7);
            else
            {
                bool over = Arg("handover", "") != "";
                var sides = Main.Sides(!play || over, "normal");
                if (Arg("rich", "") != "") foreach (var s in sides) (s.Gold, s.Wood) = (6000, 3000);
                g = Game.Battle(seed, sides);
            }
            var b = main.Show(new Battle(g, !play, null));
            Hud hud = null;
            if (play) b.AddChild(hud = new Hud(b));
            b.Skip((int)(Num(Arg("minutes", "0")) * 3600));
            if (play && Arg("handover", "") != "")
            {
                // The computer has built a town up to here; now it is somebody's.
                g.Players[0].Controller = Controller.Human;
                g.Ais.RemoveAll(a => a.Owner == 0);
            }
            b.Clock = 20;
            if (Main.Args.ContainsKey("bare")) b.ShowBars = false;
            if (Main.Args.ContainsKey("draft"))
            {
                main.GetViewport().Msaa3D = Viewport.Msaa.Disabled;
                RenderingServer.DirectionalShadowAtlasSetSize(2048, true);
            }
            Main.Mark("scene");
            var cams = Arg("cam", "").Split(';', StringSplitOptions.RemoveEmptyEntries);
            string file = Arg("out", "user://shot.png");
            if (Arg("hurt", "") != "")
            {
                // The town in trouble: some buildings burn, and one comes down.
                int k = 0;
                foreach (var x in g.Buildings.Where(x => x.Owner == 0).ToList()) x.Hp = x.MaxHp * new[] { 0.2, 0.4, 0.6 }[k++ % 3];
                g.Kill(g.Buildings.Last(x => x.Owner == 0 && x.Type is "blacksmith" or "barracks"), 1);
            }
            // A few frames of life, for smoke, swings and settled fog.
            await Frames(int.Parse(Arg("frames", "1")));
            if (Arg("pick", "") is { Length: > 0 } pick)
            {
                b.Controls.Pick(g.Units.Where(u => u.Owner == b.Me && !u.Hidden && (pick == "all" || u.Type == pick)).Select(u => u.Id), false);
                if (b.Controls.Selected.Count == 0) b.Controls.Pick(g.Buildings.Where(x => x.Owner == b.Me && x.Type == pick).Take(1).Select(x => x.Id), false);
                if (Arg("menu", "") != "") b.Controls.BuildMenu = true;
                await Frames(2);
            }
            if (cams.Length == 0) await Save(file);
            for (int i = 0; i < cams.Length; i++)
            {
                var c = cams[i].Split(',').Select(Num).ToArray();
                b.Rig.CentreOn(c[0], c[1]);
                b.Rig.Distance = b.Rig.GoalDistance = c[2];
                if (c.Length > 3) b.Rig.Yaw = b.Rig.GoalYaw = c[3];
                await Frames(int.Parse(Arg("settle", "1")));
                await Save(cams.Length == 1 ? file : file.Replace(".png", $"{i}.png"));
            }
        }
        catch (Exception e)
        {
            GD.PrintErr(e);
        }
        main.GetTree().Quit();
    }
}
