// Playing with others: the page that finds or opens a game, the room where everybody sits down, and
// the match itself with its waiting, its talk and its goodbyes. The first two are src/lobby.js.
// Whoever opens a game is also the place where the others meet (Kop.Net.Relay), and players of the
// browser's version can sit down as well.
using System;
using System.Collections.Generic;
using System.Linq;
using System.Net.Sockets;
using System.Text.Json;
using System.Text.Json.Nodes;
using Godot;
using Kop.Net;
using Kop.Rules;
using NetMatch = Kop.Net.Match;

namespace Kop;

public sealed partial class Main
{
    const int DOORS = 8; // so many ports are tried, if another program has the first
    const int MANY_FAILURES = 60;
    const string BACK = "You are back in the game.";

    Relay relay; // while this computer is the meeting point
    double empty; // for how long nobody has been there
    Link link;
    NetMatch match;
    Finder finder;
    JsonElement room;
    bool inRoom, stale;
    string note, gone; // what to say on the page, and once the title is back
    int failures;
    bool back; // the copy that has just arrived was for somebody who came back
    Keyboard keyboard;

    // The parts of the pages that change while one looks at them.
    Label noteLabel;
    VBoxContainer foundBox, setupBox, seatBox, talkBox, startBox;
    ScrollContainer talkScroll;
    Label mapText, codeText, whereText;

    // ---- small things ---------------------------------------------------------------------------------

    static LineEdit Edit(string text, string hint, int most, Action<string> changed, float wide = 0, int size = 20)
    {
        var e = new LineEdit { Text = text, PlaceholderText = hint, MaxLength = most, CustomMinimumSize = new Vector2(wide, 0), CaretBlink = true, ContextMenuEnabled = false };
        e.AddThemeFontSizeOverride("font_size", size);
        if (changed != null) e.TextChanged += t => changed(t);
        return e;
    }

    static Control Pick(IEnumerable<(string Id, string Label)> options, string now, Action<string> pick, bool may, float wide = 0)
    {
        var list = options.ToList();
        int at = list.FindIndex(o => o.Id == now);
        if (!may)
        {
            var l = Ui.Label(at < 0 ? now : list[at].Label, 19);
            l.CustomMinimumSize = new Vector2(wide, 36);
            l.VerticalAlignment = VerticalAlignment.Center;
            return l;
        }
        var b = new OptionButton { FocusMode = Control.FocusModeEnum.None, CustomMinimumSize = new Vector2(wide, 36), FitToLongestItem = false, ClipText = true };
        b.AddThemeFontSizeOverride("font_size", 18);
        foreach (var o in list) b.AddItem(o.Label);
        b.Selected = at;
        b.ItemSelected += i => pick(list[(int)i].Id);
        return b;
    }

    static void Empty(Node box)
    {
        foreach (var c in box.GetChildren())
        {
            box.RemoveChild(c);
            c.QueueFree();
        }
    }

    void Note(string text, bool bad = false)
    {
        note = text;
        if (!IsInstanceValid(noteLabel)) return;
        noteLabel.Text = text ?? "";
        noteLabel.AddThemeColorOverride("font_color", bad ? Ui.Bad : Ui.Dim);
    }

    /// <summary>Opens the letters for a field, for somebody with a controller.</summary>
    public void Type(LineEdit to)
    {
        CloseKeyboard();
        AddChild(keyboard = new Keyboard(to, CloseKeyboard));
    }

    void CloseKeyboard()
    {
        keyboard?.QueueFree();
        keyboard = null;
    }

    public Keyboard Typing => keyboard;

    // ---- finding a game ---------------------------------------------------------------------------------

    void Online()
    {
        CloseLink();
        var box = Page("Play with others", 980, () =>
        {
            CloseLink();
            CloseFinder();
            First();
        });
        HBoxContainer Row(string name)
        {
            var row = new HBoxContainer();
            row.AddThemeConstantOverride("separation", 10);
            box.AddChild(row);
            var l = Ui.Label(name, 19, Ui.Dim);
            l.CustomMinimumSize = new Vector2(170, 0);
            row.AddChild(l);
            return row;
        }
        void Part(string name)
        {
            box.AddChild(new HSeparator());
            box.AddChild(Ui.Label(name, 21, Ui.Gold, Ui.Bold));
        }

        var first = Row("Your name");
        first.AddChild(Edit(Settings.PlayerName, "Player", 20, t =>
        {
            Settings.PlayerName = t;
            Settings.Save();
        }, 280));

        LineEdit Letters(string name)
        {
            var e = Edit("", "CODE", 4, null, 100);
            e.Name = name;
            e.TextChanged += t =>
            {
                int at = e.CaretColumn;
                if (t == t.ToUpperInvariant()) return;
                e.Text = t.ToUpperInvariant();
                e.CaretColumn = at;
            };
            return e;
        }
        void JoinAt(Uri url, LineEdit code)
        {
            if (code.Text.Trim().Length != 4) Note("Enter the four-letter code from the host.", true);
            else if (url != null) Enter(url, name => link.Join(name, code.Text.Trim().ToUpperInvariant()));
            else Note("That is not an address.", true);
        }

        Part("Over the internet");
        var far = new HBoxContainer();
        far.AddThemeConstantOverride("separation", 10);
        box.AddChild(far);
        far.AddChild(Ui.Chief("Host online", () => Enter(Protocol.Meeting, name => link.Host(name)), 23, 200));
        var or = Ui.Label("or join with a friend's code", 19, Ui.Dim);
        or.CustomMinimumSize = new Vector2(250, 0);
        or.HorizontalAlignment = HorizontalAlignment.Right;
        far.AddChild(or);
        var farCode = Letters("FarCode");
        farCode.TextSubmitted += _ => JoinAt(Protocol.Meeting, farCode);
        far.AddChild(farCode);
        far.AddChild(Ui.Button("Join online", () => JoinAt(Protocol.Meeting, farCode), 19, 130));
        box.AddChild(Words("Up to four people, and the computer for the rest. Friends can join from this game or from the browser.", 900, 17, Ui.Dim));

        Part("On your network");
        var near = new HBoxContainer();
        near.AddThemeConstantOverride("separation", 16);
        box.AddChild(near);
        near.AddChild(Ui.Button("Host on this network", HostHere, 19, 230));
        near.AddChild(Words("Needs no internet: everybody meets on this computer.", 620, 17, Ui.Dim));
        box.AddChild(foundBox = new VBoxContainer { CustomMinimumSize = new Vector2(0, 88) });
        foundBox.AddThemeConstantOverride("separation", 6);

        var by = Row("Address and code");
        var address = Edit(Settings.Server, "192.168.1.20 or a server's name", 200, t =>
        {
            Settings.Server = t;
            Settings.Save();
        }, 360);
        by.AddChild(address);
        var code = Letters("NearCode");
        by.AddChild(code);
        code.TextSubmitted += _ => JoinAt(Protocol.Address(address.Text), code);
        by.AddChild(Ui.Button("Join", () => JoinAt(Protocol.Address(address.Text), code), 19, 90));
        var there = Ui.Button("Host there", () =>
        {
            if (Protocol.Address(address.Text) is { } url) Enter(url, name => link.Host(name));
            else Note("That is not an address.", true);
        }, 19, 120);
        there.TooltipText = "Opens a game on the server at this address instead of on this computer.";
        by.AddChild(there);

        noteLabel = Words("", 900, 18, Ui.Dim);
        noteLabel.CustomMinimumSize = new Vector2(900, 28);
        box.AddChild(noteLabel);
        Note(note, note != null);
        note = null;
        finder ??= new Finder();
        ShowFound();
    }

    void CloseFinder()
    {
        finder?.Dispose();
        finder = null;
    }

    void ShowFound()
    {
        Empty(foundBox);
        foreach (var g in finder.Games.Take(6))
        {
            var row = new HBoxContainer();
            row.AddThemeConstantOverride("separation", 12);
            foundBox.AddChild(row);
            var l = Ui.Label($"{(g.Host == "" ? "Somebody" : g.Host)}'s game", 20, null, Ui.Bold);
            l.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
            l.ClipText = true;
            row.AddChild(l);
            row.AddChild(Ui.Label(g.Fits ? $"{g.People} there" : "another version of the game", 17, Ui.Dim));
            var b = Ui.Button("Join", () => Enter(Protocol.Address(g.Address), name => link.Join(name, g.Code)), 18, 90);
            b.Disabled = !g.Fits;
            row.AddChild(b);
        }
        if (finder.Games.Count == 0) foundBox.AddChild(Ui.Label("Nobody has a game open yet. New ones turn up here by themselves.", 17, Ui.Dim));
    }

    /// <summary>Opens the meeting point on this computer and the first room in it.</summary>
    void HostHere()
    {
        for (int i = 0; relay == null && i < DOORS; i++)
        {
            try
            {
                relay = new Relay(Protocol.PORT + i) { Log = s => GD.Print(s) };
            }
            catch (SocketException e)
            {
                GD.Print($"port {Protocol.PORT + i}: {e.Message}");
            }
        }
        if (relay == null)
        {
            Note("This computer can't open a game: other programs are in the way.", true);
            return;
        }
        empty = 0;
        Enter(new Uri($"ws://127.0.0.1:{relay.Port}{Protocol.PATH}"), name => link.Host(name));
    }

    /// <summary>Goes to a meeting point, and then says what one is there for.</summary>
    void Enter(Uri url, Action<string> then)
    {
        CloseLink();
        Note("Connecting…");
        var l = link = new Link(url) { Trouble = e => GD.PushWarning(e.ToString()) };
        l.Reached = () => then(Settings.PlayerName.Trim() is { Length: > 0 } n ? n : "Player");
        l.Ended = () => Ended(l);
        l.On("room", m =>
        {
            room = m;
            if (inRoom) stale = true;
            else RoomPage();
        });
        l.On("error", m =>
        {
            var text = Loose.Text(m, "text", 200);
            if (!inRoom) CloseLink();
            Note(text, true);
        });
        l.On("chat", m => Heard(Loose.Text(m, "from", 40), Loose.Text(m, "text", 400)));
        l.On("start", m => Sit(l, m));
    }

    void Ended(Link l)
    {
        if (l != link) return;
        if (match != null)
        {
            Lost(l.Gone && match.Game == null ? "That match is over." : "The connection is lost.");
            return;
        }
        bool was = inRoom;
        link = null;
        inRoom = false;
        note = was ? "The connection to the room is lost." : l.Opened ? "The connection is lost." : l.Url == Protocol.Meeting ? "The meeting point on the internet doesn't answer. Is this computer online?" : $"Nobody answers at {l.Url.Host}. Is the address right, and has somebody opened a game there?";
        if (was) Online();
        else Note(note, true);
    }

    void CloseLink()
    {
        link?.Close();
        link = null;
        inRoom = stale = false;
    }

    // ---- the room -----------------------------------------------------------------------------------------

    static readonly (string, string)[] SPEEDS = [("0.75", "Slow"), ("1", "Normal"), ("1.5", "Fast")], YESNO = [("no", "Without"), ("yes", "With heroes")];
    static readonly (string, string)[] KINDS = [("open", "Open for a friend"), ("ai", "Computer"), ("closed", "Closed")];
    static IEnumerable<(string, string)> Hardness => LEVELS.Select(l => (l.Item1, l.Item2));

    void RoomPage()
    {
        inRoom = true;
        CloseFinder();
        var box = Page("", 1240, () =>
        {
            CloseLink();
            Online();
        }, "Play with others");
        codeText = (Label)box.GetChild(0).GetChild(0).GetChild(1);
        codeText.AddThemeFontOverride("font", Ui.Bold); // somebody has to be able to read it out
        codeText.AddThemeFontSizeOverride("font_size", 40);
        ((Button)box.GetChild(0).GetChild(1)).Text = "Leave";
        box.AddChild(whereText = Words("", 1180, 17, Ui.Dim));
        var row = new HBoxContainer();
        row.AddThemeConstantOverride("separation", 30);
        box.AddChild(row);
        var left = new VBoxContainer { CustomMinimumSize = new Vector2(390, 0) };
        left.AddThemeConstantOverride("separation", 12);
        row.AddChild(left);
        left.AddChild(setupBox = new VBoxContainer());
        setupBox.AddThemeConstantOverride("separation", 7);
        left.AddChild(mapText = Words("", 390, 17, Ui.Dim));
        var right = new VBoxContainer { SizeFlagsHorizontal = Control.SizeFlags.ExpandFill };
        right.AddThemeConstantOverride("separation", 14);
        row.AddChild(right);
        right.AddChild(seatBox = new VBoxContainer());
        seatBox.AddThemeConstantOverride("separation", 7);
        talkScroll = new ScrollContainer { CustomMinimumSize = new Vector2(0, 150), HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled };
        right.AddChild(talkScroll);
        talkScroll.AddChild(talkBox = new VBoxContainer { SizeFlagsHorizontal = Control.SizeFlags.ExpandFill });
        talkBox.AddThemeConstantOverride("separation", 1);
        var say = Edit("", "Write to the others", 200, null, 0, 18);
        say.Name = "Say";
        say.TextSubmitted += t =>
        {
            if (t.Trim() != "") link?.Send(new JsonObject { ["t"] = "chat", ["text"] = t.Trim() });
            say.Clear();
            if (Pad.At == null) say.CallDeferred(LineEdit.MethodName.Edit);
        };
        right.AddChild(say);
        box.AddChild(noteLabel = Words("", 1180, 18, Ui.Bad));
        box.AddChild(startBox = new VBoxContainer());
        note = null;
        ShowRoom();
    }

    void ShowRoom()
    {
        stale = false;
        var (setup, seats, you) = (room.GetProperty("setup"), room.GetProperty("seats").EnumerateArray().ToArray(), room.GetProperty("you").GetInt32());
        bool host = Loose.Flag(seats[you], "host");
        void Send(JsonObject m) => link?.Send(m);
        void Set(string name, JsonNode v) => Send(new JsonObject { ["t"] = "setup", [name] = v });
        var code = Loose.Text(room, "code", 8);
        codeText.Text = $"Room {code}";
        Note(null);
        noteLabel.AddThemeColorOverride("font_color", Ui.Bad);
        bool here = relay != null && link.Url.Port == relay.Port && link.Url.Host == "127.0.0.1";
        var at = here ? Relay.Addresses().Select(a => relay.Port == Protocol.PORT ? a : $"{a}:{relay.Port}").ToArray() : [link.Url.IsDefaultPort || link.Url.Port == Protocol.PORT ? link.Url.Host : link.Url.Authority];
        whereText.Text = here
            ? at.Length == 0 ? "This computer is on no network, so nobody else can come." : $"On the same network, this game turns up in your friends' list by itself. Where it doesn't, or in the browser, they type the address {string.Join(" or ", at)} and the code {code}."
            : link.Url == Protocol.Meeting ? $"Tell your friends the code {code}: they type it at \"Over the internet\", in this game or in the browser's."
            : $"Others can join at the address {at[0]} with the code {code}.";
        // Windows asks only once, and whoever answered wrongly never hears of it again.
        if (here && OS.GetName() == "Windows" && !seats.Any(s => Loose.Text(s, "kind", 20) == "human" && !Loose.Flag(s, "host")))
            whereText.Text += " If nobody can reach it, see whether Windows' firewall lets the game through.";

        // ---- what is played ----
        var data = RuleData.Current;
        var map = Loose.Get(setup, "map") is { ValueKind: JsonValueKind.Object } given ? given : (JsonElement?)null;
        var name = map == null ? null : Loose.Text(map.Value, "name", 60);
        var known = Story.Told.Maps.FirstOrDefault(m => m.Name == ToyNames.Words(name));
        var land = Loose.Text(setup, "land", 40);
        var maps = MapMaker.Kinds.Select(k => (k.Id, $"Random: {ToyNames.Words(k.Label)}")).Concat(Story.Told.Maps.Select(m => (m.Id, m.Name))).ToList();
        if (map != null && known == null) maps.Add(("other", ToyNames.Words(name)));
        Empty(setupBox);
        void Field(string label, IEnumerable<(string, string)> options, string now, Action<string> pick)
        {
            var row = new HBoxContainer();
            setupBox.AddChild(row);
            var l = Ui.Label(label, 18, Ui.Dim);
            l.CustomMinimumSize = new Vector2(96, 0);
            row.AddChild(l);
            row.AddChild(Pick(options, now, pick, host, 290));
        }
        Field("Map", maps, map == null ? land : known?.Id ?? "other", id =>
        {
            if (id == "other") return;
            var m = new JsonObject { ["t"] = "setup", ["scenario"] = null };
            if (Story.Told.Maps.Any(x => x.Id == id)) m["scenario"] = JsonNode.Parse(FileAccess.GetFileAsString($"res://data/maps/{id}.json"));
            else (m["land"], m["size"]) = (id, id == "islands" ? 96 : 80);
            Send(m);
        });
        if (map == null)
        {
            Field("Season", data.Seasons.Select(s => (s.Key, ToyNames.Words(s.Value))), Loose.Text(setup, "season", 40), v => Set("season", v));
            Field("Size", Protocol.SizesOf(land).Select(s => ($"{s}", $"{s} × {s}")), $"{Loose.Int(setup, "size", 0, 999, 80)}", v => Set("size", int.Parse(v)));
            Field("Heroes", YESNO, Loose.Flag(setup, "heroes") ? "yes" : "no", v => Set("heroes", v == "yes"));
        }
        else if (known?.Levels == true) Field("Level", Hardness, Loose.Text(setup, "level", 20), v => Set("level", v));
        Field("Speed", SPEEDS, Loose.Number(setup, "speed").ToString(System.Globalization.CultureInfo.InvariantCulture), v => Set("speed", double.Parse(v, System.Globalization.CultureInfo.InvariantCulture)));
        mapText.Text = map != null ? ToyNames.Words(Loose.Text(map.Value, "description", 400)) : $"{ToyNames.Words(MapMaker.Kinds.FirstOrDefault(k => k.Id == land).About)} Everyone starts with a castle and three workers{(Loose.Flag(setup, "heroes") ? ", and a hero to lead them" : "")}.";

        // ---- who sits where ----
        var people = map == null ? null : Loose.List(Loose.Get(map.Value, "players"), 8).ToArray();
        var sides = data.Factions.Select(f => (f.Key, f.Value.Name)).Append(("random", "Surprise me")).ToArray();
        Empty(seatBox);
        for (int i = 0; i < seats.Length; i++)
        {
            if (people != null && (i >= people.Length || Loose.Text(people[i], "controller", 20) != "human")) continue;
            int seat = i;
            var s = seats[i];
            var (kind, hard) = (Loose.Text(s, "kind", 20), Loose.Text(s, "difficulty", 20));
            bool mine = i == you, may = mine || (host && kind == "ai");
            void Change(string what, JsonNode v) => Send(mine ? new JsonObject { ["t"] = "me", [what] = v } : new JsonObject { ["t"] = "seat", ["i"] = seat, [what] = v });
            var row = new HBoxContainer { CustomMinimumSize = new Vector2(0, 38) };
            row.AddThemeConstantOverride("separation", 9);
            seatBox.AddChild(row);
            row.AddChild(new ColorRect { Color = Look.Team(i), CustomMinimumSize = new Vector2(16, 26), SizeFlagsVertical = Control.SizeFlags.ShrinkCenter });
            void Say(string text, string small = null)
            {
                var l = Ui.Label(text, 20, small == null ? Ui.Dim : null, small == null ? null : Ui.Bold);
                l.CustomMinimumSize = new Vector2(small == null ? 330 : 230, 0);
                l.ClipText = true;
                row.AddChild(l);
                if (small == null) return;
                var more = Ui.Label(small, 16, Ui.Dim);
                more.CustomMinimumSize = new Vector2(91, 0);
                row.AddChild(more);
            }
            if (kind == "human") Say(Loose.Text(s, "name", 40) + (mine ? " (you)" : ""), Loose.Flag(s, "host") ? "Host" : "Joined");
            else if (host && map == null)
            {
                row.AddChild(Pick(KINDS, kind, v => Change("kind", v), true, kind == "ai" ? 205 : 330));
                if (kind == "ai") row.AddChild(Pick(Hardness, hard, v => Change("difficulty", v), true, 116));
            }
            else Say(kind switch { "open" => "Waiting for a friend", "ai" => $"Computer ({hard})", _ => "Closed" });
            if (kind is not ("human" or "ai") || map != null) continue;
            row.AddChild(Pick(sides, Loose.Text(s, "faction", 20), v => Change("faction", v), may, 190));
            row.AddChild(Pick(Enumerable.Range(0, 4).Select(t => ($"{t}", $"Team {t + 1}")), $"{Loose.Int(s, "team", 0, 99, 0)}", v => Change("team", int.Parse(v)), may, 110));
        }

        Empty(startBox);
        if (host) startBox.AddChild(Ui.Chief("Start the game", () => Send(new JsonObject { ["t"] = "start" })));
        else
        {
            var wait = Ui.Label("Waiting for the host to start", 22, Ui.Gold, Ui.Bold);
            wait.HorizontalAlignment = HorizontalAlignment.Center;
            startBox.AddChild(wait);
        }
    }

    void Heard(string from, string text)
    {
        if (match != null)
        {
            battle?.Hud?.Say($"{from}: {text}");
            sounds.Play("ack");
            return;
        }
        if (!inRoom) return;
        var l = Words($"{from}: {text}", 700, 18);
        talkBox.AddChild(l);
        if (talkBox.GetChildCount() > 60) talkBox.GetChild(0).QueueFree();
        ToTheEnd();
    }

    async void ToTheEnd()
    {
        await ToSignal(GetTree(), SceneTree.SignalName.ProcessFrame);
        if (IsInstanceValid(talkScroll)) talkScroll.ScrollVertical = 100000;
    }

    // ---- the match ------------------------------------------------------------------------------------------

    /// <summary>The server says that it begins, or that one is back in it.</summary>
    void Sit(Link l, JsonElement start)
    {
        NetMatch m;
        try
        {
            m = new NetMatch(l, start);
        }
        catch (Exception e) when (e is FormatException or InvalidOperationException or KeyNotFoundException)
        {
            GD.PushWarning(e.ToString());
            CloseLink();
            note = "This game can't be played here: its map is damaged.";
            Online();
            return;
        }
        match = m;
        failures = 0;
        inRoom = stale = false;
        back = false;
        m.Replaced = b => back = b;
        m.Dropped = p => Tell(m, p, m.Game.Players[p].Controller == Controller.Ai ? "has left. The computer plays on for them." : "has left.");
        m.CameBack = p =>
        {
            if (p == m.Me) battle?.Hud?.Say("You have taken over from the computer again.");
            else Tell(m, p, "is back.");
        };
        m.Failed = e =>
        {
            if (failures++ < 5) GD.PushWarning(e.ToString());
        };
        if (Args.ContainsKey("meet")) m.Summed = (turn, sum) => Sums.Add((turn, sum));
        Keep.Seat = new Keep.Place { Url = l.Url.ToString(), Code = m.Code, Key = m.Key, When = DateTime.UtcNow };
        if (m.Game != null) PlayMatch();
        else Page("Back into the match", 640, GiveUpMatch).AddChild(Words("Getting the game as it stands from the others…", 580, 20));
    }

    void Tell(NetMatch m, int player, string what) => battle?.Hud?.Say($"{ToyNames.Words(m.Game.Players[player].Name)} {what}");

    static string Names(IEnumerable<Player> list)
    {
        var names = list.Select(p => ToyNames.Words(p.Name)).ToArray();
        return names.Length < 2 ? names.FirstOrDefault() : string.Join(", ", names[..^1]) + " and " + names[^1];
    }

    void PlayMatch()
    {
        var g = match.Game;
        var others = g.Players.Where(p => p.Id != match.Me && !p.Defeated && p.Controller is Controller.Human or Controller.Ai).ToArray();
        var people = Names(others.Where(p => p.Controller == Controller.Human));
        int team = g.Players[match.Me].Team;
        Begin(g, new About { Label = people == null ? "Network game" : $"Network game with {people}" }, null, match);
        if (back)
        {
            battle.Hud.Say(BACK);
            return;
        }
        var (with, against) = (Names(others.Where(p => p.Team == team)), Names(others.Where(p => p.Team != team)));
        battle.Hud.Say($"Playing{(with == null ? "" : $" with {with}")}{(against == null ? "" : $" against {against}")}. {(Pad.At == null ? "Press Enter to write to the others." : "The menu has a line to write to the others.")}");
    }

    /// <summary>The host's copy of the game is here: it takes the place of the one on the screen.</summary>
    void MoveOver()
    {
        var old = battle?.Net == match ? battle : null;
        if (old == null)
        {
            PlayMatch();
            return;
        }
        var (target, distance, yaw) = (old.Rig.Target, old.Rig.GoalDistance, old.Rig.GoalYaw);
        var (hands, label, menu) = (old.Controls, about, old.Hud.Front != null);
        Begin(match.Game, label, null, match);
        (battle.Rig.Target, battle.Rig.Distance, battle.Rig.GoalDistance, battle.Rig.Yaw, battle.Rig.GoalYaw) = (target, distance, distance, yaw, yaw);
        battle.Controls.TakeOver(hands);
        if (menu) battle.Hud.Menu();
        battle.Hud.Say(back ? BACK : "The games had drifted apart; you now have the host's copy.");
    }

    /// <summary>There is no way back to the others: the battle goes on here.</summary>
    void Lost(string why)
    {
        var m = match;
        match = null;
        link = null;
        Keep.Seat = null;
        if (m.Game == null || battle?.Net != m)
        {
            note = why;
            Title(Online);
            return;
        }
        battle.Net = null;
        m.GoLocal();
        if (m.Game.Winner == null) battle.Hud.Say($"{why} You can play on against the computer.");
    }

    void QuitMatch()
    {
        if (match == null) return;
        match.Leave();
        match = null;
        link = null;
        Keep.Seat = null;
        if (battle != null) battle.Net = null;
    }

    /// <summary>Leaves the others for good.</summary>
    void LeaveMatch()
    {
        QuitMatch();
        Title(Online);
    }

    void GiveUpMatch()
    {
        QuitMatch();
        Online();
    }

    /// <summary>Goes back into the match that this program was in the middle of when it ended.</summary>
    void ComeBack()
    {
        var seat = Keep.Seat;
        if (seat == null || !Uri.TryCreate(seat.Url, UriKind.Absolute, out var url)) return;
        CloseLink();
        Page("Back into the match", 640, () =>
        {
            Keep.Seat = null;
            CloseLink();
            First();
        }).AddChild(noteLabel = Words("Looking for the others…", 580, 20));
        var l = link = new Link(url) { Trouble = e => GD.PushWarning(e.ToString()) };
        l.Reached = () => l.Send(Link.Back(seat.Code, seat.Key));
        l.On("chat", m => Heard(Loose.Text(m, "from", 40), Loose.Text(m, "text", 400)));
        l.On("start", m => Sit(l, m));
        l.Ended = () =>
        {
            if (l != link) return;
            if (match != null)
            {
                Ended(l);
                return;
            }
            link = null;
            if (l.Gone) Keep.Seat = null;
            Note(l.Gone ? "That match is over." : "The others can't be reached.", true);
        };
    }

    /// <summary>Every frame, before the battle moves on.</summary>
    void MindOthers(double delta)
    {
        link?.Poll();
        if (finder?.Poll() == true && IsInstanceValid(foundBox)) ShowFound();
        // Not while somebody has a list open: it would be gone from under the pointer.
        if (stale && inRoom && !sheet.FindChildren("*", "OptionButton", true, false).Cast<OptionButton>().Any(o => o.GetPopup().Visible)) ShowRoom();
        if (match != null)
        {
            if (match.Game != null && match.Game != battle?.Game) MoveOver();
            else if (failures > MANY_FAILURES || match.Broken)
            {
                match.Leave();
                Lost("This game can't go on together.");
            }
            else battle?.Hud?.Notice(link.Trying ? "The connection broke off. Trying to get it back…"
                : match.Waits ? "Getting the game as it stands from the others…"
                : match.WaitingFor.Length > 0 ? $"Waiting for {string.Join(", ", match.WaitingFor)}…{(match.SecondsLeft > 0 ? $"\nThe computer takes over in {match.SecondsLeft} s." : "")}" : null);
        }
        else battle?.Hud?.Notice(null);
        // The meeting point stays open as long as anybody is there, even if it is not this player.
        if (relay == null || link != null) return;
        empty = relay.People > 0 ? 0 : empty + delta;
        if (empty > 3) CloseRelay();
    }

    void CloseRelay()
    {
        relay?.Dispose();
        relay = null;
    }

    /// <summary>Whether others are still playing by way of this computer.</summary>
    bool Needed => relay != null && relay.People > (link == null ? 0 : 1);

    /// <summary>The way out of the program for somebody who may not know that others depend on it.</summary>
    void AskToLeave()
    {
        if (!Needed)
        {
            Leave();
            return;
        }
        var box = Page("The others still play", 640);
        box.AddChild(Words("They meet on your computer. If you quit now, everybody has to play on alone against the computer.", 580, 20));
        box.AddChild(Ui.Button("Quit all the same", () => Leave(), 20));
    }

    // ---- for NetTest ----------------------------------------------------------------------------------------

    public string Code => inRoom ? Loose.Text(room, "code", 8) : null;
    public int PeopleHere => inRoom ? room.GetProperty("seats").EnumerateArray().Count(s => Loose.Text(s, "kind", 20) == "human") : 0;
    public NetMatch Together => match;
    public readonly List<(int, uint)> Sums = [];
    public void PullCable() => link?.Cut();

    /// <summary>Says goodbye to everybody, when the program ends.</summary>
    bool Farewell()
    {
        bool any = link != null || relay != null;
        QuitMatch();
        CloseLink();
        CloseFinder();
        CloseRelay();
        return any;
    }
}
