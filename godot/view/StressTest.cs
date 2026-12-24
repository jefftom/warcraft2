// Measures how many fighting soldiers this computer can show, and writes down what it finds.
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text;
using Godot;
using Kop.Rules;

namespace Kop;

public sealed partial class StressTest : Node
{
    sealed class Round
    {
        public int Count;
        public bool Skeletons;
        public readonly List<double> Frames = [], Rules = [], Cpu = [], Gpu = []; 
        public double Draws, Triangles, Seen;
        public bool Done;
    }

    const double WARM = 3, MEASURE = 9;
    readonly Main main;
    public Action Leave;
    readonly List<Round> rounds = [];
    int at = -1;
    double t, sinceFill;
    ulong lastFrame;
    Battle battle;
    CanvasLayer layer;
    Control root;
    Label live;
    VBoxContainer side;
    Rid view;
    bool auto;
    DisplayServer.VSyncMode vsync;

    public StressTest(Main main)
    {
        this.main = main;
    }

    public override void _Ready()
    {
        // Without drawing, what is left is the processor's share: that can be measured anywhere.
        if (Main.Args.ContainsKey("blind")) RenderingServer.RenderLoopEnabled = false;
        view = GetViewport().GetViewportRid();
        RenderingServer.ViewportSetMeasureRenderTime(view, true);
        vsync = DisplayServer.WindowGetVsyncMode();
        DisplayServer.WindowSetVsyncMode(DisplayServer.VSyncMode.Disabled);
        layer = new CanvasLayer { Layer = 7 };
        AddChild(layer);
        root = new Control { Theme = Ui.Theme, MouseFilter = Control.MouseFilterEnum.Ignore };
        root.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        layer.AddChild(root);
        var p = new PanelContainer();
        p.SetAnchorsPreset(Control.LayoutPreset.TopLeft);
        p.Position = new Vector2(16, 16);
        root.AddChild(p);
        side = new VBoxContainer();
        side.AddThemeConstantOverride("separation", 7);
        p.AddChild(side);
        auto = Main.Args.ContainsKey("stress");
        if (auto)
        {
            var only = Main.Args.TryGetValue("n", out var n) ? n.Split(',').Select(int.Parse) : [200, 500, 1000];
            Run(only.ToArray(), Main.Args.ContainsKey("skeletons"));
        }
        else Ask();
        Field(200, false);
    }

    public override void _ExitTree() => DisplayServer.WindowSetVsyncMode(vsync);

    void Empty()
    {
        foreach (var c in side.GetChildren()) c.QueueFree();
    }

    void Ask()
    {
        Empty();
        side.AddChild(Ui.Label("Stress test", 40, Ui.Gold, Ui.Title));
        var l = Ui.Label("Two armies fight in view, and whoever falls is replaced. The full test takes about a minute and a half and leaves a summary that you can copy. Please leave the mouse alone meanwhile, and close other games.", 17);
        l.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        l.CustomMinimumSize = new Vector2(430, 0);
        side.AddChild(l);
        side.AddChild(Ui.Button("Run the full test", () => Run([200, 500, 1000], true), 24));
        var row = new HBoxContainer();
        foreach (int n in new[] { 200, 500, 1000 }) row.AddChild(Ui.Button($"Just {n}", () => Run([n], false), 18));
        side.AddChild(row);
        side.AddChild(SettingsRow.Make(battle));
        side.AddChild(Ui.Button("Back", () => Leave(), 19));
    }

    void Run(int[] counts, bool compare)
    {
        rounds.Clear();
        foreach (int n in counts) rounds.Add(new Round { Count = n });
        // The usual way of drawing figures, for comparison.
        if (compare) foreach (int n in counts) rounds.Add(new Round { Count = n, Skeletons = true });
        at = -1;
        Empty();
        live = Ui.Label("", 18);
        live.CustomMinimumSize = new Vector2(400, 0);
        side.AddChild(live);
        side.AddChild(Ui.Button("Stop", () =>
        {
            at = -1;
            rounds.Clear();
            Ask();
        }, 17));
        Next();
    }

    void Field(int count, bool skeletons)
    {
        battle?.QueueFree();
        var g = Stress.Field(count, 7);
        battle = main.Show(new Battle(g, true, null, skeletons));
        battle.ShowBars = false;
        battle.Rig.CentreOn(g.Map.W / 2f, g.Map.H / 2f + 1);
        // Near enough to see them fight, far enough to have all of them in the picture.
        battle.Rig.Distance = battle.Rig.GoalDistance = Math.Clamp(12 + Mathf.Sqrt(count) * 0.95f, 20, 42);
    }

    void Next()
    {
        at++;
        t = 0;
        sinceFill = 0;
        if (at < rounds.Count) Field(rounds[at].Count, rounds[at].Skeletons);
        else Finish();
    }

    public override void _Process(double delta)
    {
        ulong now = Time.GetTicksUsec();
        double ms = (now - lastFrame) / 1000.0;
        lastFrame = now;
        if (battle == null) return;
        sinceFill += delta;
        if (sinceFill > 1)
        {
            sinceFill = 0;
            Stress.Reinforce(battle.Game, at >= 0 && at < rounds.Count ? rounds[at].Count : 200);
        }
        if (at < 0 || at >= rounds.Count) return;
        var r = rounds[at];
        t += delta;
        double cpu = RenderingServer.ViewportGetMeasuredRenderTimeCpu(view) + RenderingServer.GetFrameSetupTimeCpu(), gpu = RenderingServer.ViewportGetMeasuredRenderTimeGpu(view);
        double draws = RenderingServer.GetRenderingInfo(RenderingServer.RenderingInfo.TotalDrawCallsInFrame);
        double tris = RenderingServer.GetRenderingInfo(RenderingServer.RenderingInfo.TotalPrimitivesInFrame);
        if (t > WARM)
        {
            r.Frames.Add(ms);
            if (battle.Steps > 0) r.Rules.Add(battle.FrameRulesMs / battle.Steps);
            r.Cpu.Add(cpu);
            r.Gpu.Add(gpu);
            r.Draws = draws;
            r.Triangles = tris;
            r.Seen = battle.Crowd.Drawn;
        }
        live.Text = $"{r.Count} soldiers, {(r.Skeletons ? "a skeleton each" : "poses from a picture")}   ({at + 1} of {rounds.Count})\n"
            + $"{Engine.GetFramesPerSecond():0} frames a second, {ms:0.0} ms a frame\n"
            + $"Rules: {battle.RulesMs:0.00} ms a step\n"
            + $"Graphics card: {gpu:0.0} ms     Drawing, processor: {cpu:0.0} ms\n"
            + $"{draws:0} draw calls, {tris / 1e6:0.0} million triangles\n"
            + $"{battle.Crowd.Drawn} in the picture\n"
            + (t < WARM ? "Getting ready..." : $"Measuring, {Math.Max(0, WARM + MEASURE - t):0} s to go");
        double limit = Main.Args.TryGetValue("seconds", out var s) ? double.Parse(s, CultureInfo.InvariantCulture) : MEASURE;
        if (t < WARM + limit || r.Frames.Count < 3) return;
        r.Done = true;
        Next();
    }

    static double Mean(List<double> l) => l.Count == 0 ? 0 : l.Average();
    static double Slow(List<double> l) => l.Count == 0 ? 0 : l.OrderByDescending(x => x).ElementAt(l.Count / 100);

    string Summary()
    {
        var c = CultureInfo.InvariantCulture;
        var s = new StringBuilder();
        var size = GetViewport().GetVisibleRect().Size;
        var window = DisplayServer.WindowGetSize();
        s.AppendLine("KINGDOMS OF PLASTIC, GODOT TRIAL 0.1: STRESS TEST");
        s.AppendLine($"Graphics: {RenderingServer.GetVideoAdapterName()} ({RenderingServer.GetVideoAdapterApiVersion()}, {Main.Renderer})");
        s.AppendLine($"Processor: {OS.GetProcessorName()}, {OS.GetProcessorCount()} threads");
        s.AppendLine($"System: {OS.GetName()} {OS.GetVersion()}   Window: {window.X}x{window.Y}   Picture: {Settings.Names[Settings.Quality]}");
        s.AppendLine("soldiers  figures     fps  slowest 1%  frame ms  rules ms  draw ms  gpu ms  draw calls  triangles");
        foreach (var r in rounds.Where(r => r.Done))
        {
            double f = Mean(r.Frames);
            s.AppendLine(string.Format(c, "{0,8}  {1,-9} {2,5:0}  {3,7:0} fps  {4,8:0.0}  {5,8:0.00}  {6,7:0.0}  {7,6:0.0}  {8,10:0}  {9,7:0.0} M", r.Count, r.Skeletons ? "skeletons" : "baked", 1000 / f, 1000 / Slow(r.Frames), f, Mean(r.Rules), Mean(r.Cpu), Mean(r.Gpu), r.Draws, r.Triangles / 1e6));
        }
        s.AppendLine("(rules: one step of the game, 60 a second. draw: the processor preparing the picture. gpu: the graphics card.)");
        return s.ToString();
    }

    void Finish()
    {
        at = -1;
        var text = Summary();
        GD.Print(text);
        Empty();
        side.AddChild(Ui.Label("What this computer can do", 36, Ui.Gold, Ui.Title));
        var l = Ui.Label(text, 14, null, new SystemFont { FontNames = ["Consolas", "DejaVu Sans Mono", "monospace"] });
        side.AddChild(l);
        var row = new HBoxContainer();
        side.AddChild(row);
        Button copy = null;
        copy = Ui.Button("Copy the summary", () =>
        {
            DisplayServer.ClipboardSet(text);
            copy.Text = "Copied: paste it to Claude";
        }, 21);
        row.AddChild(copy);
        row.AddChild(Ui.Button("Again", Ask, 19));
        row.AddChild(Ui.Button("Back to the title page", () => Leave(), 19));
        using (var f = FileAccess.Open("user://stress-test.txt", FileAccess.ModeFlags.Write)) f?.StoreString(text);
        if (auto && Main.Args.ContainsKey("quit")) GetTree().Quit();
    }
}
