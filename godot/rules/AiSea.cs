// What the computer player does when the enemy lives across the water: oil, warships,
// landings and colonies. The second half of src/ai.js.
using System;
using System.Collections.Generic;
using System.Linq;

namespace Kop.Rules;

public sealed partial class Ai
{
    public sealed class Landing
    {
        public bool Sailing; // before that, they go aboard
        public int[] Ids, Flyers, Ships;
        public double Since;
        public Pt Target;
    }

    public sealed class Colony
    {
        public string Phase; // 'board', 'sail' or 'found'
        public int Mine, Ship;
        public int[] Ids;
        public double Since;
    }

    bool overseas, needShips; // nobody to fight can be reached on foot; a ship is waiting to be paid
    Landing landing;
    Colony colony;
    double nextRaid, nextColony;

    Unit Alive(int id) => g.Get(id) is Unit { Dead: false } u ? u : null;

    bool CanWalkToEnemy()
    {
        bool Near(Entity e) => !e.Dead && !e.Hidden && !e.Def.Wall && Hostile(e) && Reach(e.Rect);
        return g.Buildings.Exists(Near) || g.Units.Exists(u => u.Moves == Moves.Land && Near(u));
    }

    bool OilNearby() => g.Buildings.Exists(b => !b.Dead && b.Type == "oilpatch" && Util.Length(b.X - home.X, b.Y - home.Y) < 45);

    /// <summary>A spot on the home coast with room for ships to leave.</summary>
    Pt? FindShoreSpot(Ctx ctx)
    {
        for (int r = 4; r <= 26; r++)
        {
            var fits = new List<Pt>();
            for (int y = home.Y - r; y <= home.Y + r; y++)
                for (int x = home.X - r; x <= home.X + r; x += Math.Abs(y - home.Y) == r ? 1 : 2 * r)
                    if (g.CanPlace("shipyard", Owner, x, y).Ok && OnFoot(ctx, new Rect(x, y, 3, 3))) fits.Add(new Pt(x, y));
            if (fits.Count > 0) return fits[(int)Math.Floor(g.Rng.Next() * fits.Count)];
        }
        return null;
    }

    void ManageSea(Ctx ctx)
    {
        var yard = ctx.Buildings.Find(b => b.Type == "shipyard" && !b.Constructing);
        needShips = false;
        var afloat = ctx.Units.Where(u => u.Moves == Moves.Sea && !u.Hidden).ToList();
        if (yard == null && afloat.Count == 0)
        {
            // With the ferry gone, so is the colony.
            if (colony != null) RunColony(ctx);
            return;
        }
        var tankers = ctx.Units.Where(u => u.IsTanker).ToList();
        var warships = afloat.Where(u => u.IsMilitary).ToList();
        if (yard != null)
        {
            ManageOil(ctx, yard, tankers);
            ManageShipyard(ctx, yard, tankers.Count, ctx.Units.Count(u => u.IsTransport), warships);
        }
        ManageScouts(ctx, afloat, yard);
        ManageNavy(ctx, yard, warships);
        if (colony != null) RunColony(ctx);
        if (landing != null) RunLanding(yard, warships);
        else FetchStrays(ctx);
    }

    // ---- colonies --------------------------------------------------------------------------

    /// <summary>A ferry with nothing to do.</summary>
    Unit FreeFerry(Ctx ctx) => ctx.Units.Find(u => u.IsTransport && u.IsIdle && !u.Hidden && u.Cargo.Count == 0 && u.Id != colony?.Ship && !(landing != null && Array.IndexOf(landing.Ships, u.Id) >= 0));

    /// <summary>The nearest mine on another island that nobody lives off, if somebody could be sent there now.</summary>
    Building FindColonyMine(Ctx ctx)
    {
        if (Easy || colony != null || underThreat || g.Time < nextColony || ctx.Workers.Count < 7) return null;
        var ferry = FreeFerry(ctx);
        if (ferry == null) return null;
        Building best = null;
        int bestD = int.MaxValue;
        foreach (var b in g.Buildings)
        {
            if (b.Dead || b.Type != "goldmine" || b.Gold < 5000 || noRoom.GetValueOrDefault($"{b.Id}") > g.Time || Reach(b.Rect) || IsTaken(b) || IsUnsafe(b)) continue;
            int d = Util.Dist(home.X, home.Y, b.Rect);
            var c = b.CentreTile;
            if (d >= bestD || !g.Berth(ferry, c.X, c.Y, out _)) continue;
            bestD = d;
            best = b;
        }
        return best;
    }

    /// <summary>Whether enemy soldiers stand near a place.</summary>
    bool IsUnsafe(Building place) => g.Units.Exists(u => !u.Dead && !u.Hidden && u.IsMilitary && Hostile(u) && g.MakesOut(Owner, u) && Util.Dist(u.Tx, u.Ty, place.Rect) < 9);

    void StartColony(Ctx ctx, Building mine)
    {
        var ship = FreeFerry(ctx);
        var crew = ctx.Workers.Where(u => !u.Hidden && u.Carry == Res.None && (u.Order == null || u.Order.Type == OrderType.Harvest) && Reach(u.Rect))
            .OrderBy(u => Util.Length(u.Tx - ship.Tx, u.Ty - ship.Ty)).ThenBy(u => u.Id).Take(Math.Min(4, ship.Def.Cargo)).ToList();
        if (crew.Count < 2) return;
        var c = mine.CentreTile;
        if (FindHallSpot(ctx, mine, g.Footing(c.X, c.Y)) == null)
        {
            noRoom[$"{mine.Id}"] = g.Time + 300;
            return;
        }
        colony = new Colony { Phase = "board", Mine = mine.Id, Ship = ship.Id, Ids = crew.Select(u => u.Id).ToArray(), Since = g.Time };
        saving = true;
        g.CommandBoard(crew, ship);
    }

    /// <summary>The town hall of a colony, even if it is still being built.</summary>
    Building Founded(Colony c)
    {
        var at = g.Get(c.Mine);
        return at == null ? null : g.Buildings.Find(b => !b.Dead && b.Type == "townhall" && b.Owner == Owner && Util.Dist(b.Rect, at.Rect) < 14);
    }

    void RunColony(Ctx ctx)
    {
        var ship = Alive(colony.Ship);
        var mine = g.Get(colony.Mine) as Building;
        var crew = colony.Ids.Select(Alive).Where(u => u != null).ToList();
        double waited = g.Time - colony.Since;
        // Whoever is still aboard is brought home by FetchStrays, and so is whoever got stuck out there.
        void GiveUp()
        {
            colony = null;
            nextColony = g.Time + 120;
        }
        void Next(string phase)
        {
            colony.Phase = phase;
            colony.Since = g.Time;
        }
        if (crew.Count == 0 || mine == null || mine.Dead || mine.Gold <= 0 || IsTaken(mine))
        {
            GiveUp();
            return;
        }
        var hall = Founded(colony);
        if (hall != null && !hall.Constructing)
        {
            colony = null;
            return;
        }
        var aboard = crew.Where(u => ship != null && ship.Cargo.Contains(u.Id)).ToList();
        var at = mine.CentreTile;
        if (colony.Phase == "board")
        {
            if (ship == null)
            {
                GiveUp();
                return;
            }
            var late = crew.Where(u => !aboard.Contains(u)).ToList();
            if (late.Count > 0 && waited < 60)
            {
                var stray = late.Where(u => u.Order?.Type != OrderType.Board && !u.Hidden).ToList();
                if (stray.Count > 0) g.CommandBoard(stray, ship);
                return;
            }
            if (aboard.Count < 2)
            {
                GiveUp();
                return;
            }
            colony.Ids = aboard.Select(u => u.Id).ToArray();
            Next("sail");
            g.CommandUnload([ship], at.X, at.Y);
            return;
        }
        var ashore = crew.Where(u => !u.Hidden && g.CanReach(u, mine.Rect)).ToList();
        if (colony.Phase == "sail")
        {
            if (ashore.Count > 0 && aboard.Count == 0)
            {
                Next("found");
                var harbour = ctx.Buildings.Find(b => b.Type == "shipyard" && !b.Constructing)?.CentreTile ?? home;
                if (ship != null) g.CommandMove([ship], harbour.X, harbour.Y);
            }
            else if (ship == null || waited > 180) GiveUp();
            else if (ship.IsIdle) g.CommandUnload([ship], at.X, at.Y);
            return;
        }
        if (hall != null || crew.Exists(u => u.Order?.Type == OrderType.Build)) return;
        if (waited > 240 || ashore.Count == 0 || IsUnsafe(mine))
        {
            GiveUp();
            return;
        }
        if (!g.CanAfford(Owner, g.Defs(Owner).Buildings["townhall"].Cost)) return;
        if (FindHallSpot(ctx, mine, new Pt(ashore[0].Tx, ashore[0].Ty)) is Pt spot) g.CommandBuild(ashore[0], "townhall", spot.X, spot.Y);
        else GiveUp();
    }

    // ---- oil and ships ------------------------------------------------------------------------

    void ManageOil(Ctx ctx, Building yard, List<Unit> tankers)
    {
        var rigs = ctx.Buildings.Where(b => b.Type == "oilplatform").ToList();
        bool building = tankers.Exists(u => u.Order?.Type == OrderType.Build) || rigs.Exists(b => b.Constructing);
        int want = g.Time > 600 && !Easy ? 2 : 1;
        foreach (var u in tankers)
        {
            if (!u.IsIdle) continue;
            if (!building && rigs.Count < want && g.CanAfford(Owner, g.Defs(Owner).Buildings["oilplatform"].Cost))
            {
                var patch = NearestPatch(yard, u);
                if (patch != null)
                {
                    g.CommandBuild(u, "oilplatform", patch.X, patch.Y);
                    return;
                }
            }
            if (u.Carry != Res.None) g.CommandReturn([u]);
            else if (g.NearestRig(u) is { } rig) g.CommandHarvestOil([u], rig);
        }
    }

    Building NearestPatch(Building yard, Unit tanker)
    {
        Building best = null;
        int bestD = 45;
        foreach (var b in g.Buildings)
        {
            if (b.Dead || b.Type != "oilpatch" || !g.CanReach(tanker, b.Rect)) continue;
            if (g.Buildings.Exists(e => !e.Dead && e.CanAttack && Hostile(e) && Util.Dist(e.Rect, b.Rect) <= e.Def.Attack.Range)) continue;
            int d = Util.Dist(yard.Rect, b.Rect);
            if (d < bestD)
            {
                bestD = d;
                best = b;
            }
        }
        return best;
    }

    int FleetWanted => !overseas || Easy ? 2 : Cfg.Label == "Normal" ? 4 : 6;

    void ManageShipyard(Ctx ctx, Building yard, int tankers, int transports, List<Unit> warships)
    {
        bool settling = colony != null && Founded(colony) == null;
        void Wants(string type)
        {
            if (settling) return;
            needShips = !g.CanAfford(Owner, g.Defs(Owner).Units[type].Cost);
            if (yard.Queue.Count == 0 && !needShips) g.Train(yard, type);
        }
        int rigs = ctx.Buildings.Count(b => b.Type == "oilplatform");
        if (tankers < 1 + rigs)
        {
            Wants("tanker");
            return;
        }
        int waveSize = WaveSize(ctx);
        // A big army waiting at home calls for more ferries.
        int crowd = ctx.Army.Count(u => u.Moves == Moves.Land && !u.Hidden);
        // Against what is left at sea, ferries are of no use.
        int ferries = overseas && PickBeachhead() != null ? Math.Min(5, Math.Max(Math.Min(3, (int)Math.Ceiling(waveSize / 6.0)), crowd / 8)) : 0;
        if (transports < ferries && ctx.Army.Count >= waveSize * 0.5)
        {
            Wants("transport");
            return;
        }
        if (saving || Me.Oil < 120) return;
        int big = warships.Count(u => u.Type == "battleship"), divers = warships.Count(u => u.Def.Submerged);
        bool foundry = g.RequirementsMet(Owner, "foundry");
        if (big * 3 < warships.Count && foundry && Me.Oil >= 350) Wants("battleship");
        else if (!Easy && divers * 3 < warships.Count && foundry && Me.Oil >= 220) Wants("diver");
        else if (warships.Count < FleetWanted + wave) Wants("destroyer");
    }

    /// <summary>Boats under water can only be fought by those who see them: somebody looks out for the ships and yards.</summary>
    void ManageScouts(Ctx ctx, List<Unit> afloat, Building yard)
    {
        var scouts = ctx.Units.Where(u => u.Def.Scout).ToList();
        if (scouts.Count == 0)
        {
            var works = ctx.Buildings.Find(b => b.Type == "foundry" && !b.Constructing);
            if (works != null && works.Queue.Count == 0 && !saving && !Easy && g.Units.Exists(u => !u.Dead && u.Def.Submerged && Hostile(u))) g.Train(works, "scout");
            return;
        }
        // With the warships when there are any, else with the tankers and ferries, else over the yard.
        Entity leader = afloat.Find(u => u.IsMilitary && !u.Def.Submerged) ?? afloat.Find(u => !u.Def.Submerged);
        leader ??= yard;
        if (leader == null) return;
        foreach (var u in scouts) if (u.IsIdle && Util.Dist(u.Rect, leader.Rect) > 3) u.SetOrder(g, new Order { Type = OrderType.Move, Target = leader.Id, Range = 2 });
    }

    void ManageNavy(Ctx ctx, Building yard, List<Unit> warships)
    {
        if (warships.Count == 0) return;
        // Enemy ships near our coast, platforms or tankers come first.
        var ours = ctx.Buildings.Cast<Entity>().Concat(ctx.Units.Where(u => u.Moves == Moves.Sea && !u.IsMilitary)).ToList();
        Unit threat = null;
        int bestD = 13;
        foreach (var e in g.Units)
        {
            if (e.Dead || e.Hidden || e.Moves != Moves.Sea || !Hostile(e) || !g.MakesOut(Owner, e)) continue;
            foreach (var o in ours)
            {
                int d = Util.Dist(o.Rect, e.Rect);
                if (d >= bestD) continue;
                bestD = d;
                threat = e;
            }
        }
        if (threat != null)
        {
            g.CommandMove(warships.Where(u => u.Order == null || u.Order.Type == OrderType.Move).ToList(), threat.Tx, threat.Ty, true);
            return;
        }
        var helping = Helping();
        var idle = warships.Where(u => u.IsIdle && !helping.Contains(u.Id)).ToList();
        if (idle.Count >= (ctx.Halls.Count > 0 ? Math.Max(2, FleetWanted - 1) : 1) && g.Time >= nextRaid)
        {
            var target = PickSeaTarget(idle.Find(u => !u.Def.Afloat) ?? idle[0]);
            nextRaid = g.Time + 60;
            if (target != null) g.CommandAttack(idle, target);
            return;
        }
        if (yard == null) return;
        var c = yard.CentreTile;
        foreach (var u in idle) if (Util.Length(u.Tx - c.X, u.Ty - c.Y) > 14 && g.Time < nextRaid - 20) g.CommandMove([u], c.X, c.Y);
    }

    IEnumerable<Entity> Everything => g.Buildings.Cast<Entity>().Concat(g.Units);

    /// <summary>Something of the enemy's within reach of a ship's guns: rigs and ships first.</summary>
    Entity PickSeaTarget(Unit ship)
    {
        Entity best = null;
        int bestD = int.MaxValue;
        foreach (var e in Everything)
        {
            if (e.Dead || e.Hidden || e.Invincible || e.Def.Wall || !Hostile(e) || (e.IsUnit && e.Def.Moves != Moves.Sea)) continue;
            if (!g.CanHit(ship, e) || !g.MakesOut(Owner, e) || !g.CanReach(ship, e.Rect, ship.Def.Range)) continue;
            int d = Util.Dist(ship.Tx, ship.Ty, e.Rect) + (e.IsUnit || e.Def.Site != null ? 0 : 15) + (e.CanAttack ? 10 : 0);
            if (d >= bestD) continue;
            bestD = d;
            best = e;
        }
        return best;
    }

    /// <summary>The nearest enemy building on dry land, or whoever is left standing there.</summary>
    Pt? PickBeachhead()
    {
        Entity best = null;
        int bestD = int.MaxValue;
        foreach (var e in Everything)
        {
            if (e.Dead || e.Hidden || e.Def.Wall || !Hostile(e) || e.Def.Site != null || (e.IsUnit && e.Def.Moves != Moves.Land)) continue;
            int d = Util.Dist(home.X, home.Y, e.Rect) + (e.IsUnit ? 1000 : 0);
            if (d >= bestD) continue;
            bestD = d;
            best = e;
        }
        return best?.CentreTile;
    }

    // ---- landings --------------------------------------------------------------------------------

    /// <summary>Fetches soldiers left behind on some other island.</summary>
    void FetchStrays(Ctx ctx)
    {
        var ships = ctx.Units.Where(u => u.IsTransport && u.IsIdle && u.Id != colony?.Ship).ToList();
        var full = ships.Where(s => s.Cargo.Count > 0).ToList();
        if (full.Count > 0) g.CommandUnload(full, home.X, home.Y);
        var ship = ships.Find(s => s.Cargo.Count == 0);
        if (ship == null) return;
        int island = g.Map.Region(home.X, home.Y);
        // Workers who have a town hall where they are belong there.
        var lives = ctx.Buildings.Where(b => b.Type == "townhall").Select(b => g.Map.Region(b.X, b.Y)).ToHashSet();
        var away = ctx.Army.Concat(ctx.Workers.Where(u => !u.Hidden && !(colony != null && Array.IndexOf(colony.Ids, u.Id) >= 0) && !lives.Contains(g.Map.Region(u.Tx, u.Ty)))).ToList();
        var stray = away.Find(u => u.Moves == Moves.Land && u.IsIdle && !waveIds.Contains(u.Id) && g.Map.Region(u.Tx, u.Ty) != island);
        if (stray == null) return;
        int there = g.Map.Region(stray.Tx, stray.Ty);
        g.CommandBoard(away.Where(u => u.Moves == Moves.Land && u.IsIdle && Util.Length(u.Tx - stray.Tx, u.Ty - stray.Ty) < 12 && g.Map.Region(u.Tx, u.Ty) == there).ToList(), ship);
    }

    void StartLanding(Ctx ctx, List<Unit> atHome)
    {
        if (PickBeachhead() == null) return;
        var ships = ctx.Units.Where(u => u.IsTransport && !u.Hidden && u.Cargo.Count == 0 && u.Id != colony?.Ship).ToList();
        var flyers = atHome.Where(u => u.Moves == Moves.Air).ToList();
        if (ships.Count == 0)
        {
            // No transport yet, but whoever has wings needs none.
            if (flyers.Count >= 4) Launch(flyers);
            return;
        }
        int seats = ships.Sum(s => s.Def.Cargo);
        var walkers = atHome.Where(u => u.Moves == Moves.Land).Take(seats).ToList();
        if (walkers.Count < Math.Min(Math.Min(4, seats), WaveSize(ctx))) return;
        landing = new Landing { Ids = walkers.Select(u => u.Id).ToArray(), Flyers = flyers.Select(u => u.Id).ToArray(), Ships = ships.Select(s => s.Id).ToArray(), Since = g.Time };
    }

    void RunLanding(Building yard, List<Unit> warships)
    {
        var l = landing;
        var ships = l.Ships.Select(Alive).Where(u => u != null).ToList();
        var troops = l.Ids.Select(Alive).Where(u => u != null).ToList();
        if (ships.Count == 0 || troops.Count == 0)
        {
            EndLanding(troops.Where(u => !u.Hidden).ToList());
            return;
        }
        var aboard = troops.Where(u => u.Hidden).ToList();
        double waited = g.Time - l.Since;
        if (!l.Sailing)
        {
            var ashore = troops.Where(u => !u.Hidden).ToList();
            if (ashore.Count > 0 && waited < 50)
            {
                var queue = ashore.Where(u => u.IsIdle || u.Order?.Type == OrderType.Move).ToList();
                foreach (var s in ships)
                {
                    int room = s.Def.Cargo - s.Cargo.Count - ashore.Count(u => u.Order?.Type == OrderType.Board && u.Order.Target == s.Id);
                    if (room <= 0 || queue.Count == 0) continue;
                    g.CommandBoard(queue.Take(room).ToList(), s);
                    queue = queue.Skip(room).ToList();
                }
                return;
            }
            if (aboard.Count == 0 || PickBeachhead() is not Pt target)
            {
                EndLanding([]);
                return;
            }
            l.Sailing = true;
            l.Since = g.Time;
            l.Ids = aboard.Select(u => u.Id).ToArray();
            l.Target = target;
            g.CommandUnload(ships, target.X, target.Y);
            Launch(l.Flyers.Select(Alive).Where(u => u != null).ToList());
            var escort = warships.Where(u => u.IsIdle).ToList();
            if (escort.Count > 0 && g.FindLanding(escort[0], target.X, target.Y) is Pt at) g.CommandMove(escort, at.X, at.Y, true);
            return;
        }
        // Under way: whoever is ashore joins the attack.
        Launch(troops.Where(u => !u.Hidden).ToList());
        if (aboard.Count == 0 || waited > 150)
        {
            if (aboard.Count > 0) g.CommandUnload(ships, home.X, home.Y);
            EndLanding([]);
            var c = yard?.CentreTile ?? home;
            g.CommandMove(ships.Where(s => s.Cargo.Count == 0).ToList(), c.X, c.Y);
            return;
        }
        var lost = ships.Where(s => s.Cargo.Count > 0 && s.IsIdle).ToList();
        if (lost.Count > 0) g.CommandUnload(lost, l.Target.X, l.Target.Y);
    }

    void EndLanding(List<Unit> troops)
    {
        landing = null;
        NextAttackTime = g.Time + 45;
        Launch(troops);
    }
}
