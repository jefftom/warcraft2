// A game controller instead of a mouse, after src/pad.js. The left stick moves a pointer that
// does what the mouse does, on the battlefield and on every page; the buttons have the orders
// that are needed most, and holding the left trigger opens the orders in the panel, where the
// stick points at one of the nine places.
//
// The pointer sends the events that a mouse would send, under a device number of its own. So the
// panels, the pages and the battlefield need to know very little of it.
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using Godot;
using Kop.Rules;

namespace Kop;

/// <summary>What is written on the buttons. The names are the places on an Xbox controller.</summary>
public sealed record Caps(string A, string B, string X, string Y, string LB, string RB, string LT, string RT, string View, string Start)
{
    public static readonly Caps Xbox = new("A", "B", "X", "Y", "LB", "RB", "LT", "RT", "View", "Menu");
    public static readonly Caps Sony = new("Cross", "Circle", "Square", "Triangle", "L1", "R1", "L2", "R2", "Create", "Options");
    public static readonly Caps Nintendo = new("B", "A", "Y", "X", "L", "R", "ZL", "ZR", "-", "+");

    public static Caps Of(string name, string guid)
    {
        // The maker's number stands in the middle of the long one, its last two digits first.
        string maker = guid.Length >= 12 ? guid.Substring(8, 4).ToLowerInvariant() : "";
        if (maker == "4c05" || Regex.IsMatch(name, "sony|playstation|dualshock|dualsense|ps[345]", RegexOptions.IgnoreCase)) return Sony;
        if (maker == "7e05" || Regex.IsMatch(name, "nintendo|switch|joy-con", RegexOptions.IgnoreCase)) return Nintendo;
        return Xbox;
    }
}

public sealed partial class Pad : CanvasLayer
{
    enum Knob { A, B, X, Y, LB, RB, View, Start, LS, Up, Right, Down, Left, LT, RT }

    // In the same order. The triggers are no buttons: they can be pulled a little.
    static readonly JoyButton[] BUTTONS = [JoyButton.A, JoyButton.B, JoyButton.X, JoyButton.Y, JoyButton.LeftShoulder, JoyButton.RightShoulder, JoyButton.Back, JoyButton.Start, JoyButton.LeftStick, JoyButton.DpadUp, JoyButton.DpadRight, JoyButton.DpadDown, JoyButton.DpadLeft];
    static readonly Dictionary<Knob, Vector2I> ARROWS = new() { [Knob.Up] = new(0, -1), [Knob.Right] = new(1, 0), [Knob.Down] = new(0, 1), [Knob.Left] = new(-1, 0) };

    const int MINE = 4711; // the device number of the pointer's own events
    const float DEAD = 0.18f; // how far a stick at rest may be off
    const float SPEED = 1100; // pixels a second with the stick pushed all the way
    const float SCROLL = 1100;
    const float ZOOM = 1.1f;
    const float TURN = 1.6f; // radians a second
    const float KEEP = 0.5f; // seconds until a held arrow stores a group instead of picking it

    /// <summary>Where the pointer is while somebody plays with a controller. Otherwise null.</summary>
    public static Vector2? At { get; private set; }
    public static Caps Keys { get; private set; } = Caps.Xbox;

    readonly Main main;
    readonly HashSet<Knob> hit = [];
    HashSet<Knob> held = [];
    int device = -1;
    Vector2 at;
    Vector2? rest;
    Node front;
    int settle; // frames until a new page has found its shape
    bool jumped; // to a button, whose frame is enough: the ring would cover what is written there
    int place = -1; // on the command card, while the left trigger is held
    bool shut; // the trigger is still held, but the stick is the pointer again
    bool down; // the button of the mouse, so to speak
    bool shift;
    (Knob Arrow, float Time)? group;

    Overlay overlay;
    PanelContainer hints;
    HBoxContainer row;
    string hinted;

    public Pad(Main main)
    {
        this.main = main;
        Name = "Pad";
        Layer = 100;
        ProcessMode = ProcessModeEnum.Always;
    }

    public override void _Ready()
    {
        AddChild(overlay = new Overlay { Visible = false });
        // Between who is picked and the orders, at the lower edge of the battlefield.
        hints = new PanelContainer { Theme = Ui.Theme, Visible = false, MouseFilter = Control.MouseFilterEnum.Ignore, GrowHorizontal = Control.GrowDirection.Begin, GrowVertical = Control.GrowDirection.Begin };
        hints.AddThemeStyleboxOverride("panel", Ui.Box("#1d150e", "#1d150e", 0, 4, 6, 0.8f));
        hints.SetAnchorsPreset(Control.LayoutPreset.BottomRight);
        AddChild(hints);
        hints.AddChild(row = new HBoxContainer { MouseFilter = Control.MouseFilterEnum.Ignore });
        row.AddThemeConstantOverride("separation", 6);
        Input.JoyConnectionChanged += Plugged;
    }

    public override void _ExitTree()
    {
        Input.JoyConnectionChanged -= Plugged;
        At = null;
    }

    void Plugged(long which, bool there)
    {
        if (there || which != device) return;
        if (At != null) Sleep();
        device = -1;
    }

    // ---- what the hands do -----------------------------------------------------------------------

    /// <summary>A stick without its dead middle, and gentle near it.</summary>
    public static Vector2 Stick(float x, float y)
    {
        float far = MathF.Sqrt(x * x + y * y);
        if (far < DEAD) return Vector2.Zero;
        float push = Math.Min(1, (far - DEAD) / (1 - DEAD));
        return new Vector2(x, y) * (push * (0.35f + 0.65f * push) / far);
    }

    /// <summary>The place, 0 to 8, on the command card that a stick points at.</summary>
    public static int PlaceOf(Vector2 v)
    {
        static int Part(float k) => k > 0.4f ? 2 : k < -0.4f ? 0 : 1;
        return Part(v.Y) * 3 + Part(v.X);
    }

    /// <summary>On wheels, pedals and the like, nobody knows which button is which.</summary>
    static bool Known(int which) => !Input.GetConnectedJoypads().Contains(which) || Input.IsJoyKnown(which);

    public override void _Input(InputEvent e)
    {
        switch (e)
        {
            case InputEventMouse m when m.Device != MINE:
                if (At != null && (m is InputEventMouseButton || m is InputEventMouseMotion { Relative: var r } && r != Vector2.Zero)) Sleep();
                break;
            case InputEventJoypadButton b when Known(b.Device):
                device = b.Device;
                int i = Array.IndexOf(BUTTONS, b.ButtonIndex);
                if (b.Pressed && i >= 0) hit.Add((Knob)i);
                break;
            case InputEventJoypadMotion j when Math.Abs(j.AxisValue) > 0.5f && Known(j.Device):
                device = j.Device;
                break;
        }
    }

    bool Held(Knob k) => held.Contains(k);
    Vector2 Screen => GetViewport().GetVisibleRect().Size;

    public override void _Process(double delta)
    {
        if (device < 0) return;
        // What is pressed while another window is in front is meant for that one.
        if (Main.Args.Count == 0 && !GetWindow().HasFocus())
        {
            if (At != null) Sleep();
            hit.Clear();
            return;
        }
        float dt = (float)Math.Min(delta, 0.1);
        var was = held;
        held = [];
        for (int i = 0; i < BUTTONS.Length; i++) if (Input.IsJoyButtonPressed(device, BUTTONS[i])) held.Add((Knob)i);
        if (Input.GetJoyAxis(device, JoyAxis.TriggerLeft) > 0.4f) held.Add(Knob.LT);
        if (Input.GetJoyAxis(device, JoyAxis.TriggerRight) > 0.4f) held.Add(Knob.RT);
        foreach (var k in new[] { Knob.LT, Knob.RT }) if (Held(k) && !was.Contains(k)) hit.Add(k);
        var left = Stick(Input.GetJoyAxis(device, JoyAxis.LeftX), Input.GetJoyAxis(device, JoyAxis.LeftY));
        var right = Stick(Input.GetJoyAxis(device, JoyAxis.RightX), Input.GetJoyAxis(device, JoyAxis.RightY));
        if (At == null)
        {
            // The first press only says that somebody is there. A worn stick may never rest in the middle.
            rest ??= left;
            var off = (left - rest.Value).Abs();
            if (hit.Count > 0 || off.X + off.Y > 0.3f) Wake();
            hit.Clear();
            return;
        }
        if (main.Front != front) Arrive();
        var before = at;
        if (front != null) Page(dt, left);
        else if (main.Field is { } battle) Field(battle, dt, left, right);
        hit.Clear();
        if (at != before) Send(new InputEventMouseMotion());
        At = at;
        Show(main.Field);
    }

    void Wake()
    {
        Keys = Caps.Of(Input.GetJoyName(device), Input.GetJoyGuid(device));
        at = GetViewport().GetMousePosition().Clamp(Vector2.Zero, Screen);
        At = at;
        Input.MouseMode = Input.MouseModeEnum.Hidden;
        Arrive();
        Show(main.Field);
    }

    /// <summary>The mouse is back, or the controller is gone.</summary>
    void Sleep()
    {
        Drop();
        At = null;
        rest = null;
        group = null;
        overlay.Visible = hints.Visible = false;
        hinted = null;
        Input.MouseMode = Input.MouseModeEnum.Visible;
    }

    /// <summary>Another page is in front: starts at its main button. On the field, in the middle.</summary>
    void Arrive()
    {
        Drop();
        front = main.Front;
        settle = front == null ? 0 : 3;
        if (front == null) GoTo(Screen / 2);
    }

    /// <summary>Forgets whatever was being pressed, drawn or pointed at. Nothing comes of it.</summary>
    void Drop()
    {
        if (IsInstanceValid(main.Field)) main.Field?.Controls?.DropBox();
        LeaveCard();
        if (!down) return;
        var here = at;
        at = -Vector2.One * 100;
        Send(new InputEventMouseMotion());
        Release();
        at = here;
    }

    void GoTo(Vector2 p)
    {
        at = p;
        Send(new InputEventMouseMotion());
    }

    /// <summary>Moves the pointer.</summary>
    /// <returns>What would have led out of the picture.</returns>
    Vector2 Move(Vector2 left, float dt, float slow = 1)
    {
        var to = at + left * SPEED * Settings.Pointer * slow * dt;
        at = to.Clamp(Vector2.One, Screen - Vector2.One * 2);
        return to - at;
    }

    // ---- the mouse that isn't there --------------------------------------------------------------

    void Send(InputEventMouse e)
    {
        e.Device = MINE;
        e.Position = e.GlobalPosition = at;
        e.ShiftPressed = shift;
        if (down) e.ButtonMask |= MouseButtonMask.Left;
        Input.ParseInputEvent(e.XformedBy(GetViewport().GetFinalTransform()));
    }

    void Press(bool queue)
    {
        shift = queue;
        Send(new InputEventMouseMotion());
        down = true;
        Send(new InputEventMouseButton { ButtonIndex = MouseButton.Left, Pressed = true });
    }

    void Release()
    {
        down = false;
        Send(new InputEventMouseButton { ButtonIndex = MouseButton.Left });
        shift = false;
    }

    void RightClick(bool queue)
    {
        shift = queue;
        Send(new InputEventMouseButton { ButtonIndex = MouseButton.Right, Pressed = true, ButtonMask = MouseButtonMask.Right });
        Send(new InputEventMouseButton { ButtonIndex = MouseButton.Right });
        shift = false;
    }

    // ---- on the battlefield ------------------------------------------------------------------------

    void Field(Battle b, float dt, Vector2 left, Vector2 right)
    {
        var c = b.Controls;
        bool queue = Held(Knob.RT);
        if (Held(Knob.LT) && !shut && Card(b, left)) return;
        if (!Held(Knob.LT)) shut = false;
        LeaveCard();

        // The pointer slows down over what can be picked, and pushes the map at the edge.
        var push = Move(left, dt, c.Hover != 0 ? 0.55f : 1);
        // Both shoulder buttons: the right stick turns the view instead.
        bool turning = Held(Knob.LB) && Held(Knob.RB);
        if (turning) b.Rig.GoalYaw -= right.X * TURN * dt;
        else push += right * SCROLL * dt;
        if (push != Vector2.Zero) b.Rig.Pan(push, Screen.Y);
        if (Held(Knob.LB) != Held(Knob.RB)) b.Rig.Zoom((Held(Knob.LB) ? 1 : -1) * ZOOM * dt);

        foreach (var k in hit)
        {
            switch (k)
            {
                case Knob.A:
                    Press(queue);
                    break;
                case Knob.X when b.Watching:
                    b.Hud.Pause();
                    break;
                case Knob.X:
                    RightClick(queue);
                    break;
                case Knob.Y when GetViewport().GuiGetHoveredControl() == null:
                    c.Charge(at, queue);
                    break;
                case Knob.B:
                    c.StepBack();
                    break;
                case Knob.Start:
                    b.Hud.Menu();
                    break;
                case Knob.View when b.Hud.Speaking:
                    b.Hud.NextLine();
                    break;
                case Knob.View:
                    c.Centre(c.Selected);
                    break;
                case Knob.LS:
                    c.PickAlike();
                    break;
                case Knob.Up or Knob.Right or Knob.Down or Knob.Left:
                    Arrow(b, k);
                    break;
            }
        }
        if (down && !Held(Knob.A)) Release();
        KeepGroup(c, dt);
    }

    void Arrow(Battle b, Knob k)
    {
        if (b.Watching) b.Hud.Faster(ARROWS[k].X);
        else if (Held(Knob.RT)) group = (k, 0);
        else if (k == Knob.Up) b.Controls.PickArmy();
        else if (k == Knob.Right) b.Controls.NextIdle();
        else if (k == Knob.Down) b.Hud.LookAtAlarm();
        else b.Controls.PickHall();
    }

    /// <summary>The right trigger with an arrow picks a group; held for a moment, it makes one.</summary>
    void KeepGroup(Controls c, float dt)
    {
        if (group is not { } g) return;
        g.Time += dt;
        group = g;
        bool store = g.Time >= KEEP;
        if (Held(g.Arrow) && !store) return;
        c.Group(g.Arrow - Knob.Up + 1, store);
        group = null;
    }

    // ---- the orders in the panel -------------------------------------------------------------------

    /// <returns>Whether the orders are open.</returns>
    bool Card(Battle b, Vector2 left)
    {
        var c = b.Controls;
        if (b.Hud.Shown.Count == 0) return false;
        if (place < 0)
        {
            Drop();
            place = 4;
        }
        if (left.LengthSquared() > 0.2f) place = PlaceOf(left.Normalized());
        foreach (var k in hit)
        {
            if (ARROWS.TryGetValue(k, out var way)) place = Math.Clamp(place / 3 + way.Y, 0, 2) * 3 + Math.Clamp(place % 3 + way.X, 0, 2);
            else if (k == Knob.A)
            {
                b.Hud.Give(place);
                if (c.Aiming == Aim.None) continue;
                // Now it needs a spot on the map: the stick is the pointer again.
                shut = true;
                LeaveCard();
                return true;
            }
            else if (k == Knob.B && (c.Aiming != Aim.None || c.BuildMenu)) c.StepBack();
            else if (k == Knob.Start) b.Hud.Menu();
        }
        b.Hud.Point(place);
        return true;
    }

    void LeaveCard()
    {
        if (place < 0) return;
        place = -1;
        if (IsInstanceValid(main.Field)) main.Field?.Hud?.Point(-1);
    }

    // ---- on the pages -------------------------------------------------------------------------------

    static List<Control> Pressable(Node page) => page.FindChildren("*", "BaseButton", true, false).Concat(page.FindChildren("*", "Slider", true, false)).Concat(page.FindChildren("*", "LineEdit", true, false)).Cast<Control>().Where(c => c.IsVisibleInTree() && c is not BaseButton { Disabled: true }).ToList();

    void Page(float dt, Vector2 left)
    {
        if (settle > 0)
        {
            if (--settle > 0) return;
            var first = front.FindChild("Chief", true, false) as Control ?? Pressable(front).Find(c => c.Name != "Back");
            GoTo(first?.GetGlobalRect().GetCenter() ?? Screen / 2);
            jumped = first != null;
            return;
        }
        Move(left, dt);
        if (left != Vector2.Zero) jumped = false;
        var keyboard = main.Typing;
        foreach (var k in hit)
        {
            if (keyboard != null && k == Knob.X)
            {
                keyboard.Delete();
                continue;
            }
            if (keyboard != null && k == Knob.Y)
            {
                keyboard.Space();
                continue;
            }
            if (keyboard != null && k == Knob.Start)
            {
                keyboard.Done();
                return;
            }
            var here = Pressable(front).Find(c => c.GetGlobalRect().HasPoint(at));
            // Lists don't open for a controller: each press takes the next choice.
            if (k == Knob.A && here is OptionButton) Turn(here, 1);
            else if (k == Knob.A && here is LineEdit to)
            {
                main.Type(to);
                return;
            }
            else if (k == Knob.A) Press(false);
            else if (k is Knob.B or Knob.Start)
            {
                main.Back();
                return;
            }
            else if (ARROWS.TryGetValue(k, out var way))
            {
                if (way.X != 0 && here is OptionButton or Slider) Turn(here, way.X);
                else Jump(here, way);
            }
        }
        if (down && !Held(Knob.A)) Release();
    }

    /// <summary>To the next thing in that direction that can be pressed.</summary>
    void Jump(Control here, Vector2I way)
    {
        Control best = null;
        float least = float.MaxValue;
        foreach (var c in Pressable(front))
        {
            if (c == here) continue;
            // The closest point of it counts, so that wide ones are not left out.
            var r = c.GetGlobalRect().Grow(-4);
            var d = at.Clamp(r.Position, r.End) - at;
            float ahead = d.Dot(way);
            if (ahead < 6) continue;
            // Sideways it should stay in its row; up and down, no row should be skipped.
            float far = ahead + (way.X != 0 ? 2.5f : 0.5f) * Math.Abs(d.X * way.Y + d.Y * way.X);
            if (far >= least) continue;
            least = far;
            best = c;
        }
        if (best == null) return;
        GoTo(best.GetGlobalRect().GetCenter());
        jumped = true;
    }

    static void Turn(Control c, int by)
    {
        if (c is Slider s) s.Value += by * s.Step;
        else if (c is OptionButton o)
        {
            int next = (o.Selected + by + o.ItemCount) % o.ItemCount;
            o.Select(next);
            o.EmitSignal(OptionButton.SignalName.ItemSelected, next);
        }
    }

    // ---- what is drawn --------------------------------------------------------------------------------

    void Show(Battle b)
    {
        var over = GetViewport().GuiGetHoveredControl();
        overlay.Visible = true;
        overlay.Spot = place >= 0 || settle > 0 || (front != null && jumped) ? null : at;
        overlay.Aiming = front == null && b != null && b.Controls.Aiming != Aim.None;
        overlay.Frame = place >= 0 ? b.Hud.SlotAt(place) : over is BaseButton { Disabled: false } or Slider or LineEdit ? over.GetGlobalRect() : null;
        overlay.QueueRedraw();
        Hint(b);
    }

    /// <summary>What the buttons do right now.</summary>
    void Hint(Battle b)
    {
        var l = Keys;
        var list = new List<(string, string)>();
        if (front == null && b != null)
        {
            var c = b.Controls;
            if (place >= 0)
            {
                list.Add((l.A, "Give it"));
                if (c.BuildMenu) list.Add((l.B, "Back"));
            }
            else if (b.Watching) list.AddRange([(l.X, "Pause"), ("Left Right", "Speed"), ($"{l.LB} {l.RB}", "Zoom"), (l.Start, "Menu")]);
            else if (c.Aiming != Aim.None) list.AddRange([(l.A, "Here"), (l.B, "Never mind")]);
            else
            {
                var units = c.Mine;
                bool some = units.Count > 0 || c.House?.Owner == b.Me;
                list.Add((l.A, some ? "Pick" : "Pick, or hold to draw a box"));
                if (some) list.Add((l.X, units.Count > 0 ? "Send" : "Gather here"));
                if (units.Exists(Controls.Fights)) list.Add((l.Y, "Attack"));
                if (some) list.Add((l.LT, "Orders"));
                else list.AddRange([("Up", "Army"), ("Right", "Idle worker")]);
                if (b.Hud.Speaking) list.Add((l.View, "Next line"));
            }
        }
        string now = string.Join("|", list);
        if (now == hinted) return;
        hinted = now;
        hints.Visible = list.Count > 0;
        foreach (var old in row.GetChildren()) old.Free();
        foreach (var (key, what) in list)
        {
            foreach (var one in key.Split(' ')) row.AddChild(new Cap(one));
            row.AddChild(Ui.Label(what + "  ", 17));
        }
        // From no size at all it grows to the left and upwards, as far as it has to.
        hints.OffsetLeft = hints.OffsetRight = -272;
        hints.OffsetTop = hints.OffsetBottom = -8;
    }

    /// <summary>The pointer, and a frame around what it would press.</summary>
    sealed partial class Overlay : Control
    {
        public Vector2? Spot;
        public Rect2? Frame;
        public bool Aiming;

        public Overlay()
        {
            MouseFilter = MouseFilterEnum.Ignore;
            SetAnchorsPreset(LayoutPreset.FullRect);
        }

        public override void _Draw()
        {
            if (Frame is { } f) DrawRect(f.Grow(3), Ui.Gold, false, 2);
            if (Spot is not { } p) return;
            var dark = new Color(0, 0, 0, 0.6f);
            DrawArc(p, 14, 0, Mathf.Tau, 48, dark, 7, true);
            if (Aiming) for (int i = 0; i < 8; i++) DrawArc(p, 14, i * Mathf.Tau / 8, (i + 0.6f) * Mathf.Tau / 8, 8, Colors.White, 2.5f, true);
            else DrawArc(p, 14, 0, Mathf.Tau, 48, Ui.Gold, 2.5f, true);
            DrawCircle(p, 4, dark);
            DrawCircle(p, 2.3f, Colors.White);
        }
    }
}

/// <summary>A button of the controller, as it looks. Shapes are drawn, since not every font has them.</summary>
public sealed partial class Cap : Control
{
    const int SIZE = 16;
    static readonly StyleBoxFlat back = Ui.Box("#17110c", "#a5803f", 1, 12, 0);
    readonly string text;

    public Cap(string text)
    {
        this.text = text;
        MouseFilter = MouseFilterEnum.Ignore;
        bool drawn = text is "Cross" or "Circle" or "Square" or "Triangle" or "Up" or "Right" or "Down" or "Left";
        CustomMinimumSize = new Vector2(drawn ? 25 : Math.Max(25, Ui.Bold.GetStringSize(text, fontSize: SIZE).X + 14), 25);
        SizeFlagsVertical = SizeFlags.ShrinkCenter;
    }

    public override void _Draw()
    {
        DrawStyleBox(back, new Rect2(Vector2.Zero, Size));
        var c = Size / 2;
        void Wedge(float turn) => DrawColoredPolygon([c + new Vector2(0, -6).Rotated(turn), c + new Vector2(6, 5).Rotated(turn), c + new Vector2(-6, 5).Rotated(turn)], Ui.Gold);
        switch (text)
        {
            case "Cross":
                DrawLine(c - Vector2.One * 5, c + Vector2.One * 5, new Color("#8fb4ff"), 2.2f, true);
                DrawLine(c + new Vector2(-5, 5), c + new Vector2(5, -5), new Color("#8fb4ff"), 2.2f, true);
                break;
            case "Circle":
                DrawArc(c, 5.5f, 0, Mathf.Tau, 24, new Color("#ff7a70"), 2.2f, true);
                break;
            case "Square":
                DrawRect(new Rect2(c - Vector2.One * 5, Vector2.One * 10), new Color("#f0a0d8"), false, 2.2f);
                break;
            case "Triangle":
                DrawPolyline([c + new Vector2(0, -6), c + new Vector2(6, 4.5f), c + new Vector2(-6, 4.5f), c + new Vector2(0, -6)], new Color("#7fe0b0"), 2.2f, true);
                break;
            case "Up":
                Wedge(0);
                break;
            case "Right":
                Wedge(Mathf.Pi / 2);
                break;
            case "Down":
                Wedge(Mathf.Pi);
                break;
            case "Left":
                Wedge(-Mathf.Pi / 2);
                break;
            default:
                DrawString(Ui.Bold, new Vector2(0, c.Y + SIZE * 0.34f), text, HorizontalAlignment.Center, Size.X, SIZE, Ui.Gold);
                break;
        }
    }
}
