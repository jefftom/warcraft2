// The pages of the title screen: battles, the campaign, special maps, saved games and replays.
using System;
using System.Collections.Generic;
using System.Linq;
using Godot;
using Kop.Rules;
using NetMatch = Kop.Net.Match;

namespace Kop;

public sealed partial class Main
{
    Control root; // of the title page
    Control sheet;
    Battle scenery;
    Recorder recorder;
    string recording;
    About about;
    double saveAgain;
    bool ended;

    void Title() => Title(null);

    /// <summary>The title page, or one of the pages that lie over it.</summary>
    void Title(Action page)
    {
        Finish();
        Clear();
        Engine.TimeScale = 1;
        // Behind the title two computer players fight it out.
        var g = Game.Battle(42, Sides(true, "hard"));
        for (int i = 0; i < 60 * 330 && g.Winner == null; i++)
        {
            g.Update();
            g.Events.Clear();
        }
        scenery = Show(new Battle(g, true, null));
        scenery.Rig.CentreOn(g.Starts[0].X + 6, g.Starts[0].Y + 6);
        scenery.Rig.Distance = scenery.Rig.GoalDistance = 17;
        sounds.Music("title");
        sounds.Around(null);

        var layer = new CanvasLayer { Layer = 6 };
        this.page = layer;
        AddChild(layer);
        root = new Control { Theme = Ui.Theme };
        root.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        layer.AddChild(root);
        root.AddChild(new Drift(scenery));
        if (page == null) First();
        else page();
    }

    Control Fresh()
    {
        sheet?.QueueFree();
        sheet = new Control { MouseFilter = Control.MouseFilterEnum.Pass };
        sheet.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        root.AddChild(sheet);
        return sheet;
    }

    void First()
    {
        sounds.StopTelling();
        sounds.Music("title");
        Fresh();
        var shade = new TextureRect { Texture = new GradientTexture2D { Gradient = new Gradient { Colors = [new Color(0, 0, 0, 0.82f), new Color(0, 0, 0, 0.55f), new Color(0, 0, 0, 0)], Offsets = [0, 0.55f, 1] }, FillTo = new Vector2(1, 0) }, ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize, MouseFilter = Control.MouseFilterEnum.Ignore };
        shade.SetAnchorsPreset(Control.LayoutPreset.LeftWide);
        shade.OffsetRight = 860;
        sheet.AddChild(shade);
        var box = new VBoxContainer();
        box.SetAnchorsPreset(Control.LayoutPreset.LeftWide);
        box.OffsetLeft = 84;
        box.OffsetRight = 480;
        box.Alignment = BoxContainer.AlignmentMode.Center;
        box.AddThemeConstantOverride("separation", 9);
        sheet.AddChild(box);
        var name = Ui.Label("Kingdoms\nof Plastic", 92, Ui.Gold, Ui.Title);
        name.AddThemeConstantOverride("line_spacing", -34);
        box.AddChild(name);
        box.AddChild(new Control { CustomMinimumSize = new Vector2(0, 8) });
        if (Keep.Saves().FirstOrDefault() is { About: { } last } save)
        {
            var go = Ui.Button("Go on where you left off", () => Resume(save.Name), 24);
            go.TooltipText = last.Label;
            box.AddChild(go);
        }
        if (Keep.Seat != null && match == null) box.AddChild(Ui.Button("Back into your match", ComeBack, 24));
        box.AddChild(Ui.Button("Campaign", Campaigns, 24));
        box.AddChild(Ui.Button("New battle", NewBattle, 24));
        box.AddChild(Ui.Button("Play with others", Online, 24));
        box.AddChild(Ui.Button("Special maps", Specials, 20));
        box.AddChild(Ui.Button("Saved games", SavedGames, 20));
        box.AddChild(Ui.Button("Replays", ReplayList, 20));
        box.AddChild(Ui.Button("Settings", SettingsPage, 20));
        box.AddChild(Ui.Button("Stress test", Stress, 17));
        box.AddChild(Ui.Button("Quit", AskToLeave, 17));
        box.AddChild(Ui.Label($"{RenderingServer.GetVideoAdapterName()}   {Renderer}", 14, Ui.Dim));
    }

    /// <summary>An empty page with a heading and a way back.</summary>
    VBoxContainer Page(string title, float wide, Action back = null, string eyebrow = null)
    {
        Fresh();
        var dark = new ColorRect { Color = new Color(0, 0, 0, 0.55f), MouseFilter = Control.MouseFilterEnum.Stop };
        dark.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        sheet.AddChild(dark);
        var mid = new CenterContainer();
        mid.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        sheet.AddChild(mid);
        var p = new PanelContainer { CustomMinimumSize = new Vector2(wide, 0) };
        p.AddThemeStyleboxOverride("panel", Ui.Box("#231a12", "#a5803f", 2, 8, 26, 0.97f));
        mid.AddChild(p);
        var box = new VBoxContainer();
        box.AddThemeConstantOverride("separation", 12);
        p.AddChild(box);
        var top = new HBoxContainer();
        box.AddChild(top);
        var names = new VBoxContainer { SizeFlagsHorizontal = Control.SizeFlags.ExpandFill };
        top.AddChild(names);
        if (eyebrow != null) names.AddChild(Ui.Label(eyebrow, 17, Ui.Dim, Ui.Bold));
        names.AddChild(Ui.Label(title, 46, Ui.Gold, Ui.Title));
        var x = Ui.Back("Back", back ?? First, 18, 90);
        x.SizeFlagsVertical = Control.SizeFlags.ShrinkBegin;
        top.AddChild(x);
        return box;
    }

    static Label Words(string text, float wide, int size = 18, Color? color = null)
    {
        var l = Ui.Label(text, size, color);
        l.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        l.CustomMinimumSize = new Vector2(wide, 0);
        return l;
    }

    static Container Choice(string name, IEnumerable<(string Id, string Label, string Tip)> list, string now, Action<string> pick, float label = 130)
    {
        var row = new HBoxContainer();
        row.AddThemeConstantOverride("separation", 6);
        var l = Ui.Label(name, 18, Ui.Dim);
        l.CustomMinimumSize = new Vector2(label, 0);
        row.AddChild(l);
        var group = new ButtonGroup();
        foreach (var (id, text, tip) in list)
        {
            var b = Ui.Button(text, () => pick(id), 17);
            b.ToggleMode = true;
            b.ButtonGroup = group;
            b.ButtonPressed = id == now;
            b.TooltipText = tip ?? "";
            row.AddChild(b);
        }
        return row;
    }

    static readonly (string, string, string)[] LEVELS = [("easy", "Easy", "They take their time."), ("normal", "Normal", null), ("hard", "Hard", "They are quick, and dig faster than you.")];

    // ---- a new battle ---------------------------------------------------------------------------------

    void NewBattle()
    {
        var c = Settings.Skirmish;
        var data = RuleData.Current;
        var box = Page("New battle", 860);
        var sides = data.Factions.Select(f => (f.Key, f.Value.Name, (string)null)).ToList();
        void Line(string name, IEnumerable<(string, string, string)> list, string now, Action<string> pick) => box.AddChild(Choice(name, list, now, v =>
        {
            pick(v);
            Settings.Save();
        }));
        Line("You are", sides.Append(("watch", "Just watching", "The computer plays all sides.")), c.Side, v => c.Side = v);
        Line("Against", sides.Append(("any", "Anybody", null)), c.Foe, v => c.Foe = v);
        Line("How many", [("1", "One enemy", null), ("2", "Two", "Each for themselves."), ("3", "Three", "Each for themselves."), ("team", "Two against two", "You get an ally.")], c.Opponents, v => c.Opponents = v);
        Line("They play", LEVELS, c.Level, v => c.Level = v);
        Line("Land", MapMaker.Kinds.Select(k => (k.Id, ToyNames.Words(k.Label), ToyNames.Words(k.About))), c.Land, v => c.Land = v);
        Line("Season", data.Seasons.Select(s => (s.Key, ToyNames.Words(s.Value), (string)null)).Append(("any", "Any", null)), c.Season, v => c.Season = v);
        Line("Map", [("small", "Small", null), ("medium", "Medium", null), ("large", "Large", null)], c.Size, v => c.Size = v);
        Line("You start with", [("low", "Little", null), ("medium", "Some", null), ("high", "Plenty", null)], c.Stock, v => c.Stock = v);
        Line("Heroes", [("no", "None", null), ("yes", "One for each side", "Everybody starts with their champion, and can call others at the town hall.")], c.Heroes ? "yes" : "no", v => c.Heroes = v == "yes");
        box.AddChild(new Control { CustomMinimumSize = new Vector2(0, 6) });
        box.AddChild(Ui.Chief("Begin", StartBattle));
    }

    void StartBattle()
    {
        var (g, what) = Settings.Skirmish.Make(Seed());
        Begin(g, what, StartBattle);
    }

    static uint Seed() => Args.TryGetValue("seed", out var s) ? uint.Parse(s) : (uint)new Random().Next(1, 1000000);

    // ---- the campaign -----------------------------------------------------------------------------------

    static readonly Dictionary<string, string> FACES = new() { ["human"] = "thorne", ["orc"] = "gorra", ["loose"] = "wren" };

    static Portrait Face(string who, float size)
    {
        var (faction, type) = Story.Face(who);
        return new Portrait { Faction = faction, Type = type, CustomMinimumSize = new Vector2(size, size) };
    }

    void Campaigns()
    {
        sounds.StopTelling();
        sounds.Music("story");
        var box = Page("Campaign", 1240);
        box.AddChild(Choice("How hard", LEVELS, Settings.TaleLevel, v =>
        {
            Settings.TaleLevel = v;
            Settings.Save();
        }));
        var row = new HBoxContainer();
        row.AddThemeConstantOverride("separation", 26);
        box.AddChild(row);
        foreach (var (side, c) in Story.Told.Campaigns)
        {
            var col = new VBoxContainer { SizeFlagsHorizontal = Control.SizeFlags.ExpandFill };
            col.AddThemeConstantOverride("separation", 7);
            row.AddChild(col);
            var head = new HBoxContainer();
            head.AddThemeConstantOverride("separation", 12);
            col.AddChild(head);
            head.AddChild(Face(FACES[side], 104));
            var words = new VBoxContainer();
            head.AddChild(words);
            words.AddChild(Ui.Label(c.Name, 25, Ui.Gold, Ui.Bold));
            words.AddChild(Words(c.About, 262, 16));
            col.AddChild(new Control { CustomMinimumSize = new Vector2(0, 4) });
            for (int i = 0; i < c.Missions.Length; i++)
            {
                var m = c.Missions[i];
                bool won = Keep.Done.Contains(m.Id), open = won || i == 0 || Keep.Done.Contains(c.Missions[i - 1].Id);
                var b = Ui.Button($"{i + 1}.  {(open ? m.Title : "Not yet reached")}{(won ? "   ✓" : "")}", () => Brief(m.Id), 18);
                b.Alignment = HorizontalAlignment.Left;
                b.Disabled = !open;
                if (open && !won)
                {
                    b.AddThemeStyleboxOverride("normal", Ui.Box("#4a3723", "#e9bf5a", 1, 5, 9));
                    b.Name = "Chief";
                }
                col.AddChild(b);
            }
            if (Keep.Done.Contains(c.Missions[^1].Id)) col.AddChild(Ui.Button("How it ended", () => Finale(side), 18));
        }
    }

    void Brief(string id)
    {
        var (side, i, m) = Story.Told.Find(id);
        var c = Story.Told.Campaigns[side];
        sounds.Music("story");
        var box = Page(m.Title, 1080, Campaigns, $"{c.Name}, mission {i + 1} of {c.Missions.Length}");
        var row = new HBoxContainer();
        row.AddThemeConstantOverride("separation", 26);
        box.AddChild(row);
        var left = new VBoxContainer();
        left.AddThemeConstantOverride("separation", 12);
        row.AddChild(left);
        left.AddChild(Words(m.Brief, 640, 19));
        left.AddChild(Ui.Label("What is to be done", 18, Ui.Gold, Ui.Bold));
        foreach (var goal in m.Goals) left.AddChild(Words("•  " + goal, 640, 18));
        row.AddChild(new TextureRect { Texture = Chart(Story.Map(id)), ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize, CustomMinimumSize = new Vector2(340, 340), SizeFlagsVertical = Control.SizeFlags.ShrinkBegin });
        box.AddChild(Ui.Chief("Begin", () => StartMission(id)));
        sounds.StopTelling();
        sounds.Tell($"{id}_brief");
    }

    void Finale(string side)
    {
        var c = Story.Told.Campaigns[side];
        sounds.Music("story");
        var box = Page("The end", 860, Campaigns, c.Name);
        var row = new HBoxContainer();
        row.AddThemeConstantOverride("separation", 24);
        box.AddChild(row);
        row.AddChild(Face(FACES[side], 200));
        row.AddChild(Words(c.End, 580, 20));
        box.AddChild(Ui.Chief("All missions", Campaigns, 22));
        sounds.StopTelling();
        sounds.Tell($"{side}_end");
    }

    void StartMission(string id)
    {
        var s = Story.Map(id);
        string hard = Settings.TaleLevel;
        Begin(Game.Play(s, Seed(), s.MissionSeats(hard), hard, s.FirstPerson), new About { Label = Story.Told.LabelOf(id), Kind = "mission", Id = id, Level = hard }, () => StartMission(id));
    }

    /// <summary>An old sea chart of the map: coasts and woods, but nobody's camps.</summary>
    static ImageTexture Chart(Scenario s)
    {
        const int K = 6;
        int n = s.Size;
        var tiles = Pack.Open(s.Tiles, n * n);
        T At(int x, int y) => (T)tiles[Math.Clamp(y, 0, n - 1) * n + Math.Clamp(x, 0, n - 1)];
        var image = Image.CreateEmpty(n * K, n * K, false, Image.Format.Rgb8);
        for (int y = 0; y < n; y++)
            for (int x = 0; x < n; x++)
            {
                bool Near(int r) => At(x + r, y) != T.Water || At(x - r, y) != T.Water || At(x, y + r) != T.Water || At(x, y - r) != T.Water;
                var c = At(x, y) switch
                {
                    T.Water => new Color(Near(1) ? "#4d6c74" : Near(2) ? "#86acb5" : "#6f97a3"),
                    T.Tree => new Color("#9aa066"),
                    T.Rock => new Color("#a08d6c"),
                    T.Grass => new Color("#d9c391"),
                    _ => new Color("#cdb481"),
                };
                float far = new Vector2(x + 0.5f - n / 2f, y + 0.5f - n / 2f).Length() / n;
                image.FillRect(new Rect2I(x * K, y * K, K, K), c.Lerp(new Color("#3c240c"), Mathf.Clamp((far - 0.35f) * 1.2f, 0, 0.5f)));
            }
        return ImageTexture.CreateFromImage(image);
    }

    // ---- special maps ------------------------------------------------------------------------------------

    void Specials()
    {
        var box = Page("Special maps", 900);
        box.AddChild(Choice("How hard", LEVELS, Settings.TaleLevel, v =>
        {
            Settings.TaleLevel = v;
            Settings.Save();
        }));
        foreach (var m in Story.Told.Maps)
        {
            var row = new HBoxContainer();
            row.AddThemeConstantOverride("separation", 20);
            box.AddChild(row);
            row.AddChild(new TextureRect { Texture = Chart(Story.Map(m.Id)), ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize, CustomMinimumSize = new Vector2(110, 110) });
            var words = new VBoxContainer { SizeFlagsHorizontal = Control.SizeFlags.ExpandFill };
            row.AddChild(words);
            words.AddChild(Ui.Label(m.Name, 23, Ui.Gold, Ui.Bold));
            words.AddChild(Words(m.Description + (m.Levels ? "" : " The same for everybody, however hard you like it."), 540, 17));
            var b = Ui.Chief("Play", () => StartSpecial(m.Id), 20, 100);
            b.SizeFlagsVertical = Control.SizeFlags.ShrinkCenter;
            row.AddChild(b);
        }
    }

    void StartSpecial(string id)
    {
        var m = Story.Told.Maps.First(x => x.Id == id);
        var s = Story.Map(id);
        string hard = m.Levels ? Settings.TaleLevel : "normal";
        Begin(Game.Play(s, Seed(), s.MapSeats(hard), hard, s.FirstPerson), new About { Label = m.Name, Kind = "map", Id = id, Level = hard }, () => StartSpecial(id));
    }

    // ---- saved games and replays ---------------------------------------------------------------------------

    static string Clock(double s) => $"{(int)s / 60}:{(int)s % 60:00}";

    void Shelf(string title, string empty, List<(string Name, About About)> list, string verb, Action<string> open, Action<string> drop)
    {
        var box = Page(title, 860);
        if (list.Count == 0) box.AddChild(Words(empty, 760));
        foreach (var (name, a) in list)
        {
            var row = new HBoxContainer();
            row.AddThemeConstantOverride("separation", 10);
            box.AddChild(row);
            var l = Ui.Label(a.Label, 19);
            l.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
            l.ClipText = true;
            row.AddChild(l);
            row.AddChild(Ui.Label($"{(name == "auto" ? "by itself, " : "")}{(a.Result == null ? "" : a.Result + " after ")}{Clock(a.Time)}   {a.When:d MMM HH:mm}", 16, Ui.Dim));
            row.AddChild(Ui.Chief(verb, () =>
            {
                try
                {
                    open(name);
                }
                catch (Exception e)
                {
                    GD.PushWarning(e.ToString());
                    l.Text = "This one is damaged, or from another version of the game.";
                }
            }, 17));
            row.AddChild(Ui.Button("Delete", () =>
            {
                drop(name);
                row.QueueFree();
            }, 15));
        }
    }

    void SavedGames() => Shelf("Saved games", "Nothing saved yet. In a battle, press F5, or open the menu with Escape. The game also saves by itself every few minutes.", Keep.Saves(), "Play", Resume, Keep.DropSave);
    void ReplayList() => Shelf("Replays", "The last battles you play turn up here by themselves, to be watched again.", Keep.Replays(), "Watch", n => Watch(Keep.LoadReplay(n), Keep.Replays().First(r => r.Name == n).About), Keep.DropReplay);

    void Resume(string slot)
    {
        var a = Keep.Saves().First(s => s.Name == slot).About;
        Begin(Keep.Load(slot), a, a.Kind == "mission" ? () => StartMission(a.Id) : a.Kind == "map" ? () => StartSpecial(a.Id) : StartBattle);
        battle.Hud.Say("The game goes on.");
    }

    /// <summary>All drawn signs side by side, to look them over.</summary>
    void Signs()
    {
        var grid = new GridContainer { Columns = 10 };
        Page("Signs", 900).AddChild(grid);
        foreach (var s in "move stop hold attack patrol harvest return build build2 repair cancel rally weapons armor lore unload explore keg sell buy mend duck lightfall frenzy bones mire bark lullaby hush guard powder warcry storm bloom volley".Split(' '))
            grid.AddChild(new Glyph { Sign = s, Team = Look.Team(0), CustomMinimumSize = new Vector2(96, 96), TooltipText = s });
    }

    void SettingsPage()
    {
        var box = Page("Settings", 560);
        box.AddChild(SettingsRow.Make(scenery));
    }

    // ---- into the battle, and out of it ---------------------------------------------------------------------

    void Begin(Game g, About what, Action again, NetMatch net = null)
    {
        bool watch = what.Kind == "watch";
        Finish();
        Clear();
        sounds.StopTelling();
        about = what;
        ended = false;
        recorder = watch ? null : new Recorder(g);
        recording = $"{DateTime.Now:yyyyMMdd-HHmmss}";
        saveAgain = 180;
        var b = Show(new Battle(g, false, sounds) { Watching = watch, Net = net });
        var hud = new Hud(b) { Type = Type, HostsOthers = () => Needed, About = what, Leave = net != null ? LeaveMatch : () => Title(what.Kind switch { "mission" => Campaigns, "map" => Specials, _ => null }), Again = again };
        if (what.Kind == "mission")
        {
            hud.NextLabel = Story.Told.Next(what.Id) != null ? "Next mission" : "How it ends";
            hud.Next = () => Title(Story.Told.Next(what.Id) is { } n ? () => Brief(n) : () => Finale(Story.Told.Find(what.Id).Side));
        }
        b.AddChild(hud);
        sounds.Around(g.Map.Season == "summer" ? b.Coast ? "sea" : "meadow" : "land_" + g.Map.Season);
        b.Over = team =>
        {
            bool won = team == g.Players[b.Me].Team;
            End(won);
            if (watch)
            {
                hud.End(true);
                return;
            }
            sounds.Music(won ? "victory" : "defeat");
            sounds.Around(null);
            sounds.Later(1.2, () => sounds.Say($"{g.Players[b.Me].Faction}_herald", won ? "victory" : "defeat", 3));
            hud.End(won);
        };
        if (!watch && what.Kind == "battle" && g.Time < 1) sounds.Later(0.9, () => sounds.Say($"{g.Players[b.Me].Faction}_herald", "start", 2));
    }

    void End(bool won)
    {
        if (ended || about == null) return;
        ended = true;
        about.Result = won ? "won" : "lost";
        if (won && about.Kind == "mission") Keep.MarkDone(about.Id);
        if (Args.Count == 0 && about.Kind != "watch") Keep.DropSave("auto");
    }

    /// <summary>Keeps what was played, before something else begins.</summary>
    void Finish()
    {
        if (battle != null && about != null && recorder != null && Args.Count == 0 && battle.Game.Time > 30)
        {
            if (!ended && battle.Game.Winner == null && battle.Net == null) Keep.Save("auto", battle.Game, about);
            Keep.SaveReplay(recording, recorder, battle.Game, about);
        }
        recorder = null;
        about = null;
    }

    public override void _Process(double delta)
    {
        if (leaving) return;
        MindOthers(delta);
        if (battle?.Net != null || recorder == null || ended || Args.Count > 0 || battle == null || battle.Frozen || (saveAgain -= delta) > 0) return;
        saveAgain = 180;
        if (battle.Game.Winner == null) Keep.Save("auto", battle.Game, about);
    }

    void Watch(Replay r, About what, Vector3? at = null, double speed = 1)
    {
        Finish();
        Clear();
        sounds.StopTelling();
        var b = Show(new Battle(r.Game, false, sounds) { Watching = true, Replay = r, Speed = speed });
        var hud = new Hud(b) { About = what, Leave = () => Title(ReplayList), Again = () => Watch(Keep.LoadReplay(Keep.Replays()[0].Name), what) };
        hud.Again = null;
        hud.Seek = tick =>
        {
            int me = b.Me;
            if (!r.Seek(tick))
            {
                b.Skipped();
                return;
            }
            // A jump back is another game: show it from where the view is now.
            r.Game.LocalPlayer = me;
            Watch(r, what, b.Rig.Target, b.Speed);
        };
        hud.TakeOver = () =>
        {
            var g = r.TakeOver(b.Me);
            Begin(g, new About { Label = what.Label, Kind = what.Kind, Id = what.Id, Level = what.Level }, what.Kind == "mission" ? () => StartMission(what.Id) : what.Kind == "map" ? () => StartSpecial(what.Id) : StartBattle);
        };
        b.AddChild(hud);
        if (at is Vector3 v) b.Rig.CentreOn(v.X, v.Z);
        sounds.Around(r.Game.Map.Season == "summer" ? b.Coast ? "sea" : "meadow" : "land_" + r.Game.Map.Season);
        b.Over = _ => hud.End(true);
    }
}

/// <summary>A picture of somebody, as soon as it is developed.</summary>
public sealed partial class Portrait : TextureRect
{
    public string Faction, Type;

    public Portrait()
    {
        ExpandMode = ExpandModeEnum.IgnoreSize;
        MouseFilter = MouseFilterEnum.Ignore;
        SizeFlagsVertical = SizeFlags.ShrinkBegin;
    }

    public override void _Process(double delta)
    {
        if (Texture != null || Faction == null) return;
        Texture = Ui.Picture(Faction, Type, Faction switch { "orc" => 1, "elf" => 2, _ => 0 });
    }
}
