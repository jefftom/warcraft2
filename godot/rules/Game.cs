// The battle itself: src/game.js without ships, flyers, spells, heroes and powder.
// Runs at 60 steps a second and never asks for the time or for the screen.
using System;
using System.Collections.Generic;
using System.Linq;

namespace Kop.Rules;

public enum Controller { Human, Ai, Idle }

public sealed class PlayerSetup
{
    public string Name, Faction = "human", Difficulty = "normal";
    public Controller Controller = Controller.Human;
    public int? Gold, Wood;
    public string[] Locked = [];
}

public sealed class Player
{
    public int Id, Team;
    public string Name, Faction;
    public Controller Controller;
    public double GatherBonus = 1;
    public bool Defeated;
    public int Gold, Wood, Oil;
    public HashSet<string> Locked;
    public int Food, FoodCap, UnitCount, BuildingCount;
    public readonly Dictionary<string, int> Upgrades = new() { ["weapons"] = 0, ["armor"] = 0, ["lore"] = 0 };
    public readonly HashSet<string> Researching = [];
    public double LastAlert = -100;
    public int GoldMined, WoodHarvested, UnitsTrained, UnitsLost, Kills, BuildingsBuilt, BuildingsLost, Razed;
    public readonly List<int> ArmyHistory = [], RichesHistory = [];
}

/// <summary>An arrow, an axe or a bolt on its way. It follows its target.</summary>
public sealed class Projectile
{
    public int Id;
    public string Kind;
    public double X, Y, Sx, Sy, Tx, Ty, Speed;
    public int Target, Owner, Src;
    public double Damage, Pierce;
    public bool Dead;
}

public enum EventType { Sound, Message, Alert, Hit, Corpse, Rubble, Explosion, Dust, Shot, GameOver }

/// <summary>Something the view may want to show or to play. The rules never read these.</summary>
public struct GameEvent
{
    public EventType Type;
    public string Name, Text; // a sound, or a message and its cue
    public double X, Y;
    public int Owner, Id, Size;
    public string Unit, Faction;
    public int DirX, DirY;
}

public struct PlaceCheck
{
    public bool Ok;
    public string Message;
    public List<Unit> Units; // who is in the way, if that is all that is wrong
}

public sealed class Refusal(string message, string cue = "")
{
    public readonly string Message = message, Cue = cue;
}

public sealed class Game
{
    public const int NEUTRAL = -1;

    public readonly uint Seed;
    public readonly Rng Rng;
    public double Time;
    public int Tick;
    public GameMap Map;
    public Player[] Players;
    public List<Unit> Units = [];
    public List<Building> Buildings = [];
    readonly Dictionary<int, Entity> entities = [];
    public int NextId = 1;
    public List<Projectile> Projectiles = [];
    public readonly List<GameEvent> Events = [];
    public List<Ai> Ais = [];
    public bool Queueing; // while an order runs that comes after the others
    public bool Elimination = true;
    public int? Winner; // the winning team, or -1 if nobody is left
    public int LocalPlayer;
    public int[] UnitGrid, BuildingGrid;
    public PathFinder PathFinder;
    public Fog[] Fogs;
    public Rect[] Starts;
    internal readonly List<Unit> JamRow = [];
    /// <summary>Writes down every order with its tick: a replay is this list and the seed.</summary>
    public Action<int, int, Command> Recorder;

    Unit[] shelves; // the units by the tile they stand on, for finding whoever is near
    bool needsCleanup;
    int nextShot = 1;

    // Looking for a way that doesn't exist takes longest: the first of an army to look finds the
    // nearest spot, and the others go there. Only valid during one tick.
    bool deadEndOn, deadEndSet;
    Rect deadEndRect;
    int deadEndRange;
    Pt deadEnd;

    static RuleData Data => RuleData.Current;

    Game(uint seed)
    {
        Seed = seed;
        Rng = new Rng(seed);
    }

    /// <summary>A battle on a new map, with a town hall and three workers for everybody.</summary>
    public static Game Battle(uint seed, PlayerSetup[] setups, int mapSize = 80)
    {
        var g = new Game(seed);
        g.AddPlayers(setups);
        var land = MapMaker.Mainland(g.Rng, mapSize);
        g.SetMap(land.Map);
        g.PlaceStarts(land);
        g.Begin(setups);
        return g;
    }

    /// <summary>An empty map to put things on by hand.</summary>
    public static Game Empty(uint seed, PlayerSetup[] setups, Func<Rng, GameMap> map)
    {
        var g = new Game(seed);
        g.AddPlayers(setups);
        g.SetMap(map(g.Rng));
        return g;
    }

    void AddPlayers(PlayerSetup[] setups)
    {
        Players = setups.Select((s, i) => new Player
        {
            Id = i,
            Team = i,
            Name = s.Name ?? Data.Factions[s.Faction].Name,
            Faction = s.Faction,
            Controller = s.Controller,
            Gold = s.Gold ?? Data.Start.Gold,
            Wood = s.Wood ?? Data.Start.Wood,
            Locked = [.. s.Locked],
        }).ToArray();
    }

    public void Begin(PlayerSetup[] setups)
    {
        for (int i = 0; i < setups.Length; i++)
        {
            if (setups[i].Controller != Controller.Ai) continue;
            var ai = new Ai(this, i, setups[i].Difficulty);
            Players[i].GatherBonus = ai.Cfg.GatherBonus;
            Ais.Add(ai);
        }
        UpdatePlayers();
        UpdateFog();
    }

    void SetMap(GameMap map)
    {
        Map = map;
        UnitGrid = new int[map.W * map.H];
        BuildingGrid = new int[map.W * map.H];
        shelves = new Unit[map.W * map.H];
        footStamp = new int[map.W * map.H];
        PathFinder = new PathFinder(this, map.W, map.H);
        Fogs = Players.Select(_ => new Fog(map.W, map.H)).ToArray();
    }

    void PlaceStarts(Land land)
    {
        Starts = land.Starts;
        foreach (var m in land.Mines) AddBuilding("goldmine", NEUTRAL, m.X, m.Y).Gold = Data.MineGold;
        foreach (var p in Players)
        {
            var s = land.Starts[p.Id];
            var hall = AddBuilding("townhall", p.Id, s.X, s.Y);
            var mine = NearestMine(s.X + 2, s.Y + 2, 20);
            var toward = mine?.CentreTile ?? new Pt(s.X + 2, s.Y + 6);
            for (int i = 0; i < 3; i++) if (FindFreeTileAround(hall.Rect, toward.X, toward.Y, 4, out var spot)) AddUnit("peasant", p.Id, spot.X, spot.Y);
        }
    }

    public Fog Fog => Fogs[LocalPlayer];

    void UpdateFog()
    {
        foreach (var p in Players) if (p.Controller == Controller.Human || p.Id == LocalPlayer) Fogs[p.Id].Update(this, p.Id);
    }

    public FactionDefs Defs(int owner) => Data.Factions[owner >= 0 ? Players[owner].Faction : "human"];

    // ---- who is where -------------------------------------------------------------

    public Entity Get(int id) => id != 0 && entities.TryGetValue(id, out var e) ? e : null;

    public Unit AddUnit(string type, int owner, int x, int y)
    {
        var u = new Unit(NextId++, type, owner, x, y, Players[owner].Faction);
        Units.Add(u);
        entities[u.Id] = u;
        Occupy(u, x, y);
        Shelve(u);
        return u;
    }

    public Building AddBuilding(string type, int owner, int x, int y)
    {
        var b = new Building(NextId++, type, owner, x, y, owner >= 0 ? Players[owner].Faction : "human");
        Buildings.Add(b);
        entities[b.Id] = b;
        for (int ty = y; ty < y + b.Size; ty++) for (int tx = x; tx < x + b.Size; tx++) BuildingGrid[ty * Map.W + tx] = b.Id;
        return b;
    }

    public void Occupy(Unit u, int x, int y) => UnitGrid[y * Map.W + x] = u.Id;

    public void Release(Unit u, int x, int y)
    {
        int i = y * Map.W + x;
        if (UnitGrid[i] == u.Id) UnitGrid[i] = 0;
    }

    /// <summary>Puts a unit on the shelf of the tile it stands on now.</summary>
    internal void Shelve(Unit u)
    {
        Unshelve(u);
        int i = u.Ty * Map.W + u.Tx;
        u.shelf = i;
        u.shelfPrev = null;
        u.shelfNext = shelves[i];
        if (u.shelfNext != null) u.shelfNext.shelfPrev = u;
        shelves[i] = u;
    }

    void Unshelve(Unit u)
    {
        if (u.shelf < 0) return;
        if (u.shelfPrev != null) u.shelfPrev.shelfNext = u.shelfNext;
        else shelves[u.shelf] = u.shelfNext;
        if (u.shelfNext != null) u.shelfNext.shelfPrev = u.shelfPrev;
        u.shelfNext = u.shelfPrev = null;
        u.shelf = -1;
    }

    public Unit UnitAt(int x, int y) => Map.InBounds(x, y) ? Get(UnitGrid[y * Map.W + x]) as Unit : null;
    public Building BuildingAt(int x, int y) => Map.InBounds(x, y) ? Get(BuildingGrid[y * Map.W + x]) as Building : null;
    public bool IsPassable(int x, int y) => Map.IsWalkable(x, y) && BuildingGrid[y * Map.W + x] == 0;

    /// <summary>Whether somebody at (tx, ty) could ever get within range of a rectangle.</summary>
    public bool CanReach(int tx, int ty, in Rect r, int range = 1)
    {
        int home = Map.Region(tx, ty);
        if (r.W == 1 && r.H == 1 && Map.Region(r.X, r.Y) == home) return true;
        for (int y = r.Y - range; y < r.Y + r.H + range; y++)
            for (int x = r.X - range; x < r.X + r.W + range; x++)
                if (Map.Region(x, y) == home) return true;
        return false;
    }

    int[] footStamp;
    int footGen;
    readonly List<int> footQueue = [];

    /// <summary>Marks the ground that can be walked to from a tile as things stand, and counts it. Stops after `limit` tiles.</summary>
    int Flood(int x, int y, int limit)
    {
        footGen++;
        footQueue.Clear();
        int w = Map.W;
        void Add(int tx, int ty)
        {
            if (!IsPassable(tx, ty) || footStamp[ty * w + tx] == footGen) return;
            footStamp[ty * w + tx] = footGen;
            footQueue.Add(ty * w + tx);
        }
        Add(x, y);
        for (int i = 0; i < footQueue.Count && footQueue.Count < limit; i++)
        {
            int tx = footQueue[i] % w, ty = footQueue[i] / w;
            Add(tx + 1, ty);
            Add(tx - 1, ty);
            Add(tx, ty + 1);
            Add(tx, ty - 1);
        }
        return footQueue.Count;
    }

    public bool[] OnFoot(int x, int y)
    {
        Flood(x, y, int.MaxValue);
        var ground = new bool[Map.W * Map.H];
        foreach (int i in footQueue) ground[i] = true;
        return ground;
    }

    bool Roomy(int x, int y) => Flood(x, y, 12) >= 12;

    /// <summary>The walkable tile nearest to a spot that isn't shut in.</summary>
    public Pt? Footing(int x, int y)
    {
        for (int r = 0; r <= 6; r++)
            for (int ty = y - r; ty <= y + r; ty++)
                for (int tx = x - r; tx <= x + r; tx++) if (IsPassable(tx, ty) && Roomy(tx, ty)) return new Pt(tx, ty);
        return null;
    }

    public Pt HomeTile(int owner)
    {
        Entity e = Buildings.Find(b => !b.Dead && b.Owner == owner && b.Type == "townhall");
        e ??= Buildings.Find(b => !b.Dead && b.Owner == owner);
        e ??= Units.Find(u => !u.Dead && u.Owner == owner);
        return e?.CentreTile ?? new Pt(Map.W / 2, Map.H / 2);
    }

    public bool IsAlly(int a, int b) => a == b || (a >= 0 && b >= 0 && Players[a].Team == Players[b].Team);
    public bool IsHostile(int a, int b) => a >= 0 && b >= 0 && a != b && Players[a].Team != Players[b].Team;

    // ---- looking for things ---------------------------------------------------------

    public PathResult FindPath(Unit unit, in Rect rect, int range, bool avoidUnits, int longest = int.MaxValue)
    {
        if (avoidUnits) return PathFinder.Find(unit, rect, range, true, longest);
        if (deadEndSet && deadEndRange == range && deadEndRect.Same(rect))
        {
            var there = PathFinder.Find(unit, Rect.Tile(deadEnd.X, deadEnd.Y), 0, false);
            if (there.Reached) return new PathResult { Path = there.Path };
        }
        var res = PathFinder.Find(unit, rect, range, false);
        if (deadEndOn && res.SearchedAll)
        {
            deadEndSet = true;
            deadEndRect = rect;
            deadEndRange = range;
            deadEnd = res.Path.Length > 0 ? res.Path[^1] : new Pt(unit.Tx, unit.Ty);
        }
        return res;
    }

    public bool FindFreeTileAround(in Rect rect, int prefX, int prefY, int maxRing, out Pt best)
    {
        best = default;
        for (int r = rect.W == 1 && rect.H == 1 ? 0 : 1; r <= maxRing; r++)
        {
            double bestD = double.PositiveInfinity;
            for (int y = rect.Y - r; y < rect.Y + rect.H + r; y++)
                for (int x = rect.X - r; x < rect.X + rect.W + r; x++)
                {
                    if (Util.Dist(x, y, rect) != r) continue;
                    if (!IsPassable(x, y) || UnitGrid[y * Map.W + x] != 0) continue;
                    double d = Util.Sq(x - prefX) + Util.Sq(y - prefY);
                    if (d < bestD)
                    {
                        bestD = d;
                        best = new Pt(x, y);
                    }
                }
            if (bestD < double.PositiveInfinity) return true;
        }
        return false;
    }

    /// <summary>
    /// The most attractive enemy within `radius` tiles: near ones first, soldiers before workers,
    /// towers before other buildings. The original looks through everybody in order and keeps the
    /// first of the best; going by tiles and preferring the older unit finds the same one faster.
    /// </summary>
    public Entity FindTarget(Entity src, int radius)
    {
        var sr = src.Rect;
        int near = src.Def.MinRange;
        int range = src.IsUnit ? src.Def.Range : radius;
        var at = src.CentreTile;
        if (!src.IsUnit) at = new Pt(sr.X, sr.Y);
        Entity best = null;
        double bestScore = double.PositiveInfinity;
        int owner = src.Owner;
        // Rings from the inside out: once a ring is worse than the best, so are all beyond it.
        int w = Map.W, h = Map.H;
        for (int r = 0; r <= radius && r <= bestScore; r++)
        {
            int x0 = sr.X - r, x1 = sr.X + sr.W - 1 + r, y0 = sr.Y - r, y1 = sr.Y + sr.H - 1 + r;
            for (int y = Math.Max(0, y0); y <= Math.Min(h - 1, y1); y++)
            {
                bool edge = r == 0 || y == y0 || y == y1;
                int step = edge ? 1 : Math.Max(1, x1 - x0);
                for (int x = x0; x <= x1; x += step)
                {
                    if (x < 0 || x >= w) continue;
                    for (var u = shelves[y * w + x]; u != null; u = u.shelfNext)
                    {
                        if (u.Dead || u.Hidden || !IsHostile(owner, u.Owner)) continue;
                        double score = r + (u.IsMilitary ? 0 : 3);
                        if (score > bestScore || (score == bestScore && u.Id > best.Id)) continue;
                        if (r < near || (r > range && !CanReach(at.X, at.Y, u.Rect, range))) continue;
                        bestScore = score;
                        best = u;
                    }
                }
            }
        }
        foreach (var b in Buildings)
        {
            if (b.Dead || !IsHostile(owner, b.Owner)) continue;
            var br = b.Rect;
            int d = Util.Dist(sr, br);
            if (d > radius) continue;
            double score = d + (b.CanAttack ? 2 : src.Def.Siege ? 3 : 6);
            if (score < bestScore && d >= near && (d <= range || CanReach(at.X, at.Y, br, range)))
            {
                bestScore = score;
                best = b;
            }
        }
        return best;
    }

    public Building NearestDepot(int owner, Res res, int x, int y, Unit unit)
    {
        string what = res == Res.Gold ? "gold" : "wood";
        Building best = null;
        int bestD = int.MaxValue;
        foreach (var b in Buildings)
        {
            if (b.Dead || b.Owner != owner || b.Constructing || Array.IndexOf(b.Def.Depot, what) < 0) continue;
            int d = Util.Dist(x, y, b.Rect);
            if (d < bestD && (unit == null || CanReach(unit.Tx, unit.Ty, b.Rect)))
            {
                bestD = d;
                best = b;
            }
        }
        return best;
    }

    public Building NearestMine(int x, int y, int maxDist, Unit unit = null) => NearestMine(x, y, maxDist, unit != null, unit?.Tx ?? 0, unit?.Ty ?? 0);

    public Building NearestMine(int x, int y, int maxDist, bool onFoot, int tx, int ty)
    {
        Building best = null;
        int bestD = int.MaxValue;
        foreach (var b in Buildings)
        {
            if (b.Dead || b.Type != "goldmine" || b.Gold <= 0) continue;
            int d = Util.Dist(x, y, b.Rect);
            if (d < bestD && d <= maxDist && (!onFoot || CanReach(tx, ty, b.Rect)))
            {
                bestD = d;
                best = b;
            }
        }
        return best;
    }

    public bool CanRepair(int owner, Entity e)
    {
        if (e == null || e.Dead || e.Hidden || e.Hp >= e.MaxHp || e.Owner < 0 || !IsAlly(owner, e.Owner)) return false;
        return e is Building b ? !b.Constructing : e.Def.Machine;
    }

    public Building NearestDamage(Unit worker, int maxDist)
    {
        Building best = null;
        int bestD = maxDist + 1;
        foreach (var b in Buildings)
        {
            if (b.Owner != worker.Owner || !CanRepair(worker.Owner, b)) continue;
            int d = Util.Dist(worker.Tx, worker.Ty, b.Rect);
            if (d < bestD && CanReach(worker.Tx, worker.Ty, b.Rect))
            {
                bestD = d;
                best = b;
            }
        }
        return best;
    }

    bool HasStandingSpot(int x, int y, int region)
    {
        for (int dy = -1; dy <= 1; dy++)
            for (int dx = -1; dx <= 1; dx++)
                if ((dx != 0 || dy != 0) && IsPassable(x + dx, y + dy) && (region == 0 || Map.Region(x + dx, y + dy) == region)) return true;
        return false;
    }

    /// <summary>The best tree for a worker near a point, which may lie between tiles.</summary>
    public bool FindTreeNear(double cx, double cy, Unit unit, out Pt best, List<int> bad = null, HashSet<int> avoid = null, double maxR = 14)
    {
        best = default;
        int ux = unit.Tx, uy = unit.Ty;
        int region = Map.Region(ux, uy);
        double bestScore = double.PositiveInfinity;
        for (int y = (int)Math.Ceiling(cy - maxR); y <= cy + maxR; y++)
            for (int x = (int)Math.Ceiling(cx - maxR); x <= cx + maxR; x++)
            {
                if (!Map.IsTree(x, y)) continue;
                int i = y * Map.W + x;
                if (bad != null && bad.Contains(i)) continue;
                if (!HasStandingSpot(x, y, region)) continue;
                double score = Util.Length(x - cx, y - cy) + 0.6 * Util.Length(x - ux, y - uy) + (avoid != null && avoid.Contains(i) ? 3 : 0);
                if (score < bestScore)
                {
                    bestScore = score;
                    best = new Pt(x, y);
                }
            }
        return bestScore < double.PositiveInfinity;
    }

    // ---- what a player may have -------------------------------------------------------

    public bool RequirementsMet(int owner, params string[] reqs)
    {
        foreach (var r in reqs) if (!Buildings.Exists(b => !b.Dead && b.Owner == owner && b.Type == r && !b.Constructing)) return false;
        return true;
    }

    public string MissingFor(int owner, string[] reqs)
    {
        var names = reqs.Where(r => !RequirementsMet(owner, r)).Select(r => Defs(owner).Buildings[r].Name).ToList();
        return names.Count > 0 ? $"Requires: {string.Join(", ", names)}." : "";
    }

    public bool CanAfford(int owner, Cost c)
    {
        var p = Players[owner];
        return p.Gold >= c.Gold && p.Wood >= c.Wood && p.Oil >= c.Oil;
    }

    Refusal Poor(int owner, Cost c)
    {
        var p = Players[owner];
        if (p.Gold < c.Gold) return new("Not enough gold.", "needGold");
        if (p.Wood < c.Wood) return new("Not enough lumber.", "needWood");
        return new("Not enough oil.", "needOil");
    }

    void Spend(int owner, Cost c)
    {
        var p = Players[owner];
        p.Gold -= c.Gold;
        p.Wood -= c.Wood;
        p.Oil -= c.Oil;
    }

    public void Refund(int owner, Cost c, double share)
    {
        var p = Players[owner];
        p.Gold += (int)Math.Floor(c.Gold * share);
        p.Wood += (int)Math.Floor(c.Wood * share);
        p.Oil += (int)Math.Floor(c.Oil * share);
    }

    public void AddResource(int owner, Res type, int amount)
    {
        var p = Players[owner];
        if (type == Res.Gold)
        {
            p.Gold += amount;
            p.GoldMined += amount;
        }
        else
        {
            p.Wood += amount;
            p.WoodHarvested += amount;
        }
    }

    public PlaceCheck CanPlace(string type, int owner, int x, int y, Unit ignore = null)
    {
        int s = Defs(owner).Buildings[type].Size;
        var fog = Players[owner].Controller == Controller.Human ? Fogs[owner] : null;
        if (x < 0 || y < 0 || x + s > Map.W || y + s > Map.H) return new PlaceCheck { Message = "Can't build there." };
        List<Unit> units = null;
        for (int ty = y; ty < y + s; ty++)
            for (int tx = x; tx < x + s; tx++)
            {
                if (fog != null && !fog.IsExplored(tx, ty)) return new PlaceCheck { Message = "You must explore that area first." };
                if (!Map.IsWalkable(tx, ty) || BuildingGrid[ty * Map.W + tx] != 0) return new PlaceCheck { Message = "Can't build there." };
                var u = UnitAt(tx, ty);
                if (u != null && u != ignore)
                {
                    units ??= [];
                    if (!units.Contains(u)) units.Add(u);
                }
            }
        if (type == "townhall")
        {
            var rect = new Rect(x, y, s, s);
            foreach (var b in Buildings) if (!b.Dead && b.Type == "goldmine" && Util.Dist(rect, b.Rect) < 3) return new PlaceCheck { Message = "Too close to a gold mine." };
        }
        return units != null ? new PlaceCheck { Units = units, Message = "Something is in the way." } : new PlaceCheck { Ok = true };
    }

    // ---- coming and going ----------------------------------------------------------------

    public void EnterBuilding(Unit u, Building b)
    {
        Release(u, u.Tx, u.Ty);
        u.Hidden = true;
        u.Inside = b.Id;
        u.Path = null;
    }

    public bool EjectUnit(Unit u, int prefX, int prefY)
    {
        if (!u.Hidden) return true;
        var host = Get(u.Inside);
        if (!FindFreeTileAround(host?.Rect ?? Rect.Tile(u.Tx, u.Ty), prefX, prefY, 8, out var spot)) return false;
        u.Hidden = false;
        u.Inside = 0;
        u.Tx = spot.X;
        u.Ty = spot.Y;
        u.X = (spot.X + 0.5) * Util.TILE;
        u.Y = (spot.Y + 0.5) * Util.TILE;
        u.Moving = false;
        u.FaceTile(prefX, prefY);
        Occupy(u, spot.X, spot.Y);
        Shelve(u);
        return true;
    }

    public bool LeaveSite(Unit u, Building b) => EjectUnit(u, b.CentreTile.X, b.Y + b.Size);

    public Building StartConstruction(Unit builder, string type, int x, int y)
    {
        var b = AddBuilding(type, builder.Owner, x, y);
        b.Constructing = true;
        b.Progress = 0;
        b.Hp = Math.Max(1, Util.Round(b.MaxHp * 0.1));
        b.Builder = builder.Id;
        EnterBuilding(builder, b);
        builder.Order = new Order { Type = OrderType.Construct, Target = b.Id };
        builder.ResetNav();
        Sound("build", b.Px, b.Py, b.Owner);
        return b;
    }

    public void CompleteConstruction(Building b)
    {
        b.Constructing = false;
        b.Progress = 1;
        b.Hp = Math.Min(b.MaxHp, b.Hp + 1);
        Players[b.Owner].BuildingsBuilt++;
        if (Get(b.Builder) is Unit u && u.Hidden && u.Inside == b.Id && LeaveSite(u, b)) u.FinishOrder();
        Sound("complete", b.Px, b.Py, b.Owner);
        Message(b.Owner, $"{b.Def.Name} complete.", "built");
        Emit(new GameEvent { Type = EventType.Dust, X = b.Px, Y = b.Py, Size = b.Size, Owner = b.Owner });
    }

    public void CancelConstruction(Building b)
    {
        if (!b.Constructing || b.Dead) return;
        Refund(b.Owner, b.Def.Cost, 0.75);
        RemoveBuilding(b);
        Emit(new GameEvent { Type = EventType.Dust, X = b.Px, Y = b.Py, Size = b.Size, Owner = b.Owner });
    }

    void RemoveBuilding(Building b)
    {
        b.Dead = true;
        for (int ty = b.Y; ty < b.Y + b.Size; ty++)
            for (int tx = b.X; tx < b.X + b.Size; tx++)
                if (BuildingGrid[ty * Map.W + tx] == b.Id) BuildingGrid[ty * Map.W + tx] = 0;
        if (b.Owner >= 0) foreach (var q in b.Queue) if (q.Kind == "research") Players[b.Owner].Researching.Remove(q.Type);
        b.Queue.Clear();
        needsCleanup = true;
    }

    public void Kill(Entity e, int killer = -1)
    {
        if (e.Dead) return;
        if (e is Unit u)
        {
            u.Dead = true;
            u.Hp = 0;
            if (u.Order != null) u.CancelOrder(this, u.Order);
            u.DropPlans(this);
            Release(u, u.Tx, u.Ty);
            if (u.Moving)
            {
                Release(u, u.FromX, u.FromY);
                Release(u, u.ToX, u.ToY);
            }
            Unshelve(u);
            needsCleanup = true;
            Players[u.Owner].UnitsLost++;
            if (killer >= 0) Players[killer].Kills++;
            if (u.Hidden) return;
            Emit(new GameEvent { Type = EventType.Corpse, X = u.X, Y = u.Y, Unit = u.Type, Faction = u.Faction, Owner = u.Owner, Id = u.Id, DirX = u.DirX, DirY = u.DirY });
            Emit(new GameEvent { Type = EventType.Sound, Name = "death", X = u.X, Y = u.Y, Owner = u.Owner, Unit = u.Type, Faction = u.Faction });
            return;
        }
        var b = (Building)e;
        RemoveBuilding(b);
        b.Hp = 0;
        Emit(new GameEvent { Type = EventType.Rubble, X = b.Px, Y = b.Py, Size = b.Size, Owner = b.Owner });
        if (b.Type == "goldmine")
        {
            foreach (var p in Players) if ((b.SeenBy & (1 << p.Id)) != 0) Message(p.Id, "A gold mine has collapsed.", "mineEmpty");
            return;
        }
        Emit(new GameEvent { Type = EventType.Explosion, X = b.Px, Y = b.Py, Size = b.Size, Owner = b.Owner });
        Sound("collapse", b.Px, b.Py, b.Owner);
        Players[b.Owner].BuildingsLost++;
        if (killer >= 0) Players[killer].Razed++;
    }

    public int HarvestTree(int x, int y, int amount)
    {
        if (!Map.IsTree(x, y)) return 0;
        int i = y * Map.W + x;
        int take = Math.Min(amount, Map.Wood[i]);
        Map.Wood[i] -= (byte)take;
        if (Map.Wood[i] <= 0)
        {
            Map.Set(x, y, T.Stump);
            Sound("treefall", (x + 0.5) * Util.TILE, (y + 0.5) * Util.TILE, -1);
        }
        return take;
    }

    public int MineGold(Building mine, int amount)
    {
        int take = Math.Min(amount, mine.Gold);
        mine.Gold -= take;
        if (mine.Gold <= 0) Kill(mine);
        return take;
    }

    public bool SpawnTrained(Building b, string type)
    {
        int px = b.HasRally ? b.Rally.X : b.X + b.Size / 2;
        int py = b.HasRally ? b.Rally.Y : b.Y + b.Size;
        if (!FindFreeTileAround(b.Rect, px, py, 3, out var spot)) return false;
        var u = AddUnit(type, b.Owner, spot.X, spot.Y);
        Players[b.Owner].UnitsTrained++;
        if (b.HasRally)
        {
            var target = Get(b.RallyEntity);
            if (target != null && !target.Dead) CommandSmart([u], target.CentreTile.X, target.CentreTile.Y, target);
            else CommandSmart([u], b.Rally.X, b.Rally.Y, null);
        }
        Emit(new GameEvent { Type = EventType.Sound, Name = "ready", X = u.X, Y = u.Y, Owner = u.Owner, Unit = type, Faction = u.Faction });
        return true;
    }

    public void CompleteResearch(int owner, string type)
    {
        var p = Players[owner];
        p.Upgrades[type]++;
        p.Researching.Remove(type);
        Message(owner, $"{Defs(owner).Research[type].Name} {p.Upgrades[type]} researched.", "researched");
        Sound("complete", -1, -1, owner);
    }

    // ---- fighting -----------------------------------------------------------------------------

    (double damage, double pierce) AttackStats(Entity src)
    {
        if (src is Building b) return (b.Def.Attack.Damage, b.Def.Attack.Pierce);
        int bonus = ((Unit)src).IsMilitary ? 2 * Players[src.Owner].Upgrades["weapons"] : 0;
        return (src.Def.Damage + bonus, src.Def.Pierce);
    }

    double ArmorOf(Entity t) => t is Unit u && u.IsMilitary && t.Owner >= 0 ? t.Def.Armor + 2 * Players[t.Owner].Upgrades["armor"] : t.Def.Armor;

    public void DealDamage(Entity attacker, Entity target)
    {
        var (damage, pierce) = AttackStats(attacker);
        ApplyHit(target, damage, pierce, attacker.Id, attacker.Owner);
        // As in the original, where a building's place is in tiles: only the ear can tell.
        Sound(target.IsUnit ? "hit" : "hitBuilding", target.Px, target.Py, attacker.Owner);
    }

    void ApplyHit(Entity target, double damage, double pierce, int attackerId, int attackerOwner)
    {
        if (target.Dead) return;
        double basis = Math.Max(0, damage - ArmorOf(target)) + pierce;
        int dmg = Math.Max(1, Util.Round(basis * (0.5 + Rng.Next() * 0.5)));
        target.Hp -= dmg;
        target.Flash = 0.12;
        double px = target.Px, py = target.Py;
        double hx = px + (Rng.Next() - 0.5) * 10, hy = py + (Rng.Next() - 0.5) * 10;
        Emit(new GameEvent { Type = EventType.Hit, X = hx, Y = hy, Id = target.Id, Owner = target.Owner, Size = target.IsUnit ? 1 : 2 });
        if (target.Owner >= 0)
        {
            var p = Players[target.Owner];
            if (Time - p.LastAlert > 15)
            {
                p.LastAlert = Time;
                Emit(new GameEvent { Type = EventType.Alert, Owner = target.Owner, X = px, Y = py });
                if (!target.IsUnit) Message(target.Owner, "Your base is under attack!", "townAttacked");
                else Message(target.Owner, "Your forces are under attack!", "troopsAttacked");
            }
        }
        if (target.Hp <= 0)
        {
            Kill(target, attackerOwner);
            return;
        }
        if (target is Unit u && u.Order == null && u.CanAttack)
        {
            var a = Get(attackerId);
            if (a != null && !a.Dead && !a.Hidden && IsHostile(u.Owner, a.Owner) && CanReach(u.Tx, u.Ty, a.Rect, u.Def.Range))
                u.SetOrder(this, new Order { Type = OrderType.Attack, Target = a.Id, HasLeash = true, LeashX = u.Tx, LeashY = u.Ty, LeashD = 12 });
        }
    }

    public void SpawnProjectile(Entity src, Entity target, string kind)
    {
        var shot = Data.Projectiles[kind];
        double sx = src.Px, sy = src.Py - (src.IsUnit ? 6 : 20);
        var (damage, pierce) = AttackStats(src);
        var p = new Projectile { Id = nextShot++, Kind = kind, X = sx, Y = sy, Sx = sx, Sy = sy, Target = target.Id, Tx = target.Px, Ty = target.Py, Speed = shot.Speed, Damage = damage, Pierce = pierce, Owner = src.Owner, Src = src.Id };
        Projectiles.Add(p);
        Emit(new GameEvent { Type = EventType.Shot, Id = src.Id, Name = kind, X = sx, Y = sy, Owner = src.Owner });
        Sound(shot.Sound, sx, sy, src.Owner);
    }

    void UpdateProjectiles(double dt)
    {
        bool landed = false;
        for (int i = 0; i < Projectiles.Count; i++)
        {
            var p = Projectiles[i];
            var t = Get(p.Target);
            bool alive = t != null && !t.Dead && !t.Hidden;
            if (alive)
            {
                p.Tx = t.Px;
                p.Ty = t.Py;
            }
            double dx = p.Tx - p.X, dy = p.Ty - p.Y;
            double dist = Util.Length(dx, dy);
            double step = p.Speed * dt;
            if (dist <= step)
            {
                p.Dead = true;
                landed = true;
                if (alive) ApplyHit(t, p.Damage, p.Pierce, p.Src, p.Owner);
            }
            else
            {
                p.X += dx / dist * step;
                p.Y += dy / dist * step;
            }
        }
        if (landed) Projectiles.RemoveAll(p => p.Dead);
    }

    // ---- orders, from people and from the computer ------------------------------------------------

    /// <summary>One order from a player, as plain data: it may have come over the network, so nothing in it is trusted.</summary>
    public bool Issue(int owner, Command c)
    {
        Recorder?.Invoke(Tick, owner, c);
        return Commands.Run(this, owner, c);
    }

    List<Pt> FormationTiles(int x, int y, int n, List<Unit> group)
    {
        int w = Map.W;
        var ids = new HashSet<int>(group.Select(u => u.Id));
        var tiles = new List<Pt>();
        Pt? start = null;
        for (int r = 0; r <= 6 && start == null; r++)
        {
            double bestD = double.PositiveInfinity;
            for (int ty = y - r; ty <= y + r; ty++)
                for (int tx = x - r; tx <= x + r; tx++)
                {
                    if (Math.Max(Math.Abs(tx - x), Math.Abs(ty - y)) != r || !IsPassable(tx, ty)) continue;
                    double d = Util.Sq(tx - x) + Util.Sq(ty - y);
                    if (d < bestD)
                    {
                        bestD = d;
                        start = new Pt(tx, ty);
                    }
                }
        }
        if (start == null) return tiles;
        var seen = new HashSet<int> { start.Value.Y * w + start.Value.X };
        var queue = new List<Pt> { start.Value };
        ReadOnlySpan<int> dxs = [1, -1, 0, 0, 1, -1, 1, -1], dys = [0, 0, 1, -1, 1, -1, -1, 1];
        for (int qi = 0; qi < queue.Count && tiles.Count < n && qi < 600; qi++)
        {
            var c = queue[qi];
            var occ = UnitAt(c.X, c.Y);
            if (occ == null || ids.Contains(occ.Id) || occ.Moving) tiles.Add(c);
            for (int d = 0; d < 8; d++)
            {
                int nx = c.X + dxs[d], ny = c.Y + dys[d];
                int i = ny * w + nx;
                if (seen.Contains(i) || !IsPassable(nx, ny)) continue;
                seen.Add(i);
                queue.Add(new Pt(nx, ny));
            }
        }
        return tiles;
    }

    public void CommandMove(List<Unit> units, int x, int y, bool attack = false)
    {
        if (units.Count == 0) return;
        SendTo(units, x, y, (u, tx, ty) => new Order { Type = attack ? OrderType.AttackMove : OrderType.Move, X = tx, Y = ty });
    }

    public void CommandPatrol(List<Unit> units, int x, int y)
    {
        if (units.Count == 0) return;
        SendTo(units, x, y, (u, tx, ty) => Queueing && u.Order != null
            ? new Order { Type = OrderType.Patrol, X = tx, Y = ty }
            : new Order { Type = OrderType.Patrol, X = tx, Y = ty, HasBack = true, BackX = u.Tx, BackY = u.Ty });
    }

    /// <summary>Gives each unit a place of its own around (x, y), and the order that `make` returns for it.</summary>
    void SendTo(List<Unit> units, int x, int y, Func<Unit, int, int, Order> make)
    {
        if (units.Count == 1)
        {
            units[0].SetOrder(this, make(units[0], x, y));
            return;
        }
        var remaining = new List<Unit>(units);
        foreach (var t in FormationTiles(x, y, units.Count, units))
        {
            int bi = 0;
            double bd = double.PositiveInfinity;
            for (int i = 0; i < remaining.Count; i++)
            {
                double d = Util.Sq(remaining[i].Tx - t.X) + Util.Sq(remaining[i].Ty - t.Y);
                if (d < bd)
                {
                    bd = d;
                    bi = i;
                }
            }
            var u = remaining[bi];
            remaining.RemoveAt(bi);
            u.SetOrder(this, make(u, t.X, t.Y));
        }
        foreach (var u in remaining) u.SetOrder(this, make(u, x, y));
    }

    public void CommandAttack(List<Unit> units, Entity target)
    {
        foreach (var u in units)
            u.SetOrder(this, u.CanAttack ? new Order { Type = OrderType.Attack, Target = target.Id } : new Order { Type = OrderType.Move, Target = target.Id, Range = 1 });
    }

    public void CommandHarvestGold(List<Unit> workers, Building mine)
    {
        foreach (var u in workers) u.SetOrder(this, new Order { Type = OrderType.Harvest, Res = Res.Gold, Mine = mine.Id, Phase = Phase.ToResource });
    }

    public void CommandHarvestWood(List<Unit> workers, int x, int y)
    {
        var taken = new HashSet<int>();
        foreach (var u in workers)
        {
            if (!FindTreeNear(x, y, u, out var tree, null, taken, 10)) continue;
            taken.Add(tree.Y * Map.W + tree.X);
            u.SetOrder(this, new Order { Type = OrderType.Harvest, Res = Res.Wood, HasTree = true, HasRow = true, Tx = tree.X, Ty = tree.Y, Phase = Phase.ToResource });
        }
    }

    public void CommandRepair(List<Unit> workers, Entity target)
    {
        foreach (var u in workers) if (u != target) u.SetOrder(this, new Order { Type = OrderType.Repair, Target = target.Id, Phase = Phase.Walking });
    }

    /// <summary>One knock with the hammer. The worker remembers the pennies.</summary>
    public bool Repair(Unit worker, Entity t)
    {
        double hp = Math.Min(Data.RepairHp, t.MaxHp - t.Hp);
        worker.OwedGold += t.Def.Cost.Gold * Data.RepairPrice * hp / t.MaxHp;
        worker.OwedWood += t.Def.Cost.Wood * Data.RepairPrice * hp / t.MaxHp;
        worker.OwedOil += t.Def.Cost.Oil * Data.RepairPrice * hp / t.MaxHp;
        var bill = new Cost { Gold = (int)Math.Floor(worker.OwedGold), Wood = (int)Math.Floor(worker.OwedWood), Oil = (int)Math.Floor(worker.OwedOil) };
        if (Refused(worker.Owner, CanAfford(worker.Owner, bill) ? null : Poor(worker.Owner, bill))) return false;
        Spend(worker.Owner, bill);
        worker.OwedGold -= bill.Gold;
        worker.OwedWood -= bill.Wood;
        worker.OwedOil -= bill.Oil;
        t.Hp += hp;
        Sound("build", worker.X, worker.Y, worker.Owner);
        return true;
    }

    public void CommandReturn(List<Unit> workers)
    {
        foreach (var u in workers)
        {
            if (u.Carry == Res.None) continue;
            var last = u.LastHarvest;
            u.SetOrder(this, new Order { Type = OrderType.Harvest, Res = last?.Res ?? Res.None, Mine = last?.Mine ?? 0, HasTree = last?.HasTree ?? false, HasRow = last?.HasRow ?? false, Tx = last?.Tx ?? 0, Ty = last?.Ty ?? 0, Phase = Phase.ToDepot });
        }
    }

    static string NameOf(Res r) => r == Res.Gold ? "gold" : "wood";

    /// <summary>What a right-click will turn into: 'attack', 'harvest', 'repair' or 'move'.</summary>
    public string SmartKind(List<Unit> units, int x, int y, Entity target)
    {
        bool workers = units.Exists(u => u.IsWorker);
        if (target != null && !target.Dead)
        {
            if (IsHostile(units[0].Owner, target.Owner)) return "attack";
            if (target.Type == "goldmine") return workers ? "harvest" : "move";
            if (target is Building b && b.Owner == units[0].Owner && !b.Constructing && units.Exists(u => u.Carry != Res.None && Array.IndexOf(b.Def.Depot, NameOf(u.Carry)) >= 0)) return "harvest";
            return workers && CanRepair(units[0].Owner, target) ? "repair" : "move";
        }
        return Map.IsTree(x, y) && workers ? "harvest" : "move";
    }

    /// <summary>A right-click: attack, harvest, deliver, mend or walk, whatever fits what was clicked.</summary>
    public string CommandSmart(List<Unit> units, int x, int y, Entity target)
    {
        if (units.Count == 0) return null;
        int owner = units[0].Owner;
        var workers = units.Where(u => u.IsWorker).ToList();
        var others = units.Where(u => !u.IsWorker).ToList();
        if (target != null && !target.Dead)
        {
            if (IsHostile(owner, target.Owner))
            {
                CommandAttack(units, target);
                return "attack";
            }
            if (target.Type == "goldmine")
            {
                CommandHarvestGold(workers, (Building)target);
                CommandMove(others, x, y);
                return workers.Count > 0 ? "harvest" : "move";
            }
            var depot = target is Building b && b.Owner == owner && !b.Constructing ? b.Def.Depot : [];
            var carriers = units.Where(u => u.Carry != Res.None && Array.IndexOf(depot, NameOf(u.Carry)) >= 0).ToList();
            CommandReturn(carriers);
            var menders = CanRepair(owner, target) ? workers.Where(u => !carriers.Contains(u)).ToList() : [];
            CommandRepair(menders, target);
            foreach (var u in units)
                if (u != target && !carriers.Contains(u) && !menders.Contains(u)) u.SetOrder(this, new Order { Type = OrderType.Move, Target = target.Id, Range = 1 });
            return carriers.Count > 0 ? "harvest" : menders.Count > 0 ? "repair" : "move";
        }
        if (Map.IsTree(x, y) && workers.Count > 0)
        {
            CommandHarvestWood(workers, x, y);
            CommandMove(others, x, y);
            return "harvest";
        }
        CommandMove(units, x, y);
        return "move";
    }

    // Why an order can't be carried out, or null if it can. These change nothing.

    public Refusal RefuseBuild(Unit unit, string type, int x, int y)
    {
        var early = RefuseBuildType(unit.Owner, type);
        if (!unit.IsWorker) return new("Can't build that.");
        if (early != null) return early;
        var check = CanPlace(type, unit.Owner, x, y, unit);
        return check.Ok || check.Units != null ? null : new(check.Message);
    }

    /// <summary>As much of that as is known before a place has been chosen.</summary>
    public Refusal RefuseBuildType(int owner, string type)
    {
        if (!Defs(owner).Buildings.TryGetValue(type, out var def) || def.Neutral || def.Special || def.Site == "oil") return new("Can't build that.");
        if (Players[owner].Locked.Contains(type)) return new("Not available on this map.");
        var missing = MissingFor(owner, def.Requires);
        if (missing != "") return new(missing);
        return CanAfford(owner, def.Cost) ? null : Poor(owner, def.Cost);
    }

    public Refusal RefuseTrain(Building b, string type)
    {
        int owner = b.Owner;
        if (b.Dead || b.Constructing || !Defs(owner).Units.TryGetValue(type, out var def) || def.Hero || Array.IndexOf(b.Def.Trains, type) < 0) return new("Can't train that here.");
        var p = Players[owner];
        if (p.Locked.Contains(type)) return new("Not available on this map.");
        var missing = MissingFor(owner, def.Requires);
        if (missing != "") return new(missing);
        if (b.Queue.Count >= Data.MaxQueue) return new("The training queue is full.");
        if (p.Food + def.Food > p.FoodCap)
            return p.FoodCap >= Data.MaxFood ? new("Food limit reached.") : new($"Not enough food. Build more {Defs(owner).Buildings["farm"].Name}s.", "needFood");
        return CanAfford(owner, def.Cost) ? null : Poor(owner, def.Cost);
    }

    public Refusal RefuseResearch(Building b, string type)
    {
        int owner = b.Owner;
        if (b.Dead || b.Constructing || !Defs(owner).Research.TryGetValue(type, out var def) || Array.IndexOf(b.Def.Research, type) < 0) return new("Can't research that here.");
        var p = Players[owner];
        int level = p.Upgrades[type];
        if (p.Researching.Contains(type)) return new("Already being researched.");
        if (level >= def.Levels.Length) return new("Already fully upgraded.");
        if (b.Queue.Count >= Data.MaxQueue) return new("The queue is full.");
        return CanAfford(owner, def.Levels[level]) ? null : Poor(owner, def.Levels[level]);
    }

    bool Refused(int owner, Refusal why)
    {
        if (why != null) Message(owner, why.Message, why.Cue);
        return why != null;
    }

    public bool CommandBuild(Unit unit, string type, int x, int y)
    {
        if (Refused(unit.Owner, RefuseBuild(unit, type, x, y))) return false;
        Spend(unit.Owner, Defs(unit.Owner).Buildings[type].Cost);
        unit.SetOrder(this, new Order { Type = OrderType.Build, BType = type, X = x, Y = y, Paid = true });
        return true;
    }

    public bool Train(Building b, string type)
    {
        if (Refused(b.Owner, RefuseTrain(b, type))) return false;
        var def = Defs(b.Owner).Units[type];
        Spend(b.Owner, def.Cost);
        b.Queue.Add(new QueueItem { Kind = "unit", Type = type, Time = def.Time, Cost = def.Cost });
        Players[b.Owner].Food += def.Food;
        return true;
    }

    public bool Research(Building b, string type)
    {
        if (Refused(b.Owner, RefuseResearch(b, type))) return false;
        var p = Players[b.Owner];
        var cost = Defs(b.Owner).Research[type].Levels[p.Upgrades[type]];
        Spend(b.Owner, cost);
        b.Queue.Add(new QueueItem { Kind = "research", Type = type, Time = cost.Time, Cost = cost });
        p.Researching.Add(type);
        return true;
    }

    public bool TradeWood(Building b, bool buy)
    {
        var p = Players[b.Owner];
        var t = Data.Trade;
        if (b.Type != "townhall" || b.Constructing) return false;
        if (buy ? p.Gold < t.Price["wood"] : p.Wood < t.Lot)
        {
            Message(b.Owner, buy ? "Not enough gold." : "Not enough lumber to sell.", buy ? "needGold" : "");
            return false;
        }
        p.Wood += buy ? t.Lot : -t.Lot;
        p.Gold += buy ? -t.Price["wood"] : t.Gold["wood"];
        Sound("gold", b.Px, b.Py, b.Owner);
        return true;
    }

    public void CancelQueueItem(Building b, int index)
    {
        if (index < 0 || index >= b.Queue.Count) return;
        var item = b.Queue[index];
        b.Queue.RemoveAt(index);
        Refund(b.Owner, item.Cost, 1);
        if (item.Kind == "research") Players[b.Owner].Researching.Remove(item.Type);
        UpdatePlayers();
    }

    // ---- the clock ------------------------------------------------------------------------------------

    void Emit(in GameEvent e) => Events.Add(e);
    public void Sound(string name, double x, double y, int owner) => Events.Add(new GameEvent { Type = EventType.Sound, Name = name, X = x, Y = y, Owner = owner });

    public void Message(int owner, string text, string cue = "")
    {
        if (!string.IsNullOrEmpty(text) && Players[owner].Controller != Controller.Ai) Emit(new GameEvent { Type = EventType.Message, Owner = owner, Text = text, Name = cue });
    }

    public void UpdatePlayers()
    {
        foreach (var p in Players) p.Food = p.FoodCap = p.UnitCount = p.BuildingCount = 0;
        foreach (var u in Units)
        {
            if (u.Dead) continue;
            Players[u.Owner].Food += u.Def.Food;
            Players[u.Owner].UnitCount++;
        }
        foreach (var b in Buildings)
        {
            if (b.Dead || b.Owner < 0) continue;
            var p = Players[b.Owner];
            p.BuildingCount++;
            if (!b.Constructing) p.FoodCap += b.Def.Food;
            foreach (var q in b.Queue) if (q.Kind == "unit") p.Food += Defs(b.Owner).Units[q.Type].Food;
        }
        foreach (var p in Players) p.FoodCap = Math.Min(Data.MaxFood, p.FoodCap);
    }

    void Cleanup()
    {
        if (!needsCleanup) return;
        needsCleanup = false;
        foreach (var u in Units) if (u.Dead) entities.Remove(u.Id);
        foreach (var b in Buildings) if (b.Dead) entities.Remove(b.Id);
        Units.RemoveAll(u => u.Dead);
        Buildings.RemoveAll(b => b.Dead);
    }

    public void CheckVictory()
    {
        if (Winner != null || !Elimination) return;
        foreach (var p in Players)
        {
            if (p.Defeated) continue;
            if (!Units.Exists(u => !u.Dead && u.Owner == p.Id) && !Buildings.Exists(b => !b.Dead && b.Owner == p.Id)) Defeat(p.Id);
        }
        var teams = Players.Where(p => !p.Defeated).Select(p => p.Team).Distinct().ToList();
        if (teams.Count <= 1) EndGame(teams.Count > 0 ? teams[0] : -1);
    }

    /// <summary>Takes a player out of the game, along with everything they still own.</summary>
    public void Defeat(int owner)
    {
        var p = Players[owner];
        if (p.Defeated || Winner != null) return;
        p.Defeated = true;
        foreach (var u in Units.ToArray()) if (u.Owner == owner && !u.Dead) Kill(u);
        foreach (var b in Buildings.ToArray()) if (b.Owner == owner && !b.Dead) Kill(b);
        Ais = Ais.Where(a => a.Owner != owner).ToList();
    }

    void EndGame(int team)
    {
        if (Winner != null) return;
        Winner = team;
        Emit(new GameEvent { Type = EventType.GameOver, Owner = team });
    }

    /// <summary>A player with no buildings left has nowhere to hide: their units are shown.</summary>
    public bool IsExposed(int owner) => owner >= 0 && Elimination && Players[owner].BuildingCount == 0;

    void KeepHistory()
    {
        if (Winner != null) return;
        foreach (var p in Players)
        {
            int army = 0;
            foreach (var u in Units) if (!u.Dead && u.Owner == p.Id && !u.IsWorker) army += u.Def.Cost.Gold + u.Def.Cost.Wood;
            p.ArmyHistory.Add(army);
            p.RichesHistory.Add(p.GoldMined + p.WoodHarvested);
        }
    }

    /// <summary>One step of a sixtieth of a second.</summary>
    public void Update()
    {
        const double dt = Util.STEP;
        Time += dt;
        Tick++;
        deadEndOn = true;
        deadEndSet = false;
        for (int i = 0; i < Units.Count; i++) if (!Units[i].Dead) Units[i].Update(this, dt);
        deadEndOn = deadEndSet = false;
        for (int i = 0; i < Buildings.Count; i++) if (!Buildings[i].Dead) Buildings[i].Update(this, dt);
        UpdateProjectiles(dt);
        Cleanup();
        UpdatePlayers();
        foreach (var ai in Ais.ToArray()) ai.Update(dt);
        if (Tick % 12 == 0) UpdateFog();
        if (Tick % 30 == 0) CheckVictory();
        if (Tick % (Data.HistoryEvery * 60) == 0) KeepHistory();
    }

    // ---- telling whether two games are the same -----------------------------------------------------------

    /// <summary>A number made of everything that matters. tools/golden.mjs makes the same one of the original game.</summary>
    public uint Checksum()
    {
        uint h = 2166136261;
        void Int(int v) => h = unchecked((h ^ (uint)v) * 16777619);
        void Num(double v)
        {
            long bits = BitConverter.DoubleToInt64Bits(v);
            Int((int)bits);
            Int((int)(bits >> 32));
        }
        Int(Tick);
        Int(unchecked((int)Rng.State));
        foreach (var p in Players)
        {
            Int(p.Gold);
            Int(p.Wood);
            Int(p.Food);
            Int(p.FoodCap);
            Int(p.Upgrades["weapons"]);
            Int(p.Upgrades["armor"]);
            Int(p.Kills);
        }
        foreach (var u in Units)
        {
            Int(u.Id);
            Int(u.Owner);
            Int(u.Tx);
            Int(u.Ty);
            Num(u.X);
            Num(u.Y);
            Num(u.Hp);
            Num(u.Cooldown);
            Num(u.BlockedTime);
            Int(u.Hidden ? 1 : 0);
            Int(u.Order == null ? 0 : (int)u.Order.Type);
            Int(u.Plans.Count);
            Int(u.Path == null ? -1 : u.Path.Length - u.PathIndex);
            Int(u.CarryAmount);
        }
        foreach (var b in Buildings)
        {
            Int(b.Id);
            Int(b.Owner);
            Int(b.X);
            Int(b.Y);
            Num(b.Hp);
            Num(b.Progress);
            Int(b.Gold);
            Int(b.Queue.Count);
        }
        Int(Projectiles.Count);
        return h;
    }
}

/// <summary>Fog of war for one player: src/fog.js.</summary>
public sealed class Fog(int w, int h)
{
    public readonly byte[] Visible = new byte[w * h], Explored = new byte[w * h];
    public int Version;

    void Reveal(double cx, double cy, double r)
    {
        double r2 = r * r + r;
        int x0 = Math.Max(0, (int)Math.Floor(cx - r)), x1 = Math.Min(w - 1, (int)Math.Ceiling(cx + r));
        int y0 = Math.Max(0, (int)Math.Floor(cy - r)), y1 = Math.Min(h - 1, (int)Math.Ceiling(cy + r));
        for (int y = y0; y <= y1; y++)
        {
            double dy = y - cy;
            for (int x = x0; x <= x1; x++)
            {
                double dx = x - cx;
                if (dx * dx + dy * dy <= r2) Visible[y * w + x] = Explored[y * w + x] = 1;
            }
        }
    }

    public void Update(Game game, int owner)
    {
        Array.Clear(Visible);
        foreach (var u in game.Units) if (!u.Dead && !u.Hidden && game.IsAlly(u.Owner, owner)) Reveal(u.Tx, u.Ty, u.Def.Sight);
        foreach (var b in game.Buildings)
            if (!b.Dead && game.IsAlly(b.Owner, owner)) Reveal(b.X + (b.Size - 1) / 2.0, b.Y + (b.Size - 1) / 2.0, (b.Constructing ? 2 : b.Def.Sight) + b.Size / 2.0);
        foreach (var b in game.Buildings) if ((b.SeenBy & (1 << owner)) == 0 && RectVisible(b.Rect)) b.SeenBy |= 1 << owner;
        Version++;
    }

    public void RevealAll()
    {
        Array.Fill(Visible, (byte)1);
        Array.Fill(Explored, (byte)1);
        Version++;
    }

    public bool IsVisible(int x, int y) => x >= 0 && y >= 0 && x < w && y < h && Visible[y * w + x] == 1;
    public bool IsExplored(int x, int y) => x >= 0 && y >= 0 && x < w && y < h && Explored[y * w + x] == 1;

    public bool RectVisible(in Rect r)
    {
        for (int y = r.Y; y < r.Y + r.H; y++) for (int x = r.X; x < r.X + r.W; x++) if (IsVisible(x, y)) return true;
        return false;
    }
}
