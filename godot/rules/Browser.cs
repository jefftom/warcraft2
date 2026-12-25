// A running game in the words of the browser's version: what saveGame() and loadGame() of
// src/save.js write and read. In a network game the host sends such a copy to whoever comes
// back or has drifted apart, and the host may play either version.
// Our own saved games (Save.cs) are another matter.
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace Kop.Rules;

/// <summary>Reads fields the way JavaScript would have them, and throws a FormatException at anything else.</summary>
static class Given
{
    public static FormatException Damaged => new("This saved game is damaged.");

    public static JsonElement? Get(JsonElement e, string name) =>
        e.ValueKind == JsonValueKind.Object && e.TryGetProperty(name, out var v) && v.ValueKind is not (JsonValueKind.Null or JsonValueKind.Undefined) ? v : null;

    public static bool Has(JsonElement e, string name) => Get(e, name) != null;

    public static double Num(JsonElement e, string name, double or = 0)
    {
        if (Get(e, name) is not { } v) return or;
        if (v.ValueKind != JsonValueKind.Number) throw Damaged;
        double d = v.GetDouble();
        return double.IsFinite(d) ? d : throw Damaged;
    }

    public static int Int(JsonElement e, string name, int or = 0) => Get(e, name) is { } v ? Int(v) : or;

    public static int Int(JsonElement v)
    {
        if (v.ValueKind != JsonValueKind.Number) throw Damaged;
        double d = v.GetDouble();
        return d == Math.Floor(d) && Math.Abs(d) < 2e9 ? (int)d : throw Damaged;
    }

    public static bool Flag(JsonElement e, string name, bool or = false) => Get(e, name) is not { } v ? or : v.ValueKind switch { JsonValueKind.True => true, JsonValueKind.False => false, _ => throw Damaged };

    public static string Text(JsonElement e, string name, string or = null) => Get(e, name) is not { } v ? or : v.ValueKind == JsonValueKind.String ? v.GetString() : throw Damaged;

    public static IEnumerable<JsonElement> List(JsonElement e, string name) => Get(e, name) is not { } v ? [] : v.ValueKind == JsonValueKind.Array ? v.EnumerateArray() : throw Damaged;

    public static List<int> Ints(JsonElement e, string name) => List(e, name).Select(Int).ToList();

    public static Pt Tile(JsonElement e) => new(Int(e, "x"), Int(e, "y"));

    // JavaScript writes -0 as 0, and what is no number as null.
    public static JsonNode Of(double v) => double.IsFinite(v) ? v == 0 ? 0 : v : null;
    public static JsonObject Of(Pt p) => new() { ["x"] = p.X, ["y"] = p.Y };
    public static JsonArray Of(IEnumerable<int> list) => new(list.Select(i => (JsonNode)i).ToArray());
    public static JsonArray All<X>(IEnumerable<X> list, Func<X, JsonNode> write) => new(list.Select(write).ToArray());
}

public sealed partial class Unit
{
    static readonly Dictionary<OrderType, string> Orders = new()
    {
        [OrderType.Move] = "move", [OrderType.AttackMove] = "attackMove", [OrderType.Patrol] = "patrol", [OrderType.Attack] = "attack", [OrderType.Hold] = "hold",
        [OrderType.Harvest] = "harvest", [OrderType.Repair] = "repair", [OrderType.Build] = "build", [OrderType.Construct] = "construct", [OrderType.Explore] = "explore",
        [OrderType.Blast] = "blast", [OrderType.Board] = "board", [OrderType.Pickup] = "pickup", [OrderType.Unload] = "unload", [OrderType.Cast] = "cast",
    };
    static readonly Dictionary<string, OrderType> Kinds = Orders.ToDictionary(k => k.Value, k => k.Key);
    static readonly Dictionary<Phase, string> Phases = new()
    {
        [Phase.ToResource] = "toResource", [Phase.ToDepot] = "toDepot", [Phase.Mining] = "mining", [Phase.Depositing] = "depositing", [Phase.Chopping] = "chopping", [Phase.Walking] = "walking", [Phase.Mending] = "mending",
    };

    static string Of(Res r) => r switch { Res.Gold => "gold", Res.Wood => "wood", Res.Oil => "oil", _ => null };
    static Res ResOf(string s) => s switch { "gold" => Res.Gold, "wood" => Res.Wood, "oil" => Res.Oil, null => Res.None, _ => throw Given.Damaged };

    static JsonObject Work(Order o)
    {
        var j = new JsonObject();
        if (o.Res != Res.None) j["res"] = Of(o.Res);
        if (o.Mine != 0) j["mine"] = o.Mine;
        if (o.HasTree) j["tx"] = o.Tx;
        if (o.HasTree || o.HasRow) j["ty"] = o.Ty;
        return j;
    }

    static Order Work(JsonElement e, OrderType type = OrderType.None) => new()
    {
        Type = type,
        Res = ResOf(Given.Text(e, "res")),
        Mine = Given.Int(e, "mine"),
        HasTree = Given.Has(e, "tx"),
        HasRow = Given.Has(e, "ty"),
        Tx = Given.Int(e, "tx"),
        Ty = Given.Int(e, "ty"),
    };

    static JsonObject Write(Order o)
    {
        if (o == null) return null;
        // What the browser leaves undefined has to stay out: there, a missing place isn't 0.
        var j = o.Type == OrderType.Harvest ? Work(o) : new JsonObject();
        j["type"] = Orders[o.Type];
        void At() => (j["x"], j["y"]) = (o.X, o.Y);
        switch (o.Type)
        {
            case OrderType.Move:
                if (o.Target != 0) j["target"] = o.Target;
                else At();
                if (o.Range != 0) j["range"] = o.Range;
                break;
            case OrderType.Patrol:
                At();
                if (o.HasBack) (j["backX"], j["backY"]) = (o.BackX, o.BackY);
                if (o.Lost) j["lost"] = true;
                break;
            case OrderType.Attack:
                j["target"] = o.Target;
                if (o.HasLeash) j["leash"] = new JsonObject { ["x"] = o.LeashX, ["y"] = o.LeashY, ["d"] = o.LeashD };
                if (o.Next != null) j["next"] = Write(o.Next);
                break;
            case OrderType.Hold:
                j["target"] = o.Target;
                break;
            case OrderType.Harvest:
                if (o.Bad != null) j["bad"] = Given.Of(o.Bad);
                break;
            case OrderType.Repair:
                j["target"] = o.Target;
                j["wait"] = Given.Of(o.Wait);
                break;
            case OrderType.Build:
                At();
                j["btype"] = o.BType;
                j["paid"] = o.Paid;
                j["wait"] = Given.Of(o.Wait);
                break;
            case OrderType.Construct:
                j["building"] = o.Target;
                break;
            case OrderType.Explore:
                if (o.HasSpot) At();
                break;
            case OrderType.Board:
                j["target"] = o.Target;
                j["stuck"] = Given.Of(o.Wait);
                break;
            case OrderType.Unload:
                At();
                j["only"] = o.Only;
                j["sail"] = o.Sail is Pt sail ? Given.Of(sail) : null;
                j["look"] = o.Look;
                j["wait"] = Given.Of(o.Wait);
                break;
            case OrderType.Cast:
                At();
                if (o.Spell != null) (j["spell"], j["target"]) = (o.Spell, o.Target);
                break;
            default:
                At();
                break;
        }
        if (o.Phase != Phase.None) j["phase"] = Phases[o.Phase];
        return j;
    }

    static Order ReadOrder(JsonElement? given, int deep = 0)
    {
        if (given is not { } e) return null;
        if (deep > 8 || !Kinds.TryGetValue(Given.Text(e, "type", ""), out var type)) throw Given.Damaged;
        var o = type == OrderType.Harvest ? Work(e, type) : new Order { Type = type };
        o.X = Given.Int(e, "x");
        o.Y = Given.Int(e, "y");
        o.Range = Given.Int(e, "range");
        o.Target = Given.Int(e, type == OrderType.Construct ? "building" : "target");
        o.Next = ReadOrder(Given.Get(e, "next"), deep + 1);
        if (Given.Get(e, "leash") is { } leash) (o.HasLeash, o.LeashX, o.LeashY, o.LeashD) = (true, Given.Int(leash, "x"), Given.Int(leash, "y"), Given.Int(leash, "d"));
        (o.HasBack, o.BackX, o.BackY, o.Lost) = (Given.Has(e, "backX"), Given.Int(e, "backX"), Given.Int(e, "backY"), Given.Flag(e, "lost"));
        if (Given.Text(e, "phase") is { } phase) o.Phase = Phases.First(p => p.Value == phase).Key;
        if (Given.Has(e, "bad")) o.Bad = Given.Ints(e, "bad");
        o.BType = Given.Text(e, "btype");
        o.Paid = Given.Flag(e, "paid");
        o.Wait = Given.Num(e, type == OrderType.Board ? "stuck" : "wait");
        if (Given.Get(e, "sail") is { } sail) o.Sail = Given.Tile(sail);
        o.Look = Given.Flag(e, "look");
        o.Only = Given.Int(e, "only");
        o.Spell = Given.Text(e, "spell");
        o.HasSpot = type == OrderType.Explore && Given.Has(e, "x");
        var d = RuleData.Current;
        if ((o.BType != null && !d.Factions["human"].Buildings.ContainsKey(o.BType)) || (type == OrderType.Build && o.BType == null) || (o.Spell != null && !d.Spells.ContainsKey(o.Spell))) throw Given.Damaged;
        return o;
    }

    internal JsonObject ToBrowser()
    {
        var j = new JsonObject
        {
            ["id"] = Id, ["kind"] = "unit", ["type"] = Type, ["faction"] = Faction, ["peaceful"] = Peaceful, ["owner"] = Owner, ["hp"] = Given.Of(Hp), ["maxHp"] = MaxHp, ["dead"] = Dead,
            ["tx"] = Tx, ["ty"] = Ty, ["x"] = Given.Of(X), ["y"] = Given.Of(Y), ["moving"] = Moving, ["fromX"] = FromX, ["fromY"] = FromY, ["toX"] = ToX, ["toY"] = ToY,
            ["stepProgress"] = Given.Of(StepProgress), ["stepLen"] = Given.Of(StepLen), ["leftover"] = Given.Of(Leftover),
            ["order"] = Write(Order), ["plans"] = Given.All(Plans, Write), ["path"] = Path == null ? null : Given.All(Path, Given.Of), ["pathIndex"] = PathIndex, ["pathFinal"] = PathFinal,
            ["navKey"] = hasKey ? $"{navRect.X},{navRect.Y},{navRect.W},{navRect.H},{navRange}" : "", ["repathTimer"] = Given.Of(RepathTimer), ["blockedTime"] = Given.Of(BlockedTime), ["navFails"] = navFails,
            ["walkTick"] = WalkTick, ["avoidUnits"] = avoidUnits, ["cooldown"] = Given.Of(Cooldown), ["scanTimer"] = Given.Of(ScanTimer), ["nudgeCooldown"] = Given.Of(NudgeCooldown), ["timer"] = Given.Of(Timer),
            ["carry"] = Carry == Res.None ? null : new JsonObject { ["type"] = Of(Carry), ["amount"] = CarryAmount }, ["lastHarvest"] = LastHarvest == null ? null : Work(LastHarvest),
            ["hidden"] = Hidden, ["inside"] = Inside, ["cargo"] = Given.Of(Cargo), ["buff"] = Buff == null ? null : new JsonObject { ["kind"] = Buff, ["t"] = Given.Of(BuffTime) },
            ["recharge"] = Given.Of(Recharge), ["mana"] = Given.Of(Mana), ["castTimer"] = Given.Of(CastTimer), ["surfaced"] = Given.Of(Surfaced), ["spotted"] = Spotted, ["life"] = Given.Of(Life),
            ["facing"] = DirX < 0 ? -1 : 1, ["dirX"] = DirX, ["dirY"] = DirY, ["walkAnim"] = Given.Of(WalkAnim), ["attackAnim"] = Given.Of(AttackAnim), ["workAnim"] = Given.Of(WorkAnim), ["flash"] = Given.Of(Flash),
        };
        if (Invincible) j["invincible"] = true;
        if (Blown) j["blown"] = true;
        if (OwedGold != 0 || OwedWood != 0 || OwedOil != 0) j["owed"] = new JsonObject { ["gold"] = Given.Of(OwedGold), ["wood"] = Given.Of(OwedWood), ["oil"] = Given.Of(OwedOil) };
        return j;
    }

    internal static Unit FromBrowser(JsonElement e)
    {
        var u = new Unit(Given.Int(e, "id"), Given.Text(e, "type", ""), Given.Int(e, "owner"), Given.Int(e, "tx"), Given.Int(e, "ty"), Given.Text(e, "faction", "human"));
        u.Peaceful = Given.Flag(e, "peaceful");
        u.Hp = Given.Num(e, "hp", u.Hp);
        u.MaxHp = Given.Int(e, "maxHp", u.MaxHp);
        u.Dead = Given.Flag(e, "dead");
        u.X = Given.Num(e, "x", u.X);
        u.Y = Given.Num(e, "y", u.Y);
        u.Moving = Given.Flag(e, "moving");
        (u.FromX, u.FromY, u.ToX, u.ToY) = (Given.Int(e, "fromX", u.Tx), Given.Int(e, "fromY", u.Ty), Given.Int(e, "toX", u.Tx), Given.Int(e, "toY", u.Ty));
        u.StepProgress = Given.Num(e, "stepProgress");
        u.StepLen = Given.Num(e, "stepLen", 1);
        u.Leftover = Given.Num(e, "leftover");
        u.Order = ReadOrder(Given.Get(e, "order"));
        u.Plans.AddRange(Given.List(e, "plans").Select(p => ReadOrder(p)));
        if (Given.Has(e, "path")) u.Path = Given.List(e, "path").Select(Given.Tile).ToArray();
        u.PathIndex = Given.Int(e, "pathIndex");
        if (u.PathIndex < 0) throw Given.Damaged;
        u.PathFinal = Given.Flag(e, "pathFinal");
        if (Given.Text(e, "navKey", "") is { Length: > 0 } key)
        {
            var n = key.Split(',').Select(s => int.TryParse(s, out int i) ? i : throw Given.Damaged).ToArray();
            if (n.Length != 5) throw Given.Damaged;
            (u.hasKey, u.navRect, u.navRange) = (true, new Rect(n[0], n[1], n[2], n[3]), n[4]);
        }
        u.RepathTimer = Given.Num(e, "repathTimer");
        u.BlockedTime = Given.Num(e, "blockedTime");
        u.navFails = Given.Int(e, "navFails");
        u.WalkTick = Given.Int(e, "walkTick");
        u.avoidUnits = Given.Flag(e, "avoidUnits");
        u.Cooldown = Given.Num(e, "cooldown");
        u.ScanTimer = Given.Num(e, "scanTimer");
        u.NudgeCooldown = Given.Num(e, "nudgeCooldown");
        u.Timer = Given.Num(e, "timer");
        if (Given.Get(e, "carry") is { } carry) (u.Carry, u.CarryAmount) = (ResOf(Given.Text(carry, "type")), Given.Int(carry, "amount"));
        if (Given.Get(e, "lastHarvest") is { } last) u.LastHarvest = Work(last);
        u.Hidden = Given.Flag(e, "hidden");
        u.Inside = Given.Int(e, "inside");
        u.Cargo = Given.Ints(e, "cargo");
        if (Given.Get(e, "buff") is { } buff) (u.Buff, u.BuffTime) = (Given.Text(buff, "kind"), Given.Num(buff, "t"));
        u.Recharge = Given.Num(e, "recharge");
        u.Mana = Given.Num(e, "mana", u.Mana);
        u.CastTimer = Given.Num(e, "castTimer");
        u.Surfaced = Given.Num(e, "surfaced");
        u.Spotted = Given.Int(e, "spotted");
        u.Life = Given.Num(e, "life", u.Life);
        (u.DirX, u.DirY) = (Given.Int(e, "dirX"), Given.Int(e, "dirY", 1));
        u.WalkAnim = Given.Num(e, "walkAnim");
        u.AttackAnim = Given.Num(e, "attackAnim");
        u.WorkAnim = Given.Num(e, "workAnim");
        u.Flash = Given.Num(e, "flash");
        u.Invincible = Given.Flag(e, "invincible");
        u.Blown = Given.Flag(e, "blown");
        if (Given.Get(e, "owed") is { } owed) (u.OwedGold, u.OwedWood, u.OwedOil) = (Given.Num(owed, "gold"), Given.Num(owed, "wood"), Given.Num(owed, "oil"));
        return u;
    }
}

public sealed partial class Ai
{
    internal JsonObject ToBrowser()
    {
        var room = new JsonObject();
        foreach (var (k, v) in noRoom) room[k] = Given.Of(v);
        var land = landing == null ? null : new JsonObject { ["phase"] = landing.Sailing ? "sail" : "board", ["ids"] = Given.Of(landing.Ids), ["flyers"] = Given.Of(landing.Flyers), ["ships"] = Given.Of(landing.Ships), ["since"] = Given.Of(landing.Since) };
        if (landing?.Sailing == true) land["target"] = Given.Of(landing.Target);
        return new()
        {
            ["owner"] = Owner, ["difficulty"] = Difficulty, ["timer"] = Given.Of(timer), ["wave"] = wave, ["attacking"] = attacking, ["waveSince"] = Given.Of(waveSince), ["nextAttackTime"] = Given.Of(NextAttackTime),
            ["saving"] = saving, ["underThreat"] = underThreat, ["home"] = Given.Of(home), ["rally"] = Given.Of(rally), ["overseas"] = overseas, ["noRoom"] = room, ["needShips"] = needShips, ["landing"] = land,
            ["nextRaid"] = Given.Of(nextRaid), ["stuckSince"] = Given.Of(stuckSince),
            ["colony"] = colony == null ? null : new JsonObject { ["phase"] = colony.Phase, ["mine"] = colony.Mine, ["ship"] = colony.Ship, ["ids"] = Given.Of(colony.Ids), ["since"] = Given.Of(colony.Since) },
            ["nextColony"] = Given.Of(nextColony), ["call"] = call == null ? null : new JsonObject { ["ids"] = Given.Of(call), ["until"] = Given.Of(callUntil) }, ["waveIds"] = Given.Of(waveIds),
        };
    }

    internal static Ai FromBrowser(Game g, JsonElement e)
    {
        Pt Inside(string name) => Given.Get(e, name) is { } at && Given.Tile(at) is var t && g.Map.InBounds(t.X, t.Y) ? t : throw Given.Damaged;
        int owner = Given.Int(e, "owner", -1);
        if (owner < 0 || owner >= g.Players.Length) throw Given.Damaged;
        var a = new Ai(g, owner, Given.Text(e, "difficulty"))
        {
            timer = Given.Num(e, "timer"), wave = Given.Int(e, "wave"), attacking = Given.Flag(e, "attacking"), waveSince = Given.Num(e, "waveSince"), saving = Given.Flag(e, "saving"),
            underThreat = Given.Flag(e, "underThreat"), home = Inside("home"), rally = Inside("rally"), overseas = Given.Flag(e, "overseas"), needShips = Given.Flag(e, "needShips"),
            nextRaid = Given.Num(e, "nextRaid"), stuckSince = Given.Num(e, "stuckSince"), nextColony = Given.Num(e, "nextColony"),
        };
        a.NextAttackTime = Given.Num(e, "nextAttackTime", a.NextAttackTime);
        a.waveIds.AddRange(Given.Ints(e, "waveIds"));
        if (Given.Get(e, "noRoom") is { ValueKind: JsonValueKind.Object } room) foreach (var p in room.EnumerateObject()) a.noRoom[p.Name] = Given.Num(room, p.Name);
        if (Given.Get(e, "landing") is { } l)
            a.landing = new Landing
            {
                Sailing = Given.Text(l, "phase") == "sail", Ids = [.. Given.Ints(l, "ids")], Flyers = [.. Given.Ints(l, "flyers")], Ships = [.. Given.Ints(l, "ships")], Since = Given.Num(l, "since"),
                Target = Given.Get(l, "target") is { } t ? Given.Tile(t) : default,
            };
        if (Given.Get(e, "colony") is { } c) a.colony = new Colony { Phase = Given.Text(c, "phase"), Mine = Given.Int(c, "mine"), Ship = Given.Int(c, "ship"), Ids = [.. Given.Ints(c, "ids")], Since = Given.Num(c, "since") };
        if (Given.Get(e, "call") is { } k) (a.call, a.callUntil) = ([.. Given.Ints(k, "ids")], Given.Num(k, "until"));
        return a;
    }
}

public sealed partial class Game
{
    const int BROWSER_VERSION = 3; // SAVE_VERSION in src/save.js

    static string Of(Controller c) => c switch { Controller.Human => "human", Controller.Ai => "ai", Controller.Idle => "idle", _ => "none" };
    internal static Controller ControllerOf(string s) => s switch { "human" => Controller.Human, "ai" => Controller.Ai, "idle" => Controller.Idle, _ => Controller.None };

    static JsonObject Of(Player p)
    {
        var researching = new JsonObject();
        foreach (var r in p.Researching) researching[r] = true;
        var j = new JsonObject
        {
            ["id"] = p.Id, ["faction"] = p.Faction, ["name"] = p.Name, ["team"] = p.Team, ["controller"] = Of(p.Controller), ["gatherBonus"] = Given.Of(p.GatherBonus), ["might"] = p.Might, ["defeated"] = p.Defeated,
            ["gold"] = p.Gold, ["wood"] = p.Wood, ["oil"] = p.Oil, ["locked"] = Given.All(p.Locked, t => t), ["food"] = p.Food, ["foodCap"] = p.FoodCap, ["unitCount"] = p.UnitCount, ["buildingCount"] = p.BuildingCount,
            ["upgrades"] = new JsonObject { ["weapons"] = p.Upgrades["weapons"], ["armor"] = p.Upgrades["armor"], ["lore"] = p.Upgrades["lore"] }, ["researching"] = researching,
            ["lastAlert"] = Given.Of(p.LastAlert), ["lastHit"] = p.WasHit ? new JsonObject { ["time"] = Given.Of(p.HitTime), ["x"] = p.HitAt.X, ["y"] = p.HitAt.Y } : null, ["ashore"] = p.Ashore, ["adrift"] = Given.Of(p.Adrift),
            ["stats"] = new JsonObject
            {
                ["goldMined"] = p.GoldMined, ["woodHarvested"] = p.WoodHarvested, ["oilPumped"] = p.OilPumped, ["unitsTrained"] = p.UnitsTrained, ["unitsLost"] = p.UnitsLost, ["kills"] = p.Kills,
                ["buildingsBuilt"] = p.BuildingsBuilt, ["buildingsLost"] = p.BuildingsLost, ["razed"] = p.Razed,
            },
            ["history"] = new JsonObject { ["army"] = Given.Of(p.ArmyHistory), ["riches"] = Given.Of(p.RichesHistory) },
        };
        if (p.Person) j["person"] = true;
        if (p.PointAgain != 0) j["pointAgain"] = Given.Of(p.PointAgain);
        return j;
    }

    static Player ReadPlayer(JsonElement e, int i)
    {
        var faction = Given.Text(e, "faction", "human");
        if (Given.Int(e, "id", i) != i || !Data.Factions.ContainsKey(faction)) throw Given.Damaged;
        var p = new Player
        {
            Id = i, Faction = faction, Name = Given.Text(e, "name", ""), Team = Given.Int(e, "team", i), Controller = ControllerOf(Given.Text(e, "controller")), GatherBonus = Given.Num(e, "gatherBonus", 1), Might = Given.Int(e, "might", 100),
            Defeated = Given.Flag(e, "defeated"), Person = Given.Flag(e, "person"), Gold = Given.Int(e, "gold"), Wood = Given.Int(e, "wood"), Oil = Given.Int(e, "oil"),
            Locked = Given.List(e, "locked").Select(t => t.GetString()).ToHashSet(), Food = Given.Int(e, "food"), FoodCap = Given.Int(e, "foodCap"), UnitCount = Given.Int(e, "unitCount"), BuildingCount = Given.Int(e, "buildingCount"),
            LastAlert = Given.Num(e, "lastAlert", -100), Ashore = Given.Flag(e, "ashore"), Adrift = Given.Num(e, "adrift"), PointAgain = Given.Num(e, "pointAgain"),
        };
        if (Given.Get(e, "upgrades") is { } up) foreach (var k in new[] { "weapons", "armor", "lore" }) p.Upgrades[k] = Given.Int(up, k);
        if (Given.Get(e, "researching") is { ValueKind: JsonValueKind.Object } busy) foreach (var r in busy.EnumerateObject()) if (Given.Flag(busy, r.Name)) p.Researching.Add(r.Name);
        if (Given.Get(e, "lastHit") is { } hit) (p.WasHit, p.HitTime, p.HitAt) = (true, Given.Num(hit, "time"), Given.Tile(hit));
        if (Given.Get(e, "stats") is { } s)
        {
            (p.GoldMined, p.WoodHarvested, p.OilPumped) = (Given.Int(s, "goldMined"), Given.Int(s, "woodHarvested"), Given.Int(s, "oilPumped"));
            (p.UnitsTrained, p.UnitsLost, p.Kills) = (Given.Int(s, "unitsTrained"), Given.Int(s, "unitsLost"), Given.Int(s, "kills"));
            (p.BuildingsBuilt, p.BuildingsLost, p.Razed) = (Given.Int(s, "buildingsBuilt"), Given.Int(s, "buildingsLost"), Given.Int(s, "razed"));
        }
        if (Given.Get(e, "history") is { } past)
        {
            p.ArmyHistory.AddRange(Given.Ints(past, "army"));
            p.RichesHistory.AddRange(Given.Ints(past, "riches"));
        }
        return p;
    }

    static JsonObject Of(Building b)
    {
        JsonObject Item(QueueItem q)
        {
            var j = new JsonObject { ["kind"] = q.Kind, ["type"] = q.Type, ["time"] = Given.Of(q.Time), ["elapsed"] = Given.Of(q.Elapsed) };
            if (q.Kind != "unit") j["cost"] = new JsonObject { ["gold"] = q.Cost.Gold, ["wood"] = q.Cost.Wood, ["oil"] = q.Cost.Oil, ["time"] = Given.Of(q.Cost.Time) };
            return j;
        }
        var j = new JsonObject
        {
            ["id"] = b.Id, ["kind"] = "building", ["type"] = b.Type, ["faction"] = b.Faction, ["owner"] = b.Owner, ["x"] = b.X, ["y"] = b.Y, ["size"] = b.Size, ["hp"] = Given.Of(b.Hp), ["maxHp"] = b.MaxHp,
            ["dead"] = b.Dead, ["hidden"] = b.Hidden, ["tier"] = b.Tier, ["constructing"] = b.Constructing, ["progress"] = Given.Of(b.Progress), ["builder"] = b.Builder, ["queue"] = Given.All(b.Queue, Item),
            ["rally"] = b.HasRally ? new JsonObject { ["x"] = b.Rally.X, ["y"] = b.Rally.Y, ["entity"] = b.RallyEntity } : null, ["gold"] = b.Gold, ["oil"] = b.Oil, ["cooldown"] = Given.Of(b.Cooldown),
            ["scanTimer"] = Given.Of(b.ScanTimer), ["target"] = b.Target, ["flash"] = Given.Of(b.Flash), ["seenBy"] = b.SeenBy,
        };
        if (b.Invincible) j["invincible"] = true;
        return j;
    }

    static Building ReadBuilding(JsonElement e)
    {
        var b = new Building(Given.Int(e, "id"), Given.Text(e, "type", ""), Given.Int(e, "owner"), Given.Int(e, "x"), Given.Int(e, "y"), Given.Text(e, "faction", "human"));
        b.Hp = Given.Num(e, "hp", b.Hp);
        b.MaxHp = Given.Int(e, "maxHp", b.MaxHp);
        (b.Dead, b.Hidden, b.Tier, b.Constructing) = (Given.Flag(e, "dead"), Given.Flag(e, "hidden"), Given.Int(e, "tier", 1), Given.Flag(e, "constructing"));
        if (b.Tier == 2) b.Def = b.Def.Keep ?? throw Given.Damaged;
        b.Progress = Given.Num(e, "progress", 1);
        b.Builder = Given.Int(e, "builder");
        foreach (var q in Given.List(e, "queue"))
        {
            string kind = Given.Text(q, "kind"), type = Given.Text(q, "type");
            Cost cost;
            if (kind == "unit") cost = Data.Factions[b.Faction].Units[type].Cost;
            else if (Given.Get(q, "cost") is { } c && (kind == "keep" || (kind == "research" && Data.Factions[b.Faction].Research.ContainsKey(type)))) cost = new Cost { Gold = Given.Int(c, "gold"), Wood = Given.Int(c, "wood"), Oil = Given.Int(c, "oil"), Time = Given.Num(c, "time") };
            else throw Given.Damaged;
            b.Queue.Add(new QueueItem { Kind = kind, Type = type, Time = Given.Num(q, "time"), Elapsed = Given.Num(q, "elapsed"), Cost = cost });
        }
        if (Given.Get(e, "rally") is { } r) (b.HasRally, b.Rally, b.RallyEntity) = (true, Given.Tile(r), Given.Int(r, "entity"));
        (b.Gold, b.Oil, b.Cooldown, b.ScanTimer) = (Given.Int(e, "gold"), Given.Int(e, "oil"), Given.Num(e, "cooldown"), Given.Num(e, "scanTimer"));
        (b.Target, b.Flash, b.SeenBy, b.Invincible) = (Given.Int(e, "target"), Given.Num(e, "flash"), Given.Int(e, "seenBy"), Given.Flag(e, "invincible"));
        return b;
    }

    static JsonObject Of(Projectile p) => new()
    {
        ["kind"] = p.Kind, ["x"] = Given.Of(p.X), ["y"] = Given.Of(p.Y), ["sx"] = Given.Of(p.Sx), ["sy"] = Given.Of(p.Sy), ["angle"] = 0, ["target"] = p.Target, ["tx"] = Given.Of(p.Tx), ["ty"] = Given.Of(p.Ty), ["speed"] = Given.Of(p.Speed),
        ["stats"] = new JsonObject { ["damage"] = Given.Of(p.Damage), ["pierce"] = Given.Of(p.Pierce) }, ["owner"] = p.Owner, ["src"] = p.Src, ["dead"] = p.Dead,
    };

    Projectile ReadProjectile(JsonElement e)
    {
        var kind = Given.Text(e, "kind", "");
        if (!Data.Projectiles.ContainsKey(kind) || Given.Get(e, "stats") is not { } stats || Given.Int(e, "owner") is var owner && (owner < NEUTRAL || owner >= Players.Length)) throw Given.Damaged;
        return new Projectile
        {
            Id = nextShot++, Kind = kind, X = Given.Num(e, "x"), Y = Given.Num(e, "y"), Sx = Given.Num(e, "sx"), Sy = Given.Num(e, "sy"), Target = Given.Int(e, "target"), Tx = Given.Num(e, "tx"), Ty = Given.Num(e, "ty"), Speed = Given.Num(e, "speed"),
            Damage = Given.Num(stats, "damage"), Pierce = Given.Num(stats, "pierce"), Owner = Given.Int(e, "owner"), Src = Given.Int(e, "src"), Dead = Given.Flag(e, "dead"),
        };
    }

    static JsonObject Of(Triggers t)
    {
        if (t == null) return null;
        var counters = new JsonObject();
        foreach (var (k, v) in t.Counters) counters[k] = Given.Of(v);
        var runs = new JsonObject();
        foreach (var (k, r) in t.Runs)
        {
            var run = new JsonObject();
            if (r.Done) run["done"] = true;
            if (r.Next != null) run["next"] = Given.Of(r.Next.Value);
            runs[k] = run;
        }
        return new()
        {
            ["list"] = Given.All(t.List, Script.Write), ["regions"] = Given.All(t.Regions, Scenario.WriteRegion), ["counters"] = counters, ["objectives"] = Given.All(t.Objectives, o => o ?? ""),
            ["countdown"] = t.Counting ? new JsonObject { ["at"] = Given.Of(t.CountdownAt), ["text"] = t.CountdownText ?? "" } : null, ["runs"] = runs, ["score"] = Scenario.WriteScore(t.Score),
        };
    }

    Triggers ReadTriggers(JsonElement e)
    {
        var t = new Triggers
        {
            List = Script.ReadAll(Loose.Get(e, "list"), Players.Length), Regions = Scenario.ReadRegions(Loose.Get(e, "regions"), Map.W), Score = Scenario.ReadScore(Loose.Get(e, "score")), Objectives = new string[Players.Length],
        };
        int i = 0;
        foreach (var o in Given.List(e, "objectives")) if (i < t.Objectives.Length) t.Objectives[i++] = o.ValueKind == JsonValueKind.String ? o.GetString() : "";
        if (Given.Get(e, "counters") is { ValueKind: JsonValueKind.Object } c) foreach (var p in c.EnumerateObject()) t.Counters[p.Name] = Given.Num(c, p.Name);
        if (Given.Get(e, "countdown") is { } down) (t.Counting, t.CountdownAt, t.CountdownText) = (true, Given.Num(down, "at"), Given.Text(down, "text", ""));
        if (Given.Get(e, "runs") is { ValueKind: JsonValueKind.Object } runs)
            foreach (var p in runs.EnumerateObject()) t.Runs[p.Name] = new Triggers.Run { Done = Given.Flag(p.Value, "done"), Next = Given.Has(p.Value, "next") ? Given.Num(p.Value, "next") : null };
        return t;
    }

    /// <summary>
    /// The game that a network game begins with: `game` of the server's 'start' message, which
    /// is what the browser gives to new Game(). Throws a FormatException if the map is no good.
    /// </summary>
    public static Game Open(JsonElement start)
    {
        var map = Given.Get(start, "scenario") is { } raw ? Scenario.Check(raw) : null;
        var given = Loose.List(Loose.Get(start, "players"), 8).ToArray();
        var setups = map?.Seats() ?? given.Select(_ => new PlayerSetup()).ToArray();
        if (setups.Length < 1) throw Given.Damaged;
        for (int i = 0; i < setups.Length && i < given.Length; i++)
        {
            var (s, e) = (setups[i], given[i]);
            if (Given.Text(e, "faction") is { } faction) s.Faction = faction;
            if (!Data.Factions.ContainsKey(s.Faction)) s.Faction = "human";
            s.Name = Given.Text(e, "name", s.Name);
            if (Given.Has(e, "team")) s.Team = Given.Int(e, "team");
            if (Given.Text(e, "controller") is { } who) s.Controller = ControllerOf(who);
            s.Difficulty = Given.Text(e, "difficulty", s.Difficulty);
            s.Might = Given.Int(e, "might", s.Might);
            if (Given.Has(e, "gold")) s.Gold = Given.Int(e, "gold");
            if (Given.Has(e, "wood")) s.Wood = Given.Int(e, "wood");
            if (Given.Has(e, "oil")) s.Oil = Given.Int(e, "oil");
        }
        uint seed = (uint)Given.Num(start, "seed");
        int me = Given.Int(start, "localPlayer");
        if (me < 0 || me >= setups.Length) throw Given.Damaged;
        if (map != null) return Play(map, seed, setups, Given.Text(start, "difficulty", "normal"), me);
        int size = Given.Int(start, "mapSize", 80);
        if (size is < 32 or > 256 || setups.Length > 4) throw Given.Damaged;
        var g = Battle(seed, setups, size, Given.Text(start, "map", "mainland"), Given.Text(start, "season"), Given.Flag(start, "heroes"));
        g.LocalPlayer = me;
        return g;
    }

    /// <summary>The whole game as the browser's version would save it.</summary>
    public JsonObject ToBrowser() => new()
    {
        ["version"] = BROWSER_VERSION, ["seed"] = Seed, ["difficulty"] = Difficulty, ["rng"] = Rng.State, ["time"] = Given.Of(Time), ["tick"] = Tick, ["nextId"] = NextId, ["elimination"] = Elimination, ["heroes"] = Heroes,
        ["winner"] = Winner, ["revealMap"] = RevealMap, ["localPlayer"] = LocalPlayer, ["needsCleanup"] = needsCleanup,
        ["map"] = new JsonObject { ["w"] = Map.W, ["h"] = Map.H, ["season"] = Map.Season, ["tiles"] = Pack.Close(Array.ConvertAll(Map.Tiles, t => (byte)t)), ["wood"] = Pack.Close(Map.Wood), ["variant"] = Pack.Close(Map.Variant) },
        ["players"] = Given.All(Players, Of), ["units"] = Given.All(Units, u => u.ToBrowser()), ["buildings"] = Given.All(Buildings, Of), ["unitGrid"] = PackGrid(UnitGrid), ["airGrid"] = PackGrid(AirGrid),
        ["projectiles"] = Given.All(Projectiles, Of), ["effects"] = new JsonArray(), ["fogs"] = Given.All(Fogs, f => Pack.Close(f.Explored)), ["ai"] = Given.All(Ais, a => a.ToBrowser()), ["triggers"] = Of(Triggers),
    };

    /// <summary>A game from the browser's version, seen by `me`. Nothing in it is trusted; throws a FormatException if it won't do.</summary>
    public static Game FromBrowser(JsonElement s, int me)
    {
        if (Given.Get(s, "version") is not { ValueKind: JsonValueKind.Number } v || v.GetDouble() != BROWSER_VERSION) throw new FormatException("This saved game comes from another version of the game.");
        try
        {
            return Rebuild(s, me);
        }
        catch (Exception e) when (e is not FormatException)
        {
            throw new FormatException("This saved game is damaged.", e);
        }
    }

    static Game Rebuild(JsonElement s, int me)
    {
        var m = Given.Get(s, "map") ?? throw Given.Damaged;
        int w = Given.Int(m, "w"), h = Given.Int(m, "h");
        if (w is < 16 or > 256 || h is < 16 or > 256) throw Given.Damaged;
        var g = new Game((uint)Given.Num(s, "seed"))
        {
            Difficulty = Given.Text(s, "difficulty", "normal"), Time = Given.Num(s, "time"), Tick = Given.Int(s, "tick"), NextId = Given.Int(s, "nextId", 1), Elimination = Given.Flag(s, "elimination", true), Heroes = Given.Flag(s, "heroes"),
            Winner = Given.Has(s, "winner") ? Given.Int(s, "winner") : null, RevealMap = Given.Flag(s, "revealMap"), LocalPlayer = me, needsCleanup = Given.Flag(s, "needsCleanup"),
            Players = Given.List(s, "players").Select(ReadPlayer).ToArray(),
        };
        if (me < 0 || me >= g.Players.Length) throw Given.Damaged;
        g.Rng.State = (uint)Given.Num(s, "rng");
        var season = Given.Text(m, "season", "");
        var map = new GameMap(w, h) { Season = Data.Seasons.ContainsKey(season) ? season : "summer" };
        var tiles = Pack.Open(Given.Text(m, "tiles"), w * h);
        if (Array.Exists(tiles, t => t > (byte)T.Dirt)) throw Given.Damaged;
        for (int i = 0; i < tiles.Length; i++) map.Tiles[i] = (T)tiles[i];
        Pack.Open(Given.Text(m, "wood"), w * h).CopyTo(map.Wood, 0);
        Pack.Open(Given.Text(m, "variant"), w * h).CopyTo(map.Variant, 0);
        g.SetMap(map);

        foreach (var e in Given.List(s, "units"))
        {
            var u = Unit.FromBrowser(e);
            if (u.Owner < 0 || u.Owner >= g.Players.Length || !map.InBounds(u.Tx, u.Ty) || (u.Moving && !map.InBounds(u.ToX, u.ToY)) || (u.Path != null && Array.Exists(u.Path, p => !map.InBounds(p.X, p.Y)))) throw Given.Damaged;
            g.Units.Add(u);
            g.entities.Add(u.Id, u);
            if (!u.Dead) g.Shelve(u);
        }
        foreach (var e in Given.List(s, "buildings"))
        {
            var b = ReadBuilding(e);
            if (b.Owner < NEUTRAL || b.Owner >= g.Players.Length || !map.InBounds(b.X, b.Y) || !map.InBounds(b.X + b.Size - 1, b.Y + b.Size - 1)) throw Given.Damaged;
            g.Buildings.Add(b);
            g.entities.Add(b.Id, b);
            if (b.Dead || b.Def.Flat) continue;
            for (int y = b.Y; y < b.Y + b.Size; y++) for (int x = b.X; x < b.X + b.Size; x++) g.BuildingGrid[y * w + x] = b.Id;
        }
        void Grid(string name, int[] grid)
        {
            var list = Given.Ints(s, name);
            for (int i = 0; i + 1 < list.Count; i += 2) grid[list[i]] = list[i + 1];
        }
        Grid("unitGrid", g.UnitGrid);
        Grid("airGrid", g.AirGrid);
        foreach (var e in Given.List(s, "projectiles")) g.Projectiles.Add(g.ReadProjectile(e));
        foreach (var e in Given.List(s, "ai")) g.Ais.Add(Ai.FromBrowser(g, e));
        if (Given.Get(s, "triggers") is { } triggers) g.Triggers = g.ReadTriggers(triggers);

        // Refreshes what is visible now without touching anything the rules read.
        var seen = g.Buildings.Select(b => b.SeenBy).ToArray();
        g.UpdateFog();
        for (int i = 0; i < seen.Length; i++) g.Buildings[i].SeenBy = seen[i];
        var fogs = Given.List(s, "fogs").Select(f => f.GetString()).ToArray();
        if (fogs.Length != g.Players.Length) throw Given.Damaged;
        if (!g.RevealMap) for (int i = 0; i < fogs.Length; i++) Pack.Open(fogs[i], w * h).CopyTo(g.Fogs[i].Explored, 0);
        return g;
    }

    /// <summary>
    /// One number for the state of the game, the same as checksum() of src/save.js gives:
    /// in a network game all computers compare it, whichever version they play.
    /// </summary>
    public uint NetSum()
    {
        uint h = 0x811c9dc5;
        void Add(double x)
        {
            ulong bits = BitConverter.DoubleToUInt64Bits(x);
            h = unchecked((h ^ (uint)bits) * 0x01000193);
            h = unchecked((h ^ (uint)(bits >> 32)) * 0x01000193);
            h ^= h >> 15;
        }
        Add(Tick);
        Add(Rng.State);
        Add(NextId);
        foreach (var p in Players)
        {
            Add(p.Gold);
            Add(p.Wood);
            Add(p.Oil);
            Add(p.Food);
        }
        foreach (var u in Units)
        {
            Add(u.Id);
            Add(u.Owner);
            Add(u.Hp);
            Add(u.X);
            Add(u.Y);
            Add(u.Cooldown);
            Add(u.Mana);
        }
        foreach (var b in Buildings)
        {
            Add(b.Id);
            Add(b.Hp);
            Add(b.Gold);
            Add(b.Oil);
            Add(b.Progress);
        }
        foreach (var p in Projectiles)
        {
            Add(p.X);
            Add(p.Y);
        }
        return h;
    }
}
