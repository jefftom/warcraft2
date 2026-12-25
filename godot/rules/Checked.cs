// Hand-made maps from a file or from somebody else's computer, checked and tidied as in
// checkScenario() of src/scenario.js: both versions have to make the same map of the same file.
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace Kop.Rules;

/// <summary>What each condition and action of a map's scripts holds: the tables of src/triggers.js.</summary>
public static class Script
{
    public static readonly Dictionary<string, (string Name, string Kind)[]> Conditions = new()
    {
        ["time"] = [("seconds", "number")],
        ["every"] = [("seconds", "number")],
        ["unitsIn"] = [("owner", "owner"), ("unit", "unit"), ("region", "region"), ("op", "op"), ("count", "number")],
        ["owns"] = [("owner", "owner"), ("what", "type"), ("op", "op"), ("count", "number")],
        ["resource"] = [("owner", "owner"), ("what", "res"), ("op", "op"), ("count", "number")],
        ["hurt"] = [("owner", "owner"), ("unit", "unit"), ("percent", "number")],
        ["kills"] = [("owner", "owner"), ("op", "op"), ("count", "number")],
        ["counter"] = [("name", "name"), ("op", "op"), ("count", "number")],
        ["countdown"] = [],
    };

    public static readonly Dictionary<string, (string Name, string Kind)[]> Actions = new()
    {
        ["talk"] = [("to", "to"), ("who", "who"), ("text", "text"), ("clip", "clip")],
        ["say"] = [("to", "to"), ("text", "text")],
        ["objective"] = [("to", "to"), ("text", "text")],
        ["look"] = [("to", "to"), ("region", "region")],
        ["spawn"] = [("owner", "owner"), ("unit", "unit"), ("count", "number"), ("region", "region"), ("peaceful", "flag")],
        ["order"] = [("owner", "owner"), ("unit", "unit"), ("region", "region"), ("goto", "region"), ("attack", "flag")],
        ["teleport"] = [("owner", "owner"), ("unit", "unit"), ("region", "region"), ("goto", "region")],
        ["kill"] = [("owner", "owner"), ("unit", "unit"), ("region", "region")],
        ["heal"] = [("owner", "owner"), ("unit", "unit"), ("region", "region")],
        ["join"] = [("owner", "owner"), ("unit", "unit"), ("region", "region"), ("to", "owner")],
        ["ally"] = [("owner", "owner"), ("to", "owner")],
        ["wake"] = [("owner", "owner")],
        ["show"] = [("to", "to"), ("region", "region")],
        ["flood"] = [("region", "region")],
        ["blast"] = [("region", "region")],
        ["give"] = [("to", "to"), ("gold", "whole"), ("wood", "whole"), ("oil", "whole")],
        ["set"] = [("name", "name"), ("count", "number")],
        ["add"] = [("name", "name"), ("count", "number")],
        ["countdown"] = [("seconds", "number"), ("text", "text")],
        ["win"] = [("owner", "owner")],
        ["lose"] = [("owner", "owner")],
    };

    static readonly string[] Speakers = ["thorne", "wren", "gorra", "mog", "regent", "peasant", "footman", "peon", "grunt", "ilsabet", "nettle", "forager", "briar", "narrator"];
    static readonly Dictionary<string, System.Reflection.PropertyInfo> props = typeof(Part).GetProperties().ToDictionary(p => char.ToLowerInvariant(p.Name[0]) + p.Name[1..]);

    /// <summary>One condition or action of a map with so many players, or null if this game doesn't know it.</summary>
    public static Part Read(Dictionary<string, (string Name, string Kind)[]> kinds, JsonElement c, int players)
    {
        var type = Loose.Text(c, "type", 40);
        if (!kinds.TryGetValue(type, out var fields)) return null;
        var human = RuleData.Current.Factions["human"];
        var p = new Part { Type = type };
        foreach (var (name, kind) in fields)
        {
            var said = Loose.Text(c, name, 300);
            object v = kind switch
            {
                "number" => Loose.Number(c, name),
                "whole" => Util.Round(Loose.Number(c, name)),
                "text" => said,
                "name" => Loose.Text(c, name, 40, "counter") is { Length: > 0 } n ? n : "counter",
                "flag" => Loose.Flag(c, name),
                "res" => said is "gold" or "wood" or "oil" ? said : "gold",
                "who" => said == "edda" ? "thorne" : Speakers.Contains(said) ? said : "narrator",
                "clip" => new string(Loose.Text(c, name, 40).Where(ch => ch is >= 'a' and <= 'z' or >= '0' and <= '9' or '_').ToArray()),
                "op" => said is ">=" or "<=" or "=" ? said : ">=",
                "owner" => said == "me" ? Part.ME : Loose.Int(c, name, 0, players - 1, 0),
                "to" => said == "me" ? Part.ME : said == "all" ? Part.ALL : Loose.Int(c, name, 0, players - 1, 0),
                "unit" => human.Units.ContainsKey(said) ? said : "any",
                "type" => human.Units.ContainsKey(said) || human.Buildings.ContainsKey(said) || said is "units" or "buildings" ? said : "any",
                _ => Loose.Text(c, name, 40), // a region
            };
            props[name].SetValue(p, v);
        }
        if (type is "every" or "countdown" && fields.Length > 0) p.Seconds = Math.Max(0.1, p.Seconds);
        return p;
    }

    static JsonObject Write(Dictionary<string, (string Name, string Kind)[]> kinds, Part p)
    {
        var o = new JsonObject { ["type"] = p.Type };
        foreach (var (name, kind) in kinds[p.Type])
            o[name] = props[name].GetValue(p) switch
            {
                int who when kind is "owner" or "to" => who == Part.ME ? "me" : who == Part.ALL ? "all" : who,
                int n => n,
                double d => d,
                bool b => b,
                string s => s,
                _ => "",
            };
        return o;
    }

    /// <summary>A trigger with every field that it has: the browser takes a missing number for no number, not for 0.</summary>
    public static JsonObject Write(Trigger t) => new()
    {
        ["name"] = t.Name ?? "",
        ["each"] = t.Each,
        ["repeat"] = t.Repeat,
        ["when"] = new JsonArray(t.When.Select(c => (JsonNode)Write(Conditions, c)).ToArray()),
        ["then"] = new JsonArray(t.Then.Select(a => (JsonNode)Write(Actions, a)).ToArray()),
    };

    public static Trigger[] ReadAll(JsonElement list, int players, int most = 300, int parts = 40) => Loose.List(list, most).Select((t, i) => new Trigger
    {
        Name = Loose.Text(t, "name", 60, $"Trigger {i + 1}"),
        Each = Loose.Flag(t, "each"),
        Repeat = Loose.Flag(t, "repeat"),
        When = Loose.List(Loose.Get(t, "when"), parts).Select(c => Read(Conditions, c, players)).Where(c => c != null).ToArray(),
        Then = Loose.List(Loose.Get(t, "then"), parts).Select(a => Read(Actions, a, players)).Where(a => a != null).ToArray(),
    }).ToArray();
}

/// <summary>Takes from JSON what fits and something harmless for the rest.</summary>
public static class Loose
{
    public static JsonElement Get(JsonElement e, string name)
    {
        try
        {
            return e.ValueKind == JsonValueKind.Object && e.TryGetProperty(name, out var v) ? v : default;
        }
        catch (InvalidOperationException)
        {
            return default; // half a character in one of the names
        }
    }

    public static string Text(JsonElement e, string name, int most, string or = "") => Text(Get(e, name), most, or);

    public static string Text(JsonElement v, int most, string or = "")
    {
        if (v.ValueKind != JsonValueKind.String) return or;
        string s;
        try
        {
            s = v.GetString();
        }
        catch (InvalidOperationException)
        {
            return or; // half a character
        }
        return s.Length <= most ? s : s[..most];
    }

    static bool Finite(JsonElement v, out double d)
    {
        d = 0;
        return v.ValueKind == JsonValueKind.Number && v.TryGetDouble(out d) && double.IsFinite(d);
    }

    public static double Number(JsonElement e, string name) => Finite(Get(e, name), out double d) ? Math.Min(1e6, Math.Max(-1e6, d)) : 0;
    public static int Int(JsonElement e, string name, int least, int most, int or) => Finite(Get(e, name), out double d) ? (int)Math.Min(most, Math.Max(least, Math.Floor(d + 0.5))) : or;

    public static bool Whole(JsonElement e, string name, out int n)
    {
        n = 0;
        if (!Finite(Get(e, name), out double d) || d != Math.Floor(d) || Math.Abs(d) > 1e9) return false;
        n = (int)d;
        return true;
    }

    /// <summary>What JavaScript takes for true.</summary>
    public static bool Flag(JsonElement e, string name)
    {
        var v = Get(e, name);
        return v.ValueKind switch
        {
            JsonValueKind.True or JsonValueKind.Object or JsonValueKind.Array => true,
            JsonValueKind.String => Text(e, name, 1, "?") != "",
            JsonValueKind.Number => v.TryGetDouble(out double d) && d != 0,
            _ => false,
        };
    }

    public static IEnumerable<JsonElement> List(JsonElement v, int most) => v.ValueKind != JsonValueKind.Array ? [] : v.EnumerateArray().Take(most).Where(x => x.ValueKind is JsonValueKind.Object or JsonValueKind.Array);
}

public sealed partial class Scenario
{
    const int MAX_PLAYERS = 5, MAX_PEOPLE = 4, MAX_ENTITIES = 1500, MAX_REGIONS = 200;
    static readonly int[] Sizes = [32, 48, 64, 80, 96, 128];

    /// <summary>The map in this JSON, with nothing in it that the game doesn't know. Throws a FormatException if it can't be played at all.</summary>
    public static Scenario Check(JsonElement raw)
    {
        if (raw.ValueKind != JsonValueKind.Object || !Loose.Whole(raw, "format", out int format) || format != 1) throw new FormatException("This is not a Kingdoms of Plastic map.");
        if (!Loose.Whole(raw, "size", out int size) || Array.IndexOf(Sizes, size) < 0) throw new FormatException("The map has a size this game does not support.");
        var tiles = Pack.Open(Loose.Text(raw, "tiles", int.MaxValue), size * size);
        if (Array.Exists(tiles, t => t > (byte)T.Dirt)) throw new FormatException("The map has terrain this game does not know.");
        var data = RuleData.Current;
        var human = data.Factions["human"];

        var players = Loose.List(Loose.Get(raw, "players"), MAX_PLAYERS).Select((p, i) =>
        {
            string faction = Loose.Text(p, "faction", 40), who = Loose.Text(p, "controller", 40), level = Loose.Text(p, "difficulty", 40);
            var locked = Loose.Get(p, "locked");
            return new ScenarioPlayer
            {
                Name = Loose.Text(p, "name", 24, $"Player {i + 1}"),
                Faction = data.Factions.ContainsKey(faction) ? faction : "human",
                Team = Loose.Int(p, "team", 0, MAX_PLAYERS - 1, i),
                Controller = who is "ai" or "idle" || (who == "human" && i < MAX_PEOPLE) ? who : i < MAX_PEOPLE ? "human" : "idle",
                Difficulty = data.Difficulty.ContainsKey(level) ? level : "normal",
                Gold = Loose.Int(p, "gold", 0, 100000, 0),
                Wood = Loose.Int(p, "wood", 0, 100000, 0),
                Oil = Loose.Int(p, "oil", 0, 100000, 0),
                Locked = locked.ValueKind != JsonValueKind.Array ? [] : locked.EnumerateArray().Where(t => t.ValueKind == JsonValueKind.String).Select(t => t.GetString()).Where(t => human.Units.ContainsKey(t) || human.Buildings.ContainsKey(t)).Take(40).ToArray(),
                Calm = Loose.Int(p, "calm", 0, 7200, 0),
                Optional = Loose.Flag(p, "optional"),
            };
        }).ToArray();
        if (!Array.Exists(players, p => p.Controller == "human")) throw new FormatException("The map needs at least one player that a person can play.");

        var entities = new List<Placed>();
        foreach (var e in Loose.List(Loose.Get(raw, "entities"), MAX_ENTITIES))
        {
            var type = Loose.Text(e, "type", 40);
            bool isUnit = human.Units.ContainsKey(type);
            if (!isUnit && !human.Buildings.ContainsKey(type)) continue;
            var def = isUnit ? human.Units[type] : human.Buildings[type];
            int wide = isUnit ? 1 : def.Size;
            int owner = !isUnit && def.Neutral ? Game.NEUTRAL : Loose.Int(e, "owner", 0, players.Length - 1, 0);
            if (!Loose.Whole(e, "x", out int x) || !Loose.Whole(e, "y", out int y) || x < 0 || y < 0 || x + wide > size || y + wide > size) continue;
            entities.Add(new Placed
            {
                Type = type,
                Owner = owner,
                X = x,
                Y = y,
                Invincible = Loose.Flag(e, "invincible"),
                Hold = isUnit && Loose.Flag(e, "hold"),
                Peaceful = isUnit && Loose.Flag(e, "peaceful"),
                Grown = !isUnit && def.Keep != null && Loose.Flag(e, "grown"),
                Gold = type == "goldmine" ? Loose.Int(e, "gold", 10, 1000000, data.MineGold) : null,
                Oil = type is "oilpatch" or "oilplatform" ? Loose.Int(e, "oil", 10, 1000000, data.PatchOil) : null,
            });
        }

        var regions = ReadRegions(Loose.Get(raw, "regions"), size);
        var name = Loose.Text(raw, "name", 60, "Untitled map");
        var season = Loose.Text(raw, "season", 40);
        return new Scenario
        {
            Format = 1,
            Name = name != "" ? name : "Untitled map",
            Description = Loose.Text(raw, "description", 400),
            Size = size,
            Season = data.Seasons.ContainsKey(season) ? season : "summer",
            Tiles = Pack.Close(tiles),
            Players = players,
            Entities = entities.ToArray(),
            Regions = regions,
            Triggers = Script.ReadAll(Loose.Get(raw, "triggers"), players.Length),
            Elimination = Loose.Get(raw, "elimination").ValueKind != JsonValueKind.False,
            Reveal = Loose.Flag(raw, "reveal"),
            Score = ReadScore(Loose.Get(raw, "score")),
        };
    }

    internal static Region[] ReadRegions(JsonElement list, int size) => Loose.List(list, MAX_REGIONS).Select((r, i) =>
    {
        int x = Loose.Int(r, "x", 0, size - 1, 0), y = Loose.Int(r, "y", 0, size - 1, 0);
        return new Region { Name = Loose.Text(r, "name", 40, $"region {i + 1}"), X = x, Y = y, W = Loose.Int(r, "w", 1, size - x, 1), H = Loose.Int(r, "h", 1, size - y, 1) };
    }).ToArray();

    internal static Score ReadScore(JsonElement s)
    {
        var counter = Loose.Text(s, "counter", 40);
        if (counter == "") return null;
        var label = Loose.Text(s, "label", 40, "Result");
        return new Score { Counter = counter, Label = label != "" ? label : "Result" };
    }

    /// <summary>The map as the browser's version keeps it, for sending it to others.</summary>
    public JsonObject Write()
    {
        JsonObject Entity(Placed e)
        {
            var o = new JsonObject { ["type"] = e.Type, ["owner"] = e.Owner, ["x"] = e.X, ["y"] = e.Y };
            if (e.Invincible) o["invincible"] = true;
            if (e.Hold) o["hold"] = true;
            if (e.Peaceful) o["peaceful"] = true;
            if (e.Grown) o["grown"] = true;
            if (e.Gold != null) o["gold"] = e.Gold;
            if (e.Oil != null) o["oil"] = e.Oil;
            return o;
        }
        return new JsonObject
        {
            ["format"] = Format,
            ["name"] = Name,
            ["description"] = Description,
            ["size"] = Size,
            ["season"] = Season,
            ["tiles"] = Tiles,
            ["players"] = new JsonArray(Players.Select(p => (JsonNode)new JsonObject
            {
                ["name"] = p.Name,
                ["faction"] = p.Faction,
                ["team"] = p.Team,
                ["controller"] = p.Controller,
                ["difficulty"] = p.Difficulty ?? "normal",
                ["gold"] = p.Gold,
                ["wood"] = p.Wood,
                ["oil"] = p.Oil,
                ["locked"] = new JsonArray(p.Locked.Select(t => (JsonNode)t).ToArray()),
                ["calm"] = p.Calm,
                ["optional"] = p.Optional,
            }).ToArray()),
            ["entities"] = new JsonArray(Entities.Select(e => (JsonNode)Entity(e)).ToArray()),
            ["regions"] = new JsonArray(Regions.Select(r => (JsonNode)WriteRegion(r)).ToArray()),
            ["triggers"] = new JsonArray(Triggers.Select(t => (JsonNode)Script.Write(t)).ToArray()),
            ["elimination"] = Elimination,
            ["reveal"] = Reveal,
            ["score"] = WriteScore(Score),
        };
    }

    internal static JsonObject WriteRegion(Region r) => new() { ["name"] = r.Name, ["x"] = r.X, ["y"] = r.Y, ["w"] = r.W, ["h"] = r.H };
    internal static JsonObject WriteScore(Score s) => s == null ? null : new() { ["counter"] = s.Counter, ["label"] = s.Label };
}
