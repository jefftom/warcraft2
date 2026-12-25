// One thing alone and large, seen as the game's camera sees it:
//   -- scene=model what=human_townhall out=F:/a.png
// `what`: a building (human_keep, orc_farm, human_goldmine), or a unit, machine or ship by side and name
// (orc_footman, elf_catapult, human_battleship); several with commas make a sheet of pictures.
//   d=9 the distance (it fits by itself otherwise), yaw=0.8 seen from another side, pitch=20 lower down (degrees)
//   season=winter, owner=1 another team, hp=0.4 hurt, built=0.5 half done, walk=1 a unit that walks
//   does=build, fall, hurt or mend with at=0.2,0.5,1,2: pictures at so many seconds into that; w=, h= size of each
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Threading.Tasks;
using Godot;
using Kop.Rules;

namespace Kop;

public static class Easel
{
    static string Arg(string k, string or) => Main.Args.GetValueOrDefault(k, or);
    static float Num(string s) => float.Parse(s, CultureInfo.InvariantCulture);

    public static async Task Run(Main main)
    {
        var names = Arg("what", "human_townhall").Split(',');
        var steps = Arg("at", "0").Split(',').Select(Num).ToArray();
        var shots = new List<Image>();
        foreach (var name in names) shots.AddRange(await Stand(main, name, steps, names.Length * steps.Length == 1));
        int across = steps.Length > 1 ? steps.Length : Math.Min(names.Length, int.Parse(Arg("across", names.Length > 4 ? "4" : "3")));
        int w = shots[0].GetWidth(), h = shots[0].GetHeight(), down = (shots.Count + across - 1) / across;
        var sheet = Image.CreateEmpty(Math.Min(across, shots.Count) * (w + 4) - 4, down * (h + 4) - 4, false, Image.Format.Rgb8);
        for (int i = 0; i < shots.Count; i++) sheet.BlitRect(shots[i], new Rect2I(0, 0, w, h), new Vector2I(i % across * (w + 4), i / across * (h + 4)));
        sheet.SavePng(Arg("out", "user://model.png"));
        main.Leave();
    }

    static async Task<List<Image>> Stand(Main main, string what, float[] steps, bool alone)
    {
        int cut = what.IndexOf('_');
        string side = what[..cut], type = what[(cut + 1)..];
        int owner = int.Parse(Arg("owner", "0"));
        var sides = Enumerable.Range(0, Math.Max(2, owner + 1)).Select(i => new PlayerSetup { Faction = i == owner ? side : side == "orc" ? "human" : "orc", Controller = Controller.Idle }).ToArray();
        int tier = type is "keep" or "guntower" ? 2 : 1;
        type = type switch { "keep" => "townhall", "guntower" => "tower", _ => type };
        var defs = RuleData.Current.Factions[side];
        bool house = defs.Buildings.TryGetValue(type, out var def);
        bool sea = house ? def.Site != null || def.Flat || type is "shipyard" : defs.Units[type].Moves == Moves.Sea;
        var g = Game.Empty(5, sides, rng =>
        {
            var m = MapMaker.Meadow(rng, 48);
            m.Season = Arg("season", "summer");
            for (int y = 8; y < 40; y++) for (int x = 8; x < 40; x++) m.Set(x, y, sea && (type != "shipyard" || y > 24) ? T.Water : T.Grass);
            return m;
        });
        g.Elimination = false;
        Building b = null;
        int size = 1;
        if (house && def.Flat) g.AddPatch(23, 23);
        else if (house)
        {
            size = def.Size;
            b = g.AddBuilding(type, def.Neutral ? -1 : owner, 24 - size / 2, 24 - size / 2);
            if (tier == 2) b.Promote();
            b.Gold = 10000;
        }
        else
        {
            var u = g.AddUnit(type, owner, 24, 24);
            (u.DirX, u.DirY) = (0, 1);
        }
        g.Begin(sides);
        foreach (var f in g.Fogs) f.RevealAll();
        var v = main.Show(new Battle(g, true, null));
        v.ShowBars = false;
        v.Clock = 20;
        v.SetProcess(false);
        // The rules stand still; only the picture moves.
        void Step(float seconds)
        {
            for (int i = 0; i < seconds * 60; i++) v._Process(1 / 60.0);
        }
        string does = Arg("does", "");
        float built = Num(Arg("built", "1")), hp = Num(Arg("hp", "1"));
        if (b != null)
        {
            if (does == "build") built = 0.02f;
            if (built < 1) (b.Constructing, b.Progress) = (true, built);
            if (does != "hurt") b.Hp = b.MaxHp * (does == "mend" ? 0.2 : hp);
        }
        float middle = 24 + (b != null ? size % 2 / 2f : 0.5f);
        float tall = b != null ? v.Houses.Top(b) : 1.2f;
        v.Rig.CentreOn(middle, middle - tall * 0.35f);
        v.Rig.Distance = v.Rig.GoalDistance = Num(Arg("d", (b == null ? sea ? "7" : "3.6" : (3.2f + size * 2.1f + tall * 0.9f).ToString(CultureInfo.InvariantCulture))));
        v.Rig.Yaw = v.Rig.GoalYaw = Num(Arg("yaw", "0"));
        Step(1.6f);
        if (Main.Args.TryGetValue("pitch", out var pitch))
        {
            float a = Mathf.DegToRad(Num(pitch)), d = v.Rig.Distance;
            var look = new Vector3(middle, tall * 0.4f, middle);
            v.Rig.Camera.LookAtFromPosition(look + new Vector3(Mathf.Sin(v.Rig.Yaw) * Mathf.Cos(a), Mathf.Sin(a), Mathf.Cos(v.Rig.Yaw) * Mathf.Cos(a)) * d, look, Vector3.Up);
        }
        if (does == "fall" && b != null) g.Kill(b, 1 - owner);
        if (does == "hurt" && b != null) b.Hp = b.MaxHp * Math.Min(hp, 0.3f);
        if (does == "mend" && b != null) b.Hp = b.MaxHp;
        var shots = new List<Image>();
        float now = 0;
        int wide = int.Parse(Arg("w", alone ? "1600" : "560")), high = int.Parse(Arg("h", alone ? "900" : "470"));
        foreach (float t in steps)
        {
            for (; now < t; now += 1 / 60f)
            {
                if (does == "build" && b.Constructing) b.Progress = Math.Min(0.999, b.Progress + 1 / 60.0 / Num(Arg("takes", "20")));
                v._Process(1 / 60.0);
            }
            for (int k = 0; k < 3; k++) await main.ToSignal(RenderingServer.Singleton, RenderingServer.SignalName.FramePostDraw);
            var shot = main.GetViewport().GetTexture().GetImage();
            int h = shot.GetHeight(), w = Math.Min(shot.GetWidth(), h * wide / high);
            var part = shot.GetRegion(new Rect2I((shot.GetWidth() - w) / 2, 0, w, h));
            part.Resize(wide, high, Image.Interpolation.Lanczos);
            part.Convert(Image.Format.Rgb8);
            shots.Add(part);
        }
        GD.Print($"{what}: {RenderingServer.GetRenderingInfo(RenderingServer.RenderingInfo.TotalDrawCallsInFrame)} draw calls, {RenderingServer.GetRenderingInfo(RenderingServer.RenderingInfo.TotalPrimitivesInFrame)} triangles in the whole picture");
        v.QueueFree();
        await main.ToSignal(main.GetTree(), SceneTree.SignalName.ProcessFrame);
        return shots;
    }
}
