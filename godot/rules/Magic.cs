// The part of src/game.js that is about heroes, spells and powder.
using System;
using System.Collections.Generic;
using System.Linq;

namespace Kop.Rules;

public sealed partial class Game
{
    void Effect(string name, double x, double y, double radius, double life, int owner = -1, string kind = null) =>
        Emit(new GameEvent { Type = EventType.Effect, Name = name, Text = kind, X = x, Y = y, Radius = radius, Life = life, Owner = owner });

    // ---- heroes ----------------------------------------------------------------------------

    public bool CommandCast(Unit hero, int x, int y)
    {
        var ability = hero.Def.Ability;
        if (ability == null || hero.Recharge > 0) return false;
        if (ability.Range == null) return Cast(hero, hero.Tx, hero.Ty);
        hero.SetOrder(this, new Order { Type = OrderType.Cast, X = x, Y = y });
        return true;
    }

    /// <summary>A hero's special ability, on the spot (x, y) or around the hero.</summary>
    public bool Cast(Unit hero, int x, int y)
    {
        var ability = hero.Def.Ability;
        if (ability == null || hero.Recharge > 0) return false;
        hero.Recharge = ability.Cooldown;
        hero.AttackAnim = 0.3;
        if (ability.Damage > 0) hero.ShowItself();
        bool aimed = ability.Range != null;
        double cx = aimed ? (x + 0.5) * Util.TILE : hero.X, cy = aimed ? (y + 0.5) * Util.TILE : hero.Y;
        bool Inside(Unit u) => !u.Dead && !u.Hidden && Util.Length(u.X - cx, u.Y - cy) <= ability.Radius * Util.TILE;
        Effect(ability.Id switch { "guard" => "heal", "storm" => "lightning", _ => ability.Id }, cx, cy, ability.Radius, 1.2, hero.Owner);
        Sound(ability.Id, cx, cy, hero.Owner);
        if (ability.Damage > 0)
        {
            foreach (var u in Units.ToArray()) if (Inside(u) && IsHostile(hero.Owner, u.Owner)) ApplyHit(u, ability.Damage, 0, hero.Id, hero.Owner);
            int bx = (int)Math.Floor(cx / Util.TILE), by = (int)Math.Floor(cy / Util.TILE);
            foreach (var b in Buildings.ToArray()) if (!b.Dead && IsHostile(hero.Owner, b.Owner) && Util.Dist(bx, by, b.Rect) < ability.Radius) ApplyHit(b, ability.Damage, 0, hero.Id, hero.Owner);
            return true;
        }
        foreach (var u in Units)
        {
            if (!Inside(u) || !IsAlly(hero.Owner, u.Owner)) continue;
            if (!u.IsDuck) Enchant(u, ability.Id, ability.Time);
            if (ability.Heal > 0) u.Hp = Math.Min(u.MaxHp, u.Hp + ability.Heal);
        }
        return true;
    }

    static void Enchant(Unit u, string buff, double time)
    {
        u.Buff = buff;
        u.BuffTime = time;
    }

    // ---- spells -------------------------------------------------------------------------------

    /// <summary>Whether `e` is somebody that this spell can be cast on.</summary>
    public bool SpellFits(Unit u, SpellDef s, Entity e)
    {
        if (e is not Unit t || t.Dead || t.Hidden || t.Invincible || t.Owner < 0) return false;
        if (s.Target == "friend")
        {
            if (!IsAlly(u.Owner, t.Owner) || t.IsDuck) return false;
            return s.Heal > 0 ? t.Hp < t.MaxHp && !t.Def.Siege && t.Moves != Moves.Sea : t.IsMilitary;
        }
        return IsHostile(u.Owner, t.Owner) && t.Moves == Moves.Land && !t.Def.Hero;
    }

    /// <summary>Why a caster can't cast this spell now, or null.</summary>
    public Refusal RefuseSpell(Unit u, string id)
    {
        if (!Data.Spells.TryGetValue(id, out var s) || Array.IndexOf(u.Def.Spells, id) < 0) return new("Can't cast that.");
        if (u.IsDuck) return new("Ducks can only quack.");
        if (s.Lore > Players[u.Owner].Upgrades["lore"]) return new($"Not learned yet. Research {Defs(u.Owner).Research["lore"].Name} first.");
        return u.Mana >= s.Mana ? null : new("Not enough mana.");
    }

    public bool CommandSpell(Unit u, string id, int x, int y, Entity target)
    {
        if (Refused(u.Owner, RefuseSpell(u, id))) return false;
        var s = Data.Spells[id];
        if (s.Target == "ground") target = null;
        else if (!SpellFits(u, s, target)) return false;
        u.SetOrder(this, new Order { Type = OrderType.Cast, Spell = id, X = x, Y = y, Target = target?.Id ?? 0 });
        return true;
    }

    /// <summary>Whether a spell on the ground does something to `e`.</summary>
    bool SpellTakes(Unit u, SpellDef s, Unit e)
    {
        if (e.Dead || e.Hidden || e.IsDuck) return false;
        if (s.Friends) return IsAlly(u.Owner, e.Owner);
        if (s.Buff == "sleep" && (e.Moves != Moves.Land || e.Def.Hero || e.Def.Siege)) return false;
        return IsHostile(u.Owner, e.Owner);
    }

    public void CastSpell(Unit u, string id, int x, int y, Unit target)
    {
        var s = Data.Spells[id];
        u.Mana -= s.Mana;
        u.Recharge = 1;
        u.AttackAnim = 0.3;
        if (s.Target != "friend" && !s.Friends) u.ShowItself();
        double cx = target?.X ?? (x + 0.5) * Util.TILE, cy = target?.Y ?? (y + 0.5) * Util.TILE;
        Effect(id, cx, cy, s.Radius > 0 ? s.Radius : 0.6, s.Buff == "mire" ? s.Time : 1.2, u.Owner);
        Sound(id, cx, cy, u.Owner);
        if (s.Summon != null)
        {
            for (int i = 0; i < s.Count; i++) if (FindFreeTileAround(Rect.Tile(x, y), x, y, 3, out var spot)) AddUnit(s.Summon, u.Owner, spot.X, spot.Y);
            return;
        }
        if (target != null)
        {
            if (s.Heal > 0) target.Hp = Math.Min(target.MaxHp, target.Hp + s.Heal);
            if (s.Buff != null) Enchant(target, s.Buff, s.Time);
            return;
        }
        foreach (var e in Units.ToArray())
        {
            if (Util.Length(e.X - cx, e.Y - cy) > s.Radius * Util.TILE) continue;
            if (s.Damage > 0 && !e.Dead && !e.Hidden && IsHostile(u.Owner, e.Owner)) ApplyHit(e, s.Damage, 0, u.Id, u.Owner);
            if (s.Buff != null && SpellTakes(u, s, e)) Enchant(e, s.Buff, s.Time);
        }
        if (s.Damage == 0) return;
        foreach (var b in Buildings.ToArray()) if (!b.Dead && IsHostile(u.Owner, b.Owner) && Util.Dist(x, y, b.Rect) < s.Radius) ApplyHit(b, s.Damage, 0, u.Id, u.Owner);
    }

    /// <summary>
    /// A caster picks a spell of its own accord. People's casters only use those marked `auto`;
    /// the computer's use everything they know.
    /// </summary>
    public bool AutoCast(Unit u)
    {
        bool clever = Players[u.Owner].Controller != Controller.Human;
        foreach (var id in u.Def.Spells)
        {
            var s = Data.Spells[id];
            if ((!s.Auto && !clever) || RefuseSpell(u, id) != null) continue;
            if (!PickSpellTarget(u, s, out var at, out var target) || (u.Peaceful && s.Target != "friend")) continue;
            CastSpell(u, id, at.X, at.Y, target);
            return true;
        }
        return false;
    }

    bool PickSpellTarget(Unit u, SpellDef s, out Pt at, out Unit target)
    {
        at = default;
        target = null;
        bool Near(Entity e) => !e.Dead && !e.Hidden && Util.Dist(u.Tx, u.Ty, e.Rect) <= s.Range;
        if (s.Target != "ground")
        {
            double bestScore = 0;
            foreach (var e in Units)
            {
                if (!Near(e) || !SpellFits(u, s, e)) continue;
                // Bad wounds first; frenzy for whoever is in a fight; ducks out of the strongest.
                double score;
                if (s.Heal > 0) score = e.MaxHp - e.Hp >= Math.Min(s.Heal, e.MaxHp / 3.0) ? 2 - e.Hp / e.MaxHp : 0;
                else if (s.Target == "friend") score = e.Buff == null && e.Def.Spells.Length == 0 && e.Order?.Type == OrderType.Attack ? e.Def.Damage + e.Def.Pierce : 0;
                else score = e.Buff == null && e.IsMilitary && e.Def.Lifetime == 0 && e.MaxHp >= 55 ? e.Hp : 0;
                if (score > bestScore)
                {
                    target = e;
                    bestScore = score;
                }
            }
            if (target == null) return false;
            at = new Pt(target.Tx, target.Ty);
            return true;
        }
        if (s.Friends)
        {
            at = new Pt(u.Tx, u.Ty);
            return WorthHiding(u, s);
        }
        // Where the most enemies stand together, or right in front of the first one.
        var foes = Units.Where(e => Near(e) && IsHostile(u.Owner, e.Owner) && !(s.Buff != null && (e.Buff != null || !SpellTakes(u, s, e)))).ToList();
        if (s.Summon != null)
        {
            var foe = foes.Find(e => e.Moves == Moves.Land); // they have nothing but their hands
            if (foe == null) return false;
            at = new Pt(foe.Tx, foe.Ty);
            return true;
        }
        int most = 2;
        Unit best = null;
        foreach (var e in foes)
        {
            int n = foes.Count(o => Util.Length(o.X - e.X, o.Y - e.Y) <= s.Radius * Util.TILE);
            if (n <= most) continue;
            most = n;
            best = e;
        }
        if (best == null) return false;
        at = new Pt(best.Tx, best.Ty);
        return true;
    }

    /// <summary>The computer hushes a troop on its way to somebody's town, as long as nobody there has noticed it.</summary>
    bool WorthHiding(Unit u, SpellDef s)
    {
        if (u.Order?.Type != OrderType.AttackMove) return false;
        if (Units.Exists(e => !e.Dead && !e.Hidden && IsHostile(u.Owner, e.Owner) && Util.Dist(u.Tx, u.Ty, e.Rect) <= 7)) return false;
        if (!Buildings.Exists(b => !b.Dead && !b.Def.Wall && IsHostile(u.Owner, b.Owner) && Util.Dist(u.Tx, u.Ty, b.Rect) <= 14)) return false;
        return Units.Count(e => e.Buff == null && e.IsMilitary && SpellTakes(u, s, e) && Util.Length(e.X - u.X, e.Y - u.Y) <= s.Radius * Util.TILE) >= 4;
    }

    // ---- powder and shells ------------------------------------------------------------------------

    /// <summary>
    /// Sends one powder barrow to blow up whatever is at (x, y): the nearest that has nowhere to
    /// be yet, so that several clicks send several.
    /// </summary>
    public bool CommandBlast(List<Unit> units, int x, int y)
    {
        var bombs = units.Where(u => u.IsBomb).ToList();
        var free = bombs.Where(u => u.Order == null || u.Order.Type is not (OrderType.Blast or OrderType.Attack)).ToList();
        if (free.Count == 0) free = bombs;
        if (free.Count == 0) return false;
        var u = free.MinBy(b => Util.Sq(b.Tx - x) + Util.Sq(b.Ty - y));
        var at = WallOnTheWay(u, x, y) ?? new Pt(x, y);
        u.SetOrder(this, new Order { Type = OrderType.Blast, X = at.X, Y = at.Y });
        return true;
    }

    /// <summary>
    /// A click on the far side of a wall means the wall, not a long walk around it to the other
    /// side: the tree or rock that is in the way, straight ahead, or null.
    /// </summary>
    Pt? WallOnTheWay(Unit u, int x, int y)
    {
        int steps = Math.Max(Math.Abs(x - u.Tx), Math.Abs(y - u.Ty));
        if (steps < 2 || steps > 8) return null;
        var way = FindPath(u, Rect.Tile(x, y), 1, false);
        if (!way.Reached || way.Path.Length <= steps * 2 + 4) return null;
        for (int i = 1; i <= steps; i++)
        {
            int ax = Util.Round(u.Tx + (double)((x - u.Tx) * i) / steps), ay = Util.Round(u.Ty + (double)((y - u.Ty) * i) / steps);
            if (Map.Get(ax, ay) is T.Tree or T.Rock) return new Pt(ax, ay);
            if (!IsPassable(ax, ay)) return null;
        }
        return null;
    }

    /// <summary>A powder barrow goes off: it is gone, and so is much of what stands around it. Woods and rocks go around `at` too.</summary>
    public void Detonate(Unit u, Pt? at = null)
    {
        double radius = u.Def.Bomb.Radius, walls = u.Def.Bomb.Walls;
        var (damage, pierce) = AttackStats(u);
        double x = u.X, y = u.Y;
        Effect("explosion", x, y, radius * 1.4, 1.2, u.Owner, "keg");
        Effect("blast", x, y, radius + 0.4, 0.8, u.Owner, "keg");
        Sound("keg", x, y, u.Owner);
        u.Blown = true;
        Kill(u);
        foreach (var e in Units.ToArray())
        {
            if (e.Dead || e.Hidden || e.Moves == Moves.Air || !IsHostile(u.Owner, e.Owner)) continue;
            if (Util.Length(e.X - x, e.Y - y) <= (radius + 0.1) * Util.TILE) ApplyHit(e, damage, pierce, u.Id, u.Owner);
        }
        foreach (var b in Buildings.ToArray())
        {
            if (b.Dead || !IsHostile(u.Owner, b.Owner) || Util.Dist(u.Tx, u.Ty, b.Rect) > 1) continue;
            ApplyHit(b, damage * walls, pierce * walls, u.Id, u.Owner);
        }
        bool fell = Clear(u.Tx, u.Ty);
        if (at is Pt p) fell |= Clear(p.X, p.Y);
        if (fell) Sound("treefall", x, y, -1);
    }

    bool Clear(int x, int y)
    {
        bool fell = false;
        for (int cy = y - 1; cy <= y + 1; cy++)
            for (int cx = x - 1; cx <= x + 1; cx++)
            {
                if (!Map.InBounds(cx, cy) || Map.Get(cx, cy) is not (T.Tree or T.Rock)) continue;
                bool tree = Map.IsTree(cx, cy);
                Map.Set(cx, cy, tree ? T.Stump : T.Dirt);
                fell |= tree;
            }
        return fell;
    }

    /// <summary>A shell lands: everyone hostile nearby is hurt, less so towards the edge.</summary>
    void Burst(Projectile p)
    {
        double splash = Data.Projectiles[p.Kind].Splash, radius = splash * Util.TILE;
        int bx = (int)Math.Floor(p.Tx / Util.TILE), by = (int)Math.Floor(p.Ty / Util.TILE);
        bool wet = Map.IsSea(bx, by) && UnitAt(bx, by) == null && BuildingGrid[by * Map.W + bx] == 0;
        Effect(wet ? "splash" : "blast", p.Tx, p.Ty, splash, wet ? 0.8 : 0.6, p.Owner, p.Kind);
        Sound(wet ? "splash" : "burst", p.Tx, p.Ty, -1);
        foreach (var u in Units.ToArray())
        {
            if (u.Dead || u.Hidden || u.Moves == Moves.Air || !IsHostile(p.Owner, u.Owner)) continue;
            double d = Util.Length(u.X - p.Tx, u.Y - p.Ty);
            if (d > radius) continue;
            double k = d < radius * 0.5 ? 1 : 0.5;
            ApplyHit(u, p.Damage * k, p.Pierce * k, p.Src, p.Owner);
        }
        foreach (var b in Buildings.ToArray()) if (!b.Dead && IsHostile(p.Owner, b.Owner) && Util.Dist(bx, by, b.Rect) == 0) ApplyHit(b, p.Damage, p.Pierce, p.Src, p.Owner);
    }

    // ---- signs between friends ----------------------------------------------------------------------

    /// <summary>Shows a spot to a player's allies. Those who are computers go there.</summary>
    public bool Point(int owner, int x, int y)
    {
        var p = Players[owner];
        if (Time < p.PointAgain) return false;
        p.PointAgain = Time + 1;
        Emit(new GameEvent { Type = EventType.Point, Owner = owner, X = (x + 0.5) * Util.TILE, Y = (y + 0.5) * Util.TILE });
        foreach (var ai in Ais) if (ai.Owner != owner && IsAlly(ai.Owner, owner)) ai.Answer(owner, x, y);
        return true;
    }
}
