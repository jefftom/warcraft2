// Units move from tile to tile, one to each, and carry out their current order:
// src/unit.js.
using System;
using System.Collections.Generic;

namespace Kop.Rules;

public enum Nav { Arrived, Moving, Blocked, Waiting, Unreachable }
public enum OrderType { None, Move, AttackMove, Patrol, Attack, Hold, Harvest, Repair, Build, Construct, Explore, Blast, Board, Pickup, Unload, Cast }
public enum Phase { None, ToResource, ToDepot, Mining, Depositing, Chopping, Walking, Mending }
public enum Res { None, Gold, Wood, Oil }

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
    // Ships and spells.
    public Pt? Sail; // where a ship lies while it lands its passengers
    public bool Look; // it has yet to find that place
    public int Only; // the one passenger that gets off
    public string Spell;
    public bool HasSpot; // a scout has somewhere to go

    public bool Endless => Type is OrderType.Harvest or OrderType.Patrol or OrderType.Hold || HasLeash || (Next != null && Next.Endless);
}

public sealed partial class Unit : Entity
{
    public const int MAX_PLANS = 12;
    public const int SIDESTEP = 5; // tiles; others further away will have moved on by the time one gets there
    const int DETOUR = 6, REJOIN = 24;
    const double PATIENCE = 2.5;
    const int BREACH = 6; // tiles to a wall that is taken for the one in the way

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
    public bool Peaceful; // set on hand-made maps: never fights
    public List<int> Cargo = []; // ids of the units on board a transport
    public string Buff; // 'guard', 'warcry', 'duck', 'mire', 'sleep', 'hush' or 'bloom'
    public double BuffTime;
    public double Recharge; // seconds until a hero's ability, or a caster, is ready
    public double Mana, CastTimer;
    public double Surfaced; // seconds that a boat from under the water stays up
    public int Spotted; // one bit per player who can see it while it is down
    public double Life; // seconds until a summoned unit falls apart
    public bool Blown;

    // For the eye.
    public int DirX, DirY = 1;
    public double WalkAnim, AttackAnim, WorkAnim;

    // Whoever else stands on the same tile: see Game.Shelve.
    [Skip] internal Unit shelfNext, shelfPrev;
    [Skip] internal int shelf = -1;

    public Unit(int id, string type, int owner, int tx, int ty, string faction)
    {
        IsUnit = true;
        Id = id;
        Type = type;
        Faction = faction;
        Def = RuleData.Current.Factions[faction].Units[type];
        Owner = owner;
        Hp = MaxHp = Def.Hp;
        Mana = Def.Mana / 2;
        Life = Def.Lifetime;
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
    public bool IsTanker => Def.Tanker;
    public bool IsTransport => Def.Cargo > 0;
    /// <summary>Carries powder: it can only attack once, and waits to be told where.</summary>
    public bool IsBomb => Def.Bomb != null;
    public Moves Moves => Def.Moves;
    public override bool AntiAir => Def.AntiAir;
    public bool IsDuck => Buff == "duck";
    public bool IsAsleep => Buff == "sleep";
    /// <summary>Enemies don't see it, unless something that spots is near: see Game.MakesOut.</summary>
    public bool IsHushed => Buff == "hush";
    public override bool CanAttack => Def.Damage > 0 && !Peaceful && !IsDuck && !IsAsleep;
    public bool IsIdle => Order == null && !Moving && !Hidden;
    public bool IsHammering => Order != null && !Moving && Order.Phase is Phase.Chopping or Phase.Mending && !Moving;

    /// <summary>Whoever strikes is seen again.</summary>
    public void ShowItself()
    {
        if (Def.Submerged) Surfaced = Def.Surface;
        if (IsHushed) Buff = null;
    }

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
        if (Surfaced > 0) Surfaced = Math.Max(0, Surfaced - dt);
        if (Recharge > 0) Recharge = Math.Max(0, Recharge - dt);
        if (Def.Regen > 0 && Hp < MaxHp) Hp = Math.Min(MaxHp, Hp + Def.Regen * dt);
        if (Buff != null)
        {
            BuffTime -= dt;
            if (BuffTime <= 0) Buff = null;
            else if (Buff == "warcry" && Cooldown > 0) Cooldown -= dt * 0.5;
            else if (Buff == "mire" && Cooldown > 0) Cooldown += dt * 0.5;
            else if (Buff == "bloom") Hp = Math.Min(MaxHp, Hp + RuleData.Current.BloomHeal * dt);
        }
        if (Def.Mana > 0)
        {
            double more = game.Players[Owner].Upgrades["lore"] >= 2 ? RuleData.Current.LoreMana : 1;
            Mana = Math.Min(Def.Mana * more, Mana + RuleData.Current.ManaRegen * more * dt);
        }
        if (Life > 0)
        {
            Life -= dt;
            if (Life <= 0)
            {
                game.Kill(this);
                return;
            }
        }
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
        if (IsAsleep)
        {
            Leftover = 0;
            return;
        }
        var o = Order;
        bool fighting = o != null && o.Type is OrderType.Attack or OrderType.AttackMove or OrderType.Patrol or OrderType.Hold or OrderType.Blast;
        // A duck can waddle off, but it can't fight. It remembers that it wanted to.
        if (IsDuck && fighting)
        {
            Leftover = 0;
            return;
        }
        if (Def.Spells.Length > 0 && (o == null || fighting)) UpdateSpells(game, dt);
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
                case OrderType.Explore: UpdateExplore(game, dt, o); break;
                case OrderType.Blast: UpdateBlast(game, dt, o); break;
                case OrderType.Board: UpdateBoard(game, dt, o); break;
                case OrderType.Pickup: UpdatePickup(game, dt, o); break;
                case OrderType.Unload: UpdateUnload(game, dt, o); break;
                case OrderType.Cast: UpdateCast(game, dt, o); break;
                default: FinishOrder(); break;
            }
        }
        Leftover = 0;
    }

    void UpdateIdle(Game game, double dt)
    {
        if (!CanAttack || IsWorker || IsBomb) return;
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
        if (!CanAttack || IsBomb) return false;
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
        // Those behind the first ones at a wall find another piece of it.
        if ((r == Nav.Unreachable || (r == Nav.Blocked && PathFinal && BlockedTime > 1)) && Breach(game, rect, o)) return;
        if (r is Nav.Arrived or Nav.Unreachable) FinishOrder();
        else if (r == Nav.Blocked && ((Util.Dist(Tx, Ty, rect) <= 3 && BlockedTime > 0.6) || BlockedTime > 6)) FinishOrder();
    }

    /// <summary>No way through to `rect`, for order `o`: turns on the enemy's wall in between, if there is one.</summary>
    bool Breach(Game game, in Rect rect, Order o)
    {
        if (Moves != Moves.Land || IsBomb || !CanAttack) return false;
        int far = Util.Dist(Tx, Ty, rect);
        Building best = null;
        int bestD = int.MaxValue;
        foreach (var b in game.Buildings)
        {
            if (b.Dead || b.Invincible || !b.Def.Wall || !game.IsHostile(Owner, b.Owner)) continue;
            int near = Util.Dist(Tx, Ty, b.Rect);
            if (near > BREACH || near < Def.MinRange) continue;
            int rest = Util.Dist(b.Rect, rect);
            if (rest >= far) continue; // not in between
            if (near + rest < bestD)
            {
                bestD = near + rest;
                best = b;
            }
        }
        if (best == null) return false;
        Order = new Order { Type = OrderType.Attack, Target = best.Id, Next = o };
        ResetNav();
        return true;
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

    /// <summary>Flies from one unseen corner of the map to the next until there are no more.</summary>
    void UpdateExplore(Game game, double dt, Order o)
    {
        if (!o.HasSpot || game.Fogs[Owner].IsExplored(o.X, o.Y))
        {
            if (game.Unseen(this) is not Pt next)
            {
                game.Message(Owner, "There is nothing left to explore.");
                FinishOrder();
                return;
            }
            o.HasSpot = true;
            o.X = next.X;
            o.Y = next.Y;
        }
        var r = Navigate(game, dt, Rect.Tile(o.X, o.Y), 1);
        if (r == Nav.Unreachable || (r == Nav.Blocked && BlockedTime > 5)) FinishOrder();
    }

    void UpdateAttack(Game game, double dt, Order o)
    {
        var t = game.Get(o.Target);
        if (t == null || t.Dead || t.Hidden || !game.IsHostile(Owner, t.Owner) || !game.CanHit(this, t) || !game.MakesOut(Owner, t))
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
        if ((r == Nav.Unreachable || (r == Nav.Blocked && PathFinal && BlockedTime > 1)) && !t.Def.Wall && Breach(game, tr, o)) return;
        // A wall out of reach as well: what lies beyond it is given up, or they would come back to it for ever.
        if (r == Nav.Unreachable && t.Def.Wall && o.Next != null) Order = o.Next;
        if (r == Nav.Unreachable || (r == Nav.Blocked && BlockedTime > 4)) FinishOrder();
    }

    /// <summary>To a spot, a tree or a rock, and then it goes off.</summary>
    void UpdateBlast(Game game, double dt, Order o)
    {
        var there = Rect.Tile(o.X, o.Y);
        var r = Navigate(game, dt, there, 1);
        if (r == Nav.Arrived) game.Detonate(this, new Pt(o.X, o.Y));
        else if (r == Nav.Unreachable)
        {
            // Aimed at the middle of a wood or a wall: the edge on the way there will do.
            if (Util.Dist(Tx, Ty, there) <= 8 && EdgeTowards(game, o) is Pt edge)
            {
                game.Detonate(this, edge);
                return;
            }
            game.Message(Owner, "The powder cannot get near enough.");
            FinishOrder();
        }
        else if (r == Nav.Blocked && BlockedTime > 5) FinishOrder();
    }

    Pt? EdgeTowards(Game game, Order spot)
    {
        Pt? best = null;
        double bestD = Util.Sq(spot.X - Tx) + Util.Sq(spot.Y - Ty);
        for (int y = Ty - 1; y <= Ty + 1; y++)
            for (int x = Tx - 1; x <= Tx + 1; x++)
            {
                double d = Util.Sq(spot.X - x) + Util.Sq(spot.Y - y);
                if (d >= bestD || !game.Map.InBounds(x, y) || game.Map.Get(x, y) is not (T.Tree or T.Rock)) continue;
                bestD = d;
                best = new Pt(x, y);
            }
        return best;
    }

    void UpdateHold(Game game, double dt, Order o)
    {
        if (!CanAttack || IsBomb) return;
        var t = o.Target != 0 ? game.Get(o.Target) : null;
        bool InRange(int d) => d <= Def.Range && d >= Def.MinRange;
        if (t == null || t.Dead || t.Hidden || !game.IsHostile(Owner, t.Owner) || !game.MakesOut(Owner, t) || !InRange(Util.Dist(Tx, Ty, t.Rect)))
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
        if (IsBomb)
        {
            game.Detonate(this);
            return;
        }
        if (Def.Ability != null && Recharge <= 0 && game.Players[Owner].Controller != Controller.Human && game.Cast(this, t.CentreTile.X, t.CentreTile.Y)) return;
        Cooldown = Def.Cooldown;
        AttackAnim = 0.3;
        if (Def.Projectile != null) game.SpawnProjectile(this, t, Def.Projectile);
        else game.DealDamage(this, t);
        ShowItself();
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
            if (o.Res == Res.Oil)
            {
                if (game.Get(o.Mine) is not Building { Dead: false } rig || rig.Owner != Owner)
                {
                    var other = game.NearestRig(this);
                    if (other == null)
                    {
                        FinishOrder();
                        return;
                    }
                    o.Mine = other.Id;
                    LastHarvest = new Order { Res = Res.Oil, Mine = other.Id };
                    return;
                }
                if (rig.Constructing) return;
                var p = Navigate(game, dt, rig.Rect, 1);
                if (p == Nav.Arrived)
                {
                    game.EnterBuilding(this, rig);
                    o.Phase = Phase.Mining;
                    Timer = RuleData.Current.PumpTime / game.Players[Owner].GatherBonus;
                }
                else if (p == Nav.Unreachable) FinishOrder();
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
        if (game.Get(Inside) is Unit ship)
        {
            // On board: it carries us along until it sets us ashore.
            Tx = ship.Tx;
            Ty = ship.Ty;
            X = ship.X;
            Y = ship.Y;
            return;
        }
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
            var what = o.Res == Res.Oil ? Res.Oil : Res.Gold;
            if (!host.Dead && Carry == Res.None)
            {
                int got = what == Res.Oil ? game.PumpOil(host, Def.Load) : game.MineGold(host, RuleData.Current.CarryAmount);
                if (got > 0)
                {
                    Carry = what;
                    CarryAmount = got;
                }
            }
            var depot = game.NearestDepot(Owner, what, Tx, Ty, this);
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
            if (o.Res is Res.Gold or Res.Oil)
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

    // ---- ships and passengers, and spells ------------------------------------------------

    /// <summary>Walking up to a transport and climbing in.</summary>
    void UpdateBoard(Game game, double dt, Order o)
    {
        if (game.Get(o.Target) is not Unit { Dead: false, Hidden: false } ship || ship.Owner != Owner)
        {
            FinishOrder();
            return;
        }
        // Full, or nobody lets us through: try the next ship.
        bool full = ship.Cargo.Count >= ship.Def.Cargo;
        if (full || o.Wait > 2)
        {
            var other = game.OtherFerry(this, ship);
            o.Wait = 0;
            if (other != null) o.Target = other.Id;
            else if (full) FinishOrder();
            return;
        }
        var r = Navigate(game, dt, ship.Rect, 1);
        if (r == Nav.Blocked) o.Wait += dt;
        if (r == Nav.Arrived)
        {
            if (!ship.Moving) game.Board(this, ship);
        }
        else if (r == Nav.Unreachable)
        {
            // The ship may still be on its way to the shore.
            if (ship.Order?.Type == OrderType.Pickup) ResetNav();
            else FinishOrder();
        }
    }

    /// <summary>A transport comes to the shore and waits for the units boarding it.</summary>
    void UpdatePickup(Game game, double dt, Order o)
    {
        bool waiting = game.Units.Exists(u => u.Order?.Type == OrderType.Board && u.Order.Target == Id && !u.Dead);
        if (!waiting || Cargo.Count >= Def.Cargo) FinishOrder();
        else Navigate(game, dt, Rect.Tile(o.X, o.Y), 0);
    }

    void UpdateUnload(Game game, double dt, Order o)
    {
        if (Cargo.Count == 0)
        {
            FinishOrder();
            return;
        }
        if (o.Look)
        {
            o.Look = false;
            if (!game.Berth(this, o.X, o.Y, out o.Sail))
            {
                game.Message(Owner, "No ship can land there.");
                FinishOrder();
                return;
            }
        }
        if (o.Sail is Pt sail)
        {
            var r = Navigate(game, dt, Rect.Tile(sail.X, sail.Y), 0);
            if (r == Nav.Unreachable)
            {
                FinishOrder();
                return;
            }
            if (r == Nav.Blocked && BlockedTime > 3 && game.HasShore(Tx, Ty)) o.Sail = null;
            if (r != Nav.Arrived && o.Sail != null) return;
            o.Sail = null;
        }
        Timer -= dt;
        if (Timer > 0) return;
        Timer = 0.25;
        int id = o.Only != 0 && Cargo.Contains(o.Only) ? o.Only : Cargo[0];
        if (!game.Disembark(this, game.Get(id) as Unit, o.X, o.Y))
        {
            if (++o.Wait < 32) return;
            game.Message(Owner, "There is no room to land here.");
            FinishOrder();
            return;
        }
        o.Wait = 0;
        if (o.Only != 0) FinishOrder();
    }

    /// <summary>Casters look around now and then for something worth a spell.</summary>
    void UpdateSpells(Game game, double dt)
    {
        CastTimer -= dt;
        if (CastTimer > 0) return;
        CastTimer = 0.5;
        if (Recharge <= 0) game.AutoCast(this);
    }

    void UpdateSpell(Game game, double dt, Order o)
    {
        var s = RuleData.Current.Spells[o.Spell];
        if (game.RefuseSpell(this, o.Spell) != null)
        {
            FinishOrder();
            return;
        }
        if (Recharge > 0) return; // just done with the last one
        var t = game.Get(o.Target);
        bool aimed = s.Target != "ground";
        if (aimed && !game.SpellFits(this, s, t))
        {
            FinishOrder();
            return;
        }
        var r = Navigate(game, dt, t != null && aimed ? t.Rect : Rect.Tile(o.X, o.Y), s.Range);
        if (r == Nav.Arrived)
        {
            if (t != null) FaceTowards(t);
            else FaceTile(o.X, o.Y);
            game.CastSpell(this, o.Spell, o.X, o.Y, t as Unit);
            FinishOrder();
        }
        else if (r == Nav.Unreachable) FinishOrder();
    }

    /// <summary>A hero walks into range, then uses the ability on the spot.</summary>
    void UpdateCast(Game game, double dt, Order o)
    {
        if (o.Spell != null)
        {
            UpdateSpell(game, dt, o);
            return;
        }
        if (Def.Ability == null || Recharge > 0)
        {
            FinishOrder();
            return;
        }
        var r = Navigate(game, dt, Rect.Tile(o.X, o.Y), Def.Ability.Range ?? 0);
        if (r == Nav.Arrived)
        {
            FaceTile(o.X, o.Y);
            game.Cast(this, o.X, o.Y);
            FinishOrder();
        }
        else if (r == Nav.Unreachable) FinishOrder();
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
        var occ = game.UnitAt(next.X, next.Y, Moves);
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
        if (Math.Abs(next.X - Tx) > 1 || Math.Abs(next.Y - Ty) > 1 || !game.IsPassable(next.X, next.Y, Moves)) return false;
        return next.X == Tx || next.Y == Ty || (game.IsPassable(next.X, Ty, Moves) && game.IsPassable(Tx, next.Y, Moves));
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
            var front = has ? game.UnitAt(u.Path[u.PathIndex].X, u.Path[u.PathIndex].Y, u.Moves) : null;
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
        double speed = Def.Speed * (Buff switch { "warcry" => 1.25, "duck" => 0.6, "mire" => 0.5, _ => 1 });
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
                    if (!game.IsPassable(nx, ny, Moves) || game.UnitAt(nx, ny, Moves) != null) continue;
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
