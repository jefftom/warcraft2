// Tests of the rules, without Godot:   dotnet run -c Release --project godot/tests
// The main one plays whole battles beside the original game and compares checksums.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Runtime.CompilerServices;
using System.Text.Json;
using System.Threading.Tasks;
using Kop.Rules;

namespace Kop.Tests;

static class Program
{
    static string Here([CallerFilePath] string path = "") => Path.GetDirectoryName(path);
    static int failed;
    static readonly SortedSet<string> seen = []; // what the battles have made use of

    static void Check(string name, bool ok, string more = "")
    {
        lock (Console.Out) Console.WriteLine($"{(ok ? "ok  " : "FAIL")} {name}{(more != "" ? $" ({more})" : "")}");
        if (!ok) failed++;
    }

    static readonly string[] Locked = ["knight", "catapult", "barrow", "foundry", "roost", "sanctum", "shipyard", "wall"];

    static PlayerSetup Human(int gold = 500, int wood = 250) => new() { Name = "You", Faction = "human", Controller = Controller.Human, Gold = gold, Wood = wood, Locked = Locked };
    static PlayerSetup Computer(string faction = "orc", string difficulty = "normal", int? gold = null, int? wood = null) =>
        new() { Faction = faction, Controller = Controller.Ai, Difficulty = difficulty, Gold = gold, Wood = wood, Locked = Locked };

    static void Run(Game g, double seconds)
    {
        for (int i = 0; i < seconds * 60 && g.Winner == null; i++)
        {
            g.Update();
            g.Events.Clear();
        }
    }

    static int Main(string[] args)
    {
        RuleData.Load(File.ReadAllText(Path.Combine(Here(), "../data/rules.json")));
        if (args.Contains("bench")) return Bench.Run();
        Golden(args.Contains("some") ? "some.json" : "golden.json");
        if (args.Contains("some")) return failed;
        Covered();
        Battle();
        Orders();
        Economy();
        Search();
        Console.WriteLine(failed == 0 ? "All tests passed." : $"{failed} failed.");
        return failed == 0 ? 0 : 1;
    }

    sealed class Timed { public int Tick { get; set; } }

    /// <summary>The same battles as the original, order for order, down to the last digit.</summary>
    static void Golden(string file)
    {
        using var doc = JsonDocument.Parse(File.ReadAllText(Path.Combine(Here(), file)));
        var options = new JsonSerializerOptions { PropertyNameCaseInsensitive = true };
        foreach (var kind in doc.RootElement.GetProperty("lands").EnumerateArray().GroupBy(l => l.GetProperty("kind").GetString()))
        {
            int right = kind.Count(l => LandSum(kind.Key, l.GetProperty("seed").GetUInt32(), l.GetProperty("size").GetInt32(), l.GetProperty("players").GetInt32()) == l.GetProperty("sum").GetUInt32());
            Check($"{kind.Key}: the same land as the original", right == kind.Count(), $"{right} of {kind.Count()}");
        }
        Parallel.ForEach(doc.RootElement.GetProperty("games").EnumerateArray().ToList(), game =>
        {
            uint seed = game.GetProperty("seed").GetUInt32();
            var setups = game.GetProperty("players").EnumerateArray().Select(p =>
            {
                string S(string k, string or) => p.TryGetProperty(k, out var v) ? v.GetString() : or;
                int? I(string k) => p.TryGetProperty(k, out var v) ? v.GetInt32() : null;
                return new PlayerSetup { Faction = S("faction", "human"), Controller = S("controller", "human") == "ai" ? Controller.Ai : Controller.Human, Difficulty = S("difficulty", "normal"), Gold = I("gold"), Wood = I("wood"), Oil = I("oil"), Team = I("team"), Might = I("might") ?? 100 };
            }).ToArray();
            var sums = game.GetProperty("sums").EnumerateArray().Select(x => x.GetUInt32()).ToArray();
            var orders = game.GetProperty("commands").EnumerateArray().Select(c => (c.GetProperty("tick").GetInt32(), c.Deserialize<Command>(options))).ToList();
            int ticks = game.GetProperty("ticks").GetInt32();
            var g = Game.Battle(seed, setups, game.GetProperty("size").GetInt32(), game.GetProperty("map").GetString(), null, game.GetProperty("heroes").GetBoolean());
            int next = 0, wrong = g.Checksum() == sums[0] ? -1 : 0;
            while (g.Tick < ticks && g.Winner == null && wrong < 0)
            {
                while (next < orders.Count && orders[next].Item1 == g.Tick) g.Issue(0, orders[next++].Item2);
                g.Update();
                lock (seen) foreach (var e in g.Events) if (e.Type is EventType.Effect or EventType.Sound or EventType.Adrift or EventType.Point) seen.Add(e.Type == EventType.Effect ? "*" + e.Name : e.Name ?? e.Type.ToString());
                if (g.Tick % 60 == 0) lock (seen) foreach (var u in g.Units) { seen.Add("u:" + u.Type); if (u.Order != null) seen.Add("o:" + u.Order.Type); if (u.Buff != null) seen.Add("b:" + u.Buff); }
                if (g.Tick % 60 == 0) lock (seen) foreach (var b in g.Buildings) seen.Add("h:" + b.Type + b.Tier);
                g.Events.Clear();
                if (g.Tick % 120 == 0 && g.Checksum() != sums[g.Tick / 120]) wrong = g.Tick;
            }
            Check($"{game.GetProperty("map").GetString()} {seed} is the same as the original", wrong < 0 && g.Tick == ticks, wrong < 0 ? $"{ticks / 3600.0:F1} minutes, {sums.Length} checksums, {orders.Count} orders" : $"parts ways by tick {wrong}");
        });
    }

    /// <summary>The comparison only means something for rules that were used in it.</summary>
    static void Covered()
    {
        var d = RuleData.Current;
        var want = d.Factions["human"].Units.Keys.Select(k => "u:" + k).Concat(d.Factions["human"].Buildings.Where(b => !b.Value.Special || b.Key is "goldmine" or "oilpatch").Select(b => b.Key).Select(k => "h:" + k + "1")).Concat(["h:townhall2", "h:tower2"])
            .Concat(Enum.GetNames<OrderType>().Skip(1).Select(k => "o:" + k)).Concat(d.Spells.Keys.Select(k => "*" + k))
            .Concat(new[] { "heal", "powder", "warcry", "lightning", "bloom", "volley", "splash", "blast" }.Select(k => "*" + k)).Append("Point");
        var missing = want.Where(k => !seen.Contains(k)).ToList();
        Check("the battles make use of everything", missing.Count == 0, missing.Count > 0 ? "not of " + string.Join(", ", missing) : $"{want.Count()} things");
    }

    static uint LandSum(string kind, uint seed, int size, int players)
    {
        var land = MapMaker.Make(kind, new Rng(seed), size, players);
        uint h = 2166136261;
        void Int(int v) => h = unchecked((h ^ (uint)v) * 16777619);
        foreach (var t in land.Map.Tiles) Int((int)t);
        foreach (var t in land.Map.Wood) Int(t);
        foreach (var t in land.Map.Variant) Int(t);
        foreach (var r in land.Starts.Concat(land.Mines).Concat(land.Patches))
        {
            Int(r.X);
            Int(r.Y);
            Int(r.W);
            Int(r.H);
        }
        return h;
    }

    static void Battle()
    {
        var g = Game.Battle(3, [Human(), Computer()]);
        Run(g, 1500);
        Check("an idle player loses to the computer", g.Winner == 1, $"after {g.Time / 60:F0} minutes");
        var again = Game.Battle(3, [Human(), Computer()]);
        Run(again, 1500);
        Check("the same seed gives the same battle", again.Checksum() == g.Checksum());
    }

    static void Orders()
    {
        var g = Game.Battle(11, [Human(5000, 5000), new PlayerSetup { Faction = "orc", Controller = Controller.Idle }]);
        var workers = g.Units.Where(u => u.Owner == 0).ToList();
        var theirs = g.Units.First(u => u.Owner == 1);
        int ox = theirs.Tx, oy = theirs.Ty;
        g.Issue(0, new Command { T = "move", Ids = [theirs.Id], X = 20, Y = 20 });
        Run(g, 3);
        Check("nobody moves the enemy's units", theirs.Tx == ox && theirs.Ty == oy);
        Check("nonsense is refused", !g.Issue(0, new Command { T = "fly" }) && !g.Issue(7, new Command { T = "stop" }) && !g.Issue(0, new Command { T = "smart", X = -5, Y = 9000 }) && !g.Issue(0, new Command { T = "build", Ids = [workers[0].Id], Type = "death star", X = 5, Y = 5 }));
        Check("a barracks needs open ground", !g.Issue(0, new Command { T = "build", Ids = [workers[0].Id], Type = "barracks", X = 0, Y = 0 }));
        Check("a tower needs a lumber mill", !g.Issue(0, new Command { T = "build", Ids = [workers[0].Id], Type = "tower", X = 14, Y = 14 }));
        var spot = Spot(g, "farm", workers[0]);
        int gold = g.Players[0].Gold;
        Check("a farm is begun", g.Issue(0, new Command { T = "build", Ids = [workers[0].Id], Type = "farm", X = spot.X, Y = spot.Y }) && g.Players[0].Gold == gold - 80);
        g.Issue(0, new Command { T = "stop", Ids = [workers[0].Id] });
        Check("called off, it is paid back", g.Players[0].Gold == gold);
        g.Issue(0, new Command { T = "build", Ids = [workers[0].Id], Type = "farm", X = spot.X, Y = spot.Y });
        Run(g, 40);
        Check("the farm stands and feeds four more", g.Buildings.Any(b => b.Type == "farm" && !b.Constructing) && g.Players[0].FoodCap == 9);
    }

    static Pt Spot(Game g, string type, Unit u)
    {
        for (int r = 3; r < 20; r++)
            for (int y = u.Ty - r; y <= u.Ty + r; y++)
                for (int x = u.Tx - r; x <= u.Tx + r; x++) if (g.RefuseBuild(u, type, x, y) == null && g.CanPlace(type, 0, x, y, u).Ok) return new Pt(x, y);
        throw new Exception("no room");
    }

    static void Economy()
    {
        var g = Game.Battle(11, [Human(), new PlayerSetup { Faction = "orc", Controller = Controller.Idle }]);
        var hall = g.Buildings.First(b => b.Owner == 0);
        var mine = g.NearestMine(hall.X, hall.Y, 40);
        var ids = g.Units.Where(u => u.Owner == 0).Select(u => u.Id).ToArray();
        g.Issue(0, new Command { T = "smart", Ids = ids[..2], X = mine.X, Y = mine.Y, Target = mine.Id });
        g.Issue(0, new Command { T = "wood", Ids = ids[2..], X = hall.X, Y = hall.Y });
        g.Issue(0, new Command { T = "train", Id = hall.Id, Type = "peasant" });
        Run(g, 60);
        Check("gold and lumber come in", g.Players[0].GoldMined >= 100 && g.Players[0].WoodHarvested >= 20, $"{g.Players[0].GoldMined} gold, {g.Players[0].WoodHarvested} lumber in a minute");
        Check("a peasant was trained", g.Units.Count(u => u.Owner == 0) == 4);
        Check("too little food is refused", g.RefuseTrain(hall, "peasant") == null || g.RefuseTrain(hall, "peasant").Cue is "needFood" or "needGold");
    }

    /// <summary>The quick search finds whom the plain one of the original would.</summary>
    static void Search()
    {
        var g = Stress.Field(300, 5);
        var rng = new Rng(9);
        int same = 0, tried = 0;
        for (int round = 0; round < 40; round++)
        {
            Run(g, 0.5);
            for (int i = 0; i < 25 && g.Units.Count > 0; i++)
            {
                var u = g.Units[rng.Int(0, g.Units.Count - 1)];
                Entity best = null;
                double score = double.PositiveInfinity;
                foreach (var o in g.Units)
                {
                    int d = Util.Dist(u.Rect, o.Rect);
                    if (o.Dead || o.Hidden || !g.IsHostile(u.Owner, o.Owner) || d > 7 || d + (o.IsMilitary ? 0 : 3) >= score) continue;
                    score = d + (o.IsMilitary ? 0 : 3);
                    best = o;
                }
                tried++;
                if (g.FindTarget(u, 7) == best) same++;
            }
        }
        Check("the quick search for a target finds the right one", same == tried, $"{tried} times");
    }
}
