// Two or more windows of the game that play with each other, each pressing its buttons by itself:
//   -- meet=host people=2          opens a game and starts it when so many are there
//   -- meet=join                   finds that game on the network and joins it (or: at=address code=ABCD)
// More options: seconds=40 (how long to play), out=/tmp/m.png (pictures), map=siege (a special map),
// cut=15 (the cable is pulled then), quit=20 (leaves then), spoil=10 (this copy of the game goes
// astray then), die=10 (the program ends without a word). After that,
//   -- meet=back                   goes back into the match. tools/windows.mjs runs them together.
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Godot;
using Kop.Rules;

namespace Kop;

public sealed partial class NetTest(Main main) : Node
{
    readonly string role = Main.Args["meet"];
    int bad;
    Battle B => main.Field;

    public override async void _Ready()
    {
        try
        {
            await Play();
        }
        catch (Exception e)
        {
            GD.PrintErr(e);
            bad++;
        }
        Tell(bad == 0 ? "ok" : $"FAIL {bad}");
        main.Leave(bad == 0 ? 0 : 1);
    }

    void Tell(string what) => GD.Print($"{role}: {what}");

    void Check(string what, bool ok)
    {
        Tell($"{(ok ? "ok  " : "FAIL")}  {what}");
        if (!ok) bad++;
    }

    static double Number(string name, double or) => Main.Args.TryGetValue(name, out var s) ? double.Parse(s, System.Globalization.CultureInfo.InvariantCulture) : or;

    async Task Frames(int n = 1)
    {
        for (int i = 0; i < n; i++) await ToSignal(GetTree(), SceneTree.SignalName.ProcessFrame);
    }

    async Task<bool> Until(Func<bool> done, double seconds)
    {
        ulong end = Time.GetTicksMsec() + (ulong)(seconds * 1000);
        while (Time.GetTicksMsec() < end)
        {
            if (done()) return true;
            await Frames();
        }
        return done();
    }

    async Task Picture(string name)
    {
        if (!Main.Args.TryGetValue("out", out var file)) return;
        for (int i = 0; i < 6 || (!Ui.Developed && i < 30); i++) await ToSignal(RenderingServer.Singleton, RenderingServer.SignalName.FramePostDraw);
        GetViewport().GetTexture().GetImage().SavePng(file.Replace(".png", $"_{role}_{name}.png"));
    }

    // ---- the hands ----------------------------------------------------------------------------------

    T Find<T>(Func<T, bool> which) where T : Control => main.Front?.FindChildren("*", typeof(T).Name, true, false).OfType<T>().FirstOrDefault(c => c.IsVisibleInTree() && which(c));

    async Task Press(string text)
    {
        var b = Find<Button>(x => x.Text == text && !x.Disabled);
        if (b == null) throw new Exception($"there is no button \"{text}\"");
        b.EmitSignal(BaseButton.SignalName.Pressed);
        await Frames(4);
    }

    async Task Write(LineEdit e, string text, bool enter = false)
    {
        e.Text = text;
        e.EmitSignal(LineEdit.SignalName.TextChanged, text);
        if (enter) e.EmitSignal(LineEdit.SignalName.TextSubmitted, text);
        await Frames(2);
    }

    /// <summary>Chooses in the list that holds this line.</summary>
    async Task Choose(string line)
    {
        foreach (var o in main.Front.FindChildren("*", "OptionButton", true, false).Cast<OptionButton>())
            for (int i = 0; i < o.ItemCount; i++)
            {
                if (o.GetItemText(i) != line) continue;
                o.Select(i);
                o.EmitSignal(OptionButton.SignalName.ItemSelected, i);
                await Frames(4);
                return;
            }
        throw new Exception($"nowhere can \"{line}\" be chosen");
    }

    bool Reads(string part) => main.Front?.FindChildren("*", "Label", true, false).Cast<Label>().Any(l => l.IsVisibleInTree() && l.Text.Contains(part)) == true;

    async Task Tap(Key k, char letter = '\0')
    {
        foreach (bool on in new[] { true, false }) Input.ParseInputEvent(new InputEventKey { Keycode = k, PhysicalKeycode = k, Unicode = letter, Pressed = on });
        await Frames(2);
    }

    // ---- the game ------------------------------------------------------------------------------------

    async Task Play()
    {
        int people = (int)Number("people", 2);
        string me = Main.Args.GetValueOrDefault("name", role == "host" ? "Ann" : "Bob");
        await Frames(10);
        if (role == "back")
        {
            await Press("Back into your match");
            Check("the match is found again", await Until(() => B?.Net != null, 30));
            Check("and it says so", B.Hud.Heard("You are back in the game") || await Until(() => B.Hud.Heard("You are back in the game"), 5));
            await Match();
            return;
        }
        await Press("Play with others");
        await Write(Find<LineEdit>(e => e.PlaceholderText == "Player"), me);
        await Picture("page");
        if (role == "host")
        {
            await Press(Main.Args.ContainsKey("online") ? "Host online" : "Host on this network");
            if (!await Until(() => Reads("Room "), 10)) throw new Exception("no room opens");
            Tell("code " + main.Code);
            if (Main.Args.TryGetValue("map", out var map)) await Choose(Story.Told.Maps.First(m => m.Id == map).Name);
            else
            {
                await Choose("Computer");
                await Choose("With heroes");
            }
            // The second place has become a computer's: a third is still open.
            Check($"{people} people are there", await Until(() => main.PeopleHere == people, 40));
            await Until(() => Reads("hello from"), 10);
            await Write(Find<LineEdit>(e => e.Name == "Say"), "welcome everybody", true);
            await Frames(30);
            await Picture("room");
            await Press("Start the game");
        }
        else
        {
            if (Main.Args.TryGetValue("code", out var code))
            {
                bool online = Main.Args.ContainsKey("online");
                if (!online) await Write(Find<LineEdit>(e => e.PlaceholderText.StartsWith("192")), Main.Args["at"]);
                await Write(Find<LineEdit>(e => e.Name == (online ? "FarCode" : "NearCode")), code.ToLowerInvariant());
            }
            else
            {
                string whose = Main.Args.GetValueOrDefault("whose", "Ann") + "'s game";
                Check("the game turns up in the list", await Until(() => Reads(whose), 25));
                await Picture("found");
                Find<Label>(l => l.Text == whose).GetParent().GetChild<Button>(2).EmitSignal(BaseButton.SignalName.Pressed);
            }
            if (Main.Args.ContainsKey("code")) await Press(Main.Args.ContainsKey("online") ? "Join online" : "Join");
            if (!await Until(() => Reads("Room "), 10)) throw new Exception("no room opens");
            if (!Main.Args.ContainsKey("map")) await Choose("Elves");
            await Write(Find<LineEdit>(e => e.Name == "Say"), $"hello from {me}", true);
            Check("the host's words arrive", await Until(() => Reads("welcome everybody"), 40));
            await Picture("room");
        }
        if (!await Until(() => B?.Net != null, 30)) throw new Exception("no match begins");
        var g = B.Game;
        Tell($"plays {g.Players[B.Me].Faction}, seat {B.Me}, {string.Join(" ", g.Players.Select(p => $"{p.Name}:{p.Faction}:{p.Controller}"))}");
        await Frames(20);
        await Picture("begins");
        await Match();
    }

    async Task Match()
    {
        double seconds = Number("seconds", 40), cut = Number("cut", -1), quit = Number("quit", -1), spoil = Number("spoil", -1), die = Number("die", -1);
        bool drifted = false, mended = false;
        ulong start = Time.GetTicksMsec();
        double Now() => (Time.GetTicksMsec() - start) / 1000.0;
        var rng = new Random(role.Length + B.Me);
        double next = 1, worst = 0;
        bool said = false, pictured = false, trained = false;
        int trouble = 0;
        var clock = System.Diagnostics.Stopwatch.StartNew();
        while (Now() < seconds && B?.Net != null && B.Game.Winner == null)
        {
            await Frames();
            if (Now() > 3) worst = Math.Max(worst, clock.Elapsed.TotalMilliseconds);
            clock.Restart();
            if (B == null) break;
            var g = B.Game;
            var c = B.Controls;
            if (B.Hud.Noticed != null) trouble++;
            if (cut > 0 && Now() > cut)
            {
                cut = -1;
                Tell("pulls the cable");
                main.PullCable();
            }
            if (spoil > 0 && Now() > spoil)
            {
                spoil = -1;
                drifted = true;
                Tell($"has 1000 gold too many at turn {g.Tick / 6}");
                g.Players[B.Me].Gold += 1000;
            }
            if (die > 0 && Now() > die)
            {
                Tell($"dies at turn {g.Tick / 6}");
                OS.Kill(OS.GetProcessId());
                return;
            }
            if (quit > 0 && Now() > quit)
            {
                Tell($"leaves at turn {g.Tick / 6}");
                B.Hud.Menu();
                await Picture("menu");
                await Press("Leave the game");
                Check("the page for playing with others is back", Reads("Play with others"));
                return;
            }
            if (drifted) mended |= B.Hud.Heard("you now have the host's copy");
            if (Now() < next) continue;
            next += 0.7;
            // Whatever a player does: picks people and sends them about, and trains more.
            var own = g.Units.Where(u => u.Owner == B.Me && !u.Dead).ToList();
            if (own.Count == 0) continue;
            c.Pick(own.OrderBy(_ => rng.Next()).Take(3).Select(u => u.Id));
            var at = own[rng.Next(own.Count)];
            c.Issue(new Command { T = "move", Ids = [.. c.Selected], X = Math.Clamp(at.Tx + rng.Next(-6, 7), 1, g.Map.W - 2), Y = Math.Clamp(at.Ty + rng.Next(-6, 7), 1, g.Map.H - 2), Attack = rng.Next(2) == 0 });
            if (g.Buildings.Find(b => b.Owner == B.Me && b.Type == "townhall") is { } hall)
            {
                c.Issue(new Command { T = "train", Id = hall.Id, Type = "peasant" });
                trained |= hall.Queue.Count > 0;
            }
            else trained = true;
            if (!said && Now() > 4)
            {
                said = true;
                await Tap(Key.Enter);
                bool open = B.Hud.Writing;
                foreach (char l in $"a word from {Main.Args.GetValueOrDefault("name", role)}") await Tap((Key)char.ToUpperInvariant(l), l);
                bool quiet = B?.Controls.Aiming == Aim.None;
                await Tap(Key.Enter);
                Check("Enter opens a line, its letters are no orders, Enter sends it", open && quiet && B?.Hud.Writing == false);
                await Tap(Key.Enter);
                open = B.Hud.Writing;
                await Tap(Key.Escape);
                Check("Escape closes it, and not the game's menu opens", open && !B.Hud.Writing && B.Hud.Front == null);
            }
            if (!pictured && Now() > 6)
            {
                pictured = true;
                Check("words arrive in the battle", B.Hud.LastSaid?.Contains("a word from") == true || B.Hud.Heard("a word from"));
                await Picture("battle");
            }
        }
        if (B == null) return;
        Check("orders are carried out", trained);
        var m = main.Together;
        if (drifted) Check("the host's copy has taken its place", m?.Copies == 1 && B.Game == m.Game && mended);
        Tell($"turn {B.Game.Tick / 6}, {B.Game.Units.Count} units, {m?.Copies ?? -1} copies, {trouble} frames of waiting, longest frame {worst:0} ms");
        // The same moment on every computer: the sums are compared by whoever started the windows.
        int until = (int)Number("until", 0) * 6;
        if (until > 0)
        {
            await Until(() => B == null || B.Game.Tick >= until || B.Net == null, 60);
            foreach (var (turn, sum) in main.Sums) GD.Print($"sum {turn} {sum}");
        }
        await Picture("end");
        // The others may still need a moment to get as far.
        await Until(() => false, 3);
    }
}
