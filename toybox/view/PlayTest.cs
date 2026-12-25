// Somebody who plays the battle with nothing but a mouse and a keyboard, to prove that it can
// be played:   godot --headless --path godot -- playtest seed=11 level=easy
// Every click goes through the same events as a real one, at a spot on the screen.
using System;
using System.Collections.Generic;
using System.Linq;
using Godot;
using Kop.Rules;

namespace Kop;

public sealed partial class PlayTest : Node
{
    readonly Main main;
    readonly Battle b;
    Game G => b.Game;
    readonly Queue<Action> hand = new(); // one movement of the hand at each frame
    readonly HashSet<string> done = [];
    double next, alarm = -100;
    bool attacked;
    int clicks, keys, thoughts;
    ulong began;

    public PlayTest(Main main, Battle battle)
    {
        this.main = main;
        b = battle;
        began = Time.GetTicksMsec();
        b.Speed = 3;
        if (!Main.Args.ContainsKey("draw")) RenderingServer.RenderLoopEnabled = false;
        Input.UseAccumulatedInput = false;
        GD.Print($"window {DisplayServer.WindowGetSize()}, view {main.GetViewport().GetVisibleRect()}");
    }

    void Check(string what)
    {
        if (done.Add(what)) GD.Print($"  {(int)G.Time / 60}:{(int)G.Time % 60:00}  {what}");
    }

    // ---- the hand ------------------------------------------------------------------------------

    Vector2 On(double tx, double ty) => b.Rig.Camera.UnprojectPosition(new Vector3((float)tx, b.Land.Height((float)tx, (float)ty), (float)ty));

    /// <summary>Spots are measured in the picture, whose size differs from the window's unless that is 1600x900.</summary>
    void Send(InputEvent e) => Input.ParseInputEvent(e is InputEventMouse ? e.XformedBy(main.GetViewport().GetFinalTransform()) : e);

    void Move(Func<Vector2> at) => hand.Enqueue(() => Send(new InputEventMouseMotion { Position = at(), GlobalPosition = at() }));

    void Press(Func<Vector2> at, MouseButton button, bool down, bool shift = false, bool ctrl = false) => hand.Enqueue(() =>
    {
        var p = at();
        Send(new InputEventMouseButton { Position = p, GlobalPosition = p, ButtonIndex = button, Pressed = down, ShiftPressed = shift, CtrlPressed = ctrl, ButtonMask = down ? (button == MouseButton.Left ? MouseButtonMask.Left : MouseButtonMask.Right) : 0 });
        if (down) clicks++;
    });

    void Click(Func<Vector2> at, MouseButton button = MouseButton.Left, bool shift = false, bool ctrl = false)
    {
        Move(at);
        Press(at, button, true, shift, ctrl);
        Press(at, button, false, shift, ctrl);
    }

    void Drag(Func<Vector2> from, Func<Vector2> to)
    {
        Move(from);
        Press(from, MouseButton.Left, true);
        Move(() => from().Lerp(to(), 0.5f));
        Move(to);
        Press(to, MouseButton.Left, false);
    }

    void Type(Key k, bool ctrl = false)
    {
        hand.Enqueue(() =>
        {
            Send(new InputEventKey { Keycode = k, PhysicalKeycode = k, Pressed = true, CtrlPressed = ctrl });
            keys++;
        });
        hand.Enqueue(() => Send(new InputEventKey { Keycode = k, PhysicalKeycode = k, Pressed = false }));
    }

    /// <summary>Looks at a spot by clicking the small map.</summary>
    void LookAt(double tx, double ty)
    {
        var map = (SmallMap)b.Hud.FindChild("SmallMap", true, false);
        Click(() => map.GetGlobalRect().Position + map.PointOf((float)tx, (float)ty));
        hand.Enqueue(() => { });
        hand.Enqueue(() => { });
    }

    void Say(Action a) => hand.Enqueue(a);

    // ---- the head ---------------------------------------------------------------------------------

    List<Unit> Mine(string type) => G.Units.Where(u => u.Owner == 0 && u.Type == type && !u.Dead).ToList();
    List<Building> House(string type, bool ready = true) => G.Buildings.Where(x => x.Owner == 0 && x.Type == type && (!ready || !x.Constructing)).ToList();

    public override void _Process(double delta)
    {
        if (b.Frozen)
        {
            GD.PrintErr("FAIL: the menu came up by itself");
            End(1);
            return;
        }
        if (Time.GetTicksMsec() - began > 280000)
        {
            GD.PrintErr($"FAIL: no end in sight after {G.Time / 60:0} minutes of play");
            End(1);
            return;
        }
        if (drilling)
        {
            Drill(delta);
            return;
        }
        if (G.Winner != null)
        {
            Check(G.Winner == 0 ? "WON" : "LOST");
            GD.Print($"{(G.Winner == 0 ? "ok" : "FAIL")}: {G.Time / 60:0.0} minutes, {clicks} clicks, {keys} keys, {G.Players[0].Kills} beaten, {G.Players[0].UnitsLost} lost, {G.Players[0].Razed} razed");
            string[] need = ["workers boxed and sent to the mine", "lumber is being cut", "farm begun", "barracks begun", "lumbermill begun", "tower begun", "footman trained", "archer trained", "group 1 made", "attack ordered on the small map"];
            var missing = need.Where(n => !done.Contains(n)).ToList();
            if (missing.Count > 0) GD.PrintErr("FAIL, never happened: " + string.Join(", ", missing));
            End(G.Winner == 0 && missing.Count == 0 ? 0 : 1);
            return;
        }
        if (hand.Count > 0)
        {
            hand.Dequeue()();
            return;
        }
        next -= delta * b.Speed;
        if (next > 0) return;
        next = 0.5;
        thoughts++;
        if (Main.Args.ContainsKey("tell") && thoughts % 20 == 0) GD.Print($"{Engine.GetFramesDrawn()} frames, {(Time.GetTicksMsec() - began) / 1000} s, at {G.Time:0} s: gold {G.Players[0].Gold} wood {G.Players[0].Wood} food {G.Players[0].Food}/{G.Players[0].FoodCap}, workers {string.Join(" ", Mine("peasant").Select(u => u.Order?.Type.ToString() ?? "idle"))}, picked {b.Controls.Selected.Count} aim {b.Controls.Aiming} army {G.Units.Count(u => u.Owner == 0 && u.IsMilitary)}");
        Think();
    }

    void End(int code)
    {
        SetProcess(false);
        main.Leave(code);
    }

    void Think()
    {
        var hall = House("townhall").FirstOrDefault();
        if (hall == null) return;
        var me = G.Players[0];
        var workers = Mine("peasant");
        if (!done.Contains("workers boxed and sent to the mine"))
        {
            float x0 = workers.Min(u => u.Tx) - 0.3f, x1 = workers.Max(u => u.Tx) + 1.3f, y0 = workers.Min(u => u.Ty) - 0.3f, y1 = workers.Max(u => u.Ty) + 1.2f;
            LookAt(hall.X + 2, hall.Y + 2);
            Drag(() => On(x0, y0) - new Vector2(0, 30), () => On(x1, y1) + new Vector2(0, 5));
            var mine = G.NearestMine(hall.X, hall.Y, 40);
            Say(() =>
            {
                if (!done.Contains("told")) GD.Print($"boxed {b.Controls.Selected.Count}, from {On(x0, y0)} to {On(x1, y1)}, looking at {b.Rig.Target}, over {main.GetViewport().GuiGetHoveredControl()}");
                done.Add("told");
                if (b.Controls.Selected.Count >= 3) Check("workers boxed and sent to the mine");
            });
            Click(() => On(mine.X + 1.5, mine.Y + 1.5), MouseButton.Right);
            return;
        }
        if (workers.Any(u => u.Order?.Type == OrderType.Harvest && u.Order.Res == Res.Wood)) Check("lumber is being cut");
        if (Mine("footman").Count > 0) Check("footman trained");
        if (Mine("archer").Count > 0) Check("archer trained");

        // Money in the bank wins nothing.
        var quiet = me.Gold > 400 ? House("barracks").Find(x => x.Queue.Count < 2) : null;
        if (quiet != null && thoughts % 2 == 0)
        {
            string type = Mine("archer").Count * 2 < Mine("footman").Count && House("lumbermill").Count > 0 ? "archer" : "footman";
            if (G.RefuseTrain(quiet, type) == null)
            {
                Train(quiet, type);
                Type(Enum.Parse<Key>(G.Defs(0).Units[type].Hotkey));
                return;
            }
        }
        // New hands: to the trees if few are there, else to the mine.
        var free = workers.Find(u => u.IsIdle);
        int cutters = workers.Count(u => u.Order?.Type == OrderType.Harvest && u.Order.Res == Res.Wood);
        if (free == null && cutters == 0 && workers.Count > 3) free = workers.Find(u => !u.Hidden && u.Carry == Res.None);
        if (free != null)
        {
            LookAt(free.Tx, free.Ty);
            Click(() => On(free.X / 32, free.Y / 32) - new Vector2(0, 14));
            var mine = G.NearestMine(hall.X, hall.Y, 40);
            if (cutters < workers.Count / 3 && G.FindTreeNear(hall.X + 1.5, hall.Y + 1.5, free, out var tree))
            {
                LookAt(tree.X, tree.Y);
                Click(() => On(tree.X + 0.5, tree.Y + 0.5), MouseButton.Right);
            }
            else if (mine != null)
            {
                LookAt(mine.X + 1, mine.Y + 1);
                Click(() => On(mine.X + 1.5, mine.Y + 1.5), MouseButton.Right);
            }
            return;
        }
        // What to build next.
        string want = null;
        bool building = workers.Count(u => u.Order?.Type is OrderType.Build or OrderType.Construct) >= 2;
        if (!building)
        {
            int left = me.FoodCap - me.Food;
            if (left <= 2 && me.FoodCap < 90) want = "farm";
            else if (House("barracks", false).Count == 0 && workers.Count >= 5) want = "barracks";
            else if (House("lumbermill", false).Count == 0 && House("barracks").Count > 0) want = "lumbermill";
            else if (House("barracks", false).Count == 1 && me.Gold > 250) want = "barracks";
            else if (left <= 7 && me.FoodCap < 90) want = "farm";
            else if (House("tower", false).Count == 0 && House("lumbermill").Count > 0) want = "tower";
            else if (House("blacksmith", false).Count == 0 && House("lumbermill").Count > 0 && Mine("footman").Count > 4) want = "blacksmith";
            else if (House("barracks", false).Count == 2 && me.Gold > 500) want = "barracks";
        }
        if (want != null && G.RefuseBuildType(0, want) == null && Site(hall, want) is Pt spot)
        {
            var w = workers.Where(u => !u.Hidden && u.Order?.Type is not (OrderType.Build or OrderType.Construct)).MinBy(u => Math.Abs(u.Tx - spot.X) + Math.Abs(u.Ty - spot.Y) + (u.Order?.Phase == Phase.Chopping ? 0 : 40));
            if (w != null)
            {
                LookAt(w.Tx, w.Ty);
                Click(() => On(w.X / 32, w.Y / 32) - new Vector2(0, 14));
                Type(Key.B);
                Type(Enum.Parse<Key>(G.Defs(0).Buildings[want].Hotkey));
                int s = G.Defs(0).Buildings[want].Size;
                LookAt(spot.X, spot.Y);
                Click(() => On(spot.X + s / 2.0, spot.Y + s / 2.0));
                Say(() =>
                {
                    if (w.Order?.Type is OrderType.Build or OrderType.Construct) Check($"{want} begun");
                    else if (Main.Args.ContainsKey("tell")) GD.Print($"  no {want}: picked {string.Join(",", b.Controls.Selected)} wanted {w.Id}, aiming {b.Controls.Aiming} {b.Controls.BuildType}, menu {b.Controls.BuildMenu}");
                    if (b.Controls.Aiming != Aim.None || b.Controls.BuildMenu) Type(Key.Escape);
                });
                return;
            }
        }
        // Somebody at the gates: everybody there.
        var guard = G.Units.Where(u => u.Owner == 0 && u.IsMilitary).ToList();
        var thief = G.Units.Find(u => u.Owner == 1 && b.Sees(u) && G.Buildings.Any(x => x.Owner == 0 && Util.Dist(u.Tx, u.Ty, x.Rect) < 9));
        if (thief != null && guard.Count(u => u.IsIdle) > 2 && G.Time > alarm + 6)
        {
            alarm = G.Time;
            Say(() => b.Controls.Pick(guard.Where(u => !u.Dead).Select(u => u.Id), false));
            // On the small map, so that it means the place and not this one orc.
            Type(Key.A);
            var chart = (SmallMap)b.Hud.FindChild("SmallMap", true, false);
            Click(() => chart.GetGlobalRect().Position + chart.PointOf(thief.Tx, thief.Ty));
            return;
        }
        var smith = House("blacksmith").FirstOrDefault();
        if (smith != null && smith.Queue.Count == 0)
        {
            string what = me.Upgrades["weapons"] <= me.Upgrades["armor"] ? "weapons" : "armor";
            if (G.RefuseResearch(smith, what) == null)
            {
                LookAt(smith.X + 1.5, smith.Y + 1.5);
                Click(() => On(smith.X + 1.5, smith.Y + 1.8));
                Type(Enum.Parse<Key>(G.Defs(0).Research[what].Hotkey));
                Say(() =>
                {
                    if (smith.Queue.Count > 0) Check("research begun");
                });
                return;
            }
        }
        // Who to train.
        var idle = House("barracks").Find(x => x.Queue.Count < 2);
        if (workers.Count < 14 && hall.Queue.Count == 0 && G.RefuseTrain(hall, "peasant") == null) Train(hall, "peasant");
        else if (idle != null)
        {
            string type = Mine("archer").Count * 2 < Mine("footman").Count && House("lumbermill").Count > 0 ? "archer" : "footman";
            if (G.RefuseTrain(idle, type) == null) Train(idle, type);
        }
        // And off to war, all of them, again and again.
        var army = G.Units.Where(u => u.Owner == 0 && u.IsMilitary).ToList();
        if (army.Count >= (attacked ? 14 : 24) && army.Count(u => u.IsIdle) > army.Count / 2) March(army);
    }

    void Train(Building at, string type)
    {
        LookAt(at.X + at.Size / 2.0, at.Y + at.Size / 2.0);
        Click(() => On(at.X + at.Size / 2.0, at.Y + at.Size * 0.6));
        Type(Enum.Parse<Key>(G.Defs(0).Units[type].Hotkey));
    }

    void March(List<Unit> army)
    {
        var first = army.Find(u => u.Type == "footman") ?? army[0];
        LookAt(first.Tx, first.Ty);
        Click(() => On(first.X / 32, first.Y / 32) - new Vector2(0, 14), ctrl: true);
        var bow = army.Find(u => u.Type == "archer");
        if (bow != null)
        {
            LookAt(bow.Tx, bow.Ty);
            Drag(() => On(bow.X / 32 - 5, bow.Y / 32 - 4), () => On(bow.X / 32 + 5, bow.Y / 32 + 4));
        }
        Type(Key.Key1, true);
        // The rest by box, wherever they stand; the group is made of whoever is picked.
        Say(() => b.Controls.Pick(army.Where(u => !u.Dead).Select(u => u.Id), false));
        Type(Key.Key1, true);
        Say(() => Check("group 1 made"));
        Type(Key.Key1);
        Type(Key.A);
        var foe = G.Buildings.Where(x => x.Owner == 1).OrderBy(x => Math.Abs(x.X - first.Tx) + Math.Abs(x.Y - first.Ty)).FirstOrDefault();
        var goal = foe != null && b.Knows(foe) ? new Vector2(foe.X + 1, foe.Y + 1) : new Vector2(G.Starts[1].X, G.Starts[1].Y);
        var map = (SmallMap)b.Hud.FindChild("SmallMap", true, false);
        Click(() => map.GetGlobalRect().Position + map.PointOf(goal.X, goal.Y));
        Say(() =>
        {
            if (!army.Any(u => u.Order?.Type == OrderType.AttackMove || u.Order?.Type == OrderType.Attack)) return;
            attacked = true;
            Check("attack ordered on the small map");
        });
    }

    Pt? Site(Building hall, string type)
    {
        int s = G.Defs(0).Buildings[type].Size;
        var mine = G.NearestMine(hall.X, hall.Y, 40);
        foreach (bool airy in new[] { true, false })
        for (int r = 4; r < 20; r++)
            for (int y = hall.Y - r; y <= hall.Y + r; y++)
                for (int x = hall.X - r; x <= hall.X + r; x++)
                {
                    if (Math.Max(Math.Abs(x - hall.X), Math.Abs(y - hall.Y)) != r || !G.CanPlace(type, 0, x, y).Ok) continue;
                    bool open = true;
                    for (int j = y - 1; j <= y + s; j++) for (int i = x - 1; i <= x + s; i++) open &= !airy || G.IsPassable(i, j);
                    if (open && (mine == null || Util.Dist(new Rect(x, y, s, s), mine.Rect) > 3)) return new Pt(x, y);
                }
        return null;
    }
}
