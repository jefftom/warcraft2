// What lies over the picture: stores, the small map, who is picked, and the orders they take.
using System;
using System.Collections.Generic;
using System.Linq;
using Godot;
using Kop.Rules;

namespace Kop;

public sealed class Act
{
    public string Name, Desc = "", Key = "", Sign, Picture;
    public Cost Cost;
    public int Food;
    public Func<Refusal> Refuse;
    public Action Do;
    public bool On;
    public float Wait; // how much of a pause is left, 0 to 1
    public int Slot = -1, Tier = 1;
}

public sealed partial class Hud : CanvasLayer
{
    readonly Battle battle;
    Game G => battle.Game;
    Controls C => battle.Controls;
    Player Me => G.Players[battle.Me];
    string Side => Me.Faction;

    Control root;
    Label gold, wood, oil, food, clock, tipName, tipText, tipCost, hoverText, hint;
    Button idle;
    HBoxContainer pickBox;
    PanelContainer tip;
    VBoxContainer messages;
    readonly List<(Label l, double t)> said = [];
    readonly Button[] slots = new Button[9];
    List<Act> acts = [];
    SmallMap map;
    Vector2? alarm;
    double alarmAt = -100, now;
    bool dirty = true;
    double refresh;
    public bool EdgeScroll = true;
    readonly List<Control> oilRow = [];
    public Action Leave;
    Control menu;
    /// <summary>Opens letters on the screen for a field, for somebody without keys.</summary>
    public Action<LineEdit> Type;
    /// <summary>Whether others meet on this computer.</summary>
    public Func<bool> HostsOthers;
    PanelContainer notice;
    Label noticeText;
    LineEdit line;
    /// <summary>The menu, or whatever else lies over the battle and wants an answer.</summary>
    public Control Front => menu;

    public Hud(Battle battle)
    {
        this.battle = battle;
        battle.Hud = this;
        Layer = 5;
    }

    public override void _Ready()
    {
        Ui.Load();
        root = new Control { Theme = Ui.Theme, MouseFilter = Control.MouseFilterEnum.Ignore };
        root.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        AddChild(root);
        root.AddChild(new DragBox(battle));
        MakeTop();
        MakeBottom();
        MakeTale();
        MakeTalk();
        C.Changed = () => dirty = true;
        ProcessMode = ProcessModeEnum.Always;
    }

    void MakeTop()
    {
        var bar = new PanelContainer { MouseFilter = Control.MouseFilterEnum.Stop };
        bar.AddThemeStyleboxOverride("panel", new StyleBoxFlat { BgColor = new Color(0.10f, 0.075f, 0.05f, 0.92f), BorderColor = new Color("#6d5330"), BorderWidthBottom = 2, ContentMarginLeft = 18, ContentMarginRight = 10, ContentMarginTop = 4, ContentMarginBottom = 5 });
        bar.SetAnchorsPreset(Control.LayoutPreset.TopWide);
        root.AddChild(bar);
        var row = new HBoxContainer();
        row.AddThemeConstantOverride("separation", 10);
        bar.AddChild(row);
        Label Store(Color c, string tip, bool square = false)
        {
            row.AddChild(new Coin { Paint = c, Square = square, CustomMinimumSize = new Vector2(20, 24), TooltipText = tip });
            var l = Ui.Label("", 21, null, Ui.Bold);
            l.CustomMinimumSize = new Vector2(74, 0);
            row.AddChild(l);
            return l;
        }
        gold = Store(new Color("#f2c33c"), "Gold");
        wood = Store(new Color("#a8713f"), "Lumber", true);
        oil = Store(new Color("#3a3440"), "Oil");
        oilRow.Add((Control)row.GetChild(row.GetChildCount() - 2));
        oilRow.Add(oil);
        food = Store(new Color("#d9c08a"), "Food: used / there is");
        row.AddChild(new Control { SizeFlagsHorizontal = Control.SizeFlags.ExpandFill, MouseFilter = Control.MouseFilterEnum.Ignore });
        clock = Ui.Label("0:00", 18, Ui.Dim);
        row.AddChild(clock);
        idle = Ui.Button("", () => C.NextIdle(), 16);
        idle.TooltipText = "Go to the next worker with nothing to do (I)";
        row.AddChild(idle);
        row.AddChild(Ui.Button("Menu", Menu, 16));
    }

    void MakeBottom()
    {
        const int H = 206;
        PanelContainer Panel(Control.LayoutPreset at, float x0, float x1)
        {
            var p = new PanelContainer { MouseFilter = Control.MouseFilterEnum.Stop };
            p.SetAnchorsPreset(at);
            p.OffsetTop = -H;
            p.OffsetBottom = 0;
            p.OffsetLeft = x0;
            p.OffsetRight = x1;
            root.AddChild(p);
            return p;
        }
        var left = Panel(Control.LayoutPreset.BottomLeft, 0, 210);
        map = new SmallMap(battle) { Name = "SmallMap", CustomMinimumSize = new Vector2(186, 182) };
        left.AddChild(map);

        var mid = Panel(Control.LayoutPreset.BottomLeft, 214, 760);
        pickBox = new HBoxContainer { MouseFilter = Control.MouseFilterEnum.Ignore };
        pickBox.AddThemeConstantOverride("separation", 14);
        mid.AddChild(pickBox);

        var right = Panel(Control.LayoutPreset.BottomRight, -262, 0);
        right.OffsetTop = -H - 24;
        var grid = new GridContainer { Columns = 3, MouseFilter = Control.MouseFilterEnum.Ignore };
        grid.AddThemeConstantOverride("h_separation", 5);
        grid.AddThemeConstantOverride("v_separation", 5);
        right.AddChild(grid);
        for (int i = 0; i < 9; i++)
        {
            int k = i;
            var b = new Button { CustomMinimumSize = new Vector2(76, 66), FocusMode = Control.FocusModeEnum.None, ClipContents = true };
            b.Pressed += () => Press(k);
            b.MouseEntered += () => Tip(k);
            b.MouseExited += () => tip.Visible = false;
            slots[i] = b;
            grid.AddChild(b);
        }

        tip = new PanelContainer { Visible = false, MouseFilter = Control.MouseFilterEnum.Ignore };
        tip.SetAnchorsPreset(Control.LayoutPreset.BottomRight);
        tip.GrowVertical = Control.GrowDirection.Begin;
        tip.GrowHorizontal = Control.GrowDirection.Begin;
        tip.OffsetBottom = tip.OffsetTop = -H - 30;
        tip.OffsetRight = -6;
        tip.OffsetLeft = -306;
        root.AddChild(tip);
        var box = new VBoxContainer();
        box.AddThemeConstantOverride("separation", 2);
        tip.AddChild(box);
        box.AddChild(tipName = Ui.Label("", 19, Ui.Gold, Ui.Bold));
        box.AddChild(tipCost = Ui.Label("", 17, Ui.Paper, Ui.Bold));
        box.AddChild(tipText = Ui.Label("", 16, Ui.Paper));
        tipText.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        tipText.CustomMinimumSize = new Vector2(280, 0);

        messages = new VBoxContainer { MouseFilter = Control.MouseFilterEnum.Ignore, Alignment = BoxContainer.AlignmentMode.End };
        messages.SetAnchorsPreset(Control.LayoutPreset.BottomLeft);
        messages.OffsetTop = -H - 170;
        messages.OffsetBottom = -H - 14;
        messages.OffsetLeft = 18;
        messages.OffsetRight = 700;
        root.AddChild(messages);

        hoverText = Ui.Label("", 17, Ui.Paper);
        hoverText.SetAnchorsPreset(Control.LayoutPreset.TopLeft);
        hoverText.Position = new Vector2(18, 44);
        hoverText.AddThemeConstantOverride("outline_size", 5);
        hoverText.AddThemeColorOverride("font_outline_color", new Color(0, 0, 0, 0.7f));
        root.AddChild(hoverText);

        hint = Ui.Label("", 19, new Color("#fff0c0"), Ui.Bold);
        hint.SetAnchorsPreset(Control.LayoutPreset.CenterTop);
        hint.GrowHorizontal = Control.GrowDirection.Both;
        hint.OffsetTop = 48;
        hint.AddThemeConstantOverride("outline_size", 6);
        hint.AddThemeColorOverride("font_outline_color", new Color(0, 0, 0, 0.75f));
        root.AddChild(hint);
    }

    // ---- the others in a match ------------------------------------------------------------------------

    void MakeTalk()
    {
        notice = new PanelContainer { Visible = false, MouseFilter = Control.MouseFilterEnum.Ignore };
        notice.AddThemeStyleboxOverride("panel", Ui.Box("#1d150e", "#a5803f", 2, 8, 14, 0.92f));
        notice.SetAnchorsPreset(Control.LayoutPreset.CenterTop);
        notice.GrowHorizontal = Control.GrowDirection.Both;
        notice.OffsetTop = 110;
        root.AddChild(notice);
        notice.AddChild(noticeText = Ui.Label("", 22, Ui.Gold, Ui.Bold));
        noticeText.HorizontalAlignment = HorizontalAlignment.Center;
        line = new LineEdit { Visible = false, MaxLength = 200, PlaceholderText = "To all: Enter sends it, Escape leaves it" };
        line.AddThemeFontSizeOverride("font_size", 20);
        line.SetAnchorsPreset(Control.LayoutPreset.BottomLeft);
        line.OffsetLeft = 18;
        line.OffsetRight = 640;
        line.OffsetTop = -262;
        line.OffsetBottom = -222;
        line.TextSubmitted += t =>
        {
            if (t.Trim() != "") battle.Net?.Chat(t.Trim());
            CloseLine();
        };
        line.GuiInput += e =>
        {
            if (e is not InputEventKey { Pressed: true, Keycode: Key.Escape }) return;
            line.AcceptEvent();
            CloseLine();
        };
        line.FocusExited += CloseLine;
        root.AddChild(line);
    }

    /// <summary>Somebody's connection broke, or the like: it stays there until that is over.</summary>
    public void Notice(string text)
    {
        notice.Visible = text != null;
        if (text != null && noticeText.Text != text)
        {
            noticeText.Text = text;
            notice.ResetSize();
        }
    }

    public string Noticed => notice.Visible ? noticeText.Text : null;
    public bool Writing => line.Visible;
    public LineEdit FindLine() => line;
    public bool Heard(string part) => said.Exists(s => s.l.Text.Contains(part));

    /// <summary>A line to write to the others.</summary>
    public void Write()
    {
        if (battle.Net == null) return;
        line.Clear();
        if (Pad.At != null)
        {
            Type?.Invoke(line);
            return;
        }
        line.Visible = true;
        messages.OffsetBottom = -274;
        line.Edit();
    }

    void CloseLine()
    {
        if (!line.Visible) return;
        line.Visible = false;
        messages.OffsetBottom = -220;
        line.Clear();
    }

    // ---- telling things ------------------------------------------------------------------------------

    public string LastSaid;

    public void Say(string text)
    {
        LastSaid = text;
        if (said.Count > 0 && said[^1].l.Text == text)
        {
            said[^1] = (said[^1].l, now);
            return;
        }
        var l = Ui.Label(text, 19, new Color("#fff0c0"), Ui.Bold);
        l.AddThemeConstantOverride("outline_size", 6);
        l.AddThemeColorOverride("font_outline_color", new Color(0, 0, 0, 0.75f));
        messages.AddChild(l);
        said.Add((l, now));
        if (said.Count <= 5) return;
        said[0].l.QueueFree();
        said.RemoveAt(0);
    }

    public void Alarm(float x, float y)
    {
        alarm = new Vector2(x, y);
        alarmAt = now;
    }

    public void LookAtAlarm()
    {
        if (alarm is Vector2 a) battle.Rig.CentreOn(a.X, a.Y);
    }

    public (Vector2 at, double age)? Alarmed => alarm is Vector2 a && now - alarmAt < 6 ? (a, now - alarmAt) : null;

    public void Pointer(Entity e)
    {
        hoverText.Text = e == null ? "" : e.Owner < 0 ? $"{e.Def.Name}: {(e.Type == "oilpatch" ? $"{(e as Building)?.Oil} oil" : $"{(e as Building)?.Gold} gold left")}" : $"{e.Def.Name}  {Math.Ceiling(e.Hp)}/{e.MaxHp}{(e.Owner == battle.Me ? "" : $"  ({ToyNames.Words(G.Players[e.Owner].Name)})")}";
        hint.Text = C.Aiming switch
        {
            Aim.None => "",
            Aim.Build => $"Where should the {G.Defs(battle.Me).Buildings[C.BuildType].Name} go?   {(Pad.At == null ? "Right-click" : Pad.Keys.B)} to leave it",
            Aim.Attack => "Attack whom, or march where?",
            Aim.Harvest => "Which mine, or which trees?",
            Aim.Repair => "Mend what?",
            Aim.Unload => "Land them on which shore?",
            Aim.Blast => "Blow up what?",
            Aim.Spell => $"{RuleData.Current.Spells[C.BuildType].Name}: {(RuleData.Current.Spells[C.BuildType].Target switch { "friend" => "on which friend?", "foe" => "on which enemy?", _ => "where?" })}",
            Aim.Ability => "Where?",
            _ => "Where to?",
        };
    }

    // ---- the orders -------------------------------------------------------------------------------------

    List<Act> Orders()
    {
        var list = new List<Act>();
        if (battle.Watching) return list;
        var units = C.Mine;
        var defs = G.Defs(battle.Me);
        Act Aimed(string name, string sign, string key, Aim a, string desc, int slot) => new() { Name = name, Sign = sign, Key = key, Desc = desc, On = C.Aiming == a, Slot = slot, Do = () => C.StartAim(a) };
        if (C.Aiming != Aim.None)
        {
            list.Add(new Act { Name = "Cancel", Sign = "cancel", Key = "Escape", Slot = 8, Do = C.Cancel });
            return list;
        }
        if (units.Count > 0)
        {
            int[] ids = units.Select(u => u.Id).ToArray();
            bool workers = units.Exists(u => u.IsWorker);
            if (C.BuildMenu && workers)
            {
                foreach (var type in RuleData.Current.BuildMenus[C.BuildPage])
                {
                    if (Me.Locked.Contains(type)) continue;
                    list.Add(Site(type));
                }
                list.Add(new Act { Name = "Back", Sign = "cancel", Key = "Escape", Slot = 8, Do = C.Cancel });
                return Seated(list);
            }
            list.Add(Aimed("Move", "move", "M", Aim.Move, "Walk there without stopping for anybody.", 0));
            list.Add(new Act { Name = "Stop", Sign = "stop", Key = "S", Desc = "Leave off whatever they are doing.", Slot = 1, Do = () => C.Issue(new Command { T = "stop", Ids = ids }) });
            bool tankers = units.Exists(u => u.IsTanker), scouts = units.Exists(u => u.Def.Scout);
            bool soldiers = units.Exists(u => u.IsMilitary && !u.IsBomb);
            if (units.Exists(u => u.Def.Damage > 0)) list.Add(Aimed("Attack", "attack", "A", Aim.Attack, "Attack somebody, or march and fight whoever is met on the way.", 2));
            if (workers || tankers)
            {
                list.Add(Aimed("Harvest", "harvest", "H", Aim.Harvest, workers ? "Dig in a mine or fell trees. A right-click on either does the same." : "Fetch oil from one of your platforms. A right-click on it does the same.", 3));
                if (units.Exists(u => u.Carry != Res.None)) list.Add(new Act { Name = "Deliver", Sign = "return", Key = "G", Desc = "Bring home what they carry.", Slot = 5, Do = () => C.Issue(new Command { T = "return", Ids = ids }) });
            }
            if (workers)
            {
                list.Add(Aimed("Repair", "repair", "R", Aim.Repair, "Mend a building, a ship, an engine or a scout of the air for less than half the price of a new one.", 4));
                Act Page(string name, string key, int page, string desc, int slot) => new()
                {
                    Name = name, Sign = page == 0 ? "build" : "build2", Key = key, Desc = desc, Slot = slot,
                    Do = () =>
                    {
                        C.BuildMenu = true;
                        C.BuildPage = page;
                        dirty = true;
                    },
                };
                list.Add(Page("Build", "B", 0, "Show what can be built.", 6));
                if (RuleData.Current.BuildMenus[1].Any(t => !Me.Locked.Contains(t))) list.Add(Page("Build more", "V", 1, "Shipyards, foundries, lofts, halls of magic and walls.", 7));
            }
            else if (tankers && !Me.Locked.Contains("oilplatform")) list.Add(Site("oilplatform"));
            // Heroes and casters.
            var hero = units.Where(u => u.Def.Ability != null).OrderBy(u => u.Recharge).FirstOrDefault();
            if (hero?.Def.Ability is { } gift)
                list.Add(new Act
                {
                    Name = gift.Name, Sign = gift.Id, Key = gift.Hotkey, Desc = gift.Desc, On = C.Aiming == Aim.Ability,
                    Wait = (float)(hero.Recharge / gift.Cooldown),
                    Refuse = () => hero.Recharge > 0 ? new Refusal($"Ready again in {Math.Ceiling(hero.Recharge)} seconds.") : null,
                    Do = () =>
                    {
                        if (gift.Range != null) C.StartAim(Aim.Ability, who: hero.Id, radius: (float)gift.Radius);
                        else C.Issue(new Command { T = "cast", Ids = [hero.Id], X = hero.Tx, Y = hero.Ty });
                    },
                });
            foreach (var id in units.Where(u => u.Def.Spells.Length > 0).Select(u => u.Def.Spells).FirstOrDefault() ?? [])
            {
                var spell = RuleData.Current.Spells[id];
                Unit Caster() => C.Mine.Where(u => Array.IndexOf(u.Def.Spells, id) >= 0).OrderBy(u => u.Order?.Type == OrderType.Cast ? 1 : 0).ThenByDescending(u => u.Mana).FirstOrDefault();
                list.Add(new Act { Name = spell.Name, Sign = id, Key = spell.Hotkey, Desc = $"{spell.Desc}\n{spell.Mana} mana.", Refuse = () => Caster() is { } w ? G.RefuseSpell(w, id) : null, Do = () => C.StartAim(Aim.Spell, id, Caster()?.Id ?? 0, (float)spell.Radius) });
            }
            if (units.Exists(u => u.IsBomb)) list.Add(Aimed("Blow up", "keg", "X", Aim.Blast, "One barrow after the other rolls there and goes off: trees, rocks, walls, or whoever is there by then.", 3));
            if (units.Exists(u => u.IsTransport)) list.Add(new Act { Name = "Land passengers", Sign = "unload", Key = "U", Desc = "Click the shore where everybody should get off. A right-click on land does the same.", On = C.Aiming == Aim.Unload, Refuse = () => C.Mine.Exists(u => u.Cargo.Count > 0) ? null : new Refusal("Nobody is on board."), Do = () => C.StartAim(Aim.Unload) });
            if (scouts) list.Add(new Act { Name = "Explore", Sign = "explore", Key = "E", Desc = "Fly to whatever nobody has seen yet, one corner of the map after the other.", Do = () => C.Issue(new Command { T = "explore", Ids = ids }) });
            if (soldiers || scouts) list.Add(Aimed("Patrol", "patrol", "P", Aim.Patrol, "Back and forth between here and there, attacking whoever turns up.", -1));
            if (soldiers) list.Add(new Act { Name = "Hold", Sign = "hold", Key = "H", Desc = "Stay on the spot, whatever happens.", Do = () => C.Issue(new Command { T = "hold", Ids = ids }) });
            return Seated(list);
        }
        if (C.House is { } b && b.Owner == battle.Me)
        {
            if (b.Constructing)
            {
                list.Add(new Act { Name = "Give up", Sign = "cancel", Key = "Escape", Desc = "Take the site down for three quarters of the price.", Slot = 8, Do = () => C.Issue(new Command { T = "abort", Id = b.Id }) });
                return list;
            }
            if (b.Def.Wall)
            {
                list.Add(new Act { Name = "Take down", Sign = "cancel", Key = "X", Desc = "Makes way here. Nothing is paid back.", Slot = 8, Do = () => C.Issue(new Command { T = "raze", Id = b.Id }) });
                return list;
            }
            foreach (var type in b.Def.Trains)
            {
                var d = defs.Units[type];
                if ((d.Hero && !G.Heroes) || Me.Locked.Contains(type)) continue;
                list.Add(new Act { Name = d.Name, Picture = type, Key = d.Hotkey, Desc = d.Hero ? $"{d.Desc} {d.Ability.Name}: {d.Ability.Desc}" : d.Desc, Cost = d.Cost, Food = d.Food, Refuse = () => G.RefuseTrain(b, type), Do = () => C.Issue(new Command { T = "train", Id = b.Id, Type = type }) });
            }
            foreach (var type in b.Def.Research)
            {
                var d = defs.Research[type];
                int level = Me.Upgrades[type];
                if (level >= d.Levels.Length) continue;
                list.Add(new Act { Name = $"{d.Name} {level + 1}", Sign = type, Key = d.Hotkey, Desc = d.Desc, Cost = d.Levels[level], Refuse = () => G.RefuseResearch(b, type), Do = () => C.Issue(new Command { T = "research", Id = b.Id, Type = type }) });
            }
            if (b.Def.Keep is { } keep && !G.KeepLocked(b))
                list.Add(new Act { Name = $"Turn into a {keep.Name}", Picture = b.Type, Tier = 2, Key = keep.Hotkey, Desc = keep.Desc, Cost = new Cost { Gold = keep.Cost.Gold, Wood = keep.Cost.Wood, Oil = keep.Cost.Oil, Time = keep.Time }, Slot = 7, Refuse = () => G.RefuseKeep(b), Do = () => C.Issue(new Command { T = "keep", Id = b.Id }) });
            if (b.Type == "townhall")
            {
                var t = RuleData.Current.Trade;
                Act Deal(string res, string name, string key, bool buy, int slot) => new()
                {
                    Name = $"{(buy ? "Buy" : "Sell")} {name}", Sign = buy ? "buy" : res == "oil" ? "selloil" : "sell", Key = key, Slot = slot, Cost = buy ? new Cost { Gold = t.Price[res] } : null,
                    Desc = buy ? $"Get {t.Lot} {name}. A steep price, but it is all there is when the last tree is gone." : $"{t.Lot} {name} for {t.Gold[res]} gold. A poor price, but it is all there is when the mines are empty.",
                    Refuse = () => G.RefuseTrade(b, res, buy), Do = () => C.Issue(new Command { T = "trade", Id = b.Id, Res = res, Buy = buy }),
                };
                list.Add(Deal("wood", "lumber", "L", false, 3));
                if (Me.Oil > 0) list.Add(Deal("oil", "oil", "O", false, 4));
                list.Add(Deal("wood", "lumber", "B", true, 5));
            }
            if (b.Def.Trains.Length > 0) list.Add(Aimed("Meeting place", "rally", "Y", Aim.Rally, "Where new people go. A right-click on the map does the same.", 6));
            if (b.Queue.Count > 0) list.Add(new Act { Name = "Cancel the last", Sign = "cancel", Key = "Escape", Desc = "Paid back in full.", Slot = 8, Do = () => C.Issue(new Command { T = "cancel", Id = b.Id }) });
        }
        return Seated(list);
    }

    Act Site(string type)
    {
        var d = G.Defs(battle.Me).Buildings[type];
        return new Act { Name = d.Name, Picture = type, Key = d.Hotkey, Desc = d.Desc + (d.Wall ? " Drag to lay a line of it." : ""), Cost = new Cost { Gold = d.Cost.Gold, Wood = d.Cost.Wood, Oil = d.Cost.Oil, Time = d.Time }, Refuse = () => G.RefuseBuildType(battle.Me, type), Do = () => C.StartAim(Aim.Build, type) };
    }

    /// <summary>Whoever has no button of their own yet gets the next free one.</summary>
    static List<Act> Seated(List<Act> list)
    {
        foreach (var a in list)
        {
            if (a.Slot >= 0) continue;
            for (int i = 0; i < 9 && a.Slot < 0; i++) if (!list.Exists(o => o.Slot == i)) a.Slot = i;
        }
        return list;
    }

    public IReadOnlyList<Act> Shown => acts;
    public Rect2 SlotAt(int slot) => slots[slot].GetGlobalRect();

    /// <summary>What a mouse does by clicking the button.</summary>
    public void Give(int slot)
    {
        if (dirty) ShowOrders();
        Press(slot);
    }

    int pointed = -1;

    /// <summary>Tells about the order that a controller points at. With -1, it points at none any more.</summary>
    public void Point(int slot)
    {
        if (slot == pointed) return;
        pointed = slot;
        if (slot >= 0) Tip(slot);
        else tip.Visible = false;
    }

    void Press(int slot)
    {
        var a = acts.Find(x => x.Slot == slot);
        if (a == null) return;
        var why = a.Refuse?.Invoke();
        if (why != null)
        {
            Say(ToyNames.Words(why.Message));
            battle.Sounds?.Play("error");
            if (why.Cue != "") battle.Sounds?.Say($"{Side}_herald", why.Cue, 2);
            return;
        }
        a.Do();
        dirty = true;
    }

    /// <summary>Whether there was an order on that key.</summary>
    public bool Hotkey(string key)
    {
        if (menu != null)
        {
            CloseMenu();
            return true;
        }
        // The buttons may be a moment behind what has just been picked.
        if (dirty) ShowOrders();
        var a = acts.Find(x => x.Key == key);
        if (a != null) Press(a.Slot);
        return a != null;
    }

    void Tip(int slot)
    {
        var a = acts.Find(x => x.Slot == slot);
        tip.Visible = a != null;
        if (a == null) return;
        tipName.Text = a.Name + (a.Key is "" or "Escape" || Pad.At != null ? "" : $"  [{a.Key}]");
        var cost = new List<string>();
        if (a.Cost?.Gold > 0) cost.Add($"{a.Cost.Gold} gold");
        if (a.Cost?.Wood > 0) cost.Add($"{a.Cost.Wood} lumber");
        if (a.Cost?.Oil > 0) cost.Add($"{a.Cost.Oil} oil");
        if (a.Food > 0) cost.Add($"{a.Food} food");
        if (a.Cost?.Time > 0) cost.Add($"{a.Cost.Time:0} s");
        tipCost.Text = string.Join("   ", cost);
        tipCost.Visible = cost.Count > 0;
        var why = a.Refuse?.Invoke();
        tipText.Text = why != null ? $"{a.Desc}\n{ToyNames.Words(why.Message)}" : a.Desc;
        tipText.AddThemeColorOverride("font_color", why != null ? Ui.Bad : Ui.Paper);
        tipText.Visible = tipText.Text != "";
        tip.ResetSize();
        tip.OffsetTop = tip.OffsetBottom;
    }

    void ShowOrders()
    {
        acts = battle.Game.Winner != null ? [] : Orders();
        for (int i = 0; i < 9; i++)
        {
            var b = slots[i];
            foreach (var c in b.GetChildren()) c.QueueFree();
            var a = acts.Find(x => x.Slot == i);
            b.Disabled = a == null;
            b.Modulate = a == null ? new Color(1, 1, 1, 0.45f) : Colors.White;
            if (a == null) continue;
            bool can = a.Refuse?.Invoke() == null;
            Control face;
            if (a.Picture != null && Ui.Picture(Side, a.Picture, battle.Me, a.Tier) is { } t) face = new TextureRect { Texture = t, ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize, StretchMode = TextureRect.StretchModeEnum.KeepAspectCovered };
            else if (a.Sign != null) face = new Glyph { Sign = a.Sign, Team = Look.Team(battle.Me) };
            else face = Ui.Label(a.Name, 13);
            face.SetAnchorsPreset(Control.LayoutPreset.FullRect);
            float pad = a.Picture != null ? 2 : 9;
            (face.OffsetLeft, face.OffsetTop, face.OffsetRight, face.OffsetBottom) = (pad, pad, -pad, -pad);
            face.MouseFilter = Control.MouseFilterEnum.Ignore;
            face.Modulate = can ? Colors.White : new Color(0.5f, 0.45f, 0.42f);
            b.AddChild(face);
            if (a.Wait > 0) b.AddChild(new ColorRect { Color = new Color(0, 0, 0, 0.55f), Position = new Vector2(2, 2), Size = new Vector2(72, 62 * a.Wait), MouseFilter = Control.MouseFilterEnum.Ignore });
            if (Pad.At != null) continue; // these are keys of the keyboard
            var k = Ui.Label(a.Key == "Escape" ? "Esc" : a.Key, 14, a.On ? Ui.Gold : new Color("#fff0c0"), Ui.Bold);
            k.AddThemeConstantOverride("outline_size", 5);
            k.AddThemeColorOverride("font_outline_color", new Color(0, 0, 0, 0.8f));
            k.Position = new Vector2(5, 0);
            b.AddChild(k);
        }
        if (pointed >= 0) Tip(pointed);
    }

    // ---- who is picked --------------------------------------------------------------------------------------

    static ColorRect Meter(float wide, float share, Color c, float tall = 7)
    {
        var back = new ColorRect { Color = new Color("#0d0a07"), CustomMinimumSize = new Vector2(wide, tall), MouseFilter = Control.MouseFilterEnum.Ignore };
        back.AddChild(new ColorRect { Color = c, Size = new Vector2((wide - 2) * Math.Clamp(share, 0, 1), tall - 2), Position = Vector2.One, MouseFilter = Control.MouseFilterEnum.Ignore });
        return back;
    }

    static Color Health(double s) => s > 0.6 ? new Color("#4bd15a") : s > 0.3 ? new Color("#e9b92f") : new Color("#e8412c");

    Control Picture(Entity e, float size)
    {
        var frame = new PanelContainer { MouseFilter = Control.MouseFilterEnum.Ignore };
        frame.AddThemeStyleboxOverride("panel", Ui.Box("#120d09", "#7b5f38", 1, 3, 2));
        frame.AddChild(new TextureRect { Texture = Ui.Picture(e.Faction, e.Type, e.Owner, (e as Building)?.Tier ?? 1), CustomMinimumSize = Vector2.One * size, ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize, StretchMode = TextureRect.StretchModeEnum.KeepAspectCovered, MouseFilter = Control.MouseFilterEnum.Ignore });
        return frame;
    }

    /// <summary>What the panel says while nobody is picked.</summary>
    string Advice()
    {
        var k = Pad.Keys;
        bool pad = Pad.At != null;
        if (battle.Watching) return pad
            ? $"{k.A} picks somebody, to see how they are doing.\n{k.X} stops the battle and lets it go on.  D-pad: slower, faster.\n\nRight stick: scroll.  {k.LB}, {k.RB}: zoom."
            : "Click somebody to see how they are doing.\n\nWheel: zoom.  Arrows, screen edges or middle mouse button: scroll.";
        return pad
            ? $"{k.A} picks somebody. Held down, it draws a box.\n{k.X} sends them: to a mine, to trees, at an enemy.  {k.Y}: attack there.\nHold {k.LT} for all orders: point with the stick, then {k.A}.\n\nRight stick: scroll.  {k.LB}, {k.RB}: zoom.  D-pad left: town hall.\nHold {k.RT}: after what they are doing now."
            : "Drag a box around your people, or click one.\nRight-click sends them: to a mine, to trees, at an enemy.\n\nWheel: zoom.  Arrows, screen edges or middle mouse button: scroll.\nCtrl + 1 to 9: make a group.  Shift: after what they are doing now.";
    }

    void ShowPicked()
    {
        foreach (var c in pickBox.GetChildren()) c.QueueFree();
        var list = C.Selected.Select(id => G.Get(id)).Where(e => e != null).ToList();
        if (list.Count == 0)
        {
            pickBox.AddChild(Ui.Label(Advice(), 16, Ui.Dim));
            return;
        }
        if (list.Count == 1)
        {
            var e = list[0];
            var col = new VBoxContainer { MouseFilter = Control.MouseFilterEnum.Ignore };
            col.AddThemeConstantOverride("separation", 5);
            col.AddChild(Picture(e, 118));
            if (e.Owner >= 0)
            {
                col.AddChild(Meter(122, (float)(e.Hp / e.MaxHp), Health(e.Hp / e.MaxHp), 9));
                col.AddChild(Ui.Label($"{Math.Ceiling(e.Hp)} / {e.MaxHp}", 16, Ui.Dim));
            }
            pickBox.AddChild(col);
            var info = new VBoxContainer { MouseFilter = Control.MouseFilterEnum.Ignore, SizeFlagsHorizontal = Control.SizeFlags.ExpandFill };
            info.AddThemeConstantOverride("separation", 3);
            info.AddChild(Ui.Label(e.Def.Name, 24, Ui.Gold, Ui.Bold));
            if (e is Unit u)
            {
                var p = G.Players[u.Owner];
                int w = u.IsMilitary ? 2 * p.Upgrades["weapons"] : 0, a = u.IsMilitary ? 2 * p.Upgrades["armor"] : 0;
                double low = Math.Max(1, Math.Round((u.Def.Damage + u.Def.Pierce) * 0.5)), high = u.Def.Damage + u.Def.Pierce + w;
                info.AddChild(Ui.Label($"Damage {low:0} to {high:0}{(w > 0 ? $"  (+{w})" : "")}     Armor {u.Def.Armor + a:0}{(a > 0 ? $"  (+{a})" : "")}", 17));
                info.AddChild(Ui.Label($"Range {u.Def.Range}     Sight {u.Def.Sight}     Speed {u.Def.Speed:0.0}", 17));
                if (u.Def.Mana > 0)
                {
                    double most = u.Def.Mana * (p.Upgrades["lore"] >= 2 ? RuleData.Current.LoreMana : 1);
                    info.AddChild(Ui.Label($"Mana {u.Mana:0} / {most:0}", 16, new Color("#9db8ff")));
                    info.AddChild(Meter(300, (float)(u.Mana / most), new Color("#5a7dff"), 8));
                }
                if (u.Def.Cargo > 0 && u.Owner == battle.Me)
                {
                    info.AddChild(Ui.Label($"On board: {u.Cargo.Count} of {u.Def.Cargo}. Click one to let them off.", 16));
                    var row = new HBoxContainer { MouseFilter = Control.MouseFilterEnum.Ignore };
                    foreach (int id in u.Cargo)
                    {
                        if (G.Get(id) is not Unit rider) continue;
                        var x = new Button { CustomMinimumSize = new Vector2(46, 46), FocusMode = Control.FocusModeEnum.None };
                        var face = new TextureRect { Texture = Ui.Picture(rider.Faction, rider.Type, rider.Owner), ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize, MouseFilter = Control.MouseFilterEnum.Ignore };
                        face.SetAnchorsPreset(Control.LayoutPreset.FullRect);
                        x.AddChild(face);
                        x.Pressed += () => C.Issue(new Command { T = "unload", Ids = [u.Id], X = u.Tx, Y = u.Ty, Only = id });
                        row.AddChild(x);
                    }
                    info.AddChild(row);
                }
                if (u.Carry != Res.None) info.AddChild(Ui.Label($"Carries {u.CarryAmount} {(u.Carry == Res.Gold ? "gold" : u.Carry == Res.Oil ? "oil" : "lumber")}", 17, Ui.Gold));
                var d = Ui.Label(u.Def.Desc, 15, Ui.Dim);
                d.AutowrapMode = TextServer.AutowrapMode.WordSmart;
                d.CustomMinimumSize = new Vector2(360, 0);
                info.AddChild(d);
            }
            else if (e is Building b)
            {
                if (b.Type == "goldmine") info.AddChild(Ui.Label($"{b.Gold} gold left", 18));
                else if (b.Type == "oilpatch") info.AddChild(Ui.Label($"{b.Oil} oil down there. A tanker can build a platform on it.", 18));
                else if (b.Constructing)
                {
                    info.AddChild(Ui.Label($"Being built: {b.Progress * 100:0}%", 18));
                    info.AddChild(Meter(300, (float)b.Progress, Ui.Gold, 10));
                }
                else if (b.Owner == battle.Me && b.Queue.Count > 0)
                {
                    var q = b.Queue[0];
                    string name = q.Kind == "unit" ? G.Defs(b.Owner).Units[q.Type].Name : q.Kind == "keep" ? b.Def.Keep.Name : G.Defs(b.Owner).Research[q.Type].Name;
                    info.AddChild(Ui.Label($"{(q.Kind == "unit" ? "Training" : q.Kind == "keep" ? "Turning into" : "Researching")}: {name}", 18));
                    info.AddChild(Meter(300, (float)(q.Elapsed / q.Time), Ui.Gold, 10));
                    var row = new HBoxContainer { MouseFilter = Control.MouseFilterEnum.Ignore };
                    for (int i = 0; i < b.Queue.Count; i++)
                    {
                        int k = i;
                        var x = new Button { CustomMinimumSize = new Vector2(50, 50), FocusMode = Control.FocusModeEnum.None, TooltipText = "Click to cancel" };
                        Control face = b.Queue[i].Kind == "unit" ? new TextureRect { Texture = Ui.Picture(b.Faction, b.Queue[i].Type, b.Owner), ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize } : new Glyph { Sign = b.Queue[i].Type, Team = Look.Team(b.Owner) };
                        face.SetAnchorsPreset(Control.LayoutPreset.FullRect);
                        (face.OffsetLeft, face.OffsetTop, face.OffsetRight, face.OffsetBottom) = (3, 3, -3, -3);
                        face.MouseFilter = Control.MouseFilterEnum.Ignore;
                        x.AddChild(face);
                        x.Pressed += () => C.Issue(new Command { T = "cancel", Id = b.Id, Index = k });
                        row.AddChild(x);
                    }
                    info.AddChild(row);
                }
                else
                {
                    if (b.Type == "oilplatform") info.AddChild(Ui.Label($"{b.Oil} oil left", 17));
                    if (b.Def.Food > 0) info.AddChild(Ui.Label($"Feeds {b.Def.Food}", 17));
                    if (b.Def.Attack != null) info.AddChild(Ui.Label($"Damage {(b.Def.Attack.Damage + b.Def.Attack.Pierce) / 2:0} to {b.Def.Attack.Damage + b.Def.Attack.Pierce:0}     Range {b.Def.Attack.Range}", 17));
                    var d = Ui.Label(b.Def.Desc, 16, Ui.Dim);
                    d.AutowrapMode = TextServer.AutowrapMode.WordSmart;
                    d.CustomMinimumSize = new Vector2(360, 0);
                    info.AddChild(d);
                }
            }
            pickBox.AddChild(info);
            return;
        }
        var grid = new GridContainer { Columns = 9, MouseFilter = Control.MouseFilterEnum.Ignore };
        grid.AddThemeConstantOverride("h_separation", 4);
        grid.AddThemeConstantOverride("v_separation", 4);
        pickBox.AddChild(grid);
        foreach (var e in list.Take(list.Count > 27 ? 26 : 27))
        {
            var b = new Button { CustomMinimumSize = new Vector2(52, 57), FocusMode = Control.FocusModeEnum.None };
            var t = new TextureRect { Texture = Ui.Picture(e.Faction, e.Type, e.Owner, (e as Building)?.Tier ?? 1), ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize, Position = new Vector2(2, 2), Size = new Vector2(48, 45), StretchMode = TextureRect.StretchModeEnum.KeepAspectCovered, MouseFilter = Control.MouseFilterEnum.Ignore };
            b.AddChild(t);
            var m = Meter(48, (float)(e.Hp / e.MaxHp), Health(e.Hp / e.MaxHp), 6);
            m.Position = new Vector2(2, 49);
            m.Size = new Vector2(48, 6);
            b.AddChild(m);
            int id = e.Id;
            b.Pressed += () => C.Pick([id]);
            grid.AddChild(b);
        }
        if (list.Count > 27) grid.AddChild(Ui.Label($"+{list.Count - 26}", 20, Ui.Gold, Ui.Bold));
    }

    // ---- menu and end --------------------------------------------------------------------------------------------

    public void Menu()
    {
        if (menu != null)
        {
            CloseMenu();
            return;
        }
        bool others = battle.Net != null; // they don't wait
        battle.Frozen = !others;
        menu = Sheet(others ? "The battle goes on" : "The battle waits", out var box);
        box.AddChild(Ui.Button("Go on", CloseMenu, 21, 340));
        if (others) box.AddChild(Ui.Button("Write to the others", () =>
        {
            CloseMenu();
            Write();
        }, 19));
        else if (!battle.Watching)
        {
            box.AddChild(Ui.Button("Save", SaveSheet, 19));
            if (Again != null) box.AddChild(Ui.Button("Start over", () => Again(), 19));
        }
        box.AddChild(SettingsRow.Make(battle));
        if (!battle.Watching) box.AddChild(Ui.Button("Give up this battle", () =>
        {
            CloseMenu();
            C.Issue(new Command { T = "surrender" });
        }, 19));
        box.AddChild(Ui.Button(others ? "Leave the game" : battle.Watching ? "Leave" : "Save and leave", () => Leave?.Invoke(), 19));
        if (!others) return;
        bool here = HostsOthers?.Invoke() == true;
        var after = Ui.Label(here ? "The others can play on without you as long as Kingdoms\nof Plastic stays open: they meet on your computer." : "The computer plays on in your place.", 16, Ui.Dim);
        after.HorizontalAlignment = HorizontalAlignment.Center;
        box.AddChild(after);
    }

    public void CloseMenu()
    {
        menu?.QueueFree();
        menu = null;
        battle.Frozen = false;
    }

    Control Sheet(string title, out VBoxContainer box)
    {
        var cover = new ColorRect { Color = new Color(0, 0, 0, 0.5f), MouseFilter = Control.MouseFilterEnum.Stop };
        cover.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        root.AddChild(cover);
        var mid = new CenterContainer();
        mid.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        cover.AddChild(mid);
        var p = new PanelContainer();
        p.AddThemeStyleboxOverride("panel", Ui.Box("#231a12", "#a5803f", 2, 8, 24, 0.98f));
        mid.AddChild(p);
        box = new VBoxContainer();
        box.AddThemeConstantOverride("separation", 10);
        p.AddChild(box);
        var l = Ui.Label(title, 46, Ui.Gold, Ui.Title);
        l.HorizontalAlignment = HorizontalAlignment.Center;
        box.AddChild(l);
        return cover;
    }

    public void End(bool won)
    {
        menu?.QueueFree();
        menu = Sheet(battle.Watching ? "The end" : won ? "Victory!" : "Defeat", out var box);
        var grid = new GridContainer { Columns = 3 };
        grid.AddThemeConstantOverride("h_separation", 34);
        box.AddChild(grid);
        void Row(string what, params string[] v)
        {
            grid.AddChild(Ui.Label(what, 18, Ui.Dim));
            foreach (var s in v) grid.AddChild(Ui.Label(s, 18, null, Ui.Bold));
        }
        grid.Columns = G.Players.Length + 1;
        void All(string what, Func<Player, object> of) => Row(what, G.Players.Select(p => $"{of(p)}").ToArray());
        All("", p => ToyNames.Words(p.Name));
        All("Trained", p => p.UnitsTrained);
        All("Beaten in battle", p => p.Kills);
        All("Buildings razed", p => p.Razed);
        All("Gold mined", p => p.GoldMined);
        All("Lumber cut", p => p.WoodHarvested);
        if (G.Players.Any(p => p.OilPumped > 0)) All("Oil pumped", p => p.OilPumped);
        box.AddChild(Ui.Label($"After {(int)G.Time / 60}:{(int)G.Time % 60:00} minutes", 17, Ui.Dim));
        if (G.Triggers?.Result(battle.Me) is { } score) box.AddChild(Ui.Label($"{ToyNames.Told(score.Label, battle.Ours)}: {score.Value:0}", 24, Ui.Gold, Ui.Bold));
        if (won && Next != null) box.AddChild(Ui.Button(NextLabel, () => Next(), 23, 340));
        if (Again != null) box.AddChild(Ui.Button(won ? "Play it again" : "Try again", () => Again(), won ? 18 : 23, 340));
        box.AddChild(Ui.Button(battle.Net != null && G.Winner == null ? "Watch the others" : "Look at the map", CloseMenu, 18));
        box.AddChild(Ui.Button(battle.Net != null ? "Leave the game" : About.Kind == "mission" ? "All missions" : battle.Replay != null ? "All replays" : "Back to the title page", () => Leave?.Invoke(), 20, 340));
    }

    // ---- every frame ------------------------------------------------------------------------------------------------

    public override void _Process(double delta)
    {
        now += delta;
        refresh -= delta;
        gold.Text = $"{Me.Gold}";
        wood.Text = $"{Me.Wood}";
        oil.Text = $"{Me.Oil}";
        foreach (var c in oilRow) c.Visible = Me.Oil > 0 || (battle.Coast && !Me.Locked.Contains("shipyard"));
        food.Text = $"{Me.Food}/{Me.FoodCap}";
        food.AddThemeColorOverride("font_color", Me.Food >= Me.FoodCap ? Ui.Bad : Ui.Paper);
        clock.Text = $"{(int)G.Time / 60}:{(int)G.Time % 60:00}";
        int n = C.Idle.Count;
        idle.Visible = n > 0;
        idle.Text = $"{n} idle";
        ShowTale(delta);
        if (dirty || refresh <= 0)
        {
            // Not under a finger that is just pressing.
            if (dirty || !Input.IsMouseButtonPressed(MouseButton.Left))
            {
                dirty = false;
                refresh = 0.25;
                ShowOrders();
                ShowPicked();
            }
        }
        for (int i = said.Count - 1; i >= 0; i--)
        {
            double age = now - said[i].t;
            said[i].l.Modulate = new Color(1, 1, 1, (float)Math.Clamp(6 - age, 0, 1));
            if (age < 6) continue;
            said[i].l.QueueFree();
            said.RemoveAt(i);
        }
    }
}

public sealed partial class Coin : Control
{
    public Color Paint;
    public bool Square;

    public override void _Draw()
    {
        var c = Size / 2;
        if (Square)
        {
            DrawRect(new Rect2(c - new Vector2(9, 7), new Vector2(18, 14)), Paint.Darkened(0.35f));
            DrawCircle(c, 5, Paint.Lightened(0.35f));
            DrawArc(c, 3, 0, Mathf.Tau, 16, Paint.Darkened(0.2f), 1, true);
            return;
        }
        DrawCircle(c, 9, Paint.Darkened(0.35f));
        DrawCircle(c, 7.5f, Paint);
        DrawCircle(c - new Vector2(2, 2.5f), 2.5f, Paint.Lightened(0.5f));
    }
}

/// <summary>The box that is dragged around a group.</summary>
public sealed partial class DragBox : Control
{
    readonly Battle battle;

    public DragBox(Battle battle)
    {
        this.battle = battle;
        MouseFilter = MouseFilterEnum.Ignore;
        SetAnchorsPreset(LayoutPreset.FullRect);
    }

    public override void _Process(double delta) => QueueRedraw();

    public override void _Draw()
    {
        if (battle.Controls.Box is not Rect2 r) return;
        DrawRect(r, new Color(0.35f, 1, 0.45f, 0.10f));
        DrawRect(r, new Color(0.45f, 1, 0.55f, 0.95f), false, 1.5f);
    }
}

/// <summary>The small map: click to look there, right-click to send people there.</summary>
public sealed partial class SmallMap : Control
{
    readonly Battle battle;
    readonly Image image;
    readonly ImageTexture tex;
    double next;
    bool held;

    public SmallMap(Battle battle)
    {
        this.battle = battle;
        image = Image.CreateEmpty(battle.Game.Map.W, battle.Game.Map.H, false, Image.Format.Rgb8);
        tex = ImageTexture.CreateFromImage(image);
        MouseFilter = MouseFilterEnum.Stop;
        TextureFilter = TextureFilterEnum.Linear;
    }

    Color[] SOIL => battle.Game.Map.Season switch
    {
        "winter" => [new("#c3cddb"), new("#5c7478"), new("#2b5c74"), new("#808a98"), new("#aab6c4"), new("#8f7c6c")],
        "wastes" => [new("#8a5c42"), new("#4f3b2c"), new("#4c5c2a"), new("#4a4446"), new("#73503a"), new("#6b5a50")],
        _ => [new("#55752f"), new("#24451f"), new("#2d6170"), new("#7d766a"), new("#5a6b35"), new("#86683f")],
    };

    float Zoom => Math.Min(Size.X / image.GetWidth(), Size.Y / image.GetHeight());
    Vector2 Corner => (Size - new Vector2(image.GetWidth(), image.GetHeight()) * Zoom) / 2;

    public override void _Process(double delta)
    {
        next -= delta;
        if (next <= 0)
        {
            next = 0.2;
            Paint();
        }
        QueueRedraw();
    }

    void Paint()
    {
        var g = battle.Game;
        var fog = g.Fog;
        int w = g.Map.W, h = g.Map.H;
        var soil = SOIL;
        for (int y = 0; y < h; y++)
            for (int x = 0; x < w; x++)
            {
                int i = y * w + x;
                image.SetPixel(x, y, !battle.Open && fog.Explored[i] == 0 ? Colors.Black : battle.Open || fog.Visible[i] == 1 ? soil[(int)g.Map.Tiles[i]] : soil[(int)g.Map.Tiles[i]].Darkened(0.45f));
            }
        foreach (var b in g.Buildings) if (battle.Knows(b)) image.FillRect(new Rect2I(b.X, b.Y, b.Size, b.Size), b.Def.Flat ? new Color("#1a1420") : b.Owner < 0 ? new Color("#f0c63c") : Look.TeamLine(b.Owner));
        foreach (var u in g.Units) if (!u.Hidden && battle.Sees(u)) image.SetPixel(u.Tx, u.Ty, Look.TeamLine(u.Owner).Lightened(u.Owner == battle.Me ? 0.45f : 0.1f));
        tex.Update(image);
    }

    public override void _Draw()
    {
        DrawTextureRect(tex, new Rect2(Corner, new Vector2(image.GetWidth(), image.GetHeight()) * Zoom), false);
        var size = GetViewport().GetVisibleRect().Size;
        var p = new Vector2[5];
        var ends = new[] { Vector2.Zero, new(size.X, 0), size, new(0, size.Y) };
        var all = new Rect2(Corner, new Vector2(image.GetWidth(), image.GetHeight()) * Zoom);
        for (int i = 0; i < 4; i++)
        {
            var g = battle.Rig.Ground(ends[i]);
            p[i] = (Corner + new Vector2(g.X, g.Z) * Zoom).Clamp(all.Position, all.End);
        }
        p[4] = p[0];
        DrawPolyline(p, new Color(1, 1, 1, 0.85f), 1.3f, true);
        if (battle.Hud?.Alarmed is var (at, age)) DrawArc(Corner + at * Zoom, (float)(4 + age * 9 % 14), 0, Mathf.Tau, 24, new Color(1, 0.3f, 0.2f), 2, true);
    }

    /// <summary>Where a tile lies on the small map.</summary>
    public Vector2 PointOf(float x, float y) => Corner + new Vector2(x, y) * Zoom;

    Vector3 Spot(Vector2 p)
    {
        var q = (p - Corner) / Zoom;
        return new Vector3(Math.Clamp(q.X, 0, image.GetWidth() - 1), 0, Math.Clamp(q.Y, 0, image.GetHeight() - 1));
    }

    public override void _GuiInput(InputEvent e)
    {
        if (e is InputEventMouseButton { ButtonIndex: MouseButton.Left } b)
        {
            held = b.Pressed;
            if (!held) return;
            var at = Spot(b.Position);
            if (battle.Controls.Aiming is not (Aim.None or Aim.Build or Aim.Repair) && !battle.Controls.AtSomebody) battle.Controls.TargetAt(null, at, b.ShiftPressed);
            else battle.Rig.CentreOn(at.X, at.Z);
        }
        else if (e is InputEventMouseButton { ButtonIndex: MouseButton.Right, Pressed: true } r) battle.Controls.SmartAt(null, Spot(r.Position), r.ShiftPressed);
        else if (e is InputEventMouseMotion m && held)
        {
            var at = Spot(m.Position);
            battle.Rig.CentreOn(at.X, at.Z);
        }
    }
}

/// <summary>The few settings there are, for the title page and the menu alike.</summary>
public static class SettingsRow
{
    public static Control Make(Battle battle)
    {
        var box = new VBoxContainer();
        box.AddThemeConstantOverride("separation", 7);
        void Row(string name, Control c)
        {
            var row = new HBoxContainer();
            var l = Ui.Label(name, 18);
            l.CustomMinimumSize = new Vector2(120, 0);
            row.AddChild(l);
            c.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
            row.AddChild(c);
            box.AddChild(row);
        }
        var q = new OptionButton { FocusMode = Control.FocusModeEnum.None };
        foreach (var n in Settings.Names) q.AddItem(n);
        q.Selected = Settings.Quality;
        q.ItemSelected += i =>
        {
            Settings.Quality = (int)i;
            Settings.Save();
            if (battle == null) return;
            Settings.Apply(battle.GetViewport(), battle.Sun, battle.Env);
            battle.Land.Sow();
        };
        Row("Picture", q);
        var f = new CheckButton { Text = "Whole screen", ButtonPressed = Settings.Fullscreen, FocusMode = Control.FocusModeEnum.None };
        f.Toggled += on =>
        {
            Settings.Fullscreen = on;
            Settings.Save();
            Settings.ApplyWindow();
        };
        box.AddChild(f);
        void Slide(string name, float at, Action<float> set, float min = 0, float max = 1)
        {
            var s = new HSlider { MinValue = min, MaxValue = max, Step = 0.05, Value = at, FocusMode = Control.FocusModeEnum.None, CustomMinimumSize = new Vector2(200, 24) };
            s.ValueChanged += v =>
            {
                set((float)v);
                Sounds.Mix();
                Settings.Save();
            };
            Row(name, s);
        }
        Slide("Music", Settings.Music, v => Settings.Music = v);
        Slide("Voices", Settings.Voices, v => Settings.Voices = v);
        Slide("Effects", Settings.Effects, v => Settings.Effects = v);
        if (Pad.At != null || Input.GetConnectedJoypads().Count > 0) Slide("Stick speed", Settings.Pointer, v => Settings.Pointer = v, 0.4f, 2);
        return box;
    }
}
