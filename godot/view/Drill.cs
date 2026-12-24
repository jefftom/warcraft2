// The second part of the playthrough: one order after the other with mouse and keys, on a
// parade ground where there is something for each of them to do:   -- drill sides=elf
using System;
using System.Collections.Generic;
using System.Linq;
using Godot;
using Kop.Rules;

namespace Kop;

public sealed partial class PlayTest
{
    readonly Queue<(string Name, Action Do, Func<bool> Check, double Wait)> steps = new();
    (string Name, Action Do, Func<bool> Check, double Wait)? step;
    double until;
    int good, bad;
    bool drilling;

    /// <summary>A meadow with a lake, a rich town and everybody in it.</summary>
    public static Game Ground(string side)
    {
        PlayerSetup[] sides = [new() { Name = "You", Faction = side, Gold = 20000, Wood = 20000, Oil = 20000 }, new() { Faction = side == "orc" ? "human" : "orc", Controller = Controller.Idle, Might = 0 }];
        var g = Game.Empty(5, sides, rng =>
        {
            var m = new GameMap(64, 64);
            for (int y = 0; y < 64; y++) for (int x = 0; x < 64; x++) m.Set(x, y, x >= 34 && x < 54 && y >= 20 && y < 44 ? T.Water : x < 3 || y < 3 || x > 60 || y > 60 ? T.Tree : T.Grass);
            m.Set(12, 42, T.Tree);
            m.Set(13, 42, T.Rock);
            return m;
        });
        g.Elimination = false;
        g.Heroes = true;
        g.Players[0].Upgrades["lore"] = 2;
        g.AddBuilding("townhall", 0, 10, 10);
        foreach (var (t, x, y) in new[] { ("farm", 16, 8), ("farm", 19, 8), ("farm", 22, 8), ("barracks", 16, 12), ("lumbermill", 20, 12), ("blacksmith", 24, 12), ("tower", 28, 12), ("sanctum", 24, 17), ("foundry", 28, 17), ("roost", 20, 17) }) g.AddBuilding(t, 0, x, y);
        g.AddBuilding("shipyard", 0, 32, 28);
        g.AddPatch(44, 24);
        g.AddBuilding("farm", 1, 56, 56);
        foreach (var (t, x, y) in new[] { ("peasant", 10, 20), ("peasant", 12, 20), ("caster", 10, 26), ("champion", 16, 26), ("captain", 20, 26), ("barrow", 10, 38), ("scout", 22, 32), ("footman", 29, 38), ("footman", 30, 38), ("tanker", 40, 24), ("transport", 37, 38), ("destroyer", 42, 36) }) g.AddUnit(t, 0, x, y);
        for (int i = 0; i < 4; i++) g.AddUnit("footman", 1, 15 + i * 2, 34);
        foreach (var u in g.Units)
        {
            if (u.Owner == 0) (u.DirX, u.DirY) = (0, 1);
            if (u.Def.Mana > 0) u.Mana = u.Def.Mana;
        }
        g.Begin(sides);
        foreach (var u in g.Units) if (u.Owner == 1) (u.MaxHp, u.Hp, u.Peaceful) = (5000, 5000, true);
        for (int y = 20; y < 32; y++) for (int x = 40; x < 50; x++) g.Fogs[0].Explored[y * 64 + x] = 1;
        return g;
    }

    public void StartDrill()
    {
        drilling = true;
        b.Speed = 2;
        string side = G.Players[0].Faction;
        var rules = RuleData.Current;
        Unit One(string type) => Mine(type)[0];
        Vector2 Body(Unit u)
        {
            var look = b.Crowd.Looks[u.Id];
            return b.Rig.Camera.UnprojectPosition(new Vector3(look.X, look.Y + CrowdBase.ShapeOf(u).Height * 0.45f, look.Z));
        }
        void PickUnit(string type)
        {
            LookAt(One(type).Tx, One(type).Ty);
            Click(() => Body(One(type)));
            Say(() =>
            {
                if (!b.Controls.Selected.Contains(One(type).Id)) GD.Print($"    not picked: {type}, but {string.Join(",", b.Controls.Selected.Select(i => G.Get(i)?.Type))}");
            });
        }
        void PickHouse(string type)
        {
            var h = House(type)[0];
            LookAt(h.X + h.Size / 2.0, h.Y + h.Size / 2.0);
            Click(() => On(h.X + h.Size / 2.0, h.Y + h.Size / 2.0));
            Say(() =>
            {
                if (b.Controls.House != h) GD.Print($"    not picked: {type}, but {string.Join(",", b.Controls.Selected.Select(i => G.Get(i)?.Type))}; it is at {On(h.X + h.Size / 2.0, h.Y + h.Size / 2.0)}, looking at {b.Rig.Target} from {b.Rig.Distance}, over {main.GetViewport().GuiGetHoveredControl()}");
            });
        }
        void Hit(string key) => Type(Enum.Parse<Key>(key));
        // The small map takes aimed orders, too: so first look there, then press the key.
        void Aimed(string key, double x, double y)
        {
            LookAt(x, y);
            Hit(key);
            Click(() => On(x, y));
        }
        void At(double x, double y, MouseButton button = MouseButton.Left)
        {
            LookAt(x, y);
            Click(() => On(x, y), button);
        }
        void Step(string name, Action go, Func<bool> check, double wait = 20) => steps.Enqueue((name, go, check, wait));
        var defs = G.Defs(0);
        var foes = G.Units.Where(u => u.Owner == 1).ToList();

        int walls = 0;
        Step("a line of wall is laid by dragging", () =>
        {
            PickUnit("peasant");
            Hit("V");
            LookAt(14, 22);
            Hit(defs.Buildings["wall"].Hotkey);
            Drag(() => On(12.5, 23.5), () => On(17.5, 23.5));
        }, () => (walls = House("wall").Count) >= 6, 90);
        Step("a wall is taken down", () => PickHouse("wall"), () => b.Controls.House?.Def.Wall == true);
        Step("  and is gone", () => Hit("X"), () => House("wall", false).Count < walls);
        Step("tanker builds a platform", () =>
        {
            PickUnit("tanker");
            Aimed(defs.Buildings["oilplatform"].Hotkey, 45.5, 25.5);
        }, () => House("oilplatform").Count == 1, 90);
        int oil = 0;
        Step("tanker fetches oil", () =>
        {
            oil = G.Players[0].OilPumped;
            PickUnit("tanker");
            At(45.5, 25.5, MouseButton.Right);
        }, () => G.Players[0].OilPumped > oil, 90);
        Step("soldiers go on board", () =>
        {
            LookAt(30, 38);
            Drag(() => On(27.5, 36.5), () => On(32, 40));
            Click(() => b.Rig.Camera.UnprojectPosition(new Vector3(b.Crowd.Looks[One("transport").Id].X, 0.2f, b.Crowd.Looks[One("transport").Id].Z)), MouseButton.Right);
        }, () => One("transport").Cargo.Count == 2, 60);
        Step("and are landed across the lake", () =>
        {
            PickUnit("transport");
            Aimed("U", 56.5, 38.5);
        }, () => One("transport").Cargo.Count == 0 && Mine("footman").All(u => u.Tx > 50 && !u.Hidden), 90);
        Step("the scout explores", () =>
        {
            PickUnit("scout");
            Hit("E");
        }, () => One("scout").Order?.Type == OrderType.Explore);
        foreach (var hero in new[] { "champion", "captain" })
        {
            var gift = defs.Units[hero].Ability;
            Step($"{gift.Name}", () =>
            {
                PickUnit(hero);
                if (gift.Range != null) Aimed(gift.Hotkey, foes[0].Tx + 0.5, foes[0].Ty + 0.5);
                else Hit(gift.Hotkey);
            }, () => One(hero).Recharge > 0, 40);
        }
        foreach (var id in defs.Units["caster"].Spells)
        {
            var spell = rules.Spells[id];
            double mana = 0;
            bool asked = false;
            Step($"{spell.Name}", () =>
            {
                One("caster").Mana = mana = defs.Units["caster"].Mana;
                if (spell.Target == "friend") One("champion").Hp *= 0.5;
                PickUnit("caster");
                var to = spell.Target == "friend" || id == "hush" ? One("champion") : foes[^1];
                LookAt(to.Tx, to.Ty);
                Hit(spell.Hotkey);
                Click(() => Body(to));
                Say(() => asked = One("caster").Order?.Spell == id || One("caster").Mana < mana - 5);
            }, () => asked && One("caster").Mana < mana - 5, 60);
        }
        Step("a barrow blows up a tree and a rock", () =>
        {
            PickUnit("barrow");
            Aimed("X", 12.5, 42.5);
        }, () => G.Map.Get(12, 42) == T.Stump && G.Map.Get(13, 42) == T.Dirt, 60);
        Step("lumber is sold", () =>
        {
            PickHouse("townhall");
            oil = G.Players[0].Wood;
            Hit("L");
        }, () => G.Players[0].Wood < oil);
        Step("lumber is bought", () =>
        {
            oil = G.Players[0].Wood;
            Hit("B");
        }, () => G.Players[0].Wood > oil);
        Step("the hall becomes a keep", () =>
        {
            PickHouse("townhall");
            Hit(defs.Buildings["townhall"].Keep.Hotkey);
        }, () => House("townhall")[0].Tier == 2, 160);
        Step("a tower gets its gun", () =>
        {
            PickHouse("tower");
            Hit(defs.Buildings["tower"].Keep.Hotkey);
        }, () => House("tower")[0].Tier == 2, 90);
        Step("a battleship is launched", () =>
        {
            PickHouse("shipyard");
            Hit(defs.Units["battleship"].Hotkey);
        }, () => Mine("battleship").Count == 1, 120);
        Step("a flyer hatches", () =>
        {
            PickHouse("roost");
            Hit(defs.Units["flyer"].Hotkey);
        }, () => Mine("flyer").Count == 1, 90);
        Step("the game is saved with F5 and read again", () => Type(Key.F5), () =>
        {
            var g = Keep.Load("quick");
            return g.Checksum() == G.Checksum() || Math.Abs(g.Tick - G.Tick) < 200;
        });
        GD.Print($"the drill of the {side}s");
    }

    void Drill(double delta)
    {
        if (hand.Count > 0)
        {
            hand.Dequeue()();
            return;
        }
        if (step is { } s)
        {
            bool done = false;
            try
            {
                done = s.Check();
            }
            catch (ArgumentOutOfRangeException)
            {
                until = 0; // whoever was meant is gone
            }
            if (done)
            {
                GD.Print($"  ok    {s.Name}");
                good++;
                step = null;
            }
            else if (G.Time > until)
            {
                GD.Print($"  FAIL  {s.Name}   (picked {string.Join(",", b.Controls.Selected.Select(i => G.Get(i)?.Type))}, aim {b.Controls.Aiming}, order {b.Controls.Mine.FirstOrDefault()?.Order?.Type}, saying: {b.Hud.LastSaid})");
                bad++;
                step = null;
                if (b.Controls.Aiming != Aim.None || b.Controls.BuildMenu) Type(Key.Escape);
            }
            return;
        }
        if (steps.Count == 0)
        {
            GD.Print($"{(bad == 0 ? "ok" : "FAIL")}: {good} orders work, {bad} don't");
            End(bad == 0 ? 0 : 1);
            return;
        }
        step = steps.Dequeue();
        until = G.Time + step.Value.Wait;
        foreach (var u in G.Units) if (u.Owner == 0) u.Hp = u.MaxHp;
        try
        {
            step.Value.Do();
        }
        catch (ArgumentOutOfRangeException)
        {
            hand.Clear();
        }
    }
}
