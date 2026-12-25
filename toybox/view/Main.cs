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
        if (Args.Count > 0) OS.AddLogger(slips = new Slips());
        var rules = FileAccess.GetFileAsString("res://data/rules.json");
        var hash = RuleData.Load(rules).Hash;
        RuleData.Load(ToyNames.Over(rules)).Hash = hash; // other words don't make other rules: saved games go on
        if (Net.Protocol.Load(FileAccess.GetFileAsString("res://data/net.json")) is { } odd) GD.PushError("data/net.json: " + odd);
        Settings.Load();
        if (Args.TryGetValue("quality", out var q)) Settings.Quality = int.Parse(q);
        Engine.MaxFps = 0;
        if (Args.Count == 0) Settings.ApplyWindow();
        Ui.Load();
        Look.Load();
        AddChild(sounds = new Sounds());
        AddChild(new Pad(this));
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
        Finish();
        CloseKeyboard();
        if (Farewell()) await ToSignal(GetTree().CreateTimer(0.3), SceneTreeTimer.SignalName.Timeout); // so that it still gets out
        foreach (var child in GetChildren()) child.QueueFree();
        battle = null;
        page = null;
        for (int i = 0; i < 3; i++)
        {
            await ToSignal(GetTree(), SceneTree.SignalName.ProcessFrame);
            GC.Collect();
            GC.WaitForPendingFinalizers();
            Mark($"put away {i}");
        }
        Mark("leaving");
        if (slips != null)
        {
            OS.RemoveLogger(slips);
            if (slips.Count > 0)
            {
                GD.Print($"FAIL: {slips.Count} errors in the code, the first: {slips.First}");
                code = 1;
            }
        }
        // With 4x smoothing the engine can wait for the graphics driver forever on its way out
        // (seen with the software renderer). Everything is saved by now, so don't wait with it.
        new System.Threading.Thread(() =>
        {
            System.Threading.Thread.Sleep(3000);
            Console.WriteLine("The engine did not end by itself.");
            System.Diagnostics.Process.GetCurrentProcess().Kill();
        }) { IsBackground = true }.Start();
        GetTree().Quit(code);
    }

    bool leaving;
    Slips slips;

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
        Ui.OpenBooth(this);
        if (Args.ContainsKey("scene")) await new Shots(this).Run();
        else if (Args.ContainsKey("stress")) Stress();
        else if (Args.ContainsKey("battle")) Play();
        else if (Args.TryGetValue("fight", out var many)) Begin(Kop.Rules.Stress.Field(int.Parse(many), 7), new About(), Play);
        else if (Args.ContainsKey("playtest"))
        {
            level = Args.GetValueOrDefault("level", "easy");
            Play();
            AddChild(new PlayTest(this, battle));
        }
        else if (Args.ContainsKey("rounds")) await Rounds();
        else if (Args.ContainsKey("drill"))
        {
            Begin(PlayTest.Ground(Args.GetValueOrDefault("sides", "human")), new About(), Play);
            var test = new PlayTest(this, battle);
            test.StartDrill();
            AddChild(test);
        }
        else if (Args.ContainsKey("pads"))
        {
            Begin(PlayTest.Ground(Args.GetValueOrDefault("sides", "human")), new About(), Play);
            AddChild(new PadTest(this));
        }
        else if (Args.ContainsKey("meet"))
        {
            Title();
            AddChild(new NetTest(this));
        }
        else if (Args.TryGetValue("mission", out var id)) StartMission(id);
        else if (Args.TryGetValue("special", out var map)) StartSpecial(map);
        else if (Args.TryGetValue("page", out var name))
            await Pages(name.Split(','));
        else Title();
        if (Args.TryGetValue("gauge", out var time)) AddChild(new Gauge(this, double.Parse(time, System.Globalization.CultureInfo.InvariantCulture)));
        if (Args.TryGetValue("snap", out var file))
        {
            // The page as it stands after a few frames.
            for (int i = 0; i < int.Parse(Args.GetValueOrDefault("frames", "3")); i++) await ToSignal(RenderingServer.Singleton, RenderingServer.SignalName.FramePostDraw);
            GetViewport().GetTexture().GetImage().SavePng(file);
            Leave();
        }
    }

    /// <summary>Opens every mission, map, land and season once, and a replay with a jump back and forth: -- rounds</summary>
    async System.Threading.Tasks.Task Rounds()
    {
        async System.Threading.Tasks.Task Look(string what)
        {
            battle.Speed = 8;
            for (int i = 0; i < 40; i++) await ToSignal(GetTree(), SceneTree.SignalName.ProcessFrame);
            GD.Print($"  {what}: {battle.Game.Time:0.0} s, {battle.Game.Units.Count} units, {(battle.Hud?.Speaking == true ? "somebody speaks" : "quiet")}");
        }
        foreach (var wrong in ToyNames.Check()) GD.Print($"FAIL: words: {wrong}");
        foreach (var c in Story.Told.Campaigns.Values)
            foreach (var m in c.Missions)
            {
                StartMission(m.Id);
                await Look(m.Id);
            }
        foreach (var m in Story.Told.Maps)
        {
            StartSpecial(m.Id);
            await Look(m.Id);
        }
        var k = Settings.Skirmish;
        foreach (var (land, season, side, how) in new[] { ("river", "winter", "elf", "2"), ("lake", "wastes", "orc", "3"), ("forest", "summer", "watch", "team"), ("mountains", "winter", "human", "1"), ("islands", "wastes", "elf", "team") })
        {
            (k.Land, k.Season, k.Side, k.Opponents, k.Heroes) = (land, season, side, how, true);
            StartBattle();
            await Look($"{land}, {about.Label}");
        }
        // Some minutes of a battle, watched again.
        StartBattle();
        for (int i = 0; i < 7200; i++)
        {
            if (i == 30) battle.Game.Issue(0, new Command { T = "train", Id = battle.Game.Buildings.Find(b => b.Owner == 0 && b.Type == "townhall").Id, Type = "peasant" });
            battle.Game.Update();
            battle.Game.Events.Clear();
        }
        uint then = battle.Game.Checksum();
        var r = new Replay(System.Text.Json.Nodes.JsonNode.Parse(recorder.Finish("test", null).ToJsonString()));
        Watch(r, new About());
        battle.Hud.Seek(7000);
        await Look("replay, forward");
        battle.Hud.Seek(2500);
        await Look("replay, back");
        battle.Hud.Seek(7200);
        GD.Print(r.Game.Checksum() == then && !r.Drifted ? "ok: the replay ends as the battle did" : "FAIL: the replay went astray");
        battle.Hud.Seek(5000);
        battle.Hud.TakeOver();
        await Look("played on from there");
        Leave();
    }

    /// <summary>Pictures of pages, one after the other: `page=first,battle,h2 out=/tmp/p.png`.</summary>
    async System.Threading.Tasks.Task Pages(string[] names)
    {
        Title();
        foreach (var n in names)
        {
            Action open = n switch { "battle" => NewBattle, "campaign" => Campaigns, "maps" => Specials, "settings" => SettingsPage, "saves" => SavedGames, "replays" => ReplayList, "first" => First, "signs" => Signs, "online" => Online, _ when n.EndsWith("_end") => () => Finale(n[..^4]), _ => () => Brief(n) };
            open();
            if (!Args.TryGetValue("out", out var file)) return;
            for (int i = 0; i < 4 || (!Ui.Developed && i < 12); i++) await ToSignal(RenderingServer.Singleton, RenderingServer.SignalName.FramePostDraw);
            GetViewport().GetTexture().GetImage().SavePng(file.Replace(".png", $"_{n}.png"));
            Mark(n);
        }
        Leave();
    }

    public static PlayerSetup[] Sides(bool demo, string level)
    {
        // sides=elf,human,orc: for pictures and checks of whoever it may be
        var who = Args.GetValueOrDefault("sides", "human,orc").Split(',');
        return who.Select((f, i) => new PlayerSetup { Name = i == 0 && !demo ? "You" : null, Faction = f, Controller = i == 0 && !demo ? Controller.Human : Controller.Ai, Difficulty = demo ? "hard" : i == 0 ? "normal" : level }).ToArray();
    }

    /// <summary>A new battle as the options on the command line say.</summary>
    public static Game Fresh(uint seed, PlayerSetup[] sides) =>
        Game.Battle(seed, sides, int.Parse(Args.GetValueOrDefault("size", "80")), Args.GetValueOrDefault("map", "mainland"), Args.GetValueOrDefault("season", null), Args.ContainsKey("heroes"));

    public void Clear()
    {
        CloseKeyboard();
        page?.QueueFree();
        page = null;
        battle?.QueueFree();
        battle = null;
        sheet = root = null;
    }

    public Battle Show(Battle b)
    {
        battle = b;
        AddChild(b);
        MoveChild(b, 0);
        return b;
    }

    public Battle Field => battle;

    /// <summary>The page in front, or null while a battle is played.</summary>
    public Node Front => keyboard != null ? keyboard.Sheet : page == null ? battle?.Hud?.Front : sheet ?? page;

    /// <summary>One page back, by whatever button leads there.</summary>
    public void Back()
    {
        if (Front?.FindChild("Back", true, false) is Button b) b.EmitSignal(BaseButton.SignalName.Pressed);
        else if (page == null) battle?.Hud?.CloseMenu();
    }

    public override void _UnhandledKeyInput(InputEvent e)
    {
        // During a battle, Controls has this key.
        if (page != null && e is InputEventKey { Pressed: true, Echo: false, Keycode: Key.Escape }) Back();
    }

    public static string Renderer => RenderingServer.GetCurrentRenderingMethod() switch { "forward_plus" => "Forward+", "mobile" => "Mobile", _ => "Compatibility" };

    /// <summary>A battle as the options on the command line say.</summary>
    public void Play() => Begin(Fresh(Seed(), Sides(false, level)), new About { Level = level }, Play);

    void Stress()
    {
        Clear();
        Finish();
        sounds.Around(null);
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
