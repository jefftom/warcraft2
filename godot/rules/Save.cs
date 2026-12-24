// Saved games: the whole state of the rules as JSON, down to the random numbers, so that a
// loaded game goes on exactly as the first would have. Replays and network games use the same.
// Every field of units, buildings, players and the rest is written by itself; one that needn't
// be, or can't, is marked [Skip].
using System;
using System.Collections;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace Kop.Rules;

[AttributeUsage(AttributeTargets.Field)]
public sealed class SkipAttribute : Attribute;

/// <summary>Turns plain objects into JSON and back, field by field.</summary>
static class Packer
{
    static readonly ConcurrentDictionary<Type, FieldInfo[]> known = [];

    static FieldInfo[] FieldsOf(Type type) => known.GetOrAdd(type, t =>
    {
        var list = new List<FieldInfo>();
        for (var at = t; at != null && at != typeof(object); at = at.BaseType)
            list.AddRange(at.GetFields(BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly).Where(f => f.GetCustomAttribute<SkipAttribute>() == null));
        return list.ToArray();
    });

    // What comes from files made of properties: triggers, regions, orders on their way.
    static bool IsFile(Type t) => t == typeof(Trigger[]) || t == typeof(Region[]) || t == typeof(Score) || t == typeof(Command);

    public static JsonNode Pack(object o, Type t)
    {
        if (o == null) return null;
        t = Nullable.GetUnderlyingType(t) ?? t;
        if (t == typeof(int)) return JsonValue.Create((int)o);
        if (t == typeof(uint)) return JsonValue.Create((uint)o);
        if (t == typeof(bool)) return JsonValue.Create((bool)o);
        if (t == typeof(string)) return JsonValue.Create((string)o);
        if (t == typeof(double)) return double.IsFinite((double)o) ? JsonValue.Create((double)o) : JsonValue.Create(((double)o).ToString(CultureInfo.InvariantCulture));
        if (t.IsEnum) return JsonValue.Create(Convert.ToInt32(o));
        if (IsFile(t)) return JsonSerializer.SerializeToNode(o, t, Scenario.Json);
        if (o is IDictionary d)
        {
            var value = t.GetGenericArguments()[1];
            var all = new JsonObject();
            foreach (DictionaryEntry e in d) all[(string)e.Key] = Pack(e.Value, value);
            return all;
        }
        if (o is IEnumerable list)
        {
            var of = Inner(t);
            var all = new JsonArray();
            foreach (var x in list) all.Add(Pack(x, of));
            return all;
        }
        var made = new JsonObject();
        foreach (var f in FieldsOf(t))
        {
            var v = f.GetValue(o);
            if (v != null) made[f.Name] = Pack(v, f.FieldType);
        }
        return made;
    }

    static Type Inner(Type t) => t.IsArray ? t.GetElementType() : t.GetGenericArguments()[0];

    public static object Unpack(JsonNode n, Type t)
    {
        if (n == null) return null;
        t = Nullable.GetUnderlyingType(t) ?? t;
        if (t == typeof(int)) return n.GetValue<int>();
        if (t == typeof(uint)) return n.GetValue<uint>();
        if (t == typeof(bool)) return n.GetValue<bool>();
        if (t == typeof(string)) return n.GetValue<string>();
        if (t == typeof(double)) return n.GetValueKind() == JsonValueKind.String ? double.Parse(n.GetValue<string>(), CultureInfo.InvariantCulture) : n.GetValue<double>();
        if (t.IsEnum) return Enum.ToObject(t, n.GetValue<int>());
        if (IsFile(t)) return n.Deserialize(t, Scenario.Json);
        if (typeof(IDictionary).IsAssignableFrom(t))
        {
            var d = (IDictionary)Activator.CreateInstance(t);
            foreach (var (k, v) in n.AsObject()) d[k] = Unpack(v, t.GetGenericArguments()[1]);
            return d;
        }
        if (n is JsonArray list)
        {
            var of = Inner(t);
            if (t.IsArray)
            {
                var array = Array.CreateInstance(of, list.Count);
                for (int i = 0; i < list.Count; i++) array.SetValue(Unpack(list[i], of), i);
                return array;
            }
            var made = Activator.CreateInstance(t);
            var add = t.GetMethod("Add", [of]);
            foreach (var x in list) add.Invoke(made, [Unpack(x, of)]);
            return made;
        }
        var o = RuntimeHelpers.GetUninitializedObject(t);
        Fill(n.AsObject(), o);
        return o;
    }

    public static void Fill(JsonObject n, object o)
    {
        foreach (var f in FieldsOf(o.GetType())) if (n.TryGetPropertyValue(f.Name, out var v) && v != null) f.SetValue(o, Unpack(v, f.FieldType));
    }
}

public sealed partial class Game
{
    /// <summary>Goes up whenever saved games or orders mean something else than before.</summary>
    public const int VERSION = 1;

    static JsonArray PackGrid(int[] grid)
    {
        var list = new JsonArray();
        for (int i = 0; i < grid.Length; i++)
        {
            if (grid[i] == 0) continue;
            list.Add(i);
            list.Add(grid[i]);
        }
        return list;
    }

    static void UnpackGrid(JsonNode n, int[] grid)
    {
        var list = n.AsArray();
        for (int i = 0; i < list.Count; i += 2) grid[(int)list[i]] = (int)list[i + 1];
    }

    static JsonArray PackAll<X>(IEnumerable<X> list) => (JsonArray)Packer.Pack(list, typeof(List<X>));
    static List<X> UnpackAll<X>(JsonNode n) => (List<X>)Packer.Unpack(n, typeof(List<X>));

    /// <summary>The complete state of the game.</summary>
    public JsonObject Save() => new()
    {
        ["version"] = VERSION,
        ["rules"] = RuleData.Current.Hash,
        ["seed"] = Seed,
        ["difficulty"] = Difficulty,
        ["rng"] = Rng.State,
        ["time"] = Time,
        ["tick"] = Tick,
        ["nextId"] = NextId,
        ["nextShot"] = nextShot,
        ["elimination"] = Elimination,
        ["heroes"] = Heroes,
        ["winner"] = Winner,
        ["revealMap"] = RevealMap,
        ["localPlayer"] = LocalPlayer,
        ["needsCleanup"] = needsCleanup,
        ["map"] = new JsonObject
        {
            ["w"] = Map.W,
            ["h"] = Map.H,
            ["season"] = Map.Season,
            ["tiles"] = Pack.Close(Array.ConvertAll(Map.Tiles, t => (byte)t)),
            ["wood"] = Pack.Close(Map.Wood),
            ["variant"] = Convert.ToBase64String(Map.Variant),
        },
        ["players"] = PackAll(Players),
        ["units"] = PackAll(Units),
        ["buildings"] = PackAll(Buildings),
        ["projectiles"] = PackAll(Projectiles),
        ["unitGrid"] = PackGrid(UnitGrid),
        ["airGrid"] = PackGrid(AirGrid),
        ["fogs"] = new JsonArray(Fogs.Select(f => (JsonNode)Pack.Close(f.Explored)).ToArray()),
        ["ai"] = new JsonArray(Ais.Select(a => Packer.Pack(a, typeof(Ai))).ToArray()),
        ["triggers"] = Triggers == null ? null : Packer.Pack(Triggers, typeof(Triggers)),
    };

    /// <summary>Rebuilds a game from what Save() wrote. Throws a FormatException with a message for the player.</summary>
    public static Game Load(JsonNode s)
    {
        if (s is not JsonObject || (int?)s["version"] != VERSION || (string)s["rules"] != RuleData.Current.Hash) throw new FormatException("This saved game comes from another version of the game.");
        try
        {
            return Rebuild(s);
        }
        catch (Exception e) when (e is not FormatException)
        {
            throw new FormatException("This saved game is damaged.", e);
        }
    }

    static Game Rebuild(JsonNode s)
    {
        var g = new Game((uint)s["seed"])
        {
            Difficulty = (string)s["difficulty"],
            Time = (double)s["time"],
            Tick = (int)s["tick"],
            NextId = (int)s["nextId"],
            nextShot = (int)s["nextShot"],
            Elimination = (bool)s["elimination"],
            Heroes = (bool)s["heroes"],
            Winner = (int?)s["winner"],
            RevealMap = (bool)s["revealMap"],
            LocalPlayer = (int)s["localPlayer"],
            needsCleanup = (bool)s["needsCleanup"],
            Players = UnpackAll<Player>(s["players"]).ToArray(),
            Units = UnpackAll<Unit>(s["units"]),
            Buildings = UnpackAll<Building>(s["buildings"]),
            Projectiles = UnpackAll<Projectile>(s["projectiles"]),
        };
        g.Rng.State = (uint)s["rng"];
        var m = s["map"];
        int w = (int)m["w"], h = (int)m["h"];
        if (w is < 16 or > 256 || h is < 16 or > 256) throw new FormatException("This saved game is damaged.");
        var map = new GameMap(w, h) { Season = (string)m["season"] };
        var tiles = Pack.Open((string)m["tiles"], w * h);
        for (int i = 0; i < tiles.Length; i++) map.Tiles[i] = (T)tiles[i];
        Pack.Open((string)m["wood"], w * h).CopyTo(map.Wood, 0);
        Convert.FromBase64String((string)m["variant"]).CopyTo(map.Variant, 0);
        g.SetMap(map);
        foreach (var u in g.Units)
        {
            u.Def = Data.Factions[u.Faction].Units[u.Type];
            u.shelf = -1;
            g.entities[u.Id] = u;
            if (!u.Dead) g.Shelve(u);
        }
        foreach (var b in g.Buildings)
        {
            var def = Data.Factions[b.Faction].Buildings[b.Type];
            b.Def = b.Tier == 2 ? def.Keep : def;
            g.entities[b.Id] = b;
            if (b.Dead || b.Def.Flat) continue;
            for (int y = b.Y; y < b.Y + b.Size; y++) for (int x = b.X; x < b.X + b.Size; x++) g.BuildingGrid[y * w + x] = b.Id;
        }
        UnpackGrid(s["unitGrid"], g.UnitGrid);
        UnpackGrid(s["airGrid"], g.AirGrid);
        foreach (var a in s["ai"].AsArray())
        {
            var ai = new Ai(g, (int)a["Owner"], (string)a["Difficulty"]);
            Packer.Fill(a.AsObject(), ai);
            g.Ais.Add(ai);
        }
        if (s["triggers"] is JsonObject t) g.Triggers = (Triggers)Packer.Unpack(t, typeof(Triggers));

        // Refreshes what is visible now without touching anything the rules read.
        var seen = g.Buildings.Select(b => b.SeenBy).ToArray();
        g.UpdateFog();
        for (int i = 0; i < seen.Length; i++) g.Buildings[i].SeenBy = seen[i];
        if (!g.RevealMap) for (int i = 0; i < g.Fogs.Length; i++) Pack.Open((string)s["fogs"][i], w * h).CopyTo(g.Fogs[i].Explored, 0);
        return g;
    }
}
