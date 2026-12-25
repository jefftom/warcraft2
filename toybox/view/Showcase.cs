// One effect over a plain meadow, as a strip of pictures in small steps of time:
//   -- scene=effect what=bricks at=0.1,0.3,0.6,1,2 d=8 out=F:/a.png
// `what` takes several names with commas (one row each): anything the rules name (duck, mend, lightfall ...),
// a shot with shot:arrow:elf (its kind and whose it is; blast:rock:orc for what it does where it lands), or one
// of the names in Play below. silly=comic,plungers turns on some of the switches in Extras.cs.
// `sea` in front puts it on the water: sea:bricks.
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Threading.Tasks;
using Godot;
using Kop.Rules;

namespace Kop;

public static class Showcase
{
    static string Arg(string k, string or) => Main.Args.GetValueOrDefault(k, or);
    static float Num(string s) => float.Parse(s, CultureInfo.InvariantCulture);

    public static async Task Run(Main main)
    {
        var steps = Arg("at", "0.08,0.2,0.4,0.7,1.2,2.2").Split(',').Select(Num).ToArray();
        var rows = new List<Image>();
        foreach (var name in Arg("what", "bricks").Split(',')) rows.Add(await Row(main, name, steps));
        var sheet = Image.CreateEmpty(rows.Max(r => r.GetWidth()), rows.Sum(r => r.GetHeight() + 4) - 4, false, Image.Format.Rgb8);
        int y = 0;
        foreach (var r in rows)
        {
            sheet.BlitRect(r, new Rect2I(0, 0, r.GetSize()), new Vector2I(0, y));
            y += r.GetHeight() + 4;
        }
        sheet.SavePng(Arg("out", "user://effect.png"));
        main.Leave();
    }

    static async Task<Image> Row(Main main, string what, float[] steps)
    {
        bool sea = what.StartsWith("sea:");
        if (sea) what = what[4..];
        foreach (var id in Arg("silly", "").Split(',', StringSplitOptions.RemoveEmptyEntries)) Extras.Turn(id, true);
        var words = what.Split(':');
        string side = words.Length > 2 ? words[2] : Arg("sides", "human").Split(',')[0];
        PlayerSetup[] sides = [new() { Faction = side, Controller = Controller.Idle }, new() { Faction = Arg("sides", "human,orc").Split(',')[^1], Controller = Controller.Idle }];
        var g = Game.Empty(5, sides, rng =>
        {
            var m = MapMaker.Meadow(rng, 48);
            m.Season = Arg("season", "summer");
            for (int y = 8; y < 40; y++) for (int x = 8; x < 40; x++) m.Set(x, y, sea ? T.Water : T.Grass);
            return m;
        });
        g.Elimination = false;
        g.Begin(sides);
        foreach (var f in g.Fogs) f.RevealAll();
        var b = main.Show(new Battle(g, true, null));
        b.ShowBars = Main.Args.ContainsKey("bars");
        b.Clock = 20;
        b.SetProcess(false);
        b.Rig.CentreOn(24, 24);
        b.Rig.Distance = b.Rig.GoalDistance = Num(Arg("d", "9"));
        var at = new Vector3(24, Math.Max(b.Land.Height(24, 24), Land.WATER), 24);
        var each = Prepare(b, g, what, at);
        for (int i = 0; i < 20; i++) b._Process(1 / 60.0);
        each ??= _ => { };
        Play(b, g, what, at);
        int frame = 0, wide = int.Parse(Arg("w", "430")), high = int.Parse(Arg("h", "360"));
        var row = Image.CreateEmpty((wide + 4) * steps.Length - 4, high, false, Image.Format.Rgb8);
        for (int i = 0; i < steps.Length; i++)
        {
            for (; frame < steps[i] * 60; frame++)
            {
                each(frame / 60f);
                b._Process(1 / 60.0);
            }
            for (int k = 0; k < (i == 0 ? 3 : 1); k++) await main.ToSignal(RenderingServer.Singleton, RenderingServer.SignalName.FramePostDraw);
            var shot = main.GetViewport().GetTexture().GetImage();
            // The middle of the picture, as high as it is.
            int h = shot.GetHeight(), w = Math.Min(shot.GetWidth(), h * wide / high);
            var part = shot.GetRegion(new Rect2I((shot.GetWidth() - w) / 2, 0, w, h));
            part.Resize(wide, high, Image.Interpolation.Lanczos);
            part.Convert(Image.Format.Rgb8);
            row.BlitRect(part, new Rect2I(0, 0, wide, high), new Vector2I(i * (wide + 4), 0));
        }
        b.QueueFree();
        await main.ToSignal(main.GetTree(), SceneTree.SignalName.ProcessFrame);
        return row;
    }

    /// <summary>Whoever has to be there beforehand. Returns what happens on every frame.</summary>
    static Action<float> Prepare(Battle b, Game g, string what, Vector3 at)
    {
        if (what.StartsWith("shot:"))
        {
            // Somebody to be shot at, and a shot that comes flying from the left.
            Unit goal = at.Y > Land.WATER + 0.05f ? g.AddUnit("footman", 1, 25, 24) : null;
            return t =>
            {
                if (t > 0 || g.Projectiles.Count > 0) return;
                string kind = what.Split(':')[1];
                double x = 21 * Util.TILE, y = 24.5 * Util.TILE, tx = 25.5 * Util.TILE;
                g.Projectiles.Add(new Projectile { Id = 9001, Kind = kind, X = x, Y = y, Sx = x, Sy = y, Tx = tx, Ty = y, Speed = RuleData.Current.Projectiles[kind].Speed, Target = goal?.Id ?? 0, Owner = 0, Damage = 1, Pierce = 1 });
            };
        }
        // Two bystanders, to see how large everything is.
        if (at.Y > Land.WATER + 0.05f && !Main.Args.ContainsKey("alone"))
        {
            (g.AddUnit("footman", 0, 22, 24).DirY, g.AddUnit("peasant", 0, 25, 24).DirY) = (1, 1);
        }
        if (what is "fire" or "smoke") return t =>
        {
            var spot = at + new Vector3(0, 0.3f, 0);
            if (what == "fire" && (int)(t * 60) % 3 == 0) b.Puffs.Fire(spot, 0.7f);
            if ((int)(t * 60) % 9 == 0) b.Puffs.Smoke(spot + Vector3.Up * 0.5f, 0.8f, 0.7f);
        };
        return null;
    }

    static void Play(Battle b, Game g, string what, Vector3 at)
    {
        Color[] knight = [new("#a3a2a4"), new("#646765"), Look.Team(0), Look.Team(0), new("#e9e5da")], house = [new("#a3a2a4"), new("#a3a2a4"), new("#646765"), new("#e9e5da"), Look.Team(0), Look.Team(0), new("#7c3f24")];
        double px = 24 * Util.TILE;
        var words = what.Split(':');
        if (words[0] == "shot") return;
        switch (words[0])
        {
            case "blast":
                b.Puffs.Effect(new GameEvent { Type = EventType.Effect, Name = "blast", Text = words.Length > 1 ? words[1] : "shell", X = px, Y = px, Radius = 1.3, Life = 1.2, Owner = 0 }, at);
                break;
            case "party": b.Puffs.Party(at, 3, 2); break;
            case "fire" or "smoke":
                break;
            case "bricks": b.Rubble.Burst(at, 0.6f, 0.9f, 16, knight); break;
            case "house": b.Rubble.Burst(at, 3, 2, 170, house, 2); break;
            case "studs": b.Rubble.Studs(at + Vector3.Up * 0.4f, 12); break;
            case "home": b.Rubble.Studs(at + Vector3.Up * 0.4f, 12, true); break;
            case "confetti": b.Rubble.Confetti(at + Vector3.Up * 0.5f, 90); break;
            case "bits":
                // Everything that can be thrown, standing in rows.
                var all = Enum.GetValues<Bit>();
                for (int i = 0; i < all.Length; i++) b.Rubble.Throw(all[i], Way.Rise, at + new Vector3((i % 7 - 3) * 0.5f, 0.3f, (i / 7 - 2) * 0.62f), Vector3.Zero, Rubble.Party[i % 7], 1.6f, 30, 0, 0, 0.5f);
                break;
            case "hit": b.Puffs.Hit(at + Vector3.Up * 0.62f, false); break;
            case "bighit": b.Puffs.Hit(at + Vector3.Up * 0.9f, true); break;
            case "finished": b.Puffs.Finished(at, 3); break;
            case "collapse": b.Puffs.Collapse(at, 3); break;
            case "wreck": b.Puffs.Wreck(at); break;
            default:
                double tile = Util.TILE;
                double r = what switch { "splash" => 1.3, "flood" => 5, "lightning" or "heal" or "warcry" or "bloom" or "hush" or "lullaby" or "volley" or "powder" => 2.5, "lightfall" or "mire" => 2.5, _ => 0.6 };
                b.Puffs.Effect(new GameEvent { Type = EventType.Effect, Name = what, X = px, Y = px, Radius = r, Life = what == "mire" ? 8 : 1.2, Owner = 0 }, at);
                break;
        }
    }
}
