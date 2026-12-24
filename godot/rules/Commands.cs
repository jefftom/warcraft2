// Every order a player can give, as plain data: src/commands.js. Nothing in one is trusted.
using System;
using System.Collections.Generic;
using System.Linq;

namespace Kop.Rules;

public sealed class Command
{
    public string T { get; set; }
    public int[] Ids { get; set; }
    public int X { get; set; } = -1;
    public int Y { get; set; } = -1;
    public int Id { get; set; }
    public int Target { get; set; }
    public int Index { get; set; } = -1;
    public string Type { get; set; }
    public string Spell { get; set; }
    public string Res { get; set; }
    public int Only { get; set; }
    public bool Attack { get; set; }
    public bool Buy { get; set; }
    public bool Queue { get; set; }
}

public static class Commands
{
    const int MAX_UNITS = 200;
    static readonly HashSet<string> Queueable = ["smart", "move", "follow", "attack", "patrol", "explore", "repair", "gold", "wood", "oil", "build", "unload", "cast", "blast"];

    static List<Unit> Own(Game g, int owner, int[] ids)
    {
        var list = new List<Unit>();
        if (ids == null) return list;
        foreach (int id in ids.Take(MAX_UNITS).Distinct())
            if (g.Get(id) is Unit u && !u.Dead && !u.Hidden && u.Owner == owner) list.Add(u);
        return list;
    }

    static Building OwnBuilding(Game g, int owner, int id) => g.Get(id) is Building b && !b.Dead && b.Owner == owner ? b : null;

    public static bool Run(Game g, int owner, Command c)
    {
        if (owner < 0 || owner >= g.Players.Length || g.Players[owner].Defeated || g.Winner != null || c?.T == null) return false;
        g.Queueing = c.Queue && Queueable.Contains(c.T);
        try
        {
            return Carry(g, owner, c);
        }
        finally
        {
            g.Queueing = false;
        }
    }

    static bool Carry(Game g, int owner, Command c)
    {
        bool tile = g.Map.InBounds(c.X, c.Y);
        var target = g.Get(c.Target);
        // Nobody can point at somebody they haven't spotted.
        if (target != null && (target.Dead || !g.MakesOut(owner, target))) target = null;
        List<Unit> units = Own(g, owner, c.Ids);
        List<Unit> Workers() => units.Where(u => u.IsWorker).ToList();
        switch (c.T)
        {
            case "smart":
                return tile && g.CommandSmart(units, c.X, c.Y, target) != null;
            case "move":
                if (!tile) return false;
                g.CommandMove(units, c.X, c.Y, c.Attack);
                return true;
            case "follow":
                if (target == null) return false;
                foreach (var u in units) if (u != target) u.SetOrder(g, new Order { Type = OrderType.Move, Target = target.Id, Range = 1 });
                return true;
            case "patrol":
                if (!tile) return false;
                g.CommandPatrol(units.Where(u => (u.CanAttack && !u.IsBomb) || u.Def.Scout).ToList(), c.X, c.Y);
                return true;
            case "explore":
                units.RemoveAll(u => !u.Def.Scout);
                foreach (var u in units) u.SetOrder(g, new Order { Type = OrderType.Explore });
                return units.Count > 0;
            case "blast":
                return tile && g.CommandBlast(units, c.X, c.Y);
            case "oil":
                if (target is not Building { Type: "oilplatform" } rig || rig.Owner != owner) return false;
                g.CommandHarvestOil(units.Where(u => u.IsTanker).ToList(), rig);
                return true;
            case "board":
                return target is Unit { IsTransport: true } ship && ship.Owner == owner && g.CommandBoard(units, ship);
            case "unload":
                if (!tile) return false;
                g.CommandUnload(units.Where(u => u.IsTransport).ToList(), c.X, c.Y, c.Only);
                return true;
            case "cast":
                if (units.Count == 0 || !tile) return false;
                if (c.Spell == null) return g.CommandCast(units[0], c.X, c.Y);
                return RuleData.Current.Spells.ContainsKey(c.Spell) && g.CommandSpell(units[0], c.Spell, c.X, c.Y, target);
            case "keep":
                return OwnBuilding(g, owner, c.Id) is { } k && g.StartKeep(k);
            case "raze":
                if (OwnBuilding(g, owner, c.Id) is not { Def.Wall: true, Constructing: false } wall) return false;
                g.RazeWall(wall);
                return true;
            case "point":
                return tile && g.Point(owner, c.X, c.Y);
            case "repair":
                if (!g.CanRepair(owner, target)) return false;
                g.CommandRepair(Workers(), target);
                return true;
            case "attack":
                if (target == null) return false;
                g.CommandAttack(units, target);
                return true;
            case "stop":
                foreach (var u in units) u.SetOrder(g, null);
                foreach (int id in (c.Ids ?? []).Take(MAX_UNITS))
                    if (g.Get(id) is Unit u && !u.Dead && u.Owner == owner && u.Hidden && u.Order?.Type == OrderType.Construct) u.DropPlans(g);
                return true;
            case "hold":
                foreach (var u in units) u.SetOrder(g, new Order { Type = OrderType.Hold });
                return true;
            case "gold":
                if (target is not Building { Type: "goldmine" } mine) return false;
                g.CommandHarvestGold(Workers(), mine);
                return true;
            case "wood":
                if (!tile) return false;
                g.CommandHarvestWood(Workers(), c.X, c.Y);
                return true;
            case "return":
                g.CommandReturn(units.Where(u => u.IsWorker || u.IsTanker).ToList());
                return true;
            case "build":
                {
                    var u = units.FirstOrDefault();
                    // Somebody at work inside a building site can still take on the next one.
                    if (u == null && c.Queue && c.Ids?.Length > 0 && g.Get(c.Ids[0]) is Unit at && !at.Dead && at.Owner == owner && at.Order?.Type == OrderType.Construct) u = at;
                    return u != null && tile && c.Type != null && g.CommandBuild(u, c.Type, c.X, c.Y);
                }
            case "abort":
                if (OwnBuilding(g, owner, c.Id) is not { } site) return false;
                g.CancelConstruction(site);
                return true;
            case "train":
                return c.Type != null && OwnBuilding(g, owner, c.Id) is { } b && g.Train(b, c.Type);
            case "research":
                return c.Type != null && OwnBuilding(g, owner, c.Id) is { } s && g.Research(s, c.Type);
            case "trade":
                return OwnBuilding(g, owner, c.Id) is { } h && (c.Res ?? "wood") is "wood" or "oil" && g.Trade(h, c.Res ?? "wood", c.Buy);
            case "cancel":
                if (OwnBuilding(g, owner, c.Id) is not { } q) return false;
                g.CancelQueueItem(q, c.Index >= 0 ? c.Index : q.Queue.Count - 1);
                return true;
            case "rally":
                if (OwnBuilding(g, owner, c.Id) is not { } r || !tile) return false;
                r.HasRally = true;
                r.Rally = new Pt(c.X, c.Y);
                r.RallyEntity = target != null && target != r ? target.Id : 0;
                return true;
            case "surrender":
                g.Defeat(owner);
                g.CheckVictory();
                return true;
            default:
                return false;
        }
    }
}
