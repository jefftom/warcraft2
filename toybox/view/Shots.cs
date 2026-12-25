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

    /// <summary>Everything one side has, in rows on a meadow with a pond: `scene=parade sides=elf season=winter`.</summary>
    async Task Parade()
    {
        string side = Arg("sides", "human").Split(',')[0];
        PlayerSetup[] sides = [new() { Faction = side, Controller = Controller.Idle }, new() { Faction = side == "orc" ? "human" : "orc", Controller = Controller.Idle }];
        var g = Game.Empty(5, sides, rng =>
        {
            var m = MapMaker.Meadow(rng, 64);
            m.Season = Arg("season", "summer");
            for (int y = 22; y < 42; y++) for (int x = 44; x < 60; x++) m.Set(x, y, T.Water);
            return m;
        });
        g.Elimination = false;
        int bx = 8, by = 8;
        var defs = RuleData.Current.Factions[side];
        foreach (var (type, d) in defs.Buildings)
        {
            if (d.Site != null || d.Flat) continue;
            for (int tier = 1; tier <= (d.Keep != null ? 2 : 1); tier++)
            {
                if (bx + d.Size > 42) (bx, by) = (8, by + 6);
                for (int y = by - 1; y <= by + d.Size; y++) for (int x = bx - 1; x <= bx + d.Size; x++) g.Map.Set(x, y, T.Grass);
                var b = g.AddBuilding(type, d.Neutral ? -1 : 0, bx, by);
                if (tier == 2) b.Promote();
                bx += d.Size + 2;
            }
        }
        g.AddBuilding("shipyard", 0, 42, 30);
        g.AddBuilding("oilplatform", 0, 48, 24);
        g.AddPatch(54, 24);
        int ux = 9, sx = 47, sy = 31;
        foreach (var (type, d) in defs.Units)
        {
            if (d.Moves == Moves.Sea)
            {
                g.AddUnit(type, 0, sx, sy);
                (sx, sy) = sx > 54 ? (47, sy + 4) : (sx + 4, sy);
                continue;
            }
            for (int y = 27; y < 34; y++) for (int x = ux - 1; x <= ux + 1; x++) if (x < 41) g.Map.Set(x, y, T.Grass);
            g.AddUnit(type, 0, ux > 40 ? ux - 32 : ux, ux > 40 ? 32 : 28);
            ux += 3;
        }
        g.AddUnit("footman", 0, 24, 32).Buff = "duck";
        foreach (var u in g.Units) (u.DirX, u.DirY, u.BuffTime) = (0, 1, 99);
        g.Begin(sides);
        foreach (var f in g.Fogs) f.RevealAll();
        var view = main.Show(new Battle(g, true, null));
        view.ShowBars = false;
        view.Clock = 20;
        await Frames(2);
        await Tour(view);
    }

    async Task Tour(Battle b)
    {
        string file = Arg("out", "user://shot.png");
        var cams = Arg("cam", "").Split(';', StringSplitOptions.RemoveEmptyEntries);
        for (int i = 0; i < cams.Length; i++)
        {
            var c = cams[i].Split(',').Select(Num).ToArray();
            b.Rig.CentreOn(c[0], c[1]);
            b.Rig.Distance = b.Rig.GoalDistance = c[2];
            if (c.Length > 3) b.Rig.Yaw = b.Rig.GoalYaw = c[3];
            await Frames(int.Parse(Arg("settle", "1")));
            await Save(cams.Length == 1 ? file : file.Replace(".png", $"{i}.png"));
        }
        main.Leave();
    }

    /// <summary>`scene`: battle (the computer plays both), play (with the panel) or field (n soldiers).</summary>
    public async Task Run()
    {
        try
        {
            uint seed = uint.Parse(Arg("seed", "42"));
            if (Arg("scene", "") == "strip")
            {
                await Strip.Show(main);
                return;
            }
            if (Arg("scene", "") == "parade")
            {
                await Parade();
                return;
            }
            if (Arg("scene", "") == "model")
            {
                await Easel.Run(main);
                return;
            }
            if (Arg("scene", "") == "figure")
            {
                await Catwalk.Run(main);
                return;
            }
            if (Arg("scene", "") == "effect")
            {
                await Showcase.Run(main);
                return;
            }
            bool play = Arg("scene", "") == "play";
            Game g;
            if (Arg("scene", "") == "field") g = Stress.Field(int.Parse(Arg("n", "200")), 7);
            else
            {
                bool over = Arg("handover", "") != "";
                var sides = Main.Sides(!play || over, "normal");
                if (Arg("rich", "") != "") foreach (var s in sides) (s.Gold, s.Wood, s.Oil) = (9000, 6000, 3000);
                g = Main.Fresh(seed, sides);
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
        main.Leave();
    }
}
