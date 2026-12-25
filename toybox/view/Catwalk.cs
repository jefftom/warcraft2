// All clips of one of the toy people, as a sheet of pictures: a row for each clip, its moments from left to right.
//   -- scene=figure who=human_footman out=F:/a.png
// clips=Idle,Walk,Attack,Fall (Fall: how they come apart), n=8 pictures a row, turn=35 degrees to the side,
// d=2.6 how far away, team=0, light=1 the light mesh, wear=partyhats,bigheads,moustaches, w=230 h=250 for one picture.
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Threading.Tasks;
using Godot;
using Kop.Rules;

namespace Kop;

public static class Catwalk
{
    static string Arg(string k, string or) => Main.Args.GetValueOrDefault(k, or);
    static float Num(string s) => float.Parse(s, CultureInfo.InvariantCulture);

    public static async Task Run(Main main)
    {
        string who = Arg("who", "human_footman");
        var model = FigureModel.OfFile(who);
        if (model is not { Toy: true })
        {
            GD.PrintErr($"FAIL: {who} has no data/figures/{who}.json");
            main.Leave();
            return;
        }
        PlayerSetup[] sides = [new() { Faction = "human", Controller = Controller.Idle }, new() { Faction = "orc", Controller = Controller.Idle }];
        var g = Game.Empty(5, sides, rng =>
        {
            var m = MapMaker.Meadow(rng, 48);
            m.Season = Arg("season", "summer");
            for (int y = 8; y < 40; y++) for (int x = 8; x < 40; x++) m.Set(x, y, T.Grass);
            return m;
        });
        g.Elimination = false;
        g.Begin(sides);
        foreach (var f in g.Fogs) f.RevealAll();
        var b = main.Show(new Battle(g, true, null));
        b.ShowBars = false;
        b.Clock = 20;
        b.SetProcess(false);
        b.Rig.CentreOn(24, 24);
        b._Process(1 / 60.0);
        var at = new Vector3(24, b.Land.Height(24, 24), 24);
        var swarm = new Swarm(Arg("light", "") != "" ? model.Light : model.Full, 4, new Aabb(new Vector3(-10, -2, -10), new Vector3(70, 9, 70)));
        b.AddChild(swarm.Node);
        var wear = Arg("wear", "").Split(',', StringSplitOptions.RemoveEmptyEntries);
        model.Dress(wear.Contains("bigheads"), wear.Contains("partyhats"), wear.Contains("moustaches"), false, wear.Contains("moonjump"));
        // A camera of its own, close by and a little from above.
        float tall = model.Height, d = Num(Arg("d", (tall * 2.6f).ToString(CultureInfo.InvariantCulture)));
        var cam = new Camera3D { Fov = 32 };
        b.AddChild(cam);
        cam.LookAtFromPosition(at + new Vector3(0, tall * 0.5f + d * 0.42f, d), at + Vector3.Up * tall * 0.52f);
        cam.MakeCurrent();
        int n = int.Parse(Arg("n", "8")), wide = int.Parse(Arg("w", "230")), high = int.Parse(Arg("h", "250"));
        var clips = Arg("clips", "").Split(',', StringSplitOptions.RemoveEmptyEntries).ToList();
        if (clips.Count == 0) clips = [.. model.Clips.Keys, "Fall"];
        var sheet = Image.CreateEmpty((wide + 3) * n - 3, (high + 3) * clips.Count - 3, false, Image.Format.Rgb8);
        var turn = new Basis(Vector3.Up, Mathf.DegToRad(Num(Arg("turn", "35"))));
        var team = Look.TeamPaint(int.Parse(Arg("team", "0")));
        float[] falls = [0.03f, 0.12f, 0.25f, 0.4f, 0.6f, 0.9f, 1.6f, 7.5f];
        for (int r = 0; r < clips.Count; r++)
        {
            bool fall = clips[r] == "Fall";
            if (!fall && !model.Clips.ContainsKey(clips[r])) continue;
            for (int i = 0; i < n; i++)
            {
                swarm.Begin();
                // Loops leave out their end, which is their beginning.
                bool loops = clips[r] is not ("Attack" or "Cast");
                float moment = loops ? i / (float)n : i / (n - 1f);
                float tool = model.Works ? clips[r] switch { "Haul" => 2, "Load" => 3, _ => i < n / 2 ? 0 : 1 } : 8;
                if (fall) swarm.Add(new Transform3D(turn, at), team, model.Between("Idle", 0), int.Parse(Arg("seed", "3")), -falls[i * falls.Length / n], tool + 0.3f);
                else swarm.Add(new Transform3D(turn, at), team, model.Between(clips[r], moment), 0, 0, tool + 0.3f);
                swarm.End();
                for (int k = 0; k < (r + i == 0 ? 12 : 1); k++) await main.ToSignal(RenderingServer.Singleton, RenderingServer.SignalName.FramePostDraw);
                var shot = main.GetViewport().GetTexture().GetImage();
                int h = shot.GetHeight(), w = Math.Min(shot.GetWidth(), h * wide / high);
                var part = shot.GetRegion(new Rect2I((shot.GetWidth() - w) / 2, 0, w, h));
                part.Resize(wide, high, Image.Interpolation.Lanczos);
                part.Convert(Image.Format.Rgb8);
                sheet.BlitRect(part, new Rect2I(0, 0, wide, high), new Vector2I(i * (wide + 3), r * (high + 3)));
            }
        }
        sheet.SavePng(Arg("out", "user://figure.png"));
        GD.Print($"{who}: {string.Join(", ", clips)}");
        main.Leave();
    }
}
