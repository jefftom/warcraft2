// What a mission adds to the panel: people who talk, and what is to be done; the bar under a
// replay; and saving a game.
using System;
using System.Collections.Generic;
using System.Linq;
using Godot;
using Kop.Rules;

namespace Kop;

public sealed partial class Hud
{
    public Action Again, Next;
    public string NextLabel;
    public About About = new();
    public Action<int> Seek; // of a replay: to a tick
    public Action TakeOver;

    readonly Queue<GameEvent> lines = new();
    PanelContainer talk, goals;
    TextureRect face;
    Label talkName, talkText, goalText, goalLeft;
    (string Faction, string Type) speaker;
    double talkLeft;
    bool talking;
    public bool Speaking => talking;
    public string Line => talkText.Text;
    Vector3? glance;
    HSlider reel;
    Label reelTime;
    bool reeling;

    void MakeTale()
    {
        talk = new PanelContainer { Visible = false, MouseFilter = Control.MouseFilterEnum.Stop, TooltipText = "Click for the next line" };
        talk.AddThemeStyleboxOverride("panel", Ui.Box("#1d150e", "#a5803f", 2, 8, 12, 0.95f));
        talk.SetAnchorsPreset(Control.LayoutPreset.CenterBottom);
        talk.OffsetLeft = -330;
        talk.OffsetRight = 330;
        talk.OffsetTop = -368;
        talk.OffsetBottom = -244;
        talk.GuiInput += e =>
        {
            if (e is InputEventMouseButton { Pressed: true }) NextLine();
        };
        root.AddChild(talk);
        var row = new HBoxContainer { MouseFilter = Control.MouseFilterEnum.Ignore };
        row.AddThemeConstantOverride("separation", 16);
        talk.AddChild(row);
        face = new TextureRect { ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize, CustomMinimumSize = new Vector2(100, 100), MouseFilter = Control.MouseFilterEnum.Ignore };
        row.AddChild(face);
        var words = new VBoxContainer { SizeFlagsHorizontal = Control.SizeFlags.ExpandFill, MouseFilter = Control.MouseFilterEnum.Ignore };
        row.AddChild(words);
        words.AddChild(talkName = Ui.Label("", 19, Ui.Gold, Ui.Bold));
        words.AddChild(talkText = Ui.Label("", 19));
        talkText.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        talkText.CustomMinimumSize = new Vector2(500, 0);

        goals = new PanelContainer { Visible = false, MouseFilter = Control.MouseFilterEnum.Ignore };
        goals.AddThemeStyleboxOverride("panel", Ui.Box("#1d150e", "#6d5330", 1, 6, 10, 0.82f));
        goals.SetAnchorsPreset(Control.LayoutPreset.TopRight);
        goals.GrowHorizontal = Control.GrowDirection.Begin;
        goals.OffsetTop = 52;
        goals.OffsetRight = -10;
        goals.OffsetLeft = -330;
        root.AddChild(goals);
        var box = new VBoxContainer { MouseFilter = Control.MouseFilterEnum.Ignore };
        goals.AddChild(box);
        box.AddChild(goalText = Ui.Label("", 17));
        goalText.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        goalText.CustomMinimumSize = new Vector2(296, 0);
        box.AddChild(goalLeft = Ui.Label("", 19, Ui.Gold, Ui.Bold));
        if (battle.Watching) MakeReel();
    }

    /// <summary>Somebody has something to say. Lines wait for each other.</summary>
    public void Talk(GameEvent line)
    {
        if (string.IsNullOrEmpty(Story.Told.Line(line, battle.Ours).Text)) return; // a stranger's own words
        lines.Enqueue(line);
        if (!talking) NextLine();
    }

    public void NextLine()
    {
        battle.Sounds?.StopTelling();
        talking = lines.TryDequeue(out var line);
        talk.Visible = talking;
        if (!talking)
        {
            if (glance is Vector3 back) battle.Rig.CentreOn(back.X, back.Z);
            glance = null;
            return;
        }
        // The map knows who speaks when, and data/story.json what is said here.
        var (who, text) = Story.Told.Line(line, battle.Ours);
        speaker = Story.Face(who);
        talkName.Text = Story.Told.Speakers.GetValueOrDefault(who ?? "", "");
        talkText.Text = text;
        // Long enough to read it, or to hear it to the end.
        talkLeft = Math.Max(2.5 + text.Length * 0.05, (Story.Told.Lines.ContainsKey(line.Name ?? "") ? battle.Sounds?.Tell(line.Name) ?? 0 : 0) + 0.5);
    }

    /// <summary>The map shows a spot. What it shows at the very start is where the game begins: the view stays there.</summary>
    public void LookAt(float x, float y)
    {
        glance = G.Time < 1 ? null : glance ?? battle.Rig.Target;
        battle.Rig.CentreOn(x, y);
        var own = G.Units.Where(u => u.Owner == battle.Me && !u.Dead).ToList();
        if (own.Count == 1) C.Pick([own[0].Id], false);
    }

    static string Clock(double s) => $"{(int)s / 60}:{(int)s % 60:00}";

    void ShowTale(double delta)
    {
        if (talking)
        {
            face.Visible = speaker.Faction != null;
            if (face.Visible) face.Texture = Ui.Picture(speaker.Faction, speaker.Type, speaker.Type == Story.REGENT ? 4 : speaker.Faction == Side ? battle.Me : speaker.Faction switch { "orc" => 1, "elf" => 2, _ => 0 });
            if (!battle.Frozen) talkLeft -= delta;
            if (talkLeft <= 0) NextLine();
        }
        var (text, count, left) = G.Triggers?.Status(G, battle.Me) ?? (null, null, 0);
        goals.Visible = !string.IsNullOrEmpty(ToyNames.Told(text, battle.Ours)) || left > 0;
        goalText.Text = ToyNames.Told(text, battle.Ours) ?? "";
        goalText.Visible = goalText.Text != "";
        goalLeft.Visible = left > 0;
        goalLeft.Text = $"{ToyNames.Told(count, battle.Ours)} {Clock(Math.Ceiling(left))}";
        if (reel != null && !reeling)
        {
            reel.SetValueNoSignal(G.Tick);
            reelTime.Text = battle.Replay == null ? Clock(G.Time) : $"{Clock(G.Tick / 60.0)} / {Clock(battle.Replay.Ticks / 60.0)}";
        }
    }

    // ---- replays, and battles between computers ----------------------------------------------------

    Button pause;
    readonly List<Button> paces = [];

    public void Pause()
    {
        battle.Frozen = !battle.Frozen;
        pause.Text = battle.Frozen ? "Go on" : "Pause";
    }

    /// <summary>To the next speed up or down.</summary>
    public void Faster(int by)
    {
        int next = paces.FindIndex(b => b.ButtonPressed) + by;
        if (by == 0 || next < 0 || next >= paces.Count) return;
        paces[next].ButtonPressed = true;
        battle.Speed = 1 << next;
    }

    void MakeReel()
    {
        var p = new PanelContainer();
        p.SetAnchorsPreset(Control.LayoutPreset.CenterTop);
        p.GrowHorizontal = Control.GrowDirection.Both;
        p.OffsetTop = 50;
        root.AddChild(p);
        var row = new HBoxContainer();
        row.AddThemeConstantOverride("separation", 8);
        p.AddChild(row);
        row.AddChild(pause = Ui.Button("Pause", Pause, 16, 74));
        var group = new ButtonGroup();
        foreach (int k in new[] { 1, 2, 4, 8 })
        {
            var b = Ui.Button($"×{k}", () => battle.Speed = k, 16, 40);
            b.ToggleMode = true;
            b.ButtonGroup = group;
            b.ButtonPressed = battle.Speed == k;
            paces.Add(b);
            row.AddChild(b);
        }
        reel = new HSlider { MinValue = battle.Replay?.First ?? 0, MaxValue = Math.Max(1, battle.Replay?.Ticks ?? 1), Step = 1, CustomMinimumSize = new Vector2(300, 24), FocusMode = Control.FocusModeEnum.None, Visible = battle.Replay != null, SizeFlagsVertical = Control.SizeFlags.ShrinkCenter };
        reel.DragStarted += () => reeling = true;
        reel.ValueChanged += v => reelTime.Text = $"{Clock(v / 60)} / {Clock(reel.MaxValue / 60)}";
        reel.DragEnded += _ =>
        {
            reeling = false;
            Seek?.Invoke((int)reel.Value);
        };
        row.AddChild(reel);
        row.AddChild(reelTime = Ui.Label("", 17, Ui.Dim));
        foreach (var q in G.Players)
        {
            int id = q.Id;
            var b = Ui.Button(ToyNames.Words(q.Name), () =>
            {
                G.LocalPlayer = id;
                C.Pick([], false);
            }, 15);
            b.TooltipText = "Show their stores and their people";
            row.AddChild(b);
        }
        if (battle.Replay != null) row.AddChild(Ui.Button("Play on from here", () => TakeOver?.Invoke(), 15));
    }

    // ---- saving ------------------------------------------------------------------------------------

    public void QuickSave() => SaveTo("quick");

    void SaveTo(string slot)
    {
        if (battle.Watching || G.Winner != null) return;
        if (battle.Net != null)
        {
            Say("A game with others can't be saved.");
            return;
        }
        Say(Keep.Save(slot, G, About) ? "Saved." : "It could not be saved: is the disk full?");
    }

    void SaveSheet()
    {
        menu?.QueueFree();
        menu = Sheet("Save this game", out var box);
        var there = Keep.Saves().ToDictionary(x => x.Name, x => x.About);
        for (int i = 1; i <= Keep.SLOTS; i++)
        {
            string slot = $"{i}";
            var a = there.GetValueOrDefault(slot);
            var b = Ui.Button(a == null ? $"{i}.  Empty" : $"{i}.  {a.Label}, {Clock(a.Time)}   ({a.When:d MMM HH:mm})", () =>
            {
                CloseMenu();
                SaveTo(slot);
            }, 17, 560);
            b.Alignment = HorizontalAlignment.Left;
            box.AddChild(b);
        }
        box.AddChild(Ui.Back("Back", () =>
        {
            CloseMenu();
            Menu();
        }));
    }
}
