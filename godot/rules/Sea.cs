// The part of src/game.js that is about water: patches of oil, boats that hide under it,
// ferries and the shores they land on. And what a scout looks for from the air.
using System;
using System.Collections.Generic;
using System.Linq;

namespace Kop.Rules;

public sealed partial class Game
{
    public Building AddPatch(int x, int y, int oil = 0)
    {
        var patch = AddBuilding("oilpatch", NEUTRAL, x, y);
        patch.Oil = oil > 0 ? oil : Data.PatchOil;
        return patch;
    }

    public Building PatchAt(int x, int y) => Buildings.Find(b => b.Def.Flat && !b.Dead && Util.Dist(x, y, b.Rect) == 0);

    // ---- what can't be seen ------------------------------------------------------------

    /// <summary>Under water, or under the elves' Hush: only seen near something that spots.</summary>
    public static bool IsConcealed(Entity e) => e is Unit u && ((u.Def.Submerged && !(u.Surfaced > 0)) || u.IsHushed);

    /// <summary>Whether `owner` can make out `e`. (Fog is another thing.)</summary>
    public bool MakesOut(int owner, Entity e)
    {
        if (!IsConcealed(e) || owner < 0 || IsAlly(owner, e.Owner)) return true;
        return (((Unit)e).Spotted & (1 << owner)) != 0 || IsExposed(e.Owner);
    }

    /// <summary>Notes for everyone concealed which players have somebody close enough to spot them.</summary>
    void SpotConcealed()
    {
        foreach (var u in Units)
        {
            if ((!u.Def.Submerged && !u.IsHushed) || u.Dead) continue;
            u.Spotted = 0;
            foreach (var e in Units) Look(e, false, u);
            foreach (var b in Buildings) Look(b, b.Constructing, u);
        }
    }

    void Look(Entity e, bool blind, Unit u)
    {
        if (e.Dead || e.Hidden || blind || e.Def.Spots == 0 || !IsHostile(e.Owner, u.Owner) || Util.Dist(e.Rect, u.Rect) > e.Def.Spots) return;
        foreach (var p in Players) if (IsAlly(p.Id, e.Owner)) u.Spotted |= 1 << p.Id;
    }

    /// <summary>Only some weapons reach flyers, and torpedoes only what stands in the water.</summary>
    public bool CanHit(Entity src, Entity target)
    {
        if (src.Def.Afloat) return target is Unit boat ? boat.Moves == Moves.Sea : target.Def.Site != null;
        return target is not Unit { Moves: Moves.Air } || src.AntiAir;
    }

    // ---- shores ---------------------------------------------------------------------------

    /// <summary>Whether passengers could step ashore from this water tile.</summary>
    public bool HasShore(int x, int y, int region = 0, bool[] ground = null)
    {
        for (int ty = y - 1; ty <= y + 1; ty++)
            for (int tx = x - 1; tx <= x + 1; tx++)
            {
                if (!IsPassable(tx, ty) || (region != 0 && Map.Region(tx, ty) != region)) continue;
                if (ground != null ? ground[ty * Map.W + tx] : Roomy(tx, ty)) return true;
            }
        return false;
    }

    /// <summary>
    /// The nearest open water to a spot from which a ship can reach that shore, or null.
    /// With `ground` (see OnFoot), only shores from which one can walk on.
    /// </summary>
    public Pt? FindLanding(Unit ship, int x, int y, int region = 0, int maxRing = 24, bool[] ground = null)
    {
        // Where other ships are headed; one that is just alongside gets in the way.
        var taken = new List<Pt>();
        foreach (var u in Units)
        {
            if (!u.IsTransport || u == ship || u.Dead || u.Order == null) continue;
            if (u.Order.Type == OrderType.Pickup) taken.Add(new Pt(u.Order.X, u.Order.Y));
            else if (u.Order.Sail is Pt sail) taken.Add(sail);
        }
        int sea = Map.Region(ship.Tx, ship.Ty);
        int near = Map.Region(x, y);
        int shore = region != 0 ? region : Map.IsSea(x, y) ? 0 : near;
        for (int r = 0; r <= maxRing; r++)
        {
            Pt? best = null;
            double bestD = double.PositiveInfinity;
            for (int ty = y - r; ty <= y + r; ty++)
            {
                bool edge = Math.Abs(ty - y) == r;
                for (int tx = x - r; tx <= x + r; tx += edge || r == 0 ? 1 : 2 * r)
                {
                    if (!IsPassable(tx, ty, Moves.Sea) || Map.Region(tx, ty) != sea) continue;
                    var other = UnitAt(tx, ty);
                    if ((other != null && other != ship) || !HasShore(tx, ty, shore, ground)) continue;
                    if (taken.Exists(t => Math.Abs(t.X - tx) <= 1 && Math.Abs(t.Y - ty) <= 1)) continue;
                    double d = Util.Sq(tx - x) + Util.Sq(ty - y) + 0.01 * (Util.Sq(tx - ship.Tx) + Util.Sq(ty - ship.Ty));
                    if (d < bestD)
                    {
                        bestD = d;
                        best = new Pt(tx, ty);
                    }
                }
            }
            if (best != null) return best;
        }
        return null;
    }

    /// <summary>Enough of the footprint in the water, some of it on land, and room for ships.</summary>
    bool OnShore(int x, int y, int s, int wet)
    {
        if (wet < 2 || wet > s * s - 2) return false;
        int sea = 0;
        for (int ty = y - 1; ty <= y + s; ty++) for (int tx = x - 1; tx <= x + s; tx++) if (IsPassable(tx, ty, Moves.Sea)) sea++;
        return sea - wet >= 2;
    }

    /// <summary>A unit climbs into a transport.</summary>
    public void Board(Unit u, Unit ship)
    {
        EnterBuilding(u, ship);
        u.DropPlans(this);
        u.Order = null;
        u.ResetNav();
        ship.Cargo.Add(u.Id);
        Sound("board", ship.X, ship.Y, ship.Owner);
    }

    /// <summary>Sets one passenger ashore, as near to (x, y) as there is room.</summary>
    public bool Disembark(Unit ship, Unit u, int x, int y)
    {
        if (u != null && !u.Dead)
        {
            int shore = Map.Region(x, y);
            bool[] ground = !Map.IsSea(x, y) && Footing(x, y) is Pt foot ? OnFoot(foot.X, foot.Y) : null;
            Pt? found = null;
            double bestD = double.PositiveInfinity;
            for (int ty = ship.Ty - 2; ty <= ship.Ty + 2; ty++)
                for (int tx = ship.Tx - 2; tx <= ship.Tx + 2; tx++)
                {
                    if (!IsPassable(tx, ty) || UnitAt(tx, ty) != null || !Roomy(tx, ty)) continue;
                    double d = Util.Sq(tx - x) + Util.Sq(ty - y) + (Map.Region(tx, ty) == shore ? 0 : 1000) + (ground == null || ground[ty * Map.W + tx] ? 0 : 500) + 4 * (Util.Dist(tx, ty, ship.Rect) - 1);
                    if (d < bestD)
                    {
                        bestD = d;
                        found = new Pt(tx, ty);
                    }
                }
            if (found is not Pt best)
            {
                ClearBeach(ship);
                return false;
            }
            u.Hidden = false;
            u.Inside = 0;
            u.Tx = best.X;
            u.Ty = best.Y;
            u.X = (best.X + 0.5) * Util.TILE;
            u.Y = (best.Y + 0.5) * Util.TILE;
            u.Moving = false;
            u.FaceTile(x, y);
            Occupy(u, best.X, best.Y);
            Shelve(u);
            if (best.X != x || best.Y != y) u.SetOrder(this, new Order { Type = OrderType.Move, X = x, Y = y, Range = 1 });
        }
        ship.Cargo.RemoveAll(id => id == u?.Id || Get(id) == null);
        Sound("board", ship.X, ship.Y, ship.Owner);
        return true;
    }

    /// <summary>Those already ashore and idle walk a little inland, so that the rest can land.</summary>
    void ClearBeach(Unit ship)
    {
        var taken = new HashSet<int>();
        foreach (var u in Units.Where(u => u.Owner == ship.Owner && u.Moves == Moves.Land && !u.Hidden && u.IsIdle && Util.Dist(u.Tx, u.Ty, ship.Rect) <= 3).ToList())
        {
            Pt? found = null;
            double bestD = double.PositiveInfinity;
            for (int y = u.Ty - 7; y <= u.Ty + 7; y++)
                for (int x = u.Tx - 7; x <= u.Tx + 7; x++)
                {
                    double d = Util.Sq(x - u.Tx) + Util.Sq(y - u.Ty);
                    if (d >= bestD || Util.Dist(x, y, ship.Rect) < 4 || taken.Contains(y * Map.W + x)) continue;
                    if (!IsPassable(x, y) || UnitAt(x, y) != null || Map.Region(x, y) != Map.Region(u.Tx, u.Ty)) continue;
                    bestD = d;
                    found = new Pt(x, y);
                }
            if (found is not Pt best) continue;
            taken.Add(best.Y * Map.W + best.X);
            u.SetOrder(this, new Order { Type = OrderType.Move, X = best.X, Y = best.Y });
        }
    }

    // ---- oil --------------------------------------------------------------------------------

    public int PumpOil(Building rig, int amount)
    {
        int take = Math.Min(amount, rig.Oil);
        rig.Oil -= take;
        if (rig.Oil <= 0)
        {
            Message(rig.Owner, $"{rig.Def.Name} has run dry.", "rigEmpty");
            Kill(rig);
        }
        return take;
    }

    /// <summary>The nearest oil platform a tanker can draw from.</summary>
    public Building NearestRig(Unit tanker)
    {
        Building best = null;
        int bestD = int.MaxValue;
        foreach (var b in Buildings)
        {
            if (b.Dead || b.Type != "oilplatform" || b.Owner != tanker.Owner || b.Oil <= 0) continue;
            int d = Util.Dist(tanker.Tx, tanker.Ty, b.Rect);
            if (d < bestD && CanReach(tanker, b.Rect))
            {
                bestD = d;
                best = b;
            }
        }
        return best;
    }

    public void CommandHarvestOil(List<Unit> tankers, Building rig)
    {
        foreach (var u in tankers) u.SetOrder(this, new Order { Type = OrderType.Harvest, Res = Res.Oil, Mine = rig.Id, Phase = Phase.ToResource });
    }

    // ---- ferries -------------------------------------------------------------------------------

    /// <summary>Land units walk to a transport, which comes to meet them if it lies off shore.</summary>
    public bool CommandBoard(List<Unit> units, Unit ship)
    {
        Queueing = false; // this takes the ship along, whatever it had planned
        var walkers = units.Where(u => u.Moves == Moves.Land && u != ship).ToList();
        int room = ship.Def.Cargo - ship.Cargo.Count;
        if (walkers.Count == 0) return false;
        if (room <= 0)
        {
            Message(ship.Owner, "The ship is full.");
            return false;
        }
        var going = walkers.OrderBy(u => Util.Dist(u.Tx, u.Ty, ship.Rect)).Take(room).ToList();
        var first = going[0];
        int island = Map.Region(first.Tx, first.Ty);
        foreach (var u in going) u.SetOrder(this, new Order { Type = OrderType.Board, Target = ship.Id });
        var ground = OnFoot(first.Tx, first.Ty);
        if (HasShore(ship.Tx, ship.Ty, island, ground) && !ship.Moving)
        {
            if (ship.Order != null) ship.SetOrder(this, null);
            return true;
        }
        if (FindLanding(ship, first.Tx, first.Ty, island, 40, ground) is Pt at) ship.SetOrder(this, new Order { Type = OrderType.Pickup, X = at.X, Y = at.Y });
        return true;
    }

    /// <summary>Another transport taking people on board, for someone who can't get to theirs.</summary>
    public Unit OtherFerry(Unit unit, Unit ship)
    {
        Unit best = null;
        int bestD = 8;
        foreach (var s in Units)
        {
            if (s == ship || !s.IsTransport || s.Owner != unit.Owner || s.Dead || s.Hidden || s.Cargo.Count >= s.Def.Cargo) continue;
            int d = Util.Dist(unit.Tx, unit.Ty, s.Rect);
            if (d >= bestD || !(s.Cargo.Count > 0 || Units.Exists(u => u.Order?.Type == OrderType.Board && u.Order.Target == s.Id))) continue;
            bestD = d;
            best = s;
        }
        return best;
    }

    /// <summary>A transport sails to the shore nearest (x, y) and lands its passengers there.</summary>
    public void CommandUnload(List<Unit> ships, int x, int y, int only = 0)
    {
        foreach (var ship in ships)
        {
            if (ship.Cargo.Count == 0) continue;
            if (!Berth(ship, x, y, out var sail))
            {
                Message(ship.Owner, "No ship can land there.");
                continue;
            }
            // A ship that has something else to do first will look again from where it is by then.
            bool later = Queueing && ship.Order != null;
            ship.SetOrder(this, new Order { Type = OrderType.Unload, X = x, Y = y, Only = only, Sail = later ? null : sail, Look = later });
        }
    }

    /// <summary>Whether and where `ship` can land its passengers near a spot. No `sail` means right here.</summary>
    public bool Berth(Unit ship, int x, int y, out Pt? sail)
    {
        sail = null;
        if (HasShore(ship.Tx, ship.Ty, Map.IsWalkable(x, y) ? Map.Region(x, y) : 0) && Util.Dist(x, y, ship.Rect) <= 2) return true;
        var ground = !Map.IsSea(x, y) && Footing(x, y) is Pt foot ? OnFoot(foot.X, foot.Y) : null;
        sail = FindLanding(ship, x, y, 0, 24, ground) ?? FindLanding(ship, x, y);
        return sail != null;
    }

    /// <summary>What ships do on a right-click where land units would do something else. Null if nothing.</summary>
    string SmartShips(List<Unit> units, int x, int y, Entity target, bool act)
    {
        int owner = units[0].Owner;
        if (target != null && !target.Dead)
        {
            if (target is Unit { IsTransport: true } ship && ship.Owner == owner)
            {
                var walkers = units.Where(u => u.Moves == Moves.Land).ToList();
                if (walkers.Count > 0)
                {
                    if (act) CommandBoard(walkers, ship);
                    return "board";
                }
            }
            var tankers = units.Where(u => u.IsTanker).ToList();
            if (tankers.Count > 0 && target.Type == "oilplatform" && target.Owner == owner)
            {
                if (act) CommandHarvestOil(tankers, (Building)target);
                return "harvest";
            }
            if (tankers.Count > 0 && target.Type == "oilpatch")
            {
                if (act) CommandBuild(tankers[0], "oilplatform", ((Building)target).X, ((Building)target).Y);
                return "harvest";
            }
            return null;
        }
        var loaded = units.Where(u => u.IsTransport && u.Cargo.Count > 0).ToList();
        if (loaded.Count == 0 || !Map.IsWalkable(x, y)) return null;
        if (act)
        {
            CommandUnload(loaded, x, y);
            CommandMove(units.Where(u => !loaded.Contains(u)).ToList(), x, y);
        }
        return "unload";
    }

    // ---- scouting --------------------------------------------------------------------------------

    /// <summary>
    /// Where a scout should look next: the nearest corner of the map that its player hasn't seen,
    /// if possible one that no other scout is on the way to. Null when there is none.
    /// </summary>
    public Pt? Unseen(Unit u)
    {
        if (Players[u.Owner].Controller != Controller.Human) return null;
        var fog = Fogs[u.Owner];
        var others = Units.Where(o => o != u && !o.Dead && o.Owner == u.Owner && o.Order is { Type: OrderType.Explore, HasSpot: true }).ToList();
        const int CELL = 4;
        Pt? best = null;
        double bestD = double.PositiveInfinity;
        for (int y = CELL / 2; y < Map.H; y += CELL)
            for (int x = CELL / 2; x < Map.W; x += CELL)
            {
                if (fog.IsExplored(x, y)) continue;
                double d = Util.Sq(x - u.Tx) + Util.Sq(y - u.Ty) + (others.Exists(o => Util.Sq(o.Order.X - x) + Util.Sq(o.Order.Y - y) < 144) ? 1e6 : 0);
                if (d < bestD)
                {
                    bestD = d;
                    best = new Pt(x, y);
                }
            }
        return best;
    }

    /// <summary>The sea takes a stretch of land, with everyone and everything on it.</summary>
    public void Flood(Rect r)
    {
        bool Wet(int x, int y) => x >= r.X && y >= r.Y && x < r.X + r.W && y < r.Y + r.H;
        foreach (var u in Units.ToArray()) if (!u.Dead && !u.Hidden && u.Moves == Moves.Land && (Wet(u.Tx, u.Ty) || (u.Moving && Wet(u.ToX, u.ToY)))) Kill(u);
        foreach (var b in Buildings.ToArray())
        {
            if (b.Dead || b.Def.Site != null || b.Def.Flat || Util.Dist(r, b.Rect) != 0) continue;
            foreach (var u in Units.ToArray()) if (!u.Dead && u.Hidden && u.Inside == b.Id) Kill(u);
            Kill(b);
        }
        for (int y = r.Y; y < r.Y + r.H; y++) for (int x = r.X; x < r.X + r.W; x++) if (!Map.IsSea(x, y)) Map.Set(x, y, T.Water);
        double cx = (r.X + r.W / 2.0) * Util.TILE, cy = (r.Y + r.H / 2.0) * Util.TILE;
        Effect("flood", cx, cy, Math.Max(r.W, r.H) / 2.0, 1.6);
        Sound("flood", cx, cy, -1);
    }
}
