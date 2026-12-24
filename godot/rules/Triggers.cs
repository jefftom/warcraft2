// Map scripts: "when these things are true, do these things". src/triggers.js.
// With `Each`, a trigger runs separately for every person playing, and the owner 'me' and a
// '{p}' in the names of regions and counters stand for that player (1 to 4). Texts can show
// counters: "Lives: {lives}", or "{lives-#}" for "lives-{p}". Without `Repeat` it fires once.
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;

namespace Kop.Rules;

/// <summary>A player by number, or 'me' or 'all'.</summary>
public sealed class WhoConverter : JsonConverter<int>
{
    public override int Read(ref Utf8JsonReader r, Type t, JsonSerializerOptions o) =>
        r.TokenType == JsonTokenType.Number ? r.GetInt32() : r.GetString() == "all" ? Part.ALL : Part.ME;

    public override void Write(Utf8JsonWriter w, int v, JsonSerializerOptions o)
    {
        if (v == Part.ALL) w.WriteStringValue("all");
        else if (v == Part.ME) w.WriteStringValue("me");
        else w.WriteNumberValue(v);
    }
}

/// <summary>A condition or an action, with whatever fields it needs.</summary>
public sealed class Part
{
    public const int ME = -10, ALL = -11, NONE = -12;

    public string Type { get; set; }
    [JsonConverter(typeof(WhoConverter)), JsonIgnore(Condition = JsonIgnoreCondition.Never)] public int Owner { get; set; }
    [JsonConverter(typeof(WhoConverter)), JsonIgnore(Condition = JsonIgnoreCondition.Never)] public int To { get; set; }
    public double Seconds { get; set; }
    public string Unit { get; set; }
    public string Region { get; set; }
    public string Goto { get; set; }
    public string Op { get; set; }
    public double Count { get; set; }
    public string What { get; set; }
    public double Percent { get; set; }
    public string Name { get; set; }
    public string Who { get; set; }
    public string Text { get; set; }
    public string Clip { get; set; }
    public bool Peaceful { get; set; }
    public bool Attack { get; set; }
    public int Gold { get; set; }
    public int Wood { get; set; }
    public int Oil { get; set; }
}

public sealed class Trigger
{
    public string Name { get; set; }
    public bool Each { get; set; }
    public bool Repeat { get; set; }
    public Part[] When { get; set; } = [];
    public Part[] Then { get; set; } = [];
}

public sealed class Triggers
{
    const int CHECK_EVERY = 6; // ticks
    const int MAX_UNITS = 400;

    public sealed class Run
    {
        public bool Done;
        public double? Next;
    }

    public Trigger[] List = [];
    public Region[] Regions = [];
    public Score Score;
    public Dictionary<string, double> Counters = [];
    public string[] Objectives = [];
    public bool Counting;
    public double CountdownAt;
    public string CountdownText;
    public Dictionary<string, Run> Runs = []; // by trigger and player
    [Skip] Game g;

    public void Update(Game game)
    {
        g = game;
        if (g.Tick % CHECK_EVERY != 0 || g.Winner != null) return;
        for (int i = 0; i < List.Length; i++)
        {
            if (!List[i].Each) Check(List[i], $"{i}.all", Part.NONE);
            else foreach (var p in g.Players) if (p.Controller == Controller.Human && !p.Defeated) Check(List[i], $"{i}.{p.Id}", p.Id);
        }
    }

    void Check(Trigger t, string key, int me)
    {
        if (g.Winner != null) return;
        if (!Runs.TryGetValue(key, out var run)) Runs[key] = run = new Run();
        if (run.Done) return;
        foreach (var c in t.When) if (!Test(c, me, run)) return;
        if (!t.Repeat) run.Done = true;
        var every = Array.Find(t.When, c => c.Type == "every");
        if (every != null) run.Next = g.Time + every.Seconds;
        foreach (var a in t.Then) Do(a, me);
    }

    static bool Compare(string op, double a, double b) => op switch { ">=" => a >= b, "<=" => a <= b, _ => a == b };

    bool Test(Part c, int me, Run run)
    {
        int who = Who(c.Owner, me);
        var p = PlayerAt(who);
        return c.Type switch
        {
            "time" => g.Time >= c.Seconds,
            "every" => g.Time >= (run.Next ?? c.Seconds),
            "unitsIn" => Compare(c.Op, UnitsIn(c, me).Count, c.Count),
            "owns" => Compare(c.Op, Owned(who, c.What), c.Count),
            "resource" => Compare(c.Op, p == null ? 0 : c.What == "gold" ? p.Gold : c.What == "oil" ? p.Oil : p.Wood, c.Count),
            "hurt" => g.Units.Exists(u => !u.Dead && u.Owner == who && (c.Unit == "any" || u.Type == c.Unit) && u.Hp <= u.MaxHp * c.Percent / 100),
            "kills" => Compare(c.Op, p?.Kills ?? 0, c.Count),
            "counter" => Compare(c.Op, Counters.GetValueOrDefault(NameOf(c.Name, me)), c.Count),
            "countdown" => Counting && g.Time >= CountdownAt,
            _ => false,
        };
    }

    void Do(Part a, int me)
    {
        int owner = Who(a.Owner, me);
        switch (a.Type)
        {
            case "talk":
                Each(a.To, me, p =>
                {
                    if (p.Controller == Controller.Human) g.Emit(new GameEvent { Type = EventType.Talk, Owner = p.Id, Unit = a.Who, Text = Fill(a.Text, p.Id), Name = a.Clip });
                });
                break;
            case "say":
                Each(a.To, me, p => g.Message(p.Id, Fill(a.Text, p.Id)));
                break;
            case "objective":
                Each(a.To, me, p => Objectives[p.Id] = a.Text);
                break;
            case "look":
                if (Centre(a.Region, me) is Pt seen)
                    Each(a.To, me, p =>
                    {
                        if (p.Controller == Controller.Human) g.Emit(new GameEvent { Type = EventType.Look, Owner = p.Id, X = (seen.X + 0.5) * Util.TILE, Y = (seen.Y + 0.5) * Util.TILE });
                    });
                break;
            case "spawn":
                Spawn(a, owner, me);
                break;
            case "order":
                {
                    var units = UnitsIn(a, me);
                    if (units.Count > 0 && Centre(a.Goto, me) is Pt to) g.CommandMove(units, to.X, to.Y, a.Attack);
                    break;
                }
            case "teleport":
                if (Centre(a.Goto, me) is Pt there) foreach (var u in UnitsIn(a, me)) g.Teleport(u, there);
                break;
            case "kill":
                foreach (var u in UnitsIn(a, me)) g.Kill(u);
                break;
            case "heal":
                foreach (var u in UnitsIn(a, me)) u.Hp = u.MaxHp;
                break;
            case "join":
                foreach (var u in UnitsIn(a, me)) g.Join(u, Who(a.To, me));
                break;
            case "ally":
                if (PlayerAt(owner) is { } one && PlayerAt(Who(a.To, me)) is { } other)
                {
                    int team = one.Team;
                    foreach (var p in g.Players) if (p.Team == team) p.Team = other.Team;
                }
                break;
            case "wake":
                if (PlayerAt(owner) is { Controller: Controller.Idle, Defeated: false } sleeper) g.AddAi(sleeper.Id, g.Difficulty);
                break;
            case "show":
                if (RegionOf(a.Region, me) is { } shown) Each(a.To, me, p => g.Fogs[p.Id].Explore(shown.Rect));
                break;
            case "flood":
                if (RegionOf(a.Region, me) is { } wet) g.Flood(wet.Rect);
                break;
            case "blast":
                if (RegionOf(a.Region, me) is { } hit) g.BlastRegion(hit.Rect);
                break;
            case "give":
                Each(a.To, me, p =>
                {
                    p.Gold = Math.Max(0, p.Gold + a.Gold);
                    p.Wood = Math.Max(0, p.Wood + a.Wood);
                    p.Oil = Math.Max(0, p.Oil + a.Oil);
                });
                break;
            case "set":
                Counters[NameOf(a.Name, me)] = a.Count;
                break;
            case "add":
                Counters[NameOf(a.Name, me)] = Counters.GetValueOrDefault(NameOf(a.Name, me)) + a.Count;
                break;
            case "countdown":
                Counting = true;
                CountdownAt = g.Time + a.Seconds;
                CountdownText = a.Text ?? "";
                break;
            case "win":
                if (PlayerAt(owner) is { } winner) g.EndGame(winner.Team);
                break;
            case "lose":
                if (PlayerAt(owner) is { } loser) g.Defeat(loser.Id);
                break;
        }
    }

    // ---- helpers -----------------------------------------------------------------------

    static int Who(int owner, int me) => owner == Part.ME ? me : owner;
    Player PlayerAt(int id) => id >= 0 && id < g.Players.Length ? g.Players[id] : null;

    void Each(int to, int me, Action<Player> act)
    {
        if (to == Part.ALL) foreach (var p in g.Players) act(p);
        else if (PlayerAt(Who(to, me)) is { } p) act(p);
    }

    static string NameOf(string name, int me)
    {
        int i = (name ?? "").IndexOf("{p}", StringComparison.Ordinal);
        return i < 0 ? name ?? "" : name[..i] + (me < 0 ? "" : $"{me + 1}") + name[(i + 3)..];
    }

    Region RegionOf(string name, int me)
    {
        var n = NameOf(name, me);
        return Array.Find(Regions, r => r.Name == n);
    }

    public Pt? Centre(string name, int me = Part.NONE) => RegionOf(name, me)?.Centre;

    List<Unit> UnitsIn(Part a, int me)
    {
        int id = Who(a.Owner, me);
        if (RegionOf(a.Region, me) is not { } r) return [];
        return g.Units.Where(u => !u.Dead && !u.Hidden && u.Owner == id && (a.Unit == "any" || u.Type == a.Unit) && u.Tx >= r.X && u.Ty >= r.Y && u.Tx < r.X + r.W && u.Ty < r.Y + r.H).ToList();
    }

    int Owned(int id, string type) => type switch
    {
        "units" => g.Units.Count(u => !u.Dead && u.Owner == id),
        "buildings" => g.Buildings.Count(b => !b.Dead && !b.Def.Wall && b.Owner == id),
        _ => g.Units.Count(u => !u.Dead && u.Owner == id && (type == "any" || u.Type == type)) + g.Buildings.Count(b => !b.Dead && b.Owner == id && (type == "any" || b.Type == type)),
    };

    void Spawn(Part a, int owner, int me)
    {
        if (Centre(a.Region, me) is not Pt c || PlayerAt(owner) is not { Defeated: false } p || !g.Defs(owner).Units.TryGetValue(a.Unit, out var def)) return;
        for (int i = 0; i < a.Count && g.Units.Count < MAX_UNITS; i++)
        {
            if (!g.FindFreeTileAround(Rect.Tile(c.X, c.Y), c.X, c.Y, 8, out var spot, def.Moves)) return;
            var u = g.AddUnit(a.Unit, owner, spot.X, spot.Y);
            if (a.Peaceful) u.Peaceful = true;
        }
    }

    // ---- for the screen ------------------------------------------------------------------

    static string Number(double v) => v.ToString(System.Globalization.CultureInfo.InvariantCulture);

    /// <summary>Text with {counter} names replaced by their values.</summary>
    string Fill(string text, int me) => Regex.Replace(text ?? "", @"\{([^{}]+)\}", m =>
    {
        var n = m.Groups[1].Value;
        if (n == "p") return $"{me + 1}";
        if (n == "player") return PlayerAt(me)?.Name ?? "";
        int i = n.IndexOf('#');
        return Number(Counters.GetValueOrDefault(i < 0 ? n : n[..i] + (me + 1) + n[(i + 1)..]));
    });

    /// <summary>What the objective panel shows. `left` is the seconds of a countdown, or 0.</summary>
    public (string Text, string Countdown, double Left) Status(Game game, int player)
    {
        g = game;
        double left = Counting ? Math.Max(0, CountdownAt - g.Time) : 0;
        return (Fill(Objectives[player], player), CountdownText, left);
    }

    /// <summary>How well a player did, on maps that count something.</summary>
    public (string Label, double Value)? Result(int player) => Score == null ? null : (Score.Label, Counters.GetValueOrDefault(NameOf(Score.Counter, player)));

    /// <summary>The names of all recordings that the map's conversations use.</summary>
    public IEnumerable<string> Recordings => List.SelectMany(t => t.Then).Where(a => !string.IsNullOrEmpty(a.Clip)).Select(a => a.Clip);
}

public sealed partial class Game
{
    public void Teleport(Unit u, Pt c)
    {
        if (!FindFreeTileAround(Rect.Tile(c.X, c.Y), c.X, c.Y, 8, out var spot, u.Moves)) return;
        Release(u, u.Tx, u.Ty);
        if (u.Moving) Release(u, u.ToX, u.ToY);
        u.Moving = false;
        u.Tx = spot.X;
        u.Ty = spot.Y;
        u.X = (spot.X + 0.5) * Util.TILE;
        u.Y = (spot.Y + 0.5) * Util.TILE;
        Occupy(u, spot.X, spot.Y);
        Shelve(u);
        u.SetOrder(this, null);
    }

    /// <summary>The unit starts a new life in the other player's colours.</summary>
    public void Join(Unit old, int to)
    {
        if (to < 0 || to >= Players.Length || Players[to].Defeated || old.Owner == to) return;
        old.SetOrder(this, null);
        Release(old, old.Tx, old.Ty);
        if (old.Moving) Release(old, old.ToX, old.ToY);
        old.Dead = true;
        Unshelve(old);
        needsCleanup = true;
        var u = AddUnit(old.Type, to, old.Tx, old.Ty, old.Faction);
        u.Hp = old.Hp;
        u.DirX = old.DirX;
        u.DirY = old.DirY;
        // Whoever is on board comes along.
        u.Cargo = old.Cargo;
        old.Cargo = [];
        foreach (int id in u.Cargo)
            if (Get(id) is Unit passenger)
            {
                passenger.Owner = to;
                passenger.Inside = u.Id;
            }
    }

    /// <summary>Everyone standing in the region is lost, whoever they belong to.</summary>
    public void BlastRegion(Rect r)
    {
        int step = Math.Max(2, (int)Math.Ceiling(Math.Sqrt(r.W * r.H / 6.0)));
        for (int y = r.Y; y < r.Y + r.H; y += step)
            for (int x = r.X; x < r.X + r.W; x += step)
            {
                int w = Math.Min(step, r.X + r.W - x), h = Math.Min(step, r.Y + r.H - y);
                Effect("blast", (x + w / 2.0) * Util.TILE, (y + h / 2.0) * Util.TILE, Math.Max(w, h) * 0.75, 0.6);
            }
        Sound("burst", (r.X + r.W / 2.0) * Util.TILE, (r.Y + r.H / 2.0) * Util.TILE, -1);
        foreach (var u in Units.ToArray())
            if (!u.Dead && !u.Hidden && !u.Invincible && u.Tx >= r.X && u.Ty >= r.Y && u.Tx < r.X + r.W && u.Ty < r.Y + r.H) Kill(u);
    }
}
