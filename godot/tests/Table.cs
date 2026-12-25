// Players without eyes and hands for tools/table.mjs, which seats them at one table with players of
// the browser's version:
//   relay <port> [away=ms]                              the meeting point
//   seat <address> host|<code> <name> <seed> <turns> [people=2] [mishaps]
// Mishaps, at a turn: cut:50 (the cable is pulled), reload:80 (the program ends and starts anew),
// drift:90 (the game here goes wrong), quit:120 (leaves for good), vanish:120 (gone without a word).
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Threading;
using Kop.Net;
using Kop.Rules;

namespace Kop.Tests;

static class Table
{
    static readonly object mouth = new();

    static void Say(string line)
    {
        lock (mouth)
        {
            Console.WriteLine(line);
            Console.Out.Flush();
        }
    }

    public static int Relay(string[] args)
    {
        using var relay = new Relay(int.Parse(args[1])) { Log = s => Say("log " + s) };
        if (args.Length > 2) relay.Away = relay.Closed = int.Parse(args[2].Split('=')[1]);
        Say($"port {relay.Port}");
        int drifts = 0;
        // Whoever started this closes the door when the last player has gone.
        var over = new Thread(() => Console.In.ReadToEnd()) { IsBackground = true };
        over.Start();
        while (over.IsAlive)
        {
            Thread.Sleep(20);
            drifts = Math.Max(drifts, relay.Resyncs);
        }
        Say($"rooms {relay.Rooms}");
        Say($"drifts {drifts}");
        return 0;
    }

    public static int Seat(string[] args)
    {
        var (url, how, name, seed, turns) = (Protocol.Address(args[1]), args[2], args[3], int.Parse(args[4]), int.Parse(args[5]));
        int people = 2;
        JsonNode setup = null;
        var mishaps = new Dictionary<int, string>();
        foreach (var a in args[6..])
        {
            if (a.StartsWith("people=")) people = int.Parse(a[7..]);
            else if (a.StartsWith("setup=")) setup = JsonNode.Parse(System.IO.File.ReadAllText(a[6..]));
            else mishaps[int.Parse(a.Split(':')[1])] = a.Split(':')[0];
        }
        var rng = new Random(seed);
        Link link = null;
        Match match = null;
        bool begun = false, ended = false, quitting = false;
        string code = null;
        void Open(Action reached)
        {
            link = new Link(url) { Reached = reached, Trouble = e => Say("TROUBLE " + e), Ended = () => ended = true };
            link.On("error", m => Say("error " + Loose.Text(m, "text", 200)));
            link.On("start", m =>
            {
                match = new Match(link, m) { Failed = e => Say("TROUBLE " + e) };
                match.Replaced = back => Say($"copy {(back ? "back" : "drift")}");
            });
            link.On("room", m =>
            {
                if (code == null) Say("code " + (code = Loose.Text(m, "code", 8)));
                var seats = m.GetProperty("seats").EnumerateArray().ToArray();
                if (begun || how != "host" || seats.Count(s => Loose.Text(s, "kind", 10) == "human") < people) return;
                begun = true;
                foreach (var o in setup?.AsArray() ?? []) link.Send(o.AsObject());
                link.Send(new JsonObject { ["t"] = "start" });
            });
        }
        Open(() =>
        {
            if (how == "host") link.Host(name);
            else link.Join(name, how);
        });
        var last = Environment.TickCount64;
        while (true)
        {
            link.Poll();
            if (ended)
            {
                Say($"ended at {match?.Game?.Tick / 6}{(link.Gone ? " gone" : "")}{(quitting ? " quit" : "")}");
                return 1;
            }
            bool moved = false;
            for (int i = 0; i < 12 && match != null && (match.Waits || match.Game.Tick < turns * 6); i++)
            {
                if (!match.Step()) break;
                moved = true;
                var g = match.Game;
                g.Events.Clear();
                if (g.Tick % 6 != 0) continue;
                int turn = g.Tick / 6;
                if (turn % 10 == 0) Say($"sum {turn} {g.NetSum()} {g.Checksum()}");
                if (Fool(g, match.Me, rng) is { } order) match.Order(order);
                if (!mishaps.Remove(turn, out var what)) continue;
                Say($"{what} {turn}");
                if (what == "cut") link.Cut();
                if (what == "drift") g.Players[0].Gold += 7;
                if (what == "vanish") Environment.Exit(0);
                if (what == "quit")
                {
                    match.Leave();
                    Thread.Sleep(300);
                    return 0;
                }
                if (what == "reload")
                {
                    var (at, key) = (match.Code, match.Key);
                    match = null;
                    link.Leave(1001);
                    Open(() => link.Send(Link.Back(at, key)));
                    break;
                }
            }
            if (moved) last = Environment.TickCount64;
            else Thread.Sleep(1);
            if (match is { Waits: false, Game: { } done } && done.Tick >= turns * 6)
            {
                Say($"done {string.Join(",", done.Players.Select(p => p.Controller.ToString().ToLowerInvariant()))} {(match.IsHost ? "host" : "guest")} copies {match.Copies}");
                // The others may still need the turns from here.
                Thread.Sleep(1500);
                match.Leave();
                Thread.Sleep(300);
                return 0;
            }
            if (Environment.TickCount64 - last > 60_000)
            {
                Say($"STUCK at turn {match?.Game?.Tick / 6}, waiting for {string.Join(", ", match?.WaitingFor ?? [])}");
                return 1;
            }
        }
    }

    static Command Fool(Game g, int me, Random r)
    {
        if (r.Next(3) != 0) return null;
        var own = g.Units.Where(u => u.Owner == me && !u.Dead).ToArray();
        var halls = g.Buildings.Where(b => b.Owner == me && !b.Dead).ToArray();
        if (own.Length == 0) return null;
        int[] Some(int n) => Enumerable.Range(0, n).Select(_ => own[r.Next(own.Length)].Id).Distinct().ToArray();
        int x = r.Next(g.Map.W), y = r.Next(g.Map.H);
        switch (r.Next(8))
        {
            case 0: return new Command { T = "move", Ids = Some(3), X = x, Y = y, Attack = r.Next(2) == 0, Queue = r.Next(3) == 0 };
            case 1 or 2: return g.NearestMine(own[0].Tx, own[0].Ty, 40) is { } mine ? new Command { T = "gold", Ids = Some(4), Target = mine.Id } : null;
            case 3 or 4: return halls.Length == 0 ? null : new Command { T = "train", Id = halls[r.Next(halls.Length)].Id, Type = r.Next(3) > 0 ? "peasant" : "footman" };
            case 5: return new Command { T = "build", Ids = Some(1), Type = r.Next(2) == 0 ? "farm" : "barracks", X = own[0].Tx + r.Next(-6, 7), Y = own[0].Ty + r.Next(-6, 7) };
            case 6: return new Command { T = "patrol", Ids = Some(2), X = x, Y = y };
            default: return new Command { T = "stop", Ids = Some(1) };
        }
    }
}
