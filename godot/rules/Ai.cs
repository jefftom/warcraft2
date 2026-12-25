// The computer player: the first half of src/ai.js; what it does at sea is in AiSea.cs. It gathers, builds, trains, defends itself and attacks in growing waves.
using System;
using System.Collections.Generic;
using System.Linq;

namespace Kop.Rules;

public sealed partial class Ai
{
    const double PATIENCE = 480; // seconds a side with nothing left to live on fights on

    [Skip] readonly Game g;
    public readonly int Owner;
    public readonly string Difficulty;
    [Skip] public readonly Difficulty Cfg;
    double timer = 1;
    int wave;
    bool attacking, saving, underThreat;
    readonly List<int> waveIds = [];
    double waveSince;
    public double NextAttackTime;
    readonly Dictionary<string, double> noRoom = []; // building type, or a mine's id: no use looking for a site before this time
    int[] call; // whoever went to help an ally
    double callUntil;
    double stuckSince;
    Pt home, rally;

    sealed class Ctx
    {
        public List<Unit> Units, Workers, Army;
        public List<Building> Buildings, Halls, Mines;
        public double MiddleX, MiddleY;
        public bool Spent, Coming, Broke, Asked;
        public Cost Hire;
        public bool[] Ground; // what can be walked to from home, once somebody has asked
    }

    sealed class Want
    {
        public string Type;
        public bool Priority;
        public Building Mine;
        public Pt? Near;
        public bool Overseas;
    }

    public Ai(Game game, int owner, string difficulty)
    {
        g = game;
        Owner = owner;
        Difficulty = difficulty != null && RuleData.Current.Difficulty.ContainsKey(difficulty) ? difficulty : "normal";
        Cfg = RuleData.Current.Difficulty[Difficulty];
        NextAttackTime = Cfg.FirstWave;
        home = g.HomeTile(owner);
        double dx = g.Map.W / 2.0 - home.X, dy = g.Map.H / 2.0 - home.Y;
        double len = Util.Length(dx, dy);
        if (len == 0) len = 1;
        rally = DryLand(Util.Round(home.X + dx / len * 8), Util.Round(home.Y + dy / len * 8));
    }

    Player Me => g.Players[Owner];
    bool Easy => Cfg.Label == "Easy";
    bool Hostile(Entity e) => g.IsHostile(Owner, e.Owner);
    bool Reach(in Rect r, int range = 1) => g.CanReach(home.X, home.Y, r, range);
    static bool Harvests(Unit u, Res r) => u.Order?.Type == OrderType.Harvest && u.Order.Res == r;

    bool OnFoot(Ctx ctx, in Rect r)
    {
        if (!ctx.Asked)
        {
            ctx.Asked = true;
            if (g.Footing(home.X, home.Y) is Pt from) ctx.Ground = g.OnFoot(from.X, from.Y);
        }
        if (ctx.Ground == null) return true;
        for (int y = r.Y - 1; y <= r.Y + r.H; y++)
            for (int x = r.X - 1; x <= r.X + r.W; x++) if (g.Map.InBounds(x, y) && ctx.Ground[y * g.Map.W + x]) return true;
        return false;
    }

    Pt DryLand(int px, int py)
    {
        int region = g.Map.Region(home.X, home.Y);
        for (int r = 0; r < 12; r++)
            for (int y = py - r; y <= py + r; y++)
                for (int x = px - r; x <= px + r; x++) if (g.Map.IsWalkable(x, y) && g.Map.Region(x, y) == region) return new Pt(x, y);
        return home;
    }

    public void Update(double dt)
    {
        timer -= dt;
        if (timer > 0) return;
        timer = Cfg.Think;
        if (g.Winner == null) Think();
    }

    void Think()
    {
        var ctx = new Ctx
        {
            Units = g.Units.Where(u => !u.Dead && u.Owner == Owner).ToList(),
            Buildings = g.Buildings.Where(b => !b.Dead && b.Owner == Owner).ToList(),
        };
        ctx.Workers = ctx.Units.Where(u => u.IsWorker).ToList();
        ctx.Army = ctx.Units.Where(u => u.IsMilitary && u.Moves != Moves.Sea).ToList();
        ctx.Halls = ctx.Buildings.Where(b => b.Type == "townhall" && !b.Constructing).ToList();
        if (ctx.Halls.Count > 0) home = ctx.Halls[0].CentreTile;
        // A hall is an even number of tiles wide: its middle lies between them.
        (ctx.MiddleX, ctx.MiddleY) = ctx.Halls.Count > 0 ? (ctx.Halls[0].X + (ctx.Halls[0].Size - 1) / 2.0, ctx.Halls[0].Y + (ctx.Halls[0].Size - 1) / 2.0) : (home.X, home.Y);
        ctx.Mines = ActiveMines(ctx);
        overseas = !CanWalkToEnemy();
        // A mine is of no use without anybody to dig.
        bool idle = ctx.Mines.Count == 0 || ctx.Workers.Count == 0;
        ctx.Spent = idle && g.Time > 600 && ctx.Workers.All(u => u.IsIdle && u.Carry == Res.None);
        ctx.Coming = ctx.Buildings.Exists(b => b.Constructing || b.Queue.Exists(q => q.Kind == "unit"));
        ctx.Hire = g.Defs(Owner).Units[ctx.Mines.Count > 0 ? "peasant" : "footman"].Cost;
        ctx.Broke = ctx.Spent && !ctx.Coming && !g.CanAfford(Owner, ctx.Hire) && Goods(ctx) == null && !ctx.Units.Exists(u => u.IsTanker && !u.IsIdle);
        if (ctx.Broke) ctx.Army.AddRange(ctx.Workers);
        if (GivesUp(ctx))
        {
            g.Defeat(Owner);
            return;
        }
        ManageConstruction(ctx);
        ManageWorkers(ctx);
        ManageTowers(ctx);
        ManageProduction(ctx);
        ManageResearch(ctx);
        ManageArmy(ctx);
        ManageWalls(ctx);
        ManageBombs(ctx);
        ManageRepairs(ctx);
        ManageTrade(ctx);
        ManageSea(ctx);
    }

    bool GivesUp(Ctx ctx)
    {
        // Friends who are people may have other plans, and on a map with rules of its own only those decide.
        if (!g.Elimination || g.Players.Any(p => p.Id != Owner && p.Team == Me.Team && p.Controller == Controller.Human && !p.Defeated)) return false;
        bool stuck = !ctx.Coming && (ctx.Mines.Count == 0 || ctx.Workers.Count == 0) && g.Time > 600 && !g.CanAfford(Owner, ctx.Hire) && Goods(ctx) == null
            && !ctx.Units.Exists(u => (u.IsWorker || u.IsTanker) && (u.Carry != Res.None || u.Order?.Type is OrderType.Harvest or OrderType.Build));
        if (!stuck) stuckSince = 0;
        else if (stuckSince == 0) stuckSince = g.Time;
        return stuck && ((ctx.Army.Count == 0 && !ctx.Units.Exists(u => u.IsMilitary)) || g.Time - stuckSince > PATIENCE);
    }

    int Count(Ctx ctx, string type) => ctx.Buildings.Count(b => b.Type == type);
    int Pending(Ctx ctx, string type = null) => ctx.Workers.Count(u => u.Order?.Type == OrderType.Build && (type == null || u.Order.BType == type));

    // ---- living ------------------------------------------------------------------------

    /// <summary>What could still be turned into gold when there is nothing left to gather. The price of a ferry stays.</summary>
    string Goods(Ctx ctx)
    {
        if (ctx.Halls.Count == 0) return null;
        var cost = g.Defs(Owner).Units["transport"].Cost;
        bool ferry = overseas && ctx.Buildings.Exists(b => b.Type == "shipyard");
        int lot = RuleData.Current.Trade.Lot;
        if (Me.Oil >= lot + (ferry ? cost.Oil : 0)) return "oil";
        return Me.Wood >= lot + (ferry ? cost.Wood : 0) ? "wood" : null;
    }

    void ManageTrade(Ctx ctx)
    {
        var hall = ctx.Halls.FirstOrDefault();
        var t = RuleData.Current.Trade;
        bool bare = Me.Wood < 200 && !ctx.Workers.Exists(u => Harvests(u, Res.Wood));
        bool rich = Me.Gold > t.Price["wood"] * 2.5;
        if (hall != null && bare && rich)
        {
            g.Trade(hall, "wood", true);
            return;
        }
        if (hall != null && ctx.Spent && ctx.Mines.Count == 0)
        {
            // Not while there is gold enough to buy it back at four times the price.
            if (!rich && Goods(ctx) is { } res) g.Trade(hall, res);
            return;
        }
        bool dry = ctx.Mines.Count == 0 && !ctx.Workers.Exists(u => Harvests(u, Res.Gold));
        bool alone = ctx.Workers.Count == 0 && Me.Gold < g.Defs(Owner).Units["peasant"].Cost.Gold;
        if (hall == null || Me.Gold > 600 || (!dry && !alone && Easy)) return;
        var (keepWood, keepOil) = alone ? (0, 0) : dry ? (400, overseas ? 400 : 0) : ctx.Mines.Count == 0 ? (1000, 600) : (1500, 1000);
        if (Me.Oil >= keepOil + t.Lot) g.Trade(hall, "oil");
        else if (Me.Wood >= keepWood + t.Lot) g.Trade(hall, "wood");
    }

    void ManageRepairs(Ctx ctx)
    {
        if (Cfg.Menders == 0 || underThreat || Me.Gold < 200) return;
        int busy = ctx.Workers.Count(u => u.Order?.Type == OrderType.Repair);
        foreach (var b in ctx.Buildings)
        {
            if (busy >= Cfg.Menders) return;
            if (b.Def.Wall) continue;
            if (b.Hp > b.MaxHp * 0.8 || !g.CanRepair(Owner, b) || ctx.Workers.Exists(u => u.Order?.Type == OrderType.Repair && u.Order.Target == b.Id)) continue;
            var team = ctx.Workers.Where(u => !u.Hidden && u.Carry == Res.None && (u.Order == null || u.Order.Type == OrderType.Harvest) && g.CanReach(u.Tx, u.Ty, b.Rect))
                .OrderBy(u => Util.Dist(u.Tx, u.Ty, b.Rect)).ThenBy(u => u.Id).Take(Math.Min(2, Cfg.Menders - busy)).ToList();
            g.CommandRepair(team, b);
            busy += team.Count;
        }
    }

    void ManageWorkers(Ctx ctx)
    {
        int gold = ctx.Workers.Count(u => Harvests(u, Res.Gold));
        int wood = ctx.Workers.Count(u => Harvests(u, Res.Wood));
        double woodShare = 0.35;
        if (Me.Wood > 500 && Me.Wood > Me.Gold * 2) woodShare = 0.15;
        else if (Me.Wood < 150) woodShare = 0.5;
        if (woodShare < 0.2 && (wood > 2 || (wood > 0 && gold == 0)))
        {
            var jack = ctx.Workers.Find(u => !u.Hidden && u.Carry == Res.None && Harvests(u, Res.Wood));
            var mine = jack != null ? PickMine(ctx, jack) : null;
            if (mine != null)
            {
                g.CommandHarvestGold([jack], mine);
                wood--;
                gold++;
            }
        }
        if (Me.Wood < 200 && Me.Gold > 1000 && gold > 3)
        {
            var miner = ctx.Workers.Find(u => !u.Hidden && u.Carry == Res.None && Harvests(u, Res.Gold));
            if (miner != null && g.FindTreeNear(ctx.MiddleX, ctx.MiddleY, miner, out var tree, null, null, 18))
            {
                g.CommandHarvestWood([miner], tree.X, tree.Y);
                gold--;
                wood++;
            }
        }
        ShareMines(ctx);
        var far = ctx.Mines.Exists(m => Reach(m.Rect)) ? null : FarMine(ctx);
        bool bare = false;
        foreach (var u in ctx.Workers)
        {
            if (!u.IsIdle || (colony != null && Array.IndexOf(colony.Ids, u.Id) >= 0)) continue;
            if (u.Carry != Res.None)
            {
                g.CommandReturn([u]);
                continue;
            }
            bool wantWood = wood < Math.Ceiling((gold + wood + 1) * woodShare);
            var mine = PickMine(ctx, u) ?? (far != null && g.CanReach(u.Tx, u.Ty, far.Rect) ? far : null);
            if (!wantWood && mine != null)
            {
                g.CommandHarvestGold([u], mine);
                gold++;
                continue;
            }
            bool found = g.FindTreeNear(ctx.MiddleX, ctx.MiddleY, u, out var tree, null, null, 18);
            if (!found && mine == null && !bare) found = g.FindTreeNear(ctx.MiddleX, ctx.MiddleY, u, out tree, null, null, 60);
            if (found)
            {
                g.CommandHarvestWood([u], tree.X, tree.Y);
                wood++;
            }
            else if (mine != null)
            {
                g.CommandHarvestGold([u], mine);
                gold++;
            }
            else bare = true;
        }
    }

    /// <summary>The mines our town halls stand next to, the one with the shortest way first.</summary>
    List<Building> ActiveMines(Ctx ctx)
    {
        var found = new List<(Building m, int d)>();
        foreach (var hall in ctx.Halls)
        {
            var c = hall.CentreTile;
            var m = g.NearestMine(c.X, c.Y, 14, true, c.X, c.Y);
            if (m == null) continue;
            int d = Util.Dist(hall.Rect, m.Rect);
            int i = found.FindIndex(f => f.m == m);
            if (i < 0) found.Add((m, d));
            else if (found[i].d > d) found[i] = (m, d);
        }
        return found.OrderBy(f => f.d).ThenBy(f => f.m.Id).Select(f => f.m).ToList();
    }

    int CrewOf(Ctx ctx, Building hall)
    {
        var mine = ctx.Mines.Find(m => Util.Dist(hall.Rect, m.Rect) < 14);
        return mine != null ? MinersAt(ctx, mine) : int.MaxValue;
    }

    static int MinersAt(Ctx ctx, Building mine) => ctx.Workers.Count(u => u.Order?.Type == OrderType.Harvest && u.Order.Mine == mine.Id);

    Building PickMine(Ctx ctx, Unit worker = null)
    {
        Building best = null;
        int fewest = int.MaxValue;
        foreach (var m in ctx.Mines)
        {
            if (worker != null && !g.CanReach(worker.Tx, worker.Ty, m.Rect)) continue;
            int n = MinersAt(ctx, m);
            if (n < fewest)
            {
                fewest = n;
                best = m;
            }
        }
        return best;
    }

    void ShareMines(Ctx ctx)
    {
        if (ctx.Mines.Count < 2) return;
        var crews = ctx.Mines.Select(m => (m, crew: ctx.Workers.Where(u => u.Order?.Type == OrderType.Harvest && u.Order.Mine == m.Id).ToList())).OrderBy(c => c.crew.Count).ThenBy(c => c.m.Id).ToList();
        var many = crews[^1];
        var mover = many.crew.Find(u => !u.Hidden && u.Carry == Res.None);
        if (mover == null) return;
        int few = crews.FindIndex(c => g.CanReach(mover.Tx, mover.Ty, c.m.Rect));
        if (few >= 0 && many.crew.Count - crews[few].crew.Count >= 3) g.CommandHarvestGold([mover], crews[few].m);
    }

    Building NearestFreeMine(Ctx ctx, int least, bool expanding)
    {
        Building best = null;
        int bestD = int.MaxValue;
        foreach (var b in g.Buildings)
        {
            if (b.Dead || b.Type != "goldmine" || b.Gold < least || !OnFoot(ctx, b.Rect)) continue;
            if ((expanding && ctx.Halls.Exists(h => Util.Dist(h.Rect, b.Rect) < 10)) || IsTaken(b)) continue;
            int d = Util.Dist(home.X, home.Y, b.Rect);
            if (d < bestD)
            {
                bestD = d;
                best = b;
            }
        }
        return best;
    }

    Building FarMine(Ctx ctx) => ctx.Halls.Count == 0 ? null : NearestFreeMine(ctx, 1, false);
    Building FindExpansionMine(Ctx ctx) => NearestFreeMine(ctx, 3000, true);

    bool IsTaken(Building place) => g.Buildings.Exists(b => !b.Dead && (Hostile(b) || (b.Type == "townhall" && b.Owner != Owner)) && Util.Dist(b.Rect, place.Rect) < 10);

    void ManageProduction(Ctx ctx)
    {
        int queued = ctx.Halls.Sum(h => h.Queue.Count(q => q.Type == "peasant"));
        int settlers = ctx.Mines.Count > 1 ? Cfg.Settlers : 0;
        var free = ctx.Halls.Where(h => h.Queue.Count == 0).ToList();
        var thin = free.Find(h => !Reach(h.Rect) && CrewOf(ctx, h) < 6);
        if (thin != null) g.Train(thin, "peasant");
        else if (free.Count > 0 && ctx.Workers.Count + queued < Cfg.Workers + settlers) g.Train(free[0], "peasant");
        if (saving && !underThreat) return;
        // Heroes lead the army, but somebody has to pay for them first.
        if (g.Heroes && ctx.Workers.Count >= 6)
        {
            var at = free.Find(h => h.Queue.Count == 0 && Reach(h.Rect));
            var hero = at == null ? null : g.RefuseTrain(at, "champion") == null ? "champion" : g.RefuseTrain(at, "captain") == null ? "captain" : null;
            if (hero != null) g.Train(at, hero);
        }
        // An army that can't get off its island is no use: ships come first then.
        if (overseas && !underThreat && needShips && ctx.Army.Count >= WaveSize(ctx)) return;
        foreach (var b in ctx.Buildings)
        {
            if (b.Type == "roost" && !b.Constructing && b.Queue.Count == 0 && ctx.Army.Count(u => u.Type == "flyer") < 2 + ctx.Army.Count * 0.2) g.Train(b, "flyer");
            if (b.Type == "sanctum" && !b.Constructing && b.Queue.Count == 0 && ctx.Army.Count(u => u.Type == "caster") < 1 + Math.Min(3, ctx.Army.Count / 7.0)) g.Train(b, "caster");
            if (b.Type != "barracks" || b.Constructing || b.Queue.Count > 0) continue;
            var type = PickUnitType(ctx);
            if (!g.Train(b, type) && type != "footman") g.Train(b, "footman");
            if (Me.Food >= Me.FoodCap) break;
        }
    }

    string PickUnitType(Ctx ctx)
    {
        int Of(string type) => ctx.Army.Count(u => u.Type == type);
        double total = ctx.Army.Count + 1;
        if (g.RequirementsMet(Owner, "foundry") && Of("catapult") < Math.Min(3, total / 6)) return "catapult";
        if (g.RequirementsMet(Owner, "foundry") && Of("barrow") < Math.Min(2, total / 8)) return "barrow";
        if (g.RequirementsMet(Owner, "blacksmith") && Of("knight") / total < 0.25) return "knight";
        if (g.RequirementsMet(Owner, "lumbermill") && Of("archer") / total < 0.35) return "archer";
        return "footman";
    }

    void ManageResearch(Ctx ctx)
    {
        if (saving || Me.Gold < 600 || Me.Wood < 250) return;
        var den = ctx.Buildings.Find(b => b.Type == "sanctum" && !b.Constructing && b.Queue.Count == 0);
        if (den != null && Me.Gold > 900 && Me.Upgrades["lore"] < g.Defs(Owner).Research["lore"].Levels.Length && !Me.Researching.Contains("lore") && ctx.Army.Exists(u => u.Type == "caster") && g.Research(den, "lore")) return;
        var smith = ctx.Buildings.Find(b => b.Type == "blacksmith" && !b.Constructing && b.Queue.Count == 0);
        if (smith == null) return;
        foreach (var r in new[] { "weapons", "armor" })
            if (Me.Upgrades[r] < g.Defs(Owner).Research[r].Levels.Length && !Me.Researching.Contains(r) && g.Research(smith, r)) return;
    }

    // ---- building ------------------------------------------------------------------------

    void ManageConstruction(Ctx ctx)
    {
        // The price of the town hall sails with those who are to build it.
        saving = colony != null && Founded(colony) == null;
        if (saving) return;
        int constructing = ctx.Buildings.Count(b => b.Constructing) + Pending(ctx);
        var want = constructing < 2 ? NextBuilding(ctx) : null;
        // Farms come before a keep: without them there is nobody to pay for it.
        if (want?.Type != "farm" && ManageKeep(ctx)) return;
        // The last few workers only build what gets more of them.
        if (want == null || (ctx.Workers.Count < 3 && want.Type != "farm" && want.Type != "townhall")) return;
        var def = g.Defs(Owner).Buildings[want.Type];
        if (!g.CanAfford(Owner, def.Cost))
        {
            saving = want.Priority && CanGather(ctx, def.Cost);
            return;
        }
        if (want.Overseas)
        {
            StartColony(ctx, want.Mine);
            return;
        }
        var spot = want.Type == "shipyard" ? FindShoreSpot(ctx) : want.Mine != null ? FindHallSpot(ctx, want.Mine) : FindBuildSpot(ctx, want.Type, want.Near ?? home);
        if (spot is not Pt at)
        {
            noRoom[want.Type] = g.Time + 60;
            return;
        }
        var builder = PickBuilder(ctx, new Rect(at.X, at.Y, def.Size, def.Size));
        if (builder != null) g.CommandBuild(builder, want.Type, at.X, at.Y);
    }

    /// <summary>
    /// A keep pays for itself in time, and casters need one, so it is worth saving for while
    /// nobody attacks. Returns true while the money is short.
    /// </summary>
    bool ManageKeep(Ctx ctx)
    {
        if (Easy || g.Time < 480 || ctx.Army.Count < 8) return false;
        if (ctx.Halls.Exists(h => h.Tier == 2 || h.Queue.Exists(q => q.Kind == "keep"))) return false;
        var hall = ctx.Halls.Find(h => h.Queue.Count == 0);
        if (hall == null || g.KeepLocked(hall) || !g.RequirementsMet(Owner, hall.Def.Keep.Requires) || FindThreat(ctx) != null) return false;
        if (g.CanAfford(Owner, hall.Def.Keep.Cost)) return g.StartKeep(hall);
        saving = CanGather(ctx, hall.Def.Keep.Cost);
        return saving;
    }

    /// <summary>
    /// Guns for the towers, as long as one is left that can shoot at flyers. Bought from what is
    /// left over: whoever stops training soldiers to save up for one loses.
    /// </summary>
    void ManageTowers(Ctx ctx)
    {
        if (saving || Easy || ctx.Army.Count < 10 || underThreat) return;
        var plain = ctx.Buildings.Where(b => b.Type == "tower" && !b.Constructing && b.Tier == 1).ToList();
        if (plain.Count < 2 || plain.Exists(b => b.Queue.Count > 0) || g.KeepLocked(plain[0])) return;
        var cost = plain[0].Def.Keep.Cost;
        if (Me.Gold >= cost.Gold + 150 && Me.Wood >= cost.Wood + 100 && g.RefuseKeep(plain[0]) == null) g.StartKeep(plain[0]);
    }

    bool CanGather(Ctx ctx, Cost cost)
    {
        if (cost.Gold > Me.Gold && PickMine(ctx) == null) return false;
        return cost.Wood <= Me.Wood || (ctx.Workers.Count > 0 && g.FindTreeNear(ctx.MiddleX, ctx.MiddleY, ctx.Workers[0], out _, null, null, 18));
    }

    Want NextBuilding(Ctx ctx)
    {
        double t = g.Time;
        int N(string type) => Count(ctx, type) + Pending(ctx, type);
        bool Room(string type) => !(noRoom.GetValueOrDefault(type) > t);
        int farms = ctx.Buildings.Count(b => b.Type == "farm" && b.Constructing) + Pending(ctx, "farm");
        int barracks = N("barracks");
        if (N("townhall") == 0 && Room("townhall"))
        {
            var mine = FindExpansionMine(ctx);
            if (mine != null) return new Want { Type = "townhall", Priority = true, Mine = mine };
        }
        if (Me.FoodCap < RuleData.Current.MaxFood && Me.FoodCap - Me.Food <= 2 + barracks && farms == 0 && Room("farm")) return new Want { Type = "farm", Priority = true };
        if (barracks == 0 && ctx.Workers.Count >= 5 && Room("barracks")) return new Want { Type = "barracks", Priority = true };
        if (N("lumbermill") == 0 && Count(ctx, "barracks") > 0 && Room("lumbermill")) return new Want { Type = "lumbermill", Priority = true };
        // By a lake with oil in it, a fleet is worth having once there is an army.
        bool sails = overseas || (!Easy && t > 240 && ctx.Army.Count >= 6 && OilNearby());
        if (sails && Room("shipyard") && N("shipyard") == 0 && g.RequirementsMet(Owner, "lumbermill")) return new Want { Type = "shipyard", Priority = true };
        int left = ctx.Mines.Sum(m => m.Gold);
        int halls = N("townhall");
        int settling = halls - ctx.Halls.Count;
        Want Across() => settling == 0 && halls < 6 && t > 300 && FindColonyMine(ctx) is { } there ? new Want { Type = "townhall", Priority = true, Mine = there, Overseas = true } : null;
        if (left < 5000 && !(left < 3500 && FindExpansionMine(ctx) != null) && Across() is { } settlers) return settlers;
        if (N("blacksmith") == 0 && Room("blacksmith") && g.RequirementsMet(Owner, "barracks") && ctx.Army.Count >= 4) return new Want { Type = "blacksmith" };
        int armed = g.RequirementsMet(Owner, "foundry") ? 1 : 0; // one more, when they can have guns
        int towers = Cfg.Label == "Hard" ? 2 + armed : Cfg.Label == "Normal" ? 1 + armed : 0;
        if (N("tower") < towers && Room("tower") && t > 200 && g.RequirementsMet(Owner, "lumbermill")) return new Want { Type = "tower", Near = rally };
        if (barracks < (ctx.Mines.Count > 1 ? 3 : 2) && Room("barracks") && !Easy && t > 280 && Me.Gold > 350) return new Want { Type = "barracks" };
        if (N("sanctum") == 0 && Room("sanctum") && ctx.Army.Count >= 6 && g.RequirementsMet(Owner, "keep")) return new Want { Type = "sanctum", Priority = true };
        if (!Easy && t > 420 && g.RequirementsMet(Owner, "blacksmith"))
        {
            // Oil is good for nothing but ships, and the better ones need a foundry.
            if (N("foundry") == 0 && Room("foundry") && overseas && Me.Oil >= 500) return new Want { Type = "foundry", Priority = true };
            if (ctx.Army.Count >= 6)
            {
                if (N("foundry") == 0 && Room("foundry") && Me.Gold > 350) return new Want { Type = "foundry" };
                if (N("roost") == 0 && Room("roost") && t > 600 && Me.Gold > 450 && g.RequirementsMet(Owner, "foundry")) return new Want { Type = "roost" };
            }
        }
        // Another mine, before the gold runs out; the ambitious don't wait for that.
        bool eager = t > Cfg.Expand && ctx.Mines.Count < 2 && ctx.Army.Count >= 6;
        if ((left < 3500 || eager) && Room("townhall") && settling == 0 && halls < 6 && t > 300)
        {
            var next = FindExpansionMine(ctx);
            if (next != null) return new Want { Type = "townhall", Priority = true, Mine = next };
        }
        return t > Cfg.Expand + 240 && ctx.Mines.Count < 3 && ctx.Army.Count >= 8 ? Across() : null;
    }

    /// <summary>Where a town hall has the shortest way to a mine, on foot: there may be woods in between. On another island, `from` is a tile there.</summary>
    Pt? FindHallSpot(Ctx ctx, Building mine, Pt? from = null)
    {
        if (from is Pt shore) ctx = new Ctx { Asked = true, Ground = g.OnFoot(shore.X, shore.Y) };
        int w = g.Map.W;
        int size = g.Defs(Owner).Buildings["townhall"].Size;
        const int REACH = 12;
        List<Pt> Ring(Rect r)
        {
            var tiles = new List<Pt>();
            for (int y = r.Y - 1; y <= r.Y + r.H; y++)
                for (int x = r.X - 1; x <= r.X + r.W; x++)
                    if ((x < r.X || y < r.Y || x >= r.X + r.W || y >= r.Y + r.H) && g.IsPassable(x, y)) tiles.Add(new Pt(x, y));
            return tiles;
        }
        var steps = new Dictionary<int, int>();
        var edge = Ring(mine.Rect);
        foreach (var p in edge) steps[p.Y * w + p.X] = 0;
        (int, int)[] ways = [(0, -1), (1, 0), (0, 1), (-1, 0)];
        for (int n = 1; n <= REACH && edge.Count > 0; n++)
        {
            var next = new List<Pt>();
            foreach (var p in edge)
                foreach (var (dx, dy) in ways)
                {
                    int key = (p.Y + dy) * w + p.X + dx;
                    if (steps.ContainsKey(key) || !g.IsPassable(p.X + dx, p.Y + dy)) continue;
                    steps[key] = n;
                    next.Add(new Pt(p.X + dx, p.Y + dy));
                }
            edge = next;
        }
        Pt? best = null;
        int fewest = int.MaxValue;
        for (int y = mine.Y - REACH - size; y <= mine.Y + mine.Size + REACH; y++)
            for (int x = mine.X - REACH - size; x <= mine.X + mine.Size + REACH; x++)
            {
                var rect = new Rect(x, y, size, size);
                int n = int.MaxValue;
                foreach (var p in Ring(rect)) n = Math.Min(n, steps.GetValueOrDefault(p.Y * w + p.X, int.MaxValue));
                if (n >= fewest) continue;
                var check = g.CanPlace("townhall", Owner, x, y);
                if ((!check.Ok && check.Units == null) || !OnFoot(ctx, rect)) continue;
                // On a small island there may be less room than one would like.
                if (!HasMargin(rect) && !(from != null && StaysOpen(rect))) continue;
                fewest = n;
                best = new Pt(x, y);
            }
        return best;
    }

    Pt? FindBuildSpot(Ctx ctx, string type, Pt near)
    {
        int size = g.Defs(Owner).Buildings[type].Size;
        var mines = g.Buildings.Where(b => !b.Dead && b.Type == "goldmine").ToList();
        // Keep the lanes between halls and their mines clear.
        var lanes = new List<Rect>();
        foreach (var h in g.Buildings)
        {
            if (h.Dead || h.Owner != Owner || h.Type != "townhall") continue;
            foreach (var m in mines)
            {
                if (Util.Dist(h.Rect, m.Rect) > 8) continue;
                int x0 = Math.Min(h.X, m.X) - 1, y0 = Math.Min(h.Y, m.Y) - 1;
                int x1 = Math.Max(h.X + h.Size, m.X + m.Size), y1 = Math.Max(h.Y + h.Size, m.Y + m.Size);
                lanes.Add(new Rect(x0, y0, x1 - x0 + 1, y1 - y0 + 1));
            }
        }
        Pt? tight = null;
        for (int r = 2; r <= 16; r++)
        {
            var spots = new List<Pt>();
            for (int y = near.Y - r; y <= near.Y + r; y++)
                for (int x = near.X - r; x <= near.X + r; x++)
                    if (Math.Max(Math.Abs(x - near.X), Math.Abs(y - near.Y)) == r) spots.Add(new Pt(x - size / 2, y - size / 2));
            for (int i = spots.Count - 1; i > 0; i--)
            {
                int j = (int)Math.Floor(g.Rng.Next() * (i + 1));
                (spots[i], spots[j]) = (spots[j], spots[i]);
            }
            foreach (var c in spots)
            {
                var rect = new Rect(c.X, c.Y, size, size);
                var check = g.CanPlace(type, Owner, c.X, c.Y);
                if (!check.Ok && check.Units == null) continue;
                if (lanes.Exists(l => Util.Dist(l, rect) == 0)) continue;
                if (mines.Exists(m => Util.Dist(m.Rect, rect) < 3)) continue;
                bool roomy = HasMargin(rect);
                if ((!roomy && (tight != null || !StaysOpen(rect))) || !OnFoot(ctx, rect)) continue;
                if (roomy) return c;
                tight = c;
            }
        }
        return tight;
    }

    /// <summary>Whether a building against the woods closes no path: what is free around it hangs together.</summary>
    bool StaysOpen(Rect r)
    {
        var free = new List<bool>();
        for (int i = 0; i <= r.W; i++) free.Add(g.IsPassable(r.X - 1 + i, r.Y - 1));
        for (int i = 0; i <= r.H; i++) free.Add(g.IsPassable(r.X + r.W, r.Y - 1 + i));
        for (int i = 0; i <= r.W; i++) free.Add(g.IsPassable(r.X + r.W - i, r.Y + r.H));
        for (int i = 0; i <= r.H; i++) free.Add(g.IsPassable(r.X - 1, r.Y + r.H - i));
        int gaps = 0;
        for (int i = 0; i < free.Count; i++) if (free[i] && !free[(i + 1) % free.Count]) gaps++;
        return gaps == 1 && free.Count(f => f) > r.W;
    }

    bool HasMargin(Rect r)
    {
        for (int y = r.Y - 1; y <= r.Y + r.H; y++)
            for (int x = r.X - 1; x <= r.X + r.W; x++) if (Util.Dist(x, y, r) == 1 && !g.IsPassable(x, y)) return false;
        return true;
    }

    Unit PickBuilder(Ctx ctx, Rect spot)
    {
        Unit best = null;
        double bestD = double.PositiveInfinity;
        foreach (var u in ctx.Workers)
        {
            if (u.Hidden || u.Dead || u.Order?.Type is OrderType.Build or OrderType.Construct) continue;
            if (!g.CanReach(u.Tx, u.Ty, spot) || (colony != null && Array.IndexOf(colony.Ids, u.Id) >= 0)) continue;
            double d = Util.Length(u.Tx - spot.X, u.Ty - spot.Y) + (u.Carry != Res.None ? 6 : 0);
            if (d < bestD)
            {
                bestD = d;
                best = u;
            }
        }
        return best;
    }

    // ---- fighting ----------------------------------------------------------------------------

    Unit FindThreat(Ctx ctx)
    {
        Unit best = null;
        int bestD = int.MaxValue;
        foreach (var e in g.Units)
        {
            if (e.Dead || e.Hidden || !Hostile(e) || e.Moves == Moves.Sea || (e.Moves == Moves.Land && !Reach(e.Rect))) continue;
            foreach (var b in ctx.Buildings)
            {
                int d = Util.Dist(e.Tx, e.Ty, b.Rect);
                if (d <= 10 && d < bestD)
                {
                    bestD = d;
                    best = e;
                }
            }
        }
        return best;
    }

    Pt NearestOwn(Ctx ctx, Unit e)
    {
        Building best = null;
        int bestD = int.MaxValue;
        foreach (var b in ctx.Buildings)
        {
            int d = Util.Dist(e.Tx, e.Ty, b.Rect);
            if (d < bestD && b.Def.Site == null)
            {
                bestD = d;
                best = b;
            }
        }
        return best?.CentreTile ?? home;
    }

    Pt? PickAttackTarget(Pt from, Unit unit = null)
    {
        int range = unit?.Def.Range ?? 1;
        Pt? best = null;
        double bestD = double.PositiveInfinity;
        foreach (var b in g.Buildings)
        {
            // Walls are no goal, unless somebody shuts us in with them.
            if (b.Def.Wall && Util.Dist(home.X, home.Y, b.Rect) > 14) continue;
            if (b.Dead || b.Invincible || !Hostile(b) || (unit != null && !g.CanReach(unit, b.Rect, range))) continue;
            int d = Util.Dist(from.X, from.Y, b.Rect);
            if (d < bestD)
            {
                bestD = d;
                best = b.CentreTile;
            }
        }
        if (best != null) return best;
        foreach (var u in g.Units)
        {
            if (u.Dead || u.Hidden || !Hostile(u) || !g.MakesOut(Owner, u) || (unit != null && (!g.CanHit(unit, u) || !g.CanReach(unit, u.Rect, range)))) continue;
            double d = Util.Length(u.Tx - from.X, u.Ty - from.Y);
            if (d < bestD)
            {
                bestD = d;
                best = new Pt(u.Tx, u.Ty);
            }
        }
        return best;
    }

    void ManageArmy(Ctx ctx)
    {
        var visible = ctx.Army.Where(u => !u.Hidden).ToList();
        var threat = FindThreat(ctx);
        underThreat = threat != null;
        int island = g.Map.Region(home.X, home.Y);
        if (threat != null)
        {
            var defenders = visible.Where(u => (!waveIds.Contains(u.Id) || Util.Dist(u.Tx, u.Ty, threat.Rect) < 16) && (u.Moves == Moves.Air || g.Map.Region(u.Tx, u.Ty) == island)).ToList();
            var idle = defenders.Where(u => u.Order == null || u.Order.Type == OrderType.Move).ToList();
            // A flyer may hover where nobody can walk to: then they gather below what it is after.
            var at = Reach(threat.Rect, 0) ? new Pt(threat.Tx, threat.Ty) : NearestOwn(ctx, threat);
            g.CommandMove(idle, at.X, at.Y, true);
            if (defenders.Count == 0)
                foreach (var u in ctx.Workers.Where(u => !u.Hidden && u.Carry == Res.None && Util.Length(u.Tx - threat.Tx, u.Ty - threat.Ty) < 6).ToList())
                    if (u.Order?.Type != OrderType.Attack) g.CommandAttack([u], threat);
        }
        waveIds.RemoveAll(id => g.Get(id) is not Unit { Dead: false });
        if (attacking && g.Time - waveSince > (waveIds.Count < 4 ? 240 : 600)) waveIds.Clear();
        if (attacking && waveIds.Count == 0)
        {
            attacking = false;
            wave++;
            NextAttackTime = g.Time + 45;
        }
        var helping = Helping();
        if (attacking)
            foreach (int id in waveIds.ToArray())
            {
                if (g.Get(id) is not Unit u || u.Hidden || !u.IsIdle || helping.Contains(id)) continue;
                if (PickAttackTarget(new Pt(u.Tx, u.Ty), u) is Pt target) g.CommandMove([u], target.X, target.Y, true);
                else waveIds.Remove(id);
            }
        if (threat != null) return;
        var boarding = landing != null ? landing.Ids.Concat(landing.Flyers).ToHashSet() : [];
        var atHome = visible.Where(u => !waveIds.Contains(u.Id) && !boarding.Contains(u.Id) && !helping.Contains(u.Id) && (u.Moves == Moves.Air || g.Map.Region(u.Tx, u.Ty) == island)).ToList();
        foreach (var u in atHome) if (u.IsIdle && Util.Length(u.Tx - rally.X, u.Ty - rally.Y) > 5) g.CommandMove([u], rally.X, rally.Y);
        if (ctx.Halls.Count == 0 && ctx.Workers.Count == 0)
            foreach (var u in visible)
                if (u.IsIdle && !boarding.Contains(u.Id) && !helping.Contains(u.Id) && PickAttackTarget(new Pt(u.Tx, u.Ty), u) is Pt target) g.CommandMove([u], target.X, target.Y, true);
        if (attacking || landing != null || g.Time < NextAttackTime || atHome.Count < WaveSize(ctx)) return;
        if (overseas) StartLanding(ctx, atHome);
        else if (PickAttackTarget(home) is Pt goal)
        {
            Launch(atHome);
            g.CommandMove(atHome, goal.X, goal.Y, true);
        }
    }

    void Launch(List<Unit> units)
    {
        if (units.Count > 0 && !attacking)
        {
            attacking = true;
            waveSince = g.Time;
        }
        foreach (var u in units) if (!waveIds.Contains(u.Id)) waveIds.Add(u.Id);
    }

    /// <summary>
    /// Somebody else's walls in our town: whoever is at home takes them down, one after the
    /// other, and a few workers help if the mine is walled in.
    /// </summary>
    void ManageWalls(Ctx ctx)
    {
        if (underThreat || ctx.Halls.Count == 0) return;
        int Near(Building b) => Util.Dist(home.X, home.Y, b.Rect);
        var walls = g.Buildings.Where(b => b.Def.Wall && !b.Dead && Hostile(b) && Near(b) <= 14).ToList();
        if (walls.Count == 0) return;
        bool Free(Unit u) => !u.Hidden && u.Moves == Moves.Land && !u.IsBomb && u.CanAttack && !waveIds.Contains(u.Id) && u.Order?.Type != OrderType.Attack;
        var crew = ctx.Army.Where(u => Free(u) && (u.IsIdle || u.Order?.Type == OrderType.Move)).Take(8).ToList();
        var mine = g.NearestMine(home.X, home.Y, 14);
        var fence = mine != null ? walls.Where(b => Util.Dist(b.Rect, mine.Rect) <= 3).ToList() : [];
        if (crew.Count < 3 && fence.Count > 3)
        {
            int busy = ctx.Workers.Count(u => u.Order?.Type == OrderType.Attack);
            crew.AddRange(ctx.Workers.Where(u => Free(u) && u.Carry == Res.None && u.Order?.Type is not (OrderType.Build or OrderType.Construct)).Take(Math.Max(0, 5 - busy)).ToList());
        }
        if (crew.Count > 0) g.CommandAttack(crew, (fence.Count > 0 ? fence : walls).MinBy(Near));
    }

    /// <summary>Powder barrows go for a crowd close by, or for the nearest building: towers rather than farms.</summary>
    void ManageBombs(Ctx ctx)
    {
        foreach (var u in ctx.Army)
        {
            if (!u.IsBomb || u.Hidden || !u.CanAttack || u.Order?.Type is OrderType.Attack or OrderType.Board) continue;
            Entity best = null;
            double bestScore = double.PositiveInfinity;
            foreach (var b in g.Buildings)
            {
                if (b.Dead || b.Invincible || b.Def.Wall || !Hostile(b)) continue;
                int d = Util.Dist(u.Tx, u.Ty, b.Rect);
                double score = d + (b.CanAttack ? 0 : b.Type == "farm" ? 6 : 3);
                if (d > 11 || score >= bestScore || !g.CanReach(u, b.Rect)) continue;
                // Two are enough for one building.
                if (ctx.Army.Count(o => o != u && o.IsBomb && o.Order?.Target == b.Id) > 1) continue;
                bestScore = score;
                best = b;
            }
            foreach (var e in g.Units)
            {
                if (e.Dead || e.Hidden || e.Moves != Moves.Land || !Hostile(e)) continue;
                int d = Util.Dist(u.Tx, u.Ty, e.Rect);
                if (d > 6 || d >= bestScore) continue;
                int crowd = g.Units.Count(o => !o.Dead && !o.Hidden && o.Moves == Moves.Land && o.IsMilitary && Hostile(o) && Util.Dist(o.Tx, o.Ty, e.Rect) <= 1);
                if (crowd < 3 || !g.CanReach(u, e.Rect)) continue;
                bestScore = d;
                best = e;
            }
            if (best != null) g.CommandAttack([u], best);
        }
    }

    // ---- helping an ally ---------------------------------------------------------------------

    /// <summary>An ally points at a spot: whoever can get there goes, and stays for a while.</summary>
    public void Answer(int from, int x, int y)
    {
        call = null;
        var away = landing != null ? landing.Ids.Concat(landing.Flyers).ToHashSet() : [];
        var spot = Rect.Tile(x, y);
        // Soldiers and ships that aren't busy with a landing and can get close.
        var helpers = g.Units.Where(u => u.Owner == Owner && !u.Dead && !u.Hidden && u.CanAttack && u.IsMilitary && !u.IsBomb && u.Order?.Type != OrderType.Hold && !away.Contains(u.Id) && g.CanReach(u, spot, u.Moves == Moves.Sea ? 6 : 3)).ToList();
        if (underThreat) g.Message(from, $"{Me.Name}: We are under attack ourselves!");
        else if (helpers.Count == 0) g.Message(from, $"{Me.Name}: We have nobody who could get there.");
        else
        {
            call = helpers.Select(u => u.Id).ToArray();
            callUntil = g.Time + 90;
            g.CommandMove(helpers, x, y, true);
            g.Message(from, $"{Me.Name}: On our way!");
        }
    }

    /// <summary>Whoever went to help. They are free again when the time is up or the town at home needs them.</summary>
    HashSet<int> Helping()
    {
        if (call != null && (g.Time > callUntil || underThreat)) call = null;
        return call != null ? [.. call] : [];
    }

    int WaveSize(Ctx ctx)
    {
        int size = Cfg.Wave + wave * Cfg.WaveGrowth;
        bool spent = Me.Gold < 400 && PickMine(ctx) == null;
        return ctx.Broke ? 1 : Math.Min(size, !spent ? 40 : ctx.Workers.Count > 3 ? 14 : 3);
    }
}
