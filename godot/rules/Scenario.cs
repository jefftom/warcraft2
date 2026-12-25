// Hand-made maps: src/scenario.js. The files in data/maps are written by tools/export_maps.mjs.
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Kop.Rules;

public sealed class ScenarioPlayer
{
    public string Name { get; set; }
    public string Faction { get; set; }
    public int Team { get; set; }
    public string Controller { get; set; } // 'human', 'ai' or 'idle'
    public string Difficulty { get; set; }
    public int Gold { get; set; }
    public int Wood { get; set; }
    public int Oil { get; set; }
    public string[] Locked { get; set; } = [];
    public double Calm { get; set; }
    public bool Optional { get; set; }
}

public sealed class Placed
{
    public string Type { get; set; }
    public int Owner { get; set; }
    public int X { get; set; }
    public int Y { get; set; }
    public bool Invincible { get; set; }
    public bool Hold { get; set; }
    public bool Peaceful { get; set; }
    public bool Grown { get; set; }
    public int? Gold { get; set; }
    public int? Oil { get; set; }
}

public sealed class Region
{
    public string Name { get; set; }
    public int X { get; set; }
    public int Y { get; set; }
    public int W { get; set; }
    public int H { get; set; }
    [JsonIgnore] public Rect Rect => new(X, Y, W, H);
    [JsonIgnore] public Pt Centre => new(X + W / 2, Y + H / 2);
}

public sealed class Score
{
    public string Counter { get; set; }
    public string Label { get; set; }
}

public sealed partial class Scenario
{
    public int Format { get; set; }
    public string Name { get; set; }
    public string Description { get; set; } = "";
    public int Size { get; set; }
    public string Season { get; set; } = "summer";
    public string Tiles { get; set; }
    public ScenarioPlayer[] Players { get; set; }
    public Placed[] Entities { get; set; }
    public Region[] Regions { get; set; } = [];
    public Trigger[] Triggers { get; set; } = [];
    public bool Elimination { get; set; } = true;
    public bool Reveal { get; set; }
    public Score Score { get; set; }

    public static readonly JsonSerializerOptions Json = new() { PropertyNameCaseInsensitive = true, PropertyNamingPolicy = JsonNamingPolicy.CamelCase, DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingDefault };

    public static Scenario Read(string json)
    {
        var s = JsonSerializer.Deserialize<Scenario>(json, Json);
        if (s?.Format != 1) throw new FormatException("This is not a Kingdoms of Plastic map.");
        return s;
    }

    public int FirstPerson => Array.FindIndex(Players, p => p.Controller == "human");

    PlayerSetup Seat(ScenarioPlayer p) => new()
    {
        Name = p.Name,
        Faction = p.Faction,
        Team = p.Team,
        Difficulty = p.Difficulty ?? "normal",
        Controller = p.Controller switch { "human" => Controller.Human, "ai" => Controller.Ai, _ => Controller.Idle },
        Gold = p.Gold,
        Wood = p.Wood,
        Oil = p.Oil,
        Locked = p.Locked,
        Calm = p.Calm,
    };

    public PlayerSetup[] Seats() => Players.Select(Seat).ToArray();

    // How hard a tale is: the computer's level goes down or up by one, and its blows are weaker or stronger.
    static readonly string[] Levels = ["easy", "normal", "hard"];
    internal static int Might(string level) => level switch { "easy" => 65, "hard" => 130, _ => 100 };

    /// <summary>The players of a mission on a level.</summary>
    public PlayerSetup[] MissionSeats(string level)
    {
        var seats = Seats();
        int team = Players[FirstPerson].Team;
        foreach (var s in seats)
        {
            s.Difficulty = Levels[Math.Clamp(Array.IndexOf(Levels, s.Difficulty) + Array.IndexOf(Levels, level) - 1, 0, 2)];
            s.Might = s.Team == team ? 100 : Might(level);
        }
        return seats;
    }

    /// <summary>The players of a special map: one person, and the other seats stay empty.</summary>
    public PlayerSetup[] MapSeats(string level)
    {
        var seats = Seats();
        for (int i = 0; i < seats.Length; i++)
        {
            if (seats[i].Controller != Controller.Human) seats[i].Might = Might(level);
            else if (i != FirstPerson) seats[i].Controller = Controller.None;
        }
        return seats;
    }
}

public sealed partial class Game
{
    public Triggers Triggers;
    /// <summary>The level somebody chose: 'easy', 'normal' or 'hard'.</summary>
    public string Difficulty = "normal";

    /// <summary>A hand-made map, with `setups` in its seats.</summary>
    public static Game Play(Scenario s, uint seed, PlayerSetup[] setups, string difficulty = "normal", int localPlayer = 0)
    {
        var g = new Game(seed) { Difficulty = difficulty, LocalPlayer = localPlayer };
        g.AddPlayers(setups);
        var map = new GameMap(s.Size, s.Size) { Season = s.Season };
        var tiles = Pack.Open(s.Tiles, s.Size * s.Size);
        for (int i = 0; i < tiles.Length; i++)
        {
            map.Tiles[i] = (T)tiles[i];
            map.Wood[i] = map.Tiles[i] == T.Tree ? (byte)Data.TreeWood : (byte)0;
            map.Variant[i] = (byte)Math.Floor(g.Rng.Next() * 256);
        }
        g.SetMap(map);
        g.Elimination = s.Elimination;
        g.RevealMap = s.Reveal;
        // Nobody took this seat: its units stay off the map.
        foreach (var p in g.Players) if (p.Controller == Controller.None) p.Defeated = true;
        foreach (var e in s.Entities) g.Put(e);
        g.Triggers = new Triggers { List = s.Triggers, Regions = s.Regions, Score = s.Score, Objectives = new string[setups.Length] };
        g.Begin(setups);
        return g;
    }

    void Put(Placed e)
    {
        if (e.Owner != NEUTRAL && Players[e.Owner].Defeated) return;
        if (Data.Factions["human"].Units.TryGetValue(e.Type, out var def))
        {
            if (!IsPassable(e.X, e.Y, def.Moves) || UnitAt(e.X, e.Y, def.Moves) != null) return;
            var u = AddUnit(e.Type, e.Owner, e.X, e.Y);
            u.Invincible = e.Invincible;
            u.Peaceful = e.Peaceful;
            if (e.Hold) u.SetOrder(this, new Order { Type = OrderType.Hold });
            return;
        }
        if (!Data.Factions["human"].Buildings.TryGetValue(e.Type, out def)) return;
        bool oily = e.Type is "oilpatch" or "oilplatform";
        for (int y = e.Y; y < e.Y + def.Size; y++)
            for (int x = e.X; x < e.X + def.Size; x++)
            {
                bool sea = IsPassable(x, y, Moves.Sea);
                if (!(oily ? sea : IsPassable(x, y) || (def.Site == "shore" && sea))) return;
            }
        var b = AddBuilding(e.Type, e.Owner, e.X, e.Y);
        if (e.Grown) b.Promote();
        b.Invincible = e.Invincible;
        if (e.Type == "goldmine") b.Gold = e.Gold ?? Data.MineGold;
        if (oily) b.Oil = e.Oil ?? Data.PatchOil;
    }
}

/// <summary>Byte arrays as "value*count" runs, for maps are mostly long stretches of one tile: src/pack.js.</summary>
public static class Pack
{
    const string DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz";

    static string Write(int v)
    {
        var s = "";
        do s = DIGITS[v % 36] + s; while ((v /= 36) > 0);
        return s;
    }

    static int Read(ReadOnlySpan<char> s)
    {
        int v = 0;
        foreach (char c in s)
        {
            int d = DIGITS.IndexOf(c);
            if (d < 0 || v > 10_000_000) return -1;
            v = v * 36 + d;
        }
        return s.Length > 0 ? v : -1;
    }

    public static string Close(byte[] bytes)
    {
        var parts = new List<string>();
        for (int i = 0; i < bytes.Length;)
        {
            int n = 1;
            while (i + n < bytes.Length && bytes[i + n] == bytes[i]) n++;
            parts.Add(n > 1 ? $"{Write(bytes[i])}*{Write(n)}" : Write(bytes[i]));
            i += n;
        }
        return string.Join(' ', parts);
    }

    public static byte[] Open(string text, int length)
    {
        var bytes = new byte[length];
        int i = 0;
        foreach (var run in (text ?? "").Split(' '))
        {
            int star = run.IndexOf('*');
            int value = Read(star < 0 ? run : run.AsSpan(0, star)), n = star < 0 ? 1 : Read(run.AsSpan(star + 1));
            if (value is < 0 or > 255 || n < 1 || i + n > length) throw new FormatException("The map data is damaged.");
            Array.Fill(bytes, (byte)value, i, n);
            i += n;
        }
        if (i != length) throw new FormatException("The map data is damaged.");
        return bytes;
    }
}
