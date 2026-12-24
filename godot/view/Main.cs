// The title page, and the way from there into a battle or the stress test. Options after
// `--` on the command line start something at once, for pictures and checks: see README.md.
using System;
using System.Collections.Generic;
using System.Linq;
using Godot;
using Kop.Rules;

namespace Kop;

public sealed partial class Main : Node
{
    /// <summary>What this trial has no painted figures for yet, so nobody can have it.</summary>
    public static readonly string[] Locked = ["knight", "catapult", "barrow", "foundry", "roost", "sanctum", "shipyard", "wall"];

    public static readonly Dictionary<string, string> Args = [];
    Sounds sounds;
    Battle battle;
    Node page;
    string level = "easy";

    public override void _Ready()
    {
        foreach (var a in OS.GetCmdlineUserArgs())
        {
            int i = a.IndexOf('=');
            Args[i < 0 ? a : a[..i]] = i < 0 ? "1" : a[(i + 1)..];
        }
        GetTree().AutoAcceptQuit = false;
        RuleData.Load(FileAccess.GetFileAsString("res://data/rules.json"));
        Settings.Load();
        if (Args.TryGetValue("quality", out var q)) Settings.Quality = int.Parse(q);
        Engine.MaxFps = 0;
        if (Args.Count == 0) Settings.ApplyWindow();
        Ui.Load();
        Look.Load();
        AddChild(sounds = new Sounds());
        Start();
    }

    /// <summary>
    /// The way out of the program. Whatever C# still holds of Godot's is let go first: if the
    /// collector gets to it while the engine is shutting down, the program crashes now and then.
    /// </summary>
    public async void Leave(int code = 0)
    {
        if (leaving) return;
        leaving = true;
        foreach (var child in GetChildren()) child.QueueFree();
        battle = null;
        page = null;
        for (int i = 0; i < 3; i++)
        {
            await ToSignal(GetTree(), SceneTree.SignalName.ProcessFrame);
            GC.Collect();
            GC.WaitForPendingFinalizers();
        }
        GetTree().Quit(code);
    }

    bool leaving;

    public override void _Notification(int what)
    {
        if (what == NotificationWMCloseRequest) Leave();
    }

    public static void Mark(string what)
    {
        if (Args.Count > 0) GD.Print($"{Time.GetTicksMsec() / 1000.0:0.0} s: {what}");
    }

    async void Start()
    {
        Mark("loaded");
        if (!Args.ContainsKey("nopics")) await Ui.TakePictures(this);
        Mark("pictures");
        if (Args.ContainsKey("scene")) await new Shots(this).Run();
        else if (Args.ContainsKey("stress")) Stress();
        else if (Args.ContainsKey("battle")) Play();
        else if (Args.ContainsKey("playtest"))
        {
            level = Args.GetValueOrDefault("level", "easy");
            Play();
            AddChild(new PlayTest(this, battle));
        }
        else Title();
        if (Args.TryGetValue("snap", out var file))
        {
            // The page as it stands after a few frames.
            for (int i = 0; i < int.Parse(Args.GetValueOrDefault("frames", "3")); i++) await ToSignal(RenderingServer.Singleton, RenderingServer.SignalName.FramePostDraw);
            GetViewport().GetTexture().GetImage().SavePng(file);
            Leave();
        }
    }

    public static PlayerSetup[] Sides(bool demo, string level) =>
    [
        new() { Name = "You", Faction = "human", Controller = demo ? Controller.Ai : Controller.Human, Difficulty = demo ? "hard" : "normal", Locked = Locked },
        new() { Name = "The orcs", Faction = "orc", Controller = Controller.Ai, Difficulty = demo ? "hard" : level, Locked = Locked },
    ];

    public void Clear()
    {
        page?.QueueFree();
        page = null;
        battle?.QueueFree();
        battle = null;
    }

    public Battle Show(Battle b)
    {
        battle = b;
        AddChild(b);
        MoveChild(b, 0);
        return b;
    }

    void Title()
    {
        Clear();
        Engine.TimeScale = 1;
        // Behind the title two computer players fight it out.
        var g = Game.Battle(42, Sides(true, "hard"));
        for (int i = 0; i < 60 * 330 && g.Winner == null; i++)
        {
            g.Update();
            g.Events.Clear();
        }
        var b = Show(new Battle(g, true, null));
        b.Rig.CentreOn(g.Starts[0].X + 6, g.Starts[0].Y + 6);
        b.Rig.Distance = b.Rig.GoalDistance = 17;
        sounds.Music("title");
        sounds.Meadow(false);

        var layer = new CanvasLayer { Layer = 6 };
        page = layer;
        AddChild(layer);
        var root = new Control { Theme = Ui.Theme };
        root.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        layer.AddChild(root);
        root.AddChild(new Drift(b));
        var shade = new TextureRect { Texture = new GradientTexture2D { Gradient = new Gradient { Colors = [new Color(0, 0, 0, 0.82f), new Color(0, 0, 0, 0.55f), new Color(0, 0, 0, 0)], Offsets = [0, 0.55f, 1] }, FillTo = new Vector2(1, 0) }, ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize, MouseFilter = Control.MouseFilterEnum.Ignore };
        shade.SetAnchorsPreset(Control.LayoutPreset.LeftWide);
        shade.OffsetRight = 860;
        root.AddChild(shade);
        var box = new VBoxContainer();
        box.SetAnchorsPreset(Control.LayoutPreset.LeftWide);
        box.OffsetLeft = 84;
        box.OffsetRight = 540;
        box.Alignment = BoxContainer.AlignmentMode.Center;
        box.AddThemeConstantOverride("separation", 10);
        root.AddChild(box);
        var name = Ui.Label("Kingdoms\nof Plastic", 92, Ui.Gold, Ui.Title);
        name.AddThemeConstantOverride("line_spacing", -34);
        box.AddChild(name);
        box.AddChild(Ui.Label("A trial in Godot: one battle, humans against orcs", 20, Ui.Paper));
        box.AddChild(new Control { CustomMinimumSize = new Vector2(0, 14) });
        box.AddChild(Ui.Button("Play the battle", Play, 28));
        var row = new HBoxContainer();
        row.AddThemeConstantOverride("separation", 6);
        row.AddChild(Ui.Label("Opponent", 18));
        var group = new ButtonGroup();
        foreach (var l in new[] { "easy", "normal", "hard" })
        {
            var x = Ui.Button(l.Capitalize(), () => level = l, 17, 96);
            x.ToggleMode = true;
            x.ButtonGroup = group;
            x.ButtonPressed = l == level;
            row.AddChild(x);
        }
        box.AddChild(row);
        box.AddChild(Ui.Button("Stress test", Stress, 22));
        box.AddChild(SettingsRow.Make(b));
        box.AddChild(Ui.Button("Quit", () => Leave(), 19));
        var gpu = Ui.Label($"{RenderingServer.GetVideoAdapterName()}   {Renderer}", 14, Ui.Dim);
        box.AddChild(gpu);
    }

    public static string Renderer => RenderingServer.GetCurrentRenderingMethod() switch { "forward_plus" => "Forward+", "mobile" => "Mobile", _ => "Compatibility" };

    public void Play()
    {
        Clear();
        uint seed = Args.TryGetValue("seed", out var s) ? uint.Parse(s) : (uint)new Random().Next(1, 100000);
        var g = Game.Battle(seed, Sides(false, level));
        var b = Show(new Battle(g, false, sounds));
        var hud = new Hud(b) { Leave = Title };
        b.AddChild(hud);
        sounds.Meadow(true);
        b.Over = team =>
        {
            bool won = team == g.Players[b.Me].Team;
            sounds.Music(won ? "victory" : "defeat");
            sounds.Say($"{g.Players[b.Me].Faction}_herald", won ? "victory" : "defeat", 3);
            hud.End(won);
        };
        sounds.Say("human_herald", "start", 2);
    }

    void Stress()
    {
        Clear();
        sounds.Meadow(false);
        var t = new StressTest(this) { Leave = Title };
        page = t;
        AddChild(t);
    }
}

/// <summary>Moves the view slowly over the battle behind the title.</summary>
public sealed partial class Drift(Battle battle) : Control
{
    double t;

    public override void _Process(double delta)
    {
        t += delta;
        var s = battle.Game.Starts;
        float k = 0.5f - 0.5f * Mathf.Cos((float)t * 0.05f);
        battle.Rig.Target = battle.Rig.Target.Lerp(new Vector3(Mathf.Lerp(s[0].X + 5, s[1].X - 1, k), 0, Mathf.Lerp(s[0].Y + 5, s[1].Y - 1, k)), (float)Math.Min(1, delta * 0.8));
        if (battle.Game.Winner != null) battle.Frozen = false;
    }
}
