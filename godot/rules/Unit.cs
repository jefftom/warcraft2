// Units move from tile to tile, one to each, and carry out their current order:
// src/unit.js without ships, flyers, spells and powder.
using System;
using System.Collections.Generic;

namespace Kop.Rules;

public enum Nav { Arrived, Moving, Blocked, Waiting, Unreachable }
public enum OrderType { None, Move, AttackMove, Patrol, Attack, Hold, Harvest, Repair, Build, Construct }
public enum Phase { None, ToResource, ToDepot, Mining, Depositing, Chopping, Walking, Mending }
public enum Res { None, Gold, Wood }

public sealed class Order
{
    public OrderType Type;
    public int X, Y, Range;
    public int Target;
    public Order Next; // what to go on with afterwards
    public bool HasLeash;
    public int LeashX, LeashY, LeashD;
    // Patrol.
    public bool HasBack, Lost;
    public int BackX, BackY;
    // Harvest.
    public Res Res;
    public int Mine;
    public bool HasTree;
    public int Tx, Ty;
    public bool HasRow; // a tree given up still counts as the row to go on from, as in the original
    public Phase Phase;
    public List<int> Bad;
    // Build and repair.
    public string BType;
    public bool Paid;
    public double Wait;

    public bool Endless => Type is OrderType.Harvest or OrderType.Patrol or OrderType.Hold || HasLeash || (Next != null && Next.Endless);
}

public sealed class Unit : Entity
{
    public const int MAX_PLANS = 12;
    public const int SIDESTEP = 5; // tiles; others further away will have moved on by the time one gets there
    const int DETOUR = 6, REJOIN = 24;
    const double PATIENCE = 2.5;

    public int Tx, Ty;
    public double X, Y;
    public bool Moving;
    public int FromX, FromY, ToX, ToY;
    public double StepProgress, StepLen = 1, Leftover;

    public Order Order;
    public readonly List<Order> Plans = [];
    public Pt[] Path;
    public int PathIndex;
    public bool PathFinal;
    bool hasKey;
    Rect navRect;
    int navRange;
    public double RepathTimer, BlockedTime;
    int navFails;
    public int WalkTick;
    bool avoidUnits;

    public double NudgeCooldown, Timer;
    public Res Carry;
    public int CarryAmount;
    public Order LastHarvest;
    public int Inside;
    public double OwedGold, OwedWood, OwedOil;

    // For the eye.
    public int DirX, DirY = 1;
    public double WalkAnim, AttackAnim, WorkAnim;

    // Whoever else stands on the same tile: see Game.Shelve.
    internal Unit shelfNext, shelfPrev;
    internal int shelf = -1;

    public Unit(int id, string type, int owner, int tx, int ty, string faction)
    {
        IsUnit = true;
        Id = id;
        Type = type;
        Faction = faction;
        Def = RuleData.Current.Factions[faction].Units[type];
        Owner = owner;
        Hp = MaxHp = Def.Hp;
        Tx = FromX = ToX = tx;
        Ty = FromY = ToY = ty;
        X = (tx + 0.5) * Util.TILE;
        Y = (ty + 0.5) * Util.TILE;
    }

    public override Rect Rect => new(Tx, Ty, 1, 1);
    public override Pt CentreTile => new(Tx, Ty);
    public override double Px => X;
    public override double Py => Y;
    public bool IsWorker => Def.Worker;
    public bool IsMilitary => Def.Damage > 0 && !Def.Worker;
    public override bool CanAttack => Def.Damage > 0;
    public bool IsIdle => Order == null && !Moving && !Hidden;
    public bool IsHammering => Order != null && !Moving && Order.Phase is Phase.Chopping or Phase.Mending && !Moving;

    // ---- orders ----------------------------------------------------------------

    public void SetOrder(Game game, Order order)
    {
        if (game.Queueing && order != null)
        {
            Plan(game, order);
            return;
        }
        DropPlans(game);
        var old = Order;
        if (old != null && old != order) CancelOrder(game, old);
        Begin(order);
    }

    void Begin(Order order)
    {
        Order = order;
        ResetNav();
        if (order != null && order.Type == OrderType.Harvest && order.Res != Res.None)
            LastHarvest = new Order { Res = order.Res, Mine = order.Mine, HasTree = order.HasTree, HasRow = order.HasRow, Tx = order.Tx, Ty = order.Ty };
    }

    void Plan(Game game, Order order)
    {
        if (Plans.Count > 0 && Plans[^1].Endless) Plans.RemoveAt(Plans.Count - 1);
        if (Plans.Count == 0 && (Order == null || Order.Endless)) Begin(order);
        else if (Plans.Count < MAX_PLANS) Plans.Add(order);
        else CancelOrder(game, order);
    }

    public void DropPlans(Game game)
    {
        foreach (var o in Plans) CancelOrder(game, o);
        Plans.Clear();
    }

    public void FinishOrder()
    {
        var next = Order?.Next;
        if (next == null && Plans.Count > 0)
        {
            next = Plans[0];
            Plans.RemoveAt(0);
        }
        Begin(next);
    }

    /// <summary>What was paid for a building that won't be started now is given back.</summary>
    public void CancelOrder(Game game, Order order)
    {
        if (order.Type == OrderType.Build && order.Paid)
        {
            order.Paid = false;
            game.Refund(Owner, game.Defs(Owner).Buildings[order.BType].Cost, 1);
        }
    }

    public void ResetNav()
    {
        Path = null;
        PathIndex = 0;
        BlockedTime = 0;
        navFails = 0;
        RepathTimer = 0;
        avoidUnits = false;
    }

    // ---- every tick --------------------------------------------------------------

    public void Update(Game game, double dt)
    {
        if (Cooldown > 0) Cooldown -= dt;
        if (AttackAnim > 0) AttackAnim -= dt;
        if (NudgeCooldown > 0) NudgeCooldown -= dt;
        if (Flash > 0) Flash -= dt;
        if (Hidden)
        {
            UpdateHidden(game, dt);
            return;
        }
        if (Moving)
        {
            AdvanceStep(game, dt);
            if (Moving) return;
        }
        var o = Order;
        if (o == null) UpdateIdle(game, dt);
        else
        {
            switch (o.Type)
            {
                case OrderType.Move: UpdateMove(game, dt, o); break;
                case OrderType.AttackMove: UpdateAttackMove(game, dt, o); break;
                case OrderType.Patrol: UpdatePatrol(game, dt, o); break;
                case OrderType.Attack: UpdateAttack(game, dt, o); break;
                case OrderType.Hold: UpdateHold(game, dt, o); break;
                case OrderType.Harvest: UpdateHarvest(game, dt, o); break;
                case OrderType.Repair: UpdateRepair(game, dt, o); break;
                case OrderType.Build: UpdateBuild(game, dt, o); break;
                default: FinishOrder(); break;
            }
        }
        Leftover = 0;
    }

    void UpdateIdle(Game game, double dt)
    {
        if (!CanAttack || IsWorker) return;
        ScanTimer -= dt;
        if (ScanTimer > 0) return;
        ScanTimer = 0.3 + game.Rng.Next() * 0.15;
        var t = game.FindTarget(this, Def.Sight + 1);
        if (t != null) SetOrder(game, new Order { Type = OrderType.Attack, Target = t.Id, HasLeash = true, LeashX = Tx, LeashY = Ty, LeashD = 10 });
    }

    void UpdateMove(Game game, double dt, Order o)
    {
        Rect rect;
        if (o.Target != 0)
        {
            var t = game.Get(o.Target);
            if (t == null || t.Dead || t.Hidden)
            {
                FinishOrder();
                return;
            }
            rect = t.Rect;
        }
        else rect = Rect.Tile(o.X, o.Y);
        var r = Navigate(game, dt, rect, o.Range);
        if (r is Nav.Arrived or Nav.Unreachable) FinishOrder();
        else if (r == Nav.Blocked && ((Util.Dist(Tx, Ty, rect) <= 2 && BlockedTime > 0.4) || BlockedTime > 5)) FinishOrder();
    }

    bool SpotEnemy(Game game, double dt, Order o)
    {
        if (!CanAttack) return false;
        ScanTimer -= dt;
        if (ScanTimer > 0) return false;
        ScanTimer = 0.25;
        var t = game.FindTarget(this, Def.Sight + 1);
        if (t == null) return false;
        Order = new Order { Type = OrderType.Attack, Target = t.Id, Next = o };
        ResetNav();
        return true;
    }

    void UpdateAttackMove(Game game, double dt, Order o)
    {
        if (SpotEnemy(game, dt, o)) return;
        var rect = Rect.Tile(o.X, o.Y);
        var r = Navigate(game, dt, rect, o.Range);
        if (r is Nav.Arrived or Nav.Unreachable) FinishOrder();
        else if (r == Nav.Blocked && ((Util.Dist(Tx, Ty, rect) <= 3 && BlockedTime > 0.6) || BlockedTime > 6)) FinishOrder();
    }

    void UpdatePatrol(Game game, double dt, Order o)
    {
        if (!o.HasBack)
        {
            o.HasBack = true;
            o.BackX = Tx;
            o.BackY = Ty;
        }
        if (SpotEnemy(game, dt, o)) return;
        var rect = Rect.Tile(o.X, o.Y);
        var r = Navigate(game, dt, rect, 0);
        bool near = r == Nav.Blocked && ((Util.Dist(Tx, Ty, rect) <= 2 && BlockedTime > 0.6) || BlockedTime > 5);
        if (r == Nav.Unreachable)
        {
            if (o.Lost)
            {
                FinishOrder();
                return;
            }
            o.Lost = true;
        }
        else if (r == Nav.Arrived || near) o.Lost = false;
        else return;
        (o.X, o.Y, o.BackX, o.BackY) = (o.BackX, o.BackY, o.X, o.Y);
        ResetNav();
    }

    void UpdateAttack(Game game, double dt, Order o)
    {
        var t = game.Get(o.Target);
        if (t == null || t.Dead || t.Hidden || !game.IsHostile(Owner, t.Owner))
        {
            FinishOrder();
            return;
        }
        var tr = t.Rect;
        int dist = Util.Dist(Tx, Ty, tr);
        if (dist < Def.MinRange)
        {
            FinishOrder();
            return;
        }
        if (dist <= Def.Range)
        {
            Path = null;
            BlockedTime = 0;
            FaceTowards(t);
            if (Cooldown <= 0) PerformAttack(game, t);
            return;
        }
        if (o.HasLeash && Math.Max(Math.Abs(Tx - o.LeashX), Math.Abs(Ty - o.LeashY)) > o.LeashD)
        {
            SetOrder(game, new Order { Type = OrderType.Move, X = o.LeashX, Y = o.LeashY });
            return;
        }
        var r = Navigate(game, dt, tr, Def.Range);
        if (r == Nav.Unreachable || (r == Nav.Blocked && BlockedTime > 4)) FinishOrder();
    }

    void UpdateHold(Game game, double dt, Order o)
    {
        if (!CanAttack) return;
        var t = o.Target != 0 ? game.Get(o.Target) : null;
        bool InRange(int d) => d <= Def.Range && d >= Def.MinRange;
        if (t == null || t.Dead || t.Hidden || !game.IsHostile(Owner, t.Owner) || !InRange(Util.Dist(Tx, Ty, t.Rect)))
        {
            o.Target = 0;
            ScanTimer -= dt;
            if (ScanTimer > 0) return;
            ScanTimer = 0.25;
            t = game.FindTarget(this, Def.Range);
            if (t == null) return;
            o.Target = t.Id;
        }
        FaceTowards(t);
        if (Cooldown <= 0) PerformAttack(game, t);
    }

    void PerformAttack(Game game, Entity t)
    {
        Cooldown = Def.Cooldown;
        AttackAnim = 0.3;
        if (Def.Projectile != null) game.SpawnProjectile(this, t, Def.Projectile);
        else game.DealDamage(this, t);
    }

    // ---- gold and lumber -------------------------------------------------------------

    void UpdateHarvest(Game game, double dt, Order o)
    {
        if (o.Phase == Phase.ToDepot)
        {
            if (Carry == Res.None)
            {
                if (o.Res == Res.None) FinishOrder();
                else o.Phase = Phase.ToResource;
                return;
            }
            var depot = game.NearestDepot(Owner, Carry, Tx, Ty, this);
            if (depot == null) return; // wait until there is one
            var r = Navigate(game, dt, depot.Rect, 1);
            if (r == Nav.Arrived)
            {
                game.EnterBuilding(this, depot);
                o.Phase = Phase.Depositing;
                Timer = RuleData.Current.DepositTime;
            }
            else if (r == Nav.Unreachable) FinishOrder();
            return;
        }
        if (o.Phase == Phase.ToResource)
        {
            if (Carry != Res.None)
            {
                o.Phase = Phase.ToDepot;
                return;
            }
            if (o.Res == Res.Gold)
            {
                var mine = game.Get(o.Mine) as Building;
                if (mine == null || mine.Dead)
                {
                    mine = game.NearestMine(Tx, Ty, 30, this);
                    if (mine == null)
                    {
                        FinishOrder();
                        return;
                    }
                    o.Mine = mine.Id;
                    LastHarvest = new Order { Res = Res.Gold, Mine = mine.Id };
                }
                var g = Navigate(game, dt, mine.Rect, 1);
                if (g == Nav.Arrived)
                {
                    game.EnterBuilding(this, mine);
                    o.Phase = Phase.Mining;
                    Timer = RuleData.Current.MineTime / game.Players[Owner].GatherBonus;
                }
                else if (g == Nav.Unreachable) FinishOrder();
                return;
            }
            if (!o.HasTree || !game.Map.IsTree(o.Tx, o.Ty))
            {
                if (!game.FindTreeNear(o.HasTree ? o.Tx : Tx, o.HasRow ? o.Ty : Ty, this, out var tree, o.Bad))
                {
                    FinishOrder();
                    return;
                }
                o.HasTree = o.HasRow = true;
                o.Tx = tree.X;
                o.Ty = tree.Y;
                LastHarvest = new Order { Res = Res.Wood, HasTree = true, HasRow = true, Tx = tree.X, Ty = tree.Y };
                ResetNav();
            }
            var w = Navigate(game, dt, Rect.Tile(o.Tx, o.Ty), 1);
            if (w == Nav.Arrived)
            {
                o.Phase = Phase.Chopping;
                Timer = RuleData.Current.ChopTime;
                WorkAnim = 0;
                FaceTile(o.Tx, o.Ty);
            }
            else if (w == Nav.Unreachable)
            {
                o.Bad ??= [];
                o.Bad.Add(o.Ty * game.Map.W + o.Tx);
                o.HasTree = false;
                if (o.Bad.Count > 6) FinishOrder();
            }
            return;
        }
        if (o.Phase == Phase.Chopping)
        {
            if (!game.Map.IsTree(o.Tx, o.Ty))
            {
                o.Phase = Phase.ToResource;
                return;
            }
            double before = WorkAnim;
            WorkAnim += dt;
            if (Math.Floor(before / 0.55) != Math.Floor(WorkAnim / 0.55)) game.Sound("chop", X, Y, Owner);
            Timer -= dt * game.Players[Owner].GatherBonus;
            if (Timer <= 0)
            {
                int got = game.HarvestTree(o.Tx, o.Ty, RuleData.Current.CarryAmount);
                if (got > 0)
                {
                    Carry = Res.Wood;
                    CarryAmount = got;
                    o.Phase = Phase.ToDepot;
                }
                else o.Phase = Phase.ToResource;
            }
        }
    }

    void UpdateHidden(Game game, double dt)
    {
        var o = Order;
        var host = game.Get(Inside) as Building;
        if (host == null || host.Dead)
        {
            // The mine ran dry, or the building fell down around us.
            if (game.EjectUnit(this, Tx, Ty))
            {
                if (o != null && o.Type == OrderType.Harvest && o.Res != Res.None) o.Phase = Carry != Res.None ? Phase.ToDepot : Phase.ToResource;
                else FinishOrder();
            }
            return;
        }
        if (o != null && o.Type == OrderType.Construct)
        {
            if (!host.Constructing && game.LeaveSite(this, host)) FinishOrder();
            return;
        }
        if (o == null || o.Type != OrderType.Harvest)
        {
            if (game.EjectUnit(this, Tx, Ty)) FinishOrder();
            return;
        }
        if (o.Phase == Phase.Mining)
        {
            Timer -= dt;
            if (Timer > 0) return;
            if (!host.Dead && Carry == Res.None)
            {
                int got = game.MineGold(host, RuleData.Current.CarryAmount);
                if (got > 0)
                {
                    Carry = Res.Gold;
                    CarryAmount = got;
                }
            }
            var depot = game.NearestDepot(Owner, Res.Gold, Tx, Ty, this);
            var target = depot?.CentreTile ?? new Pt(Tx, Ty);
            if (game.EjectUnit(this, target.X, target.Y)) o.Phase = Phase.ToDepot;
            return;
        }
        if (o.Phase == Phase.Depositing)
        {
            Timer -= dt;
            if (Timer > 0) return;
            if (Carry != Res.None)
            {
                double bonus = Carry == Res.Gold ? host.Def.Bonus : 0;
                game.AddResource(Owner, Carry, Util.Round(CarryAmount * (1 + bonus)));
                Carry = Res.None;
                CarryAmount = 0;
            }
            var target = new Pt(Tx, Ty);
            if (o.Res == Res.Gold)
            {
                var mine = game.Get(o.Mine);
                if (mine != null && !mine.Dead) target = mine.CentreTile;
            }
            else if (o.Res == Res.Wood && o.HasTree) target = new Pt(o.Tx, o.Ty);
            if (game.EjectUnit(this, target.X, target.Y))
            {
                if (o.Res != Res.None) o.Phase = Phase.ToResource;
                else FinishOrder();
            }
        }
    }

    // ---- building and mending ------------------------------------------------------------

    void UpdateBuild(Game game, double dt, Order o)
    {
        var def = game.Defs(Owner).Buildings[o.BType];
        var rect = new Rect(o.X, o.Y, def.Size, def.Size);
        var r = Navigate(game, dt, rect, 1);
        if (r == Nav.Unreachable)
        {
            FailBuild(game, o, "The building site cannot be reached.");
            return;
        }
        if (r != Nav.Arrived)
        {
            if (r == Nav.Blocked && BlockedTime > 6) FailBuild(game, o, "The building site cannot be reached.");
            return;
        }
        var check = game.CanPlace(o.BType, Owner, o.X, o.Y, this);
        if (!check.Ok)
        {
            if (check.Units != null)
            {
                o.Wait += dt;
                foreach (var u in check.Units) if (u.Owner == Owner) u.Nudge(game, this, rect);
                if (o.Wait < 3) return;
                FailBuild(game, o, "Something is in the way.");
                return;
            }
            FailBuild(game, o, check.Message);
            return;
        }
        o.Paid = false;
        game.StartConstruction(this, o.BType, o.X, o.Y);
    }

    void FailBuild(Game game, Order o, string message)
    {
        CancelOrder(game, o);
        game.Message(Owner, message);
        FinishOrder();
    }

    void UpdateRepair(Game game, double dt, Order o)
    {
        var t = game.Get(o.Target);
        if (!game.CanRepair(Owner, t))
        {
            var other = Plans.Count > 0 ? null : game.NearestDamage(this, 8);
            if (other == null) FinishOrder();
            else Begin(new Order { Type = OrderType.Repair, Target = other.Id });
            return;
        }
        var r = Navigate(game, dt, t.Rect, 1);
        if (r != Nav.Arrived)
        {
            o.Phase = Phase.Walking;
            if (r == Nav.Unreachable || (r == Nav.Blocked && BlockedTime > 6)) FinishOrder();
            return;
        }
        if (o.Phase != Phase.Mending)
        {
            o.Phase = Phase.Mending;
            o.Wait = RuleData.Current.KnockTime;
            WorkAnim = 0;
        }
        FaceTowards(t);
        WorkAnim += dt;
        o.Wait -= dt;
        if (o.Wait > 0) return;
        o.Wait += RuleData.Current.KnockTime;
        if (!game.Repair(this, t)) FinishOrder();
    }

    // ---- getting about ---------------------------------------------------------------------

    Nav Navigate(Game game, double dt, in Rect rect, int range)
    {
        WalkTick = game.Tick;
        if (Util.Dist(Tx, Ty, rect) <= range)
        {
            Path = null;
            BlockedTime = 0;
            return Nav.Arrived;
        }
        bool same = hasKey && navRange == range && navRect.Same(rect);
        if (RepathTimer > 0) RepathTimer -= dt;
        bool exhausted = Path == null || PathIndex >= Path.Length;
        if (exhausted && Path != null && PathFinal && same)
        {
            // As close as one can walk, and still out of reach.
            Path = null;
            return Nav.Unreachable;
        }
        if (exhausted || (!same && RepathTimer <= 0))
        {
            if (RepathTimer > 0)
            {
                if (exhausted) return Nav.Waiting;
            }
            else
            {
                bool avoid = avoidUnits;
                avoidUnits = false;
                var res = game.FindPath(this, rect, range, avoid);
                RepathTimer = 0.35;
                hasKey = true;
                navRect = rect;
                navRange = range;
                Path = res.Path;
                PathIndex = 0;
                PathFinal = !res.Reached && !avoid;
                if (res.Path.Length == 0)
                {
                    Path = null;
                    if (!avoid)
                    {
                        navFails++;
                        if (navFails >= 2)
                        {
                            navFails = 0;
                            return Nav.Unreachable;
                        }
                    }
                    RepathTimer = 0.5 + game.Rng.Next() * 0.3;
                    return Nav.Waiting;
                }
                navFails = 0;
            }
        }
        if (!NextTile(game, out var next))
        {
            Path = null;
            RepathTimer = 0;
            return Nav.Waiting;
        }
        var occ = game.UnitAt(next.X, next.Y);
        if (occ != null && occ != this)
        {
            if (!occ.Moving || BlockedTime < 1) BlockedTime += dt;
            if (occ.Owner == Owner && occ.IsIdle) occ.Nudge(game, this, null);
            if (BlockedTime > 0.35 && !occ.Moving && RepathTimer <= 0)
            {
                var jam = Jam(game, out bool queue);
                if (jam != null)
                {
                    // Nobody can move before the others do: so all move at once.
                    foreach (var u in jam)
                    {
                        u.BlockedTime = 0;
                        u.StartStep(game, u.Path[u.PathIndex].X, u.Path[u.PathIndex].Y);
                    }
                    AdvanceStep(game, 0);
                    return Nav.Moving;
                }
                if (queue || BlockedTime < PATIENCE)
                {
                    var around = WayAround(game, rect, range);
                    if (around == null)
                    {
                        RepathTimer = 0.4;
                        if (queue) BlockedTime = 0.36;
                    }
                    else
                    {
                        Path = around;
                        PathIndex = 0;
                        PathFinal = false;
                        RepathTimer = 0.35;
                    }
                }
                else
                {
                    avoidUnits = true;
                    Path = null;
                }
            }
            return Nav.Blocked;
        }
        BlockedTime = 0;
        StartStep(game, next.X, next.Y);
        AdvanceStep(game, 0);
        return Nav.Moving;
    }

    /// <summary>Past those in front and back to the old path further on, or null if that takes too many steps.</summary>
    Pt[] WayAround(Game game, in Rect rect, int range)
    {
        var path = Path;
        int i = PathIndex;
        while (i < path.Length && Math.Max(Math.Abs(path[i].X - Tx), Math.Abs(path[i].Y - Ty)) <= REJOIN) i++;
        bool back = i < path.Length;
        int steps = (back ? i + 1 : i) - PathIndex + DETOUR;
        var res = game.FindPath(this, back ? Rect.Tile(path[i].X, path[i].Y) : rect, back ? 0 : range, true, steps);
        if (!res.Reached || res.Path.Length > steps) return null;
        if (!back) return res.Path;
        var rest = path.Length - i - 1;
        var way = new Pt[res.Path.Length + rest];
        res.Path.CopyTo(way, 0);
        Array.Copy(path, i + 1, way, res.Path.Length, rest);
        return way;
    }

    bool NextTile(Game game, out Pt next)
    {
        next = default;
        if (Path == null || PathIndex >= Path.Length) return false;
        next = Path[PathIndex];
        if (Math.Abs(next.X - Tx) > 1 || Math.Abs(next.Y - Ty) > 1 || !game.IsPassable(next.X, next.Y)) return false;
        return next.X == Tx || next.Y == Ty || (game.IsPassable(next.X, Ty) && game.IsPassable(Tx, next.Y));
    }

    /// <summary>Who is in front: a ring in which each waits for the next, a queue that will move on, or neither.</summary>
    List<Unit> Jam(Game game, out bool queue)
    {
        var row = game.JamRow;
        row.Clear();
        row.Add(this);
        queue = false;
        for (int i = 0; i < 40; i++)
        {
            var u = row[i];
            bool has = u.Path != null && u.PathIndex < u.Path.Length;
            var front = has ? game.UnitAt(u.Path[u.PathIndex].X, u.Path[u.PathIndex].Y) : null;
            if (front == null)
            {
                queue = has && i > 0;
                return null;
            }
            if (front.Moving)
            {
                queue = true;
                return null;
            }
            if (front == this)
            {
                foreach (var v in row)
                    if (!(v.BlockedTime > 0.2 && v.NextTile(game, out _)))
                    {
                        queue = true;
                        return null;
                    }
                return new List<Unit>(row);
            }
            if (!game.IsAlly(front.Owner, Owner) || front.WalkTick < game.Tick - 1) return null;
            row.Add(front);
        }
        queue = true;
        return null;
    }

    void StartStep(Game game, int nx, int ny)
    {
        FromX = Tx;
        FromY = Ty;
        ToX = nx;
        ToY = ny;
        game.Occupy(this, nx, ny);
        Moving = true;
        DirX = nx - Tx;
        DirY = ny - Ty;
        StepLen = DirX != 0 && DirY != 0 ? Util.SQRT2 : 1;
        StepProgress = Leftover / StepLen;
        Leftover = 0;
        PathIndex++;
    }

    void AdvanceStep(Game game, double dt)
    {
        double speed = Def.Speed;
        StepProgress += speed * dt / StepLen;
        WalkAnim += dt * speed;
        if (StepProgress >= 1)
        {
            Leftover = Math.Min(0.5, (StepProgress - 1) * StepLen);
            game.Release(this, FromX, FromY);
            Tx = ToX;
            Ty = ToY;
            X = (Tx + 0.5) * Util.TILE;
            Y = (Ty + 0.5) * Util.TILE;
            Moving = false;
            game.Shelve(this);
        }
        else
        {
            double p = StepProgress;
            X = (FromX + (ToX - FromX) * p + 0.5) * Util.TILE;
            Y = (FromY + (ToY - FromY) * p + 0.5) * Util.TILE;
        }
    }

    /// <summary>Somebody idle is asked to step aside so that another can pass.</summary>
    public void Nudge(Game game, Unit requester, Rect? avoidRect)
    {
        if (!IsIdle || NudgeCooldown > 0) return;
        NudgeCooldown = 0.8;
        bool found = false;
        Pt best = default;
        double bestScore = double.NegativeInfinity;
        for (int r = 1; r <= 3 && !found; r++)
            for (int dy = -r; dy <= r; dy++)
                for (int dx = -r; dx <= r; dx++)
                {
                    if (Math.Max(Math.Abs(dx), Math.Abs(dy)) != r) continue;
                    int nx = Tx + dx, ny = Ty + dy;
                    if (!game.IsPassable(nx, ny) || game.UnitAt(nx, ny) != null) continue;
                    if (OnTheWay(requester, nx, ny)) continue;
                    if (avoidRect is Rect a && Util.Dist(nx, ny, a) == 0) continue;
                    double score = game.Rng.Next();
                    if (requester != null) score += Util.Length(nx - requester.Tx, ny - requester.Ty);
                    if (score > bestScore)
                    {
                        bestScore = score;
                        best = new Pt(nx, ny);
                        found = true;
                    }
                }
        if (found) SetOrder(game, new Order { Type = OrderType.Move, X = best.X, Y = best.Y });
    }

    static bool OnTheWay(Unit u, int x, int y)
    {
        if (u?.Path == null) return false;
        for (int i = u.PathIndex; i < Math.Min(u.Path.Length, u.PathIndex + 4); i++) if (u.Path[i].X == x && u.Path[i].Y == y) return true;
        return false;
    }

    void FaceTowards(Entity t)
    {
        if (t is Building b) Face(b.X + b.Size / 2.0 - 0.5 - Tx, b.Y + b.Size / 2.0 - 0.5 - Ty);
        else if (t is Unit u) Face(u.Tx - Tx, u.Ty - Ty);
    }

    public void FaceTile(int x, int y) => Face(x - Tx, y - Ty);

    void Face(double dx, double dy)
    {
        DirX = Math.Sign(dx);
        DirY = Math.Sign(dy);
    }
}
