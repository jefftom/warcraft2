// The numbers of the game, read from data/rules.json, which tools/export_rules.mjs
// writes from src/config.js. Nothing in this folder knows about Godot.
using System;
using System.Collections.Generic;
using System.Text.Json;

namespace Kop.Rules;

public sealed class Cost
{
    public int Gold { get; set; }
    public int Wood { get; set; }
    public int Oil { get; set; }
    public double Time { get; set; }
}

public sealed class AttackDef
{
    public double Damage { get; set; }
    public double Pierce { get; set; }
    public int Range { get; set; }
    public double Cooldown { get; set; }
    public string Projectile { get; set; }
}

/// <summary>A kind of unit or building, as one faction has it.</summary>
public sealed class Def
{
    public string Type; // 'peasant', 'townhall'...: the role, the same for all factions
    public string Name { get; set; }
    public string Desc { get; set; } = "";
    public string Hotkey { get; set; } = "";
    public int Hp { get; set; }
    public double Armor { get; set; }
    public double Damage { get; set; }
    public double Pierce { get; set; }
    public int Range { get; set; }
    public int MinRange { get; set; }
    public double Cooldown { get; set; }
    public double Speed { get; set; }
    public int Sight { get; set; }
    public Cost Cost { get; set; } = new();
    public int Food { get; set; }
    public double Time { get; set; }
    public bool Worker { get; set; }
    public bool Siege { get; set; }
    public bool Machine { get; set; }
    public bool Special { get; set; }
    public bool Hero { get; set; }
    public string Projectile { get; set; }
    public string[] Requires { get; set; } = [];
    // Buildings.
    public int Size { get; set; } = 1;
    public string[] Depot { get; set; } = [];
    public string[] Trains { get; set; } = [];
    public string[] Research { get; set; } = [];
    public AttackDef Attack { get; set; }
    public bool Neutral { get; set; }
    public string Site { get; set; }
    public double Bonus { get; set; }
    public string Moves { get; set; }
}

public sealed class ResearchDef
{
    public string Name { get; set; }
    public string Desc { get; set; } = "";
    public string Hotkey { get; set; } = "";
    public Cost[] Levels { get; set; }
}

public sealed class FactionDefs
{
    public string Name { get; set; }
    public Dictionary<string, Def> Units { get; set; }
    public Dictionary<string, Def> Buildings { get; set; }
    public Dictionary<string, ResearchDef> Research { get; set; }
}

public sealed class ShotDef
{
    public double Speed { get; set; }
    public string Sound { get; set; }
    public double Splash { get; set; }
}

public sealed class Difficulty
{
    public string Label { get; set; }
    public double Think { get; set; }
    public int Workers { get; set; }
    public double FirstWave { get; set; }
    public int Wave { get; set; }
    public int WaveGrowth { get; set; }
    public double GatherBonus { get; set; }
    public int Menders { get; set; }
    public int Settlers { get; set; }
    public double Expand { get; set; }
}

public sealed class TradeDef
{
    public int Lot { get; set; }
    public Dictionary<string, int> Gold { get; set; }
    public Dictionary<string, int> Price { get; set; }
}

public sealed class TeamColor
{
    public string Main { get; set; }
    public string Dark { get; set; }
    public string Light { get; set; }
    public string Line { get; set; }
    public string Name { get; set; }
}

public sealed class RuleData
{
    public Dictionary<string, double> Numbers { get; set; }
    public TradeDef Trade { get; set; }
    public Cost Start { get; set; }
    public Dictionary<string, FactionDefs> Factions { get; set; }
    public Dictionary<string, ShotDef> Projectiles { get; set; }
    public Dictionary<string, Difficulty> Difficulty { get; set; }
    public Dictionary<string, TeamColor> TeamColors { get; set; }

    public int TreeWood, CarryAmount, MineGold, MaxFood, MaxQueue, RepairHp, HistoryEvery;
    public double MineTime, ChopTime, KnockTime, DepositTime, RepairPrice;

    public static RuleData Current { get; private set; }

    public static RuleData Load(string json)
    {
        var d = JsonSerializer.Deserialize<RuleData>(json, new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
        foreach (var f in d.Factions.Values)
        {
            foreach (var (type, def) in f.Units) def.Type = type;
            foreach (var (type, def) in f.Buildings) def.Type = type;
        }
        double N(string k) => d.Numbers[k];
        d.TreeWood = (int)N("TREE_WOOD");
        d.CarryAmount = (int)N("CARRY_AMOUNT");
        d.MineGold = (int)N("MINE_GOLD");
        d.MaxFood = (int)N("MAX_FOOD");
        d.MaxQueue = (int)N("MAX_QUEUE");
        d.RepairHp = (int)N("REPAIR_HP");
        d.HistoryEvery = (int)N("HISTORY_EVERY");
        d.MineTime = N("MINE_TIME");
        d.ChopTime = N("CHOP_TIME");
        d.KnockTime = N("KNOCK_TIME");
        d.DepositTime = N("DEPOSIT_TIME");
        d.RepairPrice = N("REPAIR_PRICE");
        if (N("TILE") != Util.TILE) throw new InvalidOperationException("The tile size has changed");
        Current = d;
        return d;
    }
}
