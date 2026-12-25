// One network game: the clock that runs the battle turn by turn. The second half of src/net.js.
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Nodes;
using Kop.Rules;

namespace Kop.Net;

public sealed class Match
{
    public readonly Link Link;
    public readonly double Speed;
    public readonly string Code, Key;
    public readonly int Me;
    /// <summary>The battle; null as long as somebody who is back waits for the host's copy.</summary>
    public Game Game { get; private set; }
    public bool IsHost { get; private set; }
    public string[] WaitingFor { get; private set; } = [];
    public int SecondsLeft { get; private set; } // until the computer takes over for them
    public int Copies { get; private set; } // how often the host's game took the place of this one

    /// <summary>`Game` is another one now. True if that was to come back, false if the games had drifted apart.</summary>
    public Action<bool> Replaced;
    public Action<int> Dropped, CameBack;
    /// <summary>For checks: the turn and the checksum that has just been sent.</summary>
    public Action<int, uint> Summed;
    /// <summary>The copy was no good, or something else that must not happen did.</summary>
    public Action<Exception> Failed;

    /// <summary>The host's copy can't be read here: there is no going on together.</summary>
    public bool Broken { get; private set; }

    int copyAt; // the turn before which the host's game is copied, until the copy is here
    int latest, sentFor;
    List<Command> queue = [];
    readonly Dictionary<int, JsonElement> turns = [], states = [];
    readonly Queue<string> said = new(); // the latest messages, for a connection that breaks

    /// <summary>From the server's 'start' message.</summary>
    public Match(Link link, JsonElement start)
    {
        Link = link;
        Speed = Given(start, "speed") is { ValueKind: JsonValueKind.Number } s ? s.GetDouble() : 1;
        Code = start.GetProperty("code").GetString();
        Key = start.GetProperty("key").GetString();
        Me = start.GetProperty("game").GetProperty("localPlayer").GetInt32();
        Begin(start);
        if (copyAt == 0) Game = Game.Open(start.GetProperty("game"));
        link.Resume = () => said.Prepend(Relay.Write(Link.Back(Code, Key, latest))).ToArray();
        link.On("turn", m =>
        {
            int n = m.GetProperty("n").GetInt32();
            turns[n] = m;
            latest = n;
            WaitingFor = [];
        });
        link.On("state", m =>
        {
            int n = m.GetProperty("n").GetInt32();
            if (copyAt == 0 && n < Game.Tick / (double)Protocol.TURN_TICKS) return; // an old one, sent again
            states[n] = m.GetProperty("data");
            if (n == copyAt) Try(() => Take(n));
        });
        link.On("start", Begin); // back after the computer had taken over
        link.On("host", m => IsHost = m.GetProperty("is").GetBoolean());
        link.On("waiting", m =>
        {
            WaitingFor = m.GetProperty("names").EnumerateArray().Select(n => Loose.Text(n, 40)).ToArray();
            SecondsLeft = Given(m, "left") is { ValueKind: JsonValueKind.Number } left ? left.GetInt32() : 0;
        });
    }

    static JsonElement? Given(JsonElement e, string name) => e.TryGetProperty(name, out var v) && v.ValueKind != JsonValueKind.Null ? v : null;

    void Begin(JsonElement start)
    {
        int at = Given(start, "at")?.GetInt32() ?? 0;
        IsHost = Given(start, "host")?.GetBoolean() ?? false;
        copyAt = at;
        queue = [];
        turns.Clear();
        states.Clear();
        said.Clear();
        latest = (at > 0 ? at : Protocol.DELAY) - 1;
        sentFor = at + Protocol.DELAY - 1;
    }

    void Try(Action what)
    {
        try
        {
            what();
        }
        catch (Exception e) when (Failed != null)
        {
            Failed(e);
        }
    }

    /// <summary>The host's copy takes the place of the game here.</summary>
    void Take(int n)
    {
        var data = states[n];
        states.Clear();
        bool back = copyAt > 0;
        try
        {
            Game = Game.FromBrowser(data, Me);
        }
        catch (FormatException)
        {
            Broken = true;
            throw;
        }
        copyAt = 0;
        Copies++;
        Replaced?.Invoke(back);
    }

    public bool Waits => copyAt > 0;
    public void Order(Command c) => queue.Add(c);

    void Say(string message)
    {
        said.Enqueue(message);
        if (said.Count > 2 * Protocol.DELAY + 2) said.Dequeue();
        Link.Send(message);
    }

    /// <summary>How many turns have arrived that this computer hasn't played yet.</summary>
    public int Behind => Game == null ? 0 : latest - Game.Tick / Protocol.TURN_TICKS;

    /// <summary>Runs one tick. Returns false if it has to wait for the other players.</summary>
    public bool Step()
    {
        if (Broken) return false;
        if (copyAt > 0)
        {
            Link.Listen();
            return false;
        }
        bool ready = true;
        if (Game.Tick % Protocol.TURN_TICKS == 0) Try(() => ready = BeginTurn(Game.Tick / Protocol.TURN_TICKS));
        if (!ready || Broken)
        {
            Link.Listen();
            return false;
        }
        // A copy from somewhere else may hold what nobody thought of. The clock runs on, and if the games
        // are no longer the same, that will be noticed.
        Try(Game.Update);
        return true;
    }

    bool BeginTurn(int n)
    {
        if (n >= Protocol.DELAY)
        {
            if (!turns.TryGetValue(n, out var turn)) return false;
            var back = Players(turn, "back");
            bool sync = Given(turn, "sync")?.ValueKind == JsonValueKind.True;
            if ((sync || back.Length > 0) && !Sync(n, sync, back)) return false;
            foreach (int p in Players(turn, "drop")) Drop(p);
            foreach (int p in back) if (Game.ComeBack(p) || (p != Me && !Game.Players[p].Defeated)) CameBack?.Invoke(p);
            turns.Remove(n);
            foreach (var o in turn.GetProperty("c").EnumerateArray())
            {
                // An order that trips up the game does so on every computer alike, so skipping it keeps everyone in step.
                try
                {
                    if (Command.Read(o[1]) is { } c) Game.Issue(o[0].GetInt32(), c);
                }
                catch (Exception e)
                {
                    Failed?.Invoke(e);
                }
            }
        }
        if (n + Protocol.DELAY > sentFor)
        {
            var m = new JsonObject { ["t"] = "turn", ["n"] = n + Protocol.DELAY, ["c"] = new JsonArray(queue.Select(c => (JsonNode)c.Write()).ToArray()) };
            if (n % Protocol.SUM_EVERY == 0)
            {
                uint sum = Game.NetSum();
                m["sum"] = new JsonArray(n, sum);
                Summed?.Invoke(n, sum);
            }
            Say(Relay.Write(m));
            queue = [];
            sentFor = n + Protocol.DELAY;
        }
        return true;
    }

    int[] Players(JsonElement turn, string name) => Given(turn, name)?.EnumerateArray().Select(p => p.GetInt32()).Where(p => p >= 0 && p < Game.Players.Length).ToArray() ?? [];

    // The host hands out a copy of the game, for somebody who is back or, if the games drifted apart, for everyone.
    bool Sync(int n, bool all, int[] back)
    {
        if (IsHost) Say(Relay.Write(new JsonObject { ["t"] = "state", ["n"] = n, ["data"] = Game.ToBrowser() }));
        else if (all && !back.Contains(Me))
        {
            if (!states.ContainsKey(n)) return false;
            Take(n);
        }
        return true;
    }

    void Drop(int p)
    {
        if (Game.Leave(p)) Dropped?.Invoke(p);
    }

    /// <summary>The connection is gone: the game goes on here, without the others.</summary>
    public void GoLocal()
    {
        foreach (var p in Game.Players) if (p.Id != Me && p.Controller == Controller.Human) Drop(p.Id);
    }

    public void Leave()
    {
        Link.Send("{\"t\":\"leave\"}");
        Link.Close();
    }

    public void Chat(string text) => Link.Send(new JsonObject { ["t"] = "chat", ["text"] = text });
}
