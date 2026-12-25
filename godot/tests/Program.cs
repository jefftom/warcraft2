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
        if (args.Length > 1 && args[0] == "crossplay") return Crossplay.Run(args[1]);
        if (Net.Protocol.Load(File.ReadAllText(Path.Combine(Here(), "../data/net.json"))) is { } odd) throw new Exception("data/net.json: " + odd);
        if (args.Length > 0 && args[0] is "relay" or "seat") return args[0] == "relay" ? Table.Relay(args) : Table.Seat(args);
        if (args.Length > 0 && args[0] == "fuzz")
        {
            Spoilt(args.Length > 1 ? int.Parse(args[1]) : 3000, args.Length > 2 ? int.Parse(args[2]) : 1);
            return failed;
        }
        if (!args.Contains("maps") && !args.Contains("saves")) Golden(args.Contains("some") ? "some.json" : "golden.json");
        if (args.Contains("some")) return failed;
        if (args.Contains("saves"))
        {
            Saves();
            return failed;
        }
        if (args.Contains("maps"))
        {
            Maps(File.Exists(Path.Combine(Here(), "some_maps.json")) && args.Contains("few") ? "some_maps.json" : "golden_maps.json");
            return failed;
        }
        Maps("golden_maps.json");
        Saves();
        Covered();
        Battle();
        Orders();
        Economy();
        Search();
        Addresses();
        Spoilt(400, 1);
        Console.WriteLine(failed == 0 ? "All tests passed." : $"{failed} failed.");
        return failed == 0 ? 0 : 1;
    }

    static void Spoilt(int times, int seed)
    {
        void Tell(string name, List<string> bad) => Check(name, bad.Count == 0, bad.Count == 0 ? "" : $"{bad.Count} times\n  " + string.Join("\n  ", bad.Take(40)));
        Tell("spoilt copies of a game are refused or can be played", Fuzz.Copies(times, seed));
        Tell("spoilt messages bring no room down but one's own", Fuzz.Meeting(times / 10, seed));
    }

    /// <summary>The same battles as the original, order for order, down to the last digit.</summary>
    static void Golden(string file)
    {
        using var doc = JsonDocument.Parse(File.ReadAllText(Path.Combine(Here(), file)));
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
            var g = Game.Battle(seed, setups, game.GetProperty("size").GetInt32(), game.GetProperty("map").GetString(), null, game.GetProperty("heroes").GetBoolean());
            var (wrong, ticks, orders) = Follow(g, game, g.Checksum);
            Check($"{game.GetProperty("map").GetString()} {seed} is the same as the original", wrong < 0 && g.Tick == ticks, wrong < 0 ? $"{ticks / 3600.0:F1} minutes, {orders} orders" : $"parts ways by tick {wrong}");
        });
    }

    static Scenario Map(string id) => Scenario.Read(File.ReadAllText(Path.Combine(Here(), id == "extras" ? "extras.json" : $"../data/maps/{id}.json")));

    static void Maps(string file)
    {
        using var doc = JsonDocument.Parse(File.ReadAllText(Path.Combine(Here(), file)));
        Parallel.ForEach(doc.RootElement.EnumerateArray().ToList(), game =>
        {
            var id = game.GetProperty("id").GetString();
            var seat = game.GetProperty("seat").GetString();
            var s = Map(id);
            var seats = s.Seats();
            seats[0].Controller = seat == "ai" ? Controller.Ai : Controller.Human;
            seats[0].Might = game.GetProperty("might").GetInt32();
            if (seat == "human") foreach (var e in s.Entities) if (e.Owner == 0) e.Invincible = true;
            var g = Game.Play(s, game.GetProperty("seed").GetUInt32(), seats);
            uint Sum()
            {
                uint h = g.Checksum();
                foreach (var k in g.Triggers.Counters.OrderBy(k => k.Key, StringComparer.Ordinal)) h = unchecked((h ^ (uint)Util.Round(k.Value * 16)) * 16777619);
                foreach (var p in g.Players) h = unchecked((h ^ (uint)p.Team) * 16777619);
                return h;
            }
            var (wrong, ticks, orders) = Follow(g, game, Sum);
            Check($"{id}, {seat}: the same as the original", wrong < 0 && g.Tick == ticks, wrong < 0 ? $"{ticks / 3600.0:F1} minutes, {orders} orders" : $"parts ways by tick {wrong}");
        });
    }

    static readonly JsonSerializerOptions Loose = new() { PropertyNameCaseInsensitive = true };

    /// <summary>Plays a recorded game with its orders. Tells when it first came to another number, or -1.</summary>
    static (int Wrong, int Ticks, int Orders) Follow(Game g, JsonElement game, Func<uint> sum)
    {
        var sums = game.GetProperty("sums").EnumerateArray().Select(x => x.GetUInt32()).ToArray();
        var orders = game.GetProperty("commands").EnumerateArray().Select(c => (c.GetProperty("tick").GetInt32(), c.Deserialize<Command>(Loose))).ToList();
        int ticks = game.GetProperty("ticks").GetInt32();
        int next = 0, wrong = sum() == sums[0] ? -1 : 0;
        while (g.Tick < ticks && g.Winner == null && wrong < 0)
        {
            while (next < orders.Count && orders[next].Item1 == g.Tick) g.Issue(0, orders[next++].Item2);
            g.Update();
            Note(g);
            g.Events.Clear();
            if (g.Tick % 120 == 0 && sum() != sums[g.Tick / 120]) wrong = g.Tick;
        }
        return (wrong, ticks, orders.Count);
    }

    static void Note(Game g)
    {
        lock (seen)
        {
            foreach (var e in g.Events) if (e.Type is EventType.Effect or EventType.Sound or EventType.Adrift or EventType.Point) seen.Add(e.Type == EventType.Effect ? "*" + e.Name : e.Name ?? e.Type.ToString());
            if (g.Tick % 60 != 0) return;
            foreach (var u in g.Units)
            {
                seen.Add("u:" + u.Type);
                if (u.Order != null) seen.Add("o:" + u.Order.Type);
            }
            foreach (var b in g.Buildings) seen.Add("h:" + b.Type + b.Tier);
        }
    }

    /// <summary>A game that is saved and loaded every now and then goes on like one that never was.</summary>
    static void Saves()
    {
        (string, Func<Game>)[] games =
        [
            ("islands", () => Game.Battle(12, [Computer("human", "hard"), Computer("elf", "hard")], 96, "islands", "winter", true)),
            ("mountains", () => Game.Battle(18, [Computer("human", "hard", 9000, 9000), Computer("orc", "hard", 9000, 9000), Computer("elf", "hard", 9000, 9000)], 80, "mountains")),
            ("long-night", () => { var s = Map("long-night"); var seats = s.MapSeats("easy"); seats[0].Controller = Controller.Ai; return Game.Play(s, 3, seats); }),
            ("h5", () => { var s = Map("h5"); var seats = s.MissionSeats("hard"); seats[0].Controller = Controller.Ai; return Game.Play(s, 3, seats, "hard"); }),
        ];
        Parallel.ForEach(games, entry =>
        {
            var (name, make) = entry;
            Game one = make(), two = make();
            two.Recorder = null;
            int bytes = 0;
            for (int i = 0; i < 24 && one.Winner == null; i++)
            {
                Run(one, 37);
                Run(two, 37);
                var text = two.Save().ToJsonString();
                bytes = text.Length;
                two = Game.Load(System.Text.Json.Nodes.JsonNode.Parse(text));
            }
            Run(one, 60);
            Run(two, 60);
            Check($"{name}: saved and loaded 24 times, it goes on the same", one.Checksum() == two.Checksum() && one.Tick == two.Tick, $"{one.Tick / 3600.0:F1} minutes, {bytes / 1024} KB");
        });
        // A replay: watched to the end, jumped back in, and taken over.
        var g = Game.Battle(5, [Human(3000, 3000), Computer("elf", "easy")], 80, "river", null, true);
        var book = new Recorder(g);
        for (int i = 0; i < 100 && g.Winner == null; i++)
        {
            var hall = g.Buildings.FirstOrDefault(b => b.Owner == 0);
            if (hall == null) break;
            var army = g.Units.Where(u => u.Owner == 0).Select(u => u.Id).ToArray();
            g.Issue(0, new Command { T = "train", Id = hall.Id, Type = "peasant" });
            g.Issue(0, new Command { T = "move", Ids = army, X = 10 + i % 17, Y = 12 + i % 11, Attack = i % 2 == 0 });
            Run(g, 4);
        }
        g.Issue(0, new Command { T = "surrender" });
        var tape = System.Text.Json.Nodes.JsonNode.Parse(book.Finish("a test", "river").ToJsonString());
        var r = new Replay(tape);
        while (r.Step()) r.Game.Events.Clear();
        Check("a replay ends as the game did", !r.Drifted && r.Game.Checksum() == g.Checksum() && r.Game.Winner == g.Winner, $"{r.Ticks / 60} s, {tape.ToJsonString().Length / 1024} KB");
        r.Seek(5000);
        uint there = r.Game.Checksum();
        r.Seek(r.Ticks);
        r.Seek(5000);
        Check("it can be wound back", r.Game.Tick == 5000 && r.Game.Checksum() == there);
        var mine = r.TakeOver(1);
        Run(mine, 30);
        Check("and taken over", mine.Players[1].Controller == Controller.Human && mine.Players[0].Controller == Controller.Ai && mine.Tick == 5000 + 1800);
        bool refused = false;
        try { Game.Load(System.Text.Json.Nodes.JsonNode.Parse("{\"version\":0}")); } catch (FormatException) { refused = true; }
        Check("a save from another version is refused", refused);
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

    static void Addresses()
    {
        using var doc = JsonDocument.Parse(File.ReadAllText(Path.Combine(Here(), "addresses.json")));
        var wrong = doc.RootElement.EnumerateArray().Where(a => Net.Protocol.Address(a[0].GetString())?.AbsoluteUri != a[1].GetString()).Select(a => $"\"{a[0]}\" becomes {Net.Protocol.Address(a[0].GetString())?.AbsoluteUri ?? "nothing"}").ToList();
        Check("a server can be typed the short way", wrong.Count == 0, string.Join(", ", wrong));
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
