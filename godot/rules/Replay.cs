// Replays: the game as it began, and who ordered what, and when. Watching one plays the
// game again. src/replay.js.
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace Kop.Rules;

public sealed class Ordered(int tick, int owner, Command command)
{
    public readonly int Tick = tick, Owner = owner;
    public readonly Command Command = command;
}

/// <summary>Writes down a game from the moment it is given to it.</summary>
public sealed class Recorder
{
    public const string FORMAT = "kingdoms-of-plastic-replay-godot";
    internal const int EVERY = 1800; // ticks between checksums, to notice a replay that goes astray

    readonly Game game;
    readonly JsonObject start;
    readonly List<Ordered> log = [];
    readonly List<(int, uint)> sums = [];

    public Recorder(Game game)
    {
        this.game = game;
        start = game.Save();
        game.Recorder = (tick, owner, c) => log.Add(new Ordered(tick, owner, c));
        game.Ticked = g =>
        {
            if (g.Tick % EVERY == 0) sums.Add((g.Tick, g.Checksum()));
        };
    }

    /// <summary>The replay so far. `label` is what the list of replays calls it; `what` says which map or mission it was.</summary>
    public JsonObject Finish(string label, string what) => new()
    {
        ["format"] = FORMAT,
        ["version"] = Game.VERSION,
        ["rules"] = RuleData.Current.Hash,
        ["label"] = label,
        ["what"] = what,
        ["ticks"] = game.Tick,
        ["winner"] = game.Winner,
        ["sums"] = new JsonArray(sums.SelectMany(s => new JsonNode[] { s.Item1, s.Item2 }).ToArray()),
        ["log"] = new JsonArray(log.Select(o => (JsonNode)new JsonArray(o.Tick, o.Owner, o.Command.Write())).ToArray()),
        ["start"] = start.DeepClone(),
    };
}

/// <summary>Plays a recorded game again. A jump back makes a new `Game`.</summary>
public class Replay
{
    sealed class Mark
    {
        public int Tick, Next;
        public string Data;
    }

    public Game Game { get; private set; }
    public int Ticks { get; protected set; }
    public readonly int First;
    public readonly string Label, What;
    /// <summary>It no longer goes as it went when it was recorded.</summary>
    public bool Drifted { get; private set; }

    readonly List<Ordered> log = [];
    readonly Dictionary<int, uint> sums = [];
    readonly List<Mark> marks = [];
    int next; // the first order that has not been given yet

    public Replay(JsonNode data)
    {
        if (data is not JsonObject || (string)data["format"] != Recorder.FORMAT) throw new FormatException("This is not a Kingdoms of Plastic replay.");
        if ((int?)data["version"] != Game.VERSION || (string)data["rules"] != RuleData.Current.Hash) throw new FormatException("This replay comes from another version of the game.");
        try
        {
            Label = (string)data["label"];
            What = (string)data["what"];
            Ticks = (int)data["ticks"];
            foreach (var o in data["log"].AsArray()) log.Add(new Ordered((int)o[0], (int)o[1], Read(o[2])));
            var s = data["sums"].AsArray();
            for (int i = 0; i < s.Count; i += 2) sums[(int)s[i]] = (uint)s[i + 1];
            First = (int)data["start"]["tick"];
        }
        catch (Exception e)
        {
            throw new FormatException("This replay is damaged.", e);
        }
        marks.Add(new Mark { Tick = First, Data = data["start"].ToJsonString() });
        Open(marks[0]);
    }

    // Somebody who left or came back stands among the orders.
    static Command Read(JsonNode n) => (string)n["t"] is "left" or "back" ? new Command { T = (string)n["t"] } : Command.Read(n.Deserialize<JsonElement>()) ?? new Command { T = "" };

    void Open(Mark m)
    {
        Game = Game.Load(JsonNode.Parse(m.Data));
        Game.AllFogs = true; // so that one can watch over anybody's shoulder
        Game.RefreshFog();
        next = m.Next;
        if (Done) Give();
    }

    public virtual bool Done => Game.Tick >= Ticks;

    /// <summary>Hands out the orders of this tick.</summary>
    void Give()
    {
        for (; next < log.Count && log[next].Tick <= Game.Tick; next++)
        {
            var o = log[next];
            if (o.Command.T == "left") Game.Leave(o.Owner);
            else if (o.Command.T == "back") Game.ComeBack(o.Owner);
            else Game.Issue(o.Owner, o.Command);
        }
    }

    /// <summary>Runs one tick; false at the end.</summary>
    public virtual bool Step()
    {
        if (Done) return false;
        Give();
        Game.Update();
        if (sums.TryGetValue(Game.Tick, out var sum) && sum != Game.Checksum()) Drifted = true;
        if ((Game.Tick - First) % Recorder.EVERY == 0 && Game.Tick > marks[^1].Tick) marks.Add(new Mark { Tick = Game.Tick, Next = next, Data = Game.Save().ToJsonString() });
        if (Done) Give(); // somebody may have given up at the very end
        return true;
    }

    /// <summary>Goes to a moment of the game. Returns true if that took a new `Game`.</summary>
    public bool Seek(int tick)
    {
        tick = Math.Clamp(tick, First, Ticks);
        // A snapshot also saves time on the way forward, where there is one.
        var mark = marks.Last(m => m.Tick <= tick);
        bool jump = tick < Game.Tick || mark.Tick > Game.Tick;
        if (jump) Open(mark);
        while (Game.Tick < tick && Step()) Game.Events.Clear();
        return jump;
    }

    /// <summary>A game to play on with from here; whoever else took part is played by the computer.</summary>
    public Game TakeOver(int me)
    {
        var g = Game.Load(Game.Save());
        g.LocalPlayer = me;
        foreach (var p in g.Players) if (p.Id != me && p.Controller == Controller.Human) g.Leave(p.Id);
        if (g.Players[me].Controller != Controller.Human)
        {
            g.Ais = g.Ais.Where(a => a.Owner != me).ToList();
            g.Players[me].Controller = Controller.Human;
            g.Players[me].GatherBonus = 1;
        }
        g.RefreshFog();
        return g;
    }
}
