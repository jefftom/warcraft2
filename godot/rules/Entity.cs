using System;
using System.Collections.Generic;

namespace Kop.Rules;

/// <summary>What units and buildings have in common.</summary>
public abstract class Entity
{
    public int Id, Owner;
    public string Type, Faction;
    public Def Def;
    public double Hp;
    public int MaxHp;
    public bool Dead, Hidden;
    public double Cooldown, ScanTimer, Flash;
    public bool IsUnit;

    public abstract Rect Rect { get; }
    public abstract Pt CentreTile { get; }
    /// <summary>The middle, in the pixels that the rules count in: 32 to a tile.</summary>
    public abstract double Px { get; }
    public abstract double Py { get; }
    public abstract bool CanAttack { get; }
}

public sealed class QueueItem
{
    public string Kind, Type; // 'unit' or 'research'
    public double Time, Elapsed;
    public Cost Cost;
}

/// <summary>Building sites, training and research, and towers: src/building.js.</summary>
public sealed class Building : Entity
{
    public readonly int X, Y, Size;
    public bool Constructing;
    public double Progress = 1;
    public int Builder;
    public readonly List<QueueItem> Queue = [];
    public bool HasRally;
    public Pt Rally;
    public int RallyEntity;
    public int Gold;
    public int Target;
    public int SeenBy; // one bit per player who has laid eyes on it

    public Building(int id, string type, int owner, int x, int y, string faction)
    {
        Id = id;
        Type = type;
        Faction = faction;
        Def = RuleData.Current.Factions[faction].Buildings[type];
        Owner = owner;
        X = x;
        Y = y;
        Size = Def.Size;
        Hp = MaxHp = Def.Hp;
    }

    public override Rect Rect => new(X, Y, Size, Size);
    public override Pt CentreTile => new(X + Size / 2, Y + Size / 2);
    public override double Px => (X + Size / 2.0) * Util.TILE;
    public override double Py => (Y + Size / 2.0) * Util.TILE;
    public override bool CanAttack => Def.Attack != null && !Constructing;

    public void Update(Game game, double dt)
    {
        if (Flash > 0) Flash -= dt;
        if (Constructing)
        {
            double rate = dt / Def.Time;
            Progress = Math.Min(1, Progress + rate);
            Hp = Math.Min(MaxHp, Hp + MaxHp * 0.9 * rate);
            if (Progress >= 1) game.CompleteConstruction(this);
            return;
        }
        if (Queue.Count > 0)
        {
            var item = Queue[0];
            item.Elapsed = Math.Min(item.Time, item.Elapsed + dt);
            if (item.Elapsed >= item.Time)
            {
                if (item.Kind == "unit")
                {
                    if (game.SpawnTrained(this, item.Type)) Queue.RemoveAt(0);
                }
                else
                {
                    Queue.RemoveAt(0);
                    game.CompleteResearch(Owner, item.Type);
                }
            }
        }
        if (Def.Attack != null) UpdateTower(game, dt);
    }

    void UpdateTower(Game game, double dt)
    {
        var atk = Def.Attack;
        if (Cooldown > 0) Cooldown -= dt;
        var t = Target != 0 ? game.Get(Target) : null;
        if (t == null || t.Dead || t.Hidden || !game.IsHostile(Owner, t.Owner) || Util.Dist(Rect, t.Rect) > atk.Range)
        {
            Target = 0;
            ScanTimer -= dt;
            if (ScanTimer > 0) return;
            ScanTimer = 0.3;
            t = game.FindTarget(this, atk.Range);
            if (t == null) return;
            Target = t.Id;
        }
        if (Cooldown <= 0)
        {
            Cooldown = atk.Cooldown;
            game.SpawnProjectile(this, t, atk.Projectile ?? "bolt");
        }
    }
}
