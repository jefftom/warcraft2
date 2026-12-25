// Somebody who plays with nothing but a controller, on the parade ground of the drill, and then
// walks through the pages:   godot --headless --path godot --fixed-fps 60 -- pads
// Sticks and buttons go through the same events as those of a real one. `out=/tmp/p.png` keeps pictures.
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Godot;
using Kop.Rules;

namespace Kop;

public sealed partial class PadTest(Main main) : Node
{
    int good, bad;
    Battle B => main.Field;
    Game G => B.Game;
    Controls C => B.Controls;

    public override async void _Ready()
    {
        if (!Main.Args.ContainsKey("out")) RenderingServer.RenderLoopEnabled = false;
        try
        {
            Sticks();
            await Battlefield();
            await Pages();
        }
        catch (Exception e)
        {
            GD.PrintErr(e);
            bad++;
        }
        GD.Print($"{(bad == 0 ? "ok" : "FAIL")}: {good} things work with a controller, {bad} don't");
        main.Leave(bad == 0 ? 0 : 1);
    }

    void Check(string what, bool ok, string but = "")
    {
        GD.Print($"  {(ok ? "ok  " : "FAIL")}  {what}{(ok ? "" : "   " + but)}");
        if (ok) good++;
        else bad++;
    }

    // ---- the hands ----------------------------------------------------------------------------------

    async Task Frames(int n = 1)
    {
        for (int i = 0; i < n; i++) await ToSignal(GetTree(), SceneTree.SignalName.ProcessFrame);
    }

    async Task Hold(JoyButton b, bool on = true)
    {
        Input.ParseInputEvent(new InputEventJoypadButton { ButtonIndex = b, Pressed = on });
        await Frames(2);
    }

    async Task Tap(JoyButton b)
    {
        await Hold(b);
        await Hold(b, false);
        await Frames(2);
    }

    void Axis(JoyAxis a, float v) => Input.ParseInputEvent(new InputEventJoypadMotion { Axis = a, AxisValue = v });

    async Task Pull(JoyAxis trigger, bool on)
    {
        Axis(trigger, on ? 1 : 0);
        await Frames(2);
    }

    async Task Push(Vector2 v, int frames, bool right = false)
    {
        Axis(right ? JoyAxis.RightX : JoyAxis.LeftX, v.X);
        Axis(right ? JoyAxis.RightY : JoyAxis.LeftY, v.Y);
        await Frames(frames);
        Axis(right ? JoyAxis.RightX : JoyAxis.LeftX, 0);
        Axis(right ? JoyAxis.RightY : JoyAxis.LeftY, 0);
        await Frames(2);
    }

    /// <summary>Steers the pointer to a spot, the slower the nearer.</summary>
    async Task To(Func<Vector2> spot)
    {
        for (int i = 0; i < 400; i++)
        {
            var way = spot() - Pad.At ?? Vector2.Zero;
            if (way.Length() < 2.5f) break;
            float fast = Math.Min(1, way.Length() / 60), push = (MathF.Sqrt(0.1225f + 2.6f * fast) - 0.35f) / 1.3f;
            var v = way.Normalized() * (0.18f + 0.82f * push);
            Axis(JoyAxis.LeftX, v.X);
            Axis(JoyAxis.LeftY, v.Y);
            await Frames();
        }
        Axis(JoyAxis.LeftX, 0);
        Axis(JoyAxis.LeftY, 0);
        await Frames(3);
    }

    async Task<bool> Until(Func<bool> done, double seconds = 20)
    {
        double end = G.Time + seconds;
        for (int i = 0; i < 6000 && G.Time < end; i++)
        {
            if (done()) return true;
            await Frames();
        }
        return done();
    }

    /// <summary>One of the nine orders: the trigger held, the stick to its place, and A.</summary>
    async Task Order(Func<Act, bool> which, bool letGo = true)
    {
        await Pull(JoyAxis.TriggerLeft, true);
        int slot = B.Hud.Shown.First(which).Slot;
        Axis(JoyAxis.LeftX, slot % 3 - 1);
        Axis(JoyAxis.LeftY, slot / 3 - 1);
        await Frames(4);
        await Tap(JoyButton.A);
        Axis(JoyAxis.LeftX, 0);
        Axis(JoyAxis.LeftY, 0);
        if (letGo) await Pull(JoyAxis.TriggerLeft, false);
        await Frames(2);
    }

    async Task Picture(string name)
    {
        if (!Main.Args.TryGetValue("out", out var file)) return;
        for (int i = 0; i < 6 || (!Ui.Developed && i < 30); i++) await ToSignal(RenderingServer.Singleton, RenderingServer.SignalName.FramePostDraw);
        GetViewport().GetTexture().GetImage().SavePng(file.Replace(".png", $"_{name}.png"));
    }

    // ---- what is looked for ------------------------------------------------------------------------

    List<Unit> Mine(string type) => G.Units.Where(u => u.Owner == 0 && u.Type == type && !u.Dead).ToList();
    Unit One(string type) => Mine(type)[0];
    Building House(string type) => G.Buildings.Find(x => x.Owner == 0 && x.Type == type && !x.Dead);
    Vector2 On(double x, double y) => B.Rig.Camera.UnprojectPosition(new Vector3((float)x, B.Land.Height((float)x, (float)y), (float)y));
    string Picked => string.Join(",", C.Selected.Select(i => G.Get(i)?.Type));

    Vector2 Body(Unit u)
    {
        var look = B.Crowd.Looks[u.Id];
        return B.Rig.Camera.UnprojectPosition(new Vector3(look.X, look.Y + CrowdBase.ShapeOf(u).Height * 0.45f, look.Z));
    }

    async Task Look(double x, double y)
    {
        B.Rig.CentreOn((float)x, (float)y);
        await Frames(3);
    }

    async Task PickUnit(string type)
    {
        await Look(One(type).Tx, One(type).Ty);
        await To(() => Body(One(type)));
        await Tap(JoyButton.A);
    }

    // ---- without any buttons -------------------------------------------------------------------------

    void Sticks()
    {
        Check("sticks rest in the middle, are gentle near it, and go all the way", Pad.Stick(0.1f, 0.1f) == Vector2.Zero && Pad.Stick(0.4f, 0).X is > 0.05f and < 0.2f && Math.Abs(Pad.Stick(0, -1).Y + 1) < 0.001f);
        Check("they point at nine places", Pad.PlaceOf(Vector2.Zero) == 4 && Pad.PlaceOf(new Vector2(-0.7f, -0.7f)) == 0 && Pad.PlaceOf(new Vector2(1, 0)) == 5 && Pad.PlaceOf(new Vector2(0, 1)) == 7);
        Check("the buttons are called what is written on them", Caps.Of("PS5 Controller", "") == Caps.Sony && Caps.Of("", "030000004c050000e60c000000000000") == Caps.Sony && Caps.Of("Nintendo Switch Pro Controller", "") == Caps.Nintendo && Caps.Of("Xbox 360 Controller", "030000005e0400008e02000000000000") == Caps.Xbox);
    }

    // ---- the battlefield -----------------------------------------------------------------------------

    async Task Battlefield()
    {
        B.Speed = 2;
        await Frames(20);
        var defs = G.Defs(0);
        var foes = G.Units.Where(u => u.Owner == 1).ToList();

        await Tap(JoyButton.DpadLeft);
        Check("the first press only wakes it", Pad.At != null && C.Selected.Count == 0, Picked);
        await Picture("nobody");
        await Tap(JoyButton.DpadLeft);
        Check("arrow left: the town hall", C.House?.Type == "townhall", Picked);
        await Tap(JoyButton.B);
        Check("B: nobody is picked any more", C.Selected.Count == 0, Picked);
        await Tap(JoyButton.DpadRight);
        Check("arrow right: somebody with nothing to do", Picked == "peasant", Picked);
        await Tap(JoyButton.DpadUp);
        Check("arrow up: the army", C.Selected.Count > 3 && C.Mine.All(u => u.IsMilitary), Picked);
        B.Hud.Alarm(40, 40);
        await Tap(JoyButton.DpadDown);
        Check("arrow down: where the alarm was", B.Rig.Target.DistanceTo(new Vector3(40, 0, 40)) < 1, $"{B.Rig.Target}");
        await Tap(JoyButton.Back);
        Check("View: back to who is picked", B.Rig.Target.DistanceTo(new Vector3(40, 0, 40)) > 3, $"{B.Rig.Target}");

        // Picking and sending.
        await PickUnit("champion");
        Check("A picks", Picked == "champion", Picked);
        await Picture("picked");
        var hero = One("champion");
        await To(() => On(17.5, 23.5));
        await Tap(JoyButton.X);
        Check("X sends", hero.Order?.Type == OrderType.Move, $"{hero.Order?.Type}");
        await Look(foes[0].Tx, foes[0].Ty);
        await To(() => Body(foes[0]) + new Vector2(0, -34));
        await Tap(JoyButton.X);
        Check("X beside an enemy means the enemy", hero.Order?.Type == OrderType.Attack && hero.Order.Target == foes[0].Id, $"{hero.Order?.Type}");
        await To(() => On(15.5, 38.5));
        await Tap(JoyButton.Y);
        Check("Y marches there and fights", (hero.Order?.Next ?? hero.Order)?.Type == OrderType.AttackMove, $"{hero.Order?.Type}");
        await Pull(JoyAxis.TriggerRight, true);
        await To(() => On(20.5, 38.5));
        await Tap(JoyButton.X);
        await Pull(JoyAxis.TriggerRight, false);
        Check("the right trigger: afterwards", hero.Plans.Count == 1, $"{hero.Plans.Count}");
        await Tap(JoyButton.A);
        await Look(30, 38);

        // A box, a group.
        await To(() => On(27.5, 36));
        await Hold(JoyButton.A);
        await To(() => On(32.3, 40.5));
        Check("A held down draws a box", C.Box != null);
        await Picture("box");
        await Hold(JoyButton.A, false);
        Check("and picks who is in it", Picked == "footman,footman", Picked);
        await Pull(JoyAxis.TriggerRight, true);
        await Hold(JoyButton.DpadUp);
        await Frames(40);
        await Hold(JoyButton.DpadUp, false);
        await Pull(JoyAxis.TriggerRight, false);
        await Tap(JoyButton.B);
        int none = C.Selected.Count;
        await Pull(JoyAxis.TriggerRight, true);
        await Tap(JoyButton.DpadUp);
        await Pull(JoyAxis.TriggerRight, false);
        Check("right trigger and arrow: a group, made and picked", none == 0 && Picked == "footman,footman", $"{none}, then {Picked}");
        await Tap(JoyButton.B);
        await To(() => Body(Mine("footman")[0]));
        await Tap(JoyButton.LeftStick);
        Check("the stick pressed: all of the same kind", Picked == "footman,footman", Picked);
        await Tap(JoyButton.B);
        await To(() => Body(Mine("footman")[0]));
        await Tap(JoyButton.A);
        await Tap(JoyButton.A);
        Check("A twice: the same", Picked == "footman,footman", Picked);

        // The view.
        var from = B.Rig.Target;
        await Push(new Vector2(-1, 0), 20, true);
        Check("the right stick scrolls", B.Rig.Target.X < from.X - 2, $"{from} to {B.Rig.Target}");
        from = B.Rig.Target;
        await Push(new Vector2(-1, 0), 110);
        Check("the pointer pushes the map at the edge", Pad.At?.X < 2 && B.Rig.Target.X < from.X - 1, $"{Pad.At}, {from} to {B.Rig.Target}");
        from = B.Rig.Target;
        await Frames(30);
        Check("but it doesn't scroll by itself there", B.Rig.Target == from);
        float far = B.Rig.GoalDistance;
        await Hold(JoyButton.RightShoulder);
        await Frames(15);
        await Hold(JoyButton.RightShoulder, false);
        float near = B.Rig.GoalDistance;
        await Hold(JoyButton.LeftShoulder);
        await Frames(15);
        await Hold(JoyButton.LeftShoulder, false);
        Check("the shoulder buttons zoom", near < far - 2 && B.Rig.GoalDistance > near + 2, $"{far}, {near}, {B.Rig.GoalDistance}");
        from = B.Rig.Target;
        await Hold(JoyButton.LeftShoulder);
        await Hold(JoyButton.RightShoulder);
        await Push(new Vector2(1, 0), 30, true);
        await Hold(JoyButton.LeftShoulder, false);
        await Hold(JoyButton.RightShoulder, false);
        Check("both of them, and the right stick turns the view", B.Rig.GoalYaw < -0.5f && B.Rig.Target.DistanceTo(from) < 1, $"{B.Rig.GoalYaw}");
        B.Rig.GoalYaw = 0;
        B.Rig.GoalDistance = 25;
        await Frames(60);

        // The orders in the panel.
        await Tap(JoyButton.DpadLeft);
        await Order(a => a.Picture == "peasant");
        Check("left trigger: the hall trains a worker", C.House?.Queue.Count == 1, $"{C.House?.Queue.Count}, saying {B.Hud.LastSaid}");
        await Pull(JoyAxis.TriggerLeft, true);
        await Picture("orders");
        await Pull(JoyAxis.TriggerLeft, false);
        await PickUnit("peasant");
        await Order(a => a.Name == "Build");
        Check("a worker opens the page of buildings", C.BuildMenu);
        await Pull(JoyAxis.TriggerLeft, true);
        await Tap(JoyButton.B);
        await Pull(JoyAxis.TriggerLeft, false);
        Check("B leads back from it", !C.BuildMenu && Picked == "peasant", Picked);
        int farms = G.Buildings.Count(b => b.Owner == 0 && b.Type == "farm");
        await Order(a => a.Name == "Build");
        await Order(a => a.Picture == "farm", false);
        Check("a farm waits for its place", C.Aiming == Aim.Build && C.BuildType == "farm", $"{C.Aiming} {C.BuildType}");
        await To(() => On(7, 24));
        await Picture("place");
        await Tap(JoyButton.A);
        await Pull(JoyAxis.TriggerLeft, false);
        Check("and gets it, with the trigger still held", await Until(() => G.Buildings.Count(b => b.Owner == 0 && b.Type == "farm") > farms), $"saying {B.Hud.LastSaid}");
        await Tap(JoyButton.DpadRight);
        await Look(14, 22);
        await Order(a => a.Name == "Build more");
        await Order(a => a.Picture == "wall");
        await To(() => On(12.5, 23.5));
        await Hold(JoyButton.A);
        await To(() => On(17.5, 23.5));
        await Hold(JoyButton.A, false);
        Check("A held down lays a line of wall", await Until(() => G.Buildings.Count(b => b.Owner == 0 && b.Type == "wall") >= 5, 90), $"{G.Buildings.Count(b => b.Type == "wall")}");
        await PickUnit("caster");
        await Pull(JoyAxis.TriggerLeft, true);
        await Tap(JoyButton.DpadUp);
        await Tap(JoyButton.DpadLeft);
        await Tap(JoyButton.A);
        await Pull(JoyAxis.TriggerLeft, false);
        Check("the arrows point at orders, too", C.Aiming == Aim.Move, $"{C.Aiming}");
        await Tap(JoyButton.B);
        Check("B leaves an aimed order", C.Aiming == Aim.None && Picked == "caster", $"{C.Aiming} {Picked}");

        // The small map.
        var small = (SmallMap)B.Hud.FindChild("SmallMap", true, false);
        await To(() => small.GetGlobalRect().Position + small.PointOf(50, 50));
        await Tap(JoyButton.A);
        Check("A on the small map looks there", B.Rig.Target.DistanceTo(new Vector3(50, 0, 50)) < 3, $"{B.Rig.Target}");
        await Tap(JoyButton.X);
        Check("X on it sends them there", One("caster").Order is { Type: OrderType.Move } o && Math.Abs(o.X - 50) < 4, $"{One("caster").Order?.Type}");

        // The mouse takes over in the middle of something.
        await Look(30, 38);
        await To(() => On(27.5, 36));
        await Hold(JoyButton.A);
        await To(() => On(32.3, 40.5));
        Input.ParseInputEvent(new InputEventMouseMotion { Position = new Vector2(300, 300), GlobalPosition = new Vector2(300, 300), Relative = new Vector2(5, 0) });
        await Frames(2);
        await Hold(JoyButton.A, false);
        Check("the mouse puts it to sleep, and the box is forgotten", Pad.At == null && C.Box == null && Picked == "caster", Picked);
        await Tap(JoyButton.A);
        Check("and the next press wakes it again", Pad.At != null && Picked == "caster", Picked);
    }

    // ---- playing with others -------------------------------------------------------------------------------

    /// <summary>For what comes over the network, which knows nothing of the frames' time.</summary>
    async Task<bool> Wait(Func<bool> done, double seconds = 8)
    {
        ulong end = Time.GetTicksMsec() + (ulong)(seconds * 1000);
        while (!done() && Time.GetTicksMsec() < end) await Frames();
        return done();
    }

    Control Button(string text) => main.Front.FindChildren("*", "Button", true, false).Cast<Button>().FirstOrDefault(b => b.Text == text && b.IsVisibleInTree());

    async Task PressOn(Control c)
    {
        await To(() => c.GetGlobalRect().GetCenter());
        await Tap(JoyButton.A);
        await Frames(6);
    }

    async Task Others()
    {
        for (int i = 0; i < 12 && Over != "Play with others"; i++) await Tap(JoyButton.DpadDown);
        await Tap(JoyButton.A);
        await Frames(6);
        Check("playing with others, at its main button", Over == "Host online", Over);
        string name = Settings.PlayerName;
        for (int i = 0; i < 4 && Over != "LineEdit"; i++) await Tap(JoyButton.DpadUp);
        await Tap(JoyButton.A);
        await Frames(6);
        Check("A on a field opens the letters", main.Typing != null && Over.ToLowerInvariant() == "g", Over);
        for (int i = 0; i < 24; i++) await Tap(JoyButton.X);
        await PressOn(Button("H") ?? Button("h"));
        await PressOn(Button("i"));
        await PressOn(Button("x"));
        await Tap(JoyButton.X);
        await Picture("letters");
        await Tap(JoyButton.B);
        Check("B forgets what was typed", main.Typing == null && Settings.PlayerName == name, Settings.PlayerName);
        await Frames(6);
        for (int i = 0; i < 4 && Over != "LineEdit"; i++) await Tap(JoyButton.DpadUp);
        await Tap(JoyButton.A);
        await Frames(6);
        for (int i = 0; i < 24; i++) await Tap(JoyButton.X);
        await PressOn(Button("H") ?? Button("h"));
        await PressOn(Button("i"));
        await Tap(JoyButton.Start);
        Check("a name is written, and Menu is done with it", main.Typing == null && Settings.PlayerName.ToLowerInvariant() == "hi", Settings.PlayerName);
        await Frames(6);
        await PressOn(Button("Host on this network"));
        Check("a room opens", await Wait(() => main.Code != null));
        await Frames(6);
        Check("at the button that starts the game", Over == "Start the game", Over);
        await PressOn(Button("Open for a friend"));
        Check("A takes the next choice: the computer", await Wait(() => Button("Computer") != null));
        await PressOn((Control)main.Front.FindChild("Say", true, false));
        await PressOn(Button("O") ?? Button("o"));
        await PressOn(Button("k"));
        await Tap(JoyButton.Start);
        Check("a word to the others", await Wait(() => main.Front.FindChildren("*", "Label", true, false).Cast<Label>().Any(l => l.Text.EndsWith(": Ok"))));
        await Picture("room");
        await PressOn(Button("Start the game"));
        Check("the game begins", await Wait(() => B?.Net != null && main.Front == null));
        await Wait(() => G.Tick > 60);
        Check("its clock runs", G.Tick > 60, $"{G.Tick}");
        await Tap(JoyButton.Start);
        await Frames(6);
        int then = G.Tick;
        Check("and doesn't stop for the menu", B.Hud.Front != null && await Wait(() => G.Tick > then + 30), $"{then}, {G.Tick}");
        await Picture("together");
        await PressOn(Button("Write to the others"));
        Check("letters over the battle", main.Typing != null);
        await PressOn(Button("Y") ?? Button("y"));
        await PressOn(Button("o"));
        await Picture("write");
        await Tap(JoyButton.Start);
        Check("and it is said", await Wait(() => B.Hud.Heard(": Yo")), B.Hud.LastSaid);
        await Tap(JoyButton.Start);
        await Frames(6);
        await PressOn(Button("Leave the game"));
        Check("back from the game", main.Together == null && Over == "Host online", Over);
        await Tap(JoyButton.B);
        await Frames(6);
        Settings.PlayerName = name;
        Settings.Save();
        for (int i = 0; i < 12 && Over is not ("Campaign" or "Go on where you left off"); i++) await Tap(JoyButton.DpadUp);
    }

    // ---- the pages ---------------------------------------------------------------------------------------

    string Over => GetViewport().GuiGetHoveredControl() switch { Button b => b.Text, HSlider => "a slider", null => "nothing", var c => c.GetType().Name };

    async Task Pages()
    {
        await Tap(JoyButton.Start);
        await Frames(6);
        Check("Menu opens the menu, at its first button", B.Hud.Front != null && Over == "Go on", Over);
        await Picture("menu");
        await Tap(JoyButton.B);
        Check("B closes it", B.Hud.Front == null && !B.Frozen);
        await Tap(JoyButton.Start);
        await Frames(6);
        await Tap(JoyButton.DpadDown);
        await Tap(JoyButton.A);
        await Frames(6);
        Check("arrow down and A: saving", Over.StartsWith("1."), Over);
        await Tap(JoyButton.B);
        await Frames(6);
        Check("B: back in the menu", Over == "Go on", Over);
        for (int i = 0; i < 12 && Over != "a slider"; i++) await Tap(JoyButton.DpadDown);
        float music = Settings.Music;
        await Tap(JoyButton.DpadRight);
        float louder = Settings.Music;
        await Tap(JoyButton.DpadLeft);
        Check("arrows move a slider", Over == "a slider" && louder > music && Math.Abs(Settings.Music - music) < 0.001f, $"{Over}: {music}, {louder}, {Settings.Music}");
        for (int i = 0; i < 12 && Over != Settings.Names[Settings.Quality]; i++) await Tap(JoyButton.DpadUp);
        int q = Settings.Quality;
        await Tap(JoyButton.DpadLeft);
        int other = Settings.Quality;
        await Tap(JoyButton.A);
        Check("and choose from a list", other != q && Settings.Quality == q, $"{q}, {other}, {Settings.Quality}");
        for (int i = 0; i < 12 && Over != "Save and leave"; i++) await Tap(JoyButton.DpadDown);
        await Tap(JoyButton.A);
        await Frames(10);
        Check("Save and leave: the title page", main.Front != null && B.Demo && Over is "Campaign" or "Go on where you left off", Over);
        await Picture("title");
        for (int i = 0; i < 12 && Over != "New battle"; i++) await Tap(JoyButton.DpadDown);
        await Tap(JoyButton.A);
        await Frames(6);
        Check("a new battle, ready to begin", Over == "Begin", Over);
        await Tap(JoyButton.DpadUp);
        Check("arrow up: the row above", Over == "One for each side", Over);
        await Tap(JoyButton.DpadLeft);
        string left = Over;
        await Tap(JoyButton.DpadUp);
        Check("and on through the rows", left == "None" && Over == "Little", $"{left}, {Over}");
        await Picture("battle");
        // The computers among themselves.
        for (int i = 0; i < 12 && Over != "Back"; i++) await Tap(JoyButton.DpadUp);
        await Tap(JoyButton.DpadDown);
        for (int i = 0; i < 6 && Over != "Just watching"; i++) await Tap(JoyButton.DpadRight);
        await Tap(JoyButton.A);
        for (int i = 0; i < 12 && Over != "Begin"; i++) await Tap(JoyButton.DpadDown);
        await Tap(JoyButton.A);
        await Frames(20);
        Check("a battle to look on", main.Front == null && B.Watching, Over);
        await Tap(JoyButton.X);
        bool stood = B.Frozen;
        await Tap(JoyButton.X);
        Check("X stops it, and lets it go on", stood && !B.Frozen);
        await Tap(JoyButton.DpadRight);
        await Tap(JoyButton.DpadRight);
        await Tap(JoyButton.DpadLeft);
        Check("arrows: faster, slower", B.Speed == 2, $"{B.Speed}");
        await Picture("watch");
        await Tap(JoyButton.Start);
        await Frames(6);
        for (int i = 0; i < 12 && Over != "Leave"; i++) await Tap(JoyButton.DpadDown);
        await Tap(JoyButton.A);
        await Frames(10);
        for (int i = 0; i < 12 && Over != "New battle"; i++) await Tap(JoyButton.DpadDown);
        await Tap(JoyButton.A);
        await Frames(6);
        await Tap(JoyButton.B);
        await Frames(6);
        Check("B: the title page again", Over is "Campaign" or "Go on where you left off", Over);
        await Others();
        Input.ParseInputEvent(new InputEventKey { Keycode = Key.Escape, Pressed = true });
        await Frames(3);
        Check("on the title page, Escape does nothing", main.Front != null);
        for (int i = 0; i < 12 && Over != "Campaign"; i++) await Tap(JoyButton.DpadDown);
        await Tap(JoyButton.A);
        await Frames(6);
        Check("the campaign, at the next mission", Over.StartsWith("1."), Over);
        await Tap(JoyButton.A);
        await Frames(6);
        Check("its first mission", Over == "Begin", Over);
        await Tap(JoyButton.A);
        await Frames(30);
        Check("which begins", main.Front == null && !B.Demo && Pad.At != null);
        bool talk = false;
        for (int i = 0; i < 300 && !talk; i++)
        {
            talk = B.Hud.Speaking;
            await Frames();
        }
        await Picture("mission");
        string line = B.Hud.Line;
        await Tap(JoyButton.Back);
        Check("View: the next line", talk && (!B.Hud.Speaking || B.Hud.Line != line), line);
    }
}
