// The meeting point for network games, built into the game so that one of the players can be it.
// The same as server/relay.js, and players of both versions can meet at either. It runs no game
// itself: it keeps the rooms, collects each player's orders turn by turn and sends them out again.
using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Threading;
using System.Threading.Tasks;
using Kop.Rules;

namespace Kop.Net;

sealed class Room
{
    const int MAX_ORDERS = 60; // per player and turn
    const int NUDGE_MS = 1500; // tell the others who they are waiting for
    const int RESYNC_MS = 10_000;
    const int KEPT_TURNS = 5 * Protocol.DELAY; // for those who come back after a dropout
    const int NEVER = int.MaxValue;

    sealed class Seat
    {
        public string Kind = "open", Name = "", Faction, Difficulty = "normal";
        public Client Client;
        public int Team;
    }

    readonly Relay relay;
    public readonly string Code;
    public readonly uint Rules;
    public Client Host;
    public bool Playing { get; private set; }
    public int Resyncs { get; private set; }
    public int Turn { get; private set; }

    int size = 80;
    string land = "mainland", season = "summer", level = "normal";
    bool heroes;
    double speed = 1;
    JsonObject scenario; // a map from the host's computer, which everybody checks for themselves
    Seat[] seats;

    readonly Dictionary<(int Turn, int Player), string[]> orders = [];
    readonly Dictionary<int, long> sums = [];
    readonly List<(int Turn, bool Sync, bool Copied, string Text)> sent = []; // the last turns; Copied: the host hands out the game at it
    readonly SortedDictionary<int, string> copies = []; // turn -> the host's game as it stood then, of the last turns
    readonly Dictionary<string, (Seat Seat, int I, int Player)> left = []; // by key: the places of those who left
    readonly List<Client> players = []; // who plays, with their Player number
    List<int> dropped = [], back = []; // who leaves, and who takes over from the computer again, at the next turn
    List<Client> pending = []; // back with nothing, while nobody who has the game is there
    bool syncNext;
    long lastSync, turnStart, nudged;

    static long Now => Environment.TickCount64;

    public Room(Relay relay, string code, uint rules)
    {
        this.relay = relay;
        Code = code;
        Rules = rules;
        seats = Enumerable.Range(0, Protocol.MAX_SEATS).Select(EmptySeat).ToArray();
    }

    // ---- the lobby ------------------------------------------------------------

    static string[] Sides => RuleData.Current.Factions.Keys.ToArray();

    JsonObject MapPlayer(int i) => scenario?["players"] is JsonArray list && i < list.Count ? list[i] as JsonObject : null;
    static string Word(JsonNode n) => n is JsonValue v && v.TryGetValue(out string s) ? s : null;
    static bool Truth(JsonNode n) => n is JsonValue v && v.TryGetValue(out bool b) && b;

    // Hand-made maps say who fights for whom.
    Seat EmptySeat(int i)
    {
        var p = MapPlayer(i);
        var side = Word(p?["faction"]);
        return new Seat { Faction = Sides.Contains(side) ? side : p != null ? "human" : Sides[i % Sides.Length], Team = p?["team"] is JsonValue v && v.TryGetValue(out double team) && team is >= 0 and < 100 ? (int)team : i };
    }

    IEnumerable<Client> Clients => seats.Select(s => s.Client).Where(c => c != null);
    public int Count => Clients.Count();
    public bool HasRoom => !Playing && FreeSeat() >= 0;

    public void Send(string text)
    {
        foreach (var c in Clients.ToArray()) c.Send(text);
    }

    public void Say(string from, string line) => Send(Relay.Write(new JsonObject { ["t"] = "chat", ["from"] = from, ["text"] = line }));

    // On a hand-made map only the seats meant for people can be taken.
    bool Playable(int i) => scenario == null || Word(MapPlayer(i)?["controller"]) == "human";

    int FreeSeat() => Array.FindIndex(seats.Select((s, k) => s.Kind == "open" && Playable(k)).ToArray(), ok => ok);

    public void Join(Client client)
    {
        int i = FreeSeat();
        if (Playing || i < 0)
        {
            client.Fail(Playing ? "That game has already started." : "That game is full.");
            return;
        }
        (seats[i].Kind, seats[i].Client, seats[i].Name) = ("human", client, client.Name);
        client.Room = this;
        Host ??= client;
        Lobby();
    }

    void Lobby()
    {
        var map = scenario == null ? null : new JsonObject { ["name"] = scenario["name"].DeepClone(), ["description"] = scenario["description"].DeepClone(), ["players"] = scenario["players"].DeepClone() };
        var setup = new JsonObject { ["size"] = size, ["land"] = land, ["season"] = season, ["heroes"] = heroes, ["speed"] = speed, ["level"] = level, ["map"] = map };
        var list = new JsonArray(seats.Select(s => (JsonNode)new JsonObject { ["kind"] = s.Kind, ["name"] = s.Name, ["faction"] = s.Faction, ["team"] = s.Team, ["difficulty"] = s.Difficulty, ["host"] = s.Client != null && s.Client == Host }).ToArray());
        for (int i = 0; i < seats.Length; i++) seats[i].Client?.Send(new JsonObject { ["t"] = "room", ["code"] = Code, ["you"] = i, ["setup"] = setup.DeepClone(), ["seats"] = list.DeepClone() });
    }

    static string OneOf(JsonElement m, string name, IEnumerable<string> list, string or) => Loose.Get(m, name) is { ValueKind: JsonValueKind.String } && Loose.Text(m, name, 40) is var s && list.Contains(s) ? s : or;
    static int OneOf(JsonElement m, string name, int[] list, int or) => Loose.Get(m, name) is { ValueKind: JsonValueKind.Number } v && v.TryGetDouble(out double d) && Array.Exists(list, x => x == d) ? (int)d : or;
    static bool Has(JsonElement m, string name) => Loose.Get(m, name).ValueKind != JsonValueKind.Undefined;

    public void ChangeSetup(JsonElement m)
    {
        var data = RuleData.Current;
        if (Has(m, "land")) land = OneOf(m, "land", MapMaker.Kinds.Select(k => k.Id), "mainland");
        if (Has(m, "season")) season = OneOf(m, "season", data.Seasons.Keys, "summer");
        if (Has(m, "heroes")) heroes = m.GetProperty("heroes").ValueKind == JsonValueKind.True;
        if (Has(m, "size") || Has(m, "land"))
        {
            var sizes = Protocol.SizesOf(land);
            int or = sizes.Contains(80) ? 80 : sizes[0];
            size = Loose.Get(m, "size").ValueKind is JsonValueKind.Undefined or JsonValueKind.Null && sizes.Contains(size) ? size : OneOf(m, "size", sizes, or);
        }
        if (Has(m, "speed")) speed = Loose.Get(m, "speed") is { ValueKind: JsonValueKind.Number } v && v.TryGetDouble(out double d) && Protocol.Speeds.Contains(d) ? d : 1;
        if (Has(m, "level")) level = OneOf(m, "level", Protocol.Levels, "normal");
        if (Has(m, "scenario") && !ChangeMap(m.GetProperty("scenario"))) return;
        Lobby();
    }

    /// <summary>The same JSON in new pieces. What came over the wire may have a name twice or half a character in it, and would trip us up later.</summary>
    static JsonNode Clean(JsonElement e)
    {
        switch (e.ValueKind)
        {
            case JsonValueKind.Object:
                var o = new JsonObject();
                foreach (var p in e.EnumerateObject()) if (NameOf(p) is { } name) o[name] = Clean(p.Value); // the last one counts, as in the browser
                return o;
            case JsonValueKind.Array:
                return new JsonArray(e.EnumerateArray().Select(Clean).ToArray());
            case JsonValueKind.String:
                return Loose.Text(e, int.MaxValue);
            case JsonValueKind.Number:
                return e.TryGetDouble(out double d) && double.IsFinite(d) ? JsonValue.Create(d) : null;
            case JsonValueKind.True or JsonValueKind.False:
                return e.GetBoolean();
            default:
                return null;
        }
    }

    static string NameOf(JsonProperty p)
    {
        try
        {
            return p.Name;
        }
        catch (InvalidOperationException)
        {
            return null;
        }
    }

    bool ChangeMap(JsonElement given)
    {
        var map = Clean(given) as JsonObject;
        var s = map == null ? default : map.Deserialize<JsonElement>();
        bool ok = s.ValueKind == JsonValueKind.Object && s.TryGetProperty("players", out var people) && people.ValueKind == JsonValueKind.Array && people.GetArrayLength() <= 5 && people.EnumerateArray().All(p => p.ValueKind == JsonValueKind.Object);
        if (ok && !s.GetProperty("players").EnumerateArray().Take(Protocol.MAX_SEATS).Any(p => Loose.Text(p, "controller", 40) == "human"))
        {
            Host.Fail("Nobody can play on that map.");
            return false;
        }
        if (ok) (map["name"], map["description"]) = (Relay.Text(s, "name", 60), Relay.Text(s, "description", 400));
        (scenario, level) = (ok ? map : null, "normal");
        // Move people out of seats this map keeps for the computer. The host sits down first,
        // so there is always somebody left to start the game.
        var sitting = seats.Where(x => x.Client != null).OrderByDescending(x => x.Client == Host).ToArray();
        seats = Enumerable.Range(0, seats.Length).Select(EmptySeat).ToArray();
        foreach (var p in sitting)
        {
            int i = FreeSeat();
            if (i < 0)
            {
                p.Client.Fail("This map has no room for you.");
                Forget(p.Client);
                continue;
            }
            p.Team = seats[i].Team;
            if (scenario != null) p.Faction = seats[i].Faction;
            seats[i] = p;
        }
        return true;
    }

    public void ChangeSeat(int i, JsonElement m, bool mine)
    {
        if (i < 0 || i >= seats.Length || (!mine && seats[i].Client != null)) return;
        var s = seats[i];
        if (scenario == null)
        {
            if (Has(m, "faction")) s.Faction = OneOf(m, "faction", Sides.Append("random"), s.Faction);
            if (Has(m, "team")) s.Team = OneOf(m, "team", [0, 1, 2, 3], s.Team);
        }
        if (!mine)
        {
            if (Has(m, "kind") && scenario == null) s.Kind = OneOf(m, "kind", ["open", "closed", "ai"], s.Kind);
            if (Has(m, "difficulty")) s.Difficulty = OneOf(m, "difficulty", Protocol.Levels, s.Difficulty);
        }
        Lobby();
    }

    public int SeatOf(Client c) => Array.FindIndex(seats, s => s.Client == c);

    public void Start(Client client)
    {
        string SideOf(Seat s) => s.Faction == "random" ? Sides[RandomNumberGenerator.GetInt32(Sides.Length)] : s.Faction;
        var list = new JsonArray();
        var who = new List<(Client Client, int Player)>();
        if (scenario != null)
        {
            int n = ((JsonArray)scenario["players"]).Count;
            for (int i = 0; i < n; i++)
            {
                var p = MapPlayer(i);
                var s = i < seats.Length ? seats[i] : null;
                if (s == null || Word(p["controller"]) != "human")
                {
                    list.Add(new JsonObject { ["might"] = Scenario.Might(level) });
                    continue;
                }
                if (s.Client == null && !Truth(p["optional"]))
                {
                    client.Fail("This map needs more players.");
                    return;
                }
                list.Add(s.Client == null ? new JsonObject { ["controller"] = "none" } : new JsonObject { ["name"] = s.Name, ["faction"] = SideOf(s), ["team"] = s.Team, ["controller"] = "human" });
                if (s.Client != null) who.Add((s.Client, i));
            }
        }
        else
        {
            var taken = seats.Where(s => s.Kind is "human" or "ai").ToArray();
            if (taken.Select(s => s.Team).Distinct().Count() < 2)
            {
                client.Fail("You need at least two sides. Add a computer player or wait for a friend.");
                return;
            }
            int bots = taken.Count(s => s.Client == null), bot = 0;
            foreach (var s in taken)
            {
                if (s.Client != null) who.Add((s.Client, list.Count));
                list.Add(new JsonObject { ["name"] = s.Client != null ? s.Name : bots > 1 ? $"Computer {++bot}" : "Computer", ["faction"] = SideOf(s), ["team"] = s.Team, ["controller"] = s.Client != null ? "human" : "ai", ["difficulty"] = s.Difficulty });
            }
        }
        Playing = true;
        Turn = Protocol.DELAY;
        turnStart = Now;
        lastSync = Now - RESYNC_MS;
        var game = new JsonObject { ["seed"] = RandomNumberGenerator.GetInt32(int.MaxValue), ["map"] = land, ["season"] = season, ["heroes"] = heroes, ["mapSize"] = size, ["scenario"] = scenario?.DeepClone(), ["players"] = list };
        if (scenario != null) game["difficulty"] = level;
        foreach (var (c, p) in who)
        {
            c.Player = p;
            c.Key = Convert.ToHexString(RandomNumberGenerator.GetBytes(12)).ToLowerInvariant();
            c.From = Protocol.DELAY; // the first turn that waits for their orders
            c.Ready = true;
            players.Add(c);
            game["localPlayer"] = p;
            c.Send(new JsonObject { ["t"] = "start", ["game"] = game.DeepClone(), ["speed"] = speed, ["host"] = c == Host, ["code"] = Code, ["key"] = c.Key });
        }
    }

    // ---- the game -------------------------------------------------------------

    public void Collect(Client client, JsonElement m)
    {
        if (!players.Contains(client) || !Relay.Whole(m, "n", out long at) || at < Turn || at < client.From || at > Turn + Protocol.DELAY || Loose.Get(m, "c") is not { ValueKind: JsonValueKind.Array } c) return;
        int n = (int)at;
        if (!orders.TryAdd((n, client.Player), c.EnumerateArray().Take(MAX_ORDERS).Select(o => o.GetRawText()).ToArray())) return;
        client.Ready = true; // nobody plays on without the game
        if (Loose.Get(m, "sum") is { ValueKind: JsonValueKind.Array } sum && sum.GetArrayLength() == 2 && Relay.Whole(sum[0], out long turn) && Relay.Whole(sum[1], out long value)) Compare((int)Math.Clamp(turn, -1, NEVER), value);
        Flush();
    }

    /// <summary>Everyone whose orders the next turn needs.</summary>
    Client[] Active => players.Where(c => c.From <= Turn).ToArray();

    // Sends out every turn that has everyone's orders.
    void Flush()
    {
        while (Playing && Active is { Length: > 0 } active)
        {
            if (active.Any(c => !orders.ContainsKey((Turn, c.Player)))) return;
            var said = active.OrderBy(c => c.Player).SelectMany(c => orders[(Turn, c.Player)].Select(o => $"[{c.Player},{o}]"));
            var text = new StringBuilder($"{{\"t\":\"turn\",\"n\":{Turn},\"c\":[{string.Join(",", said)}]");
            if (dropped.Count > 0) text.Append($",\"drop\":[{string.Join(",", dropped)}]");
            if (back.Count > 0) text.Append($",\"back\":[{string.Join(",", back)}]");
            if (syncNext) text.Append(",\"sync\":true");
            text.Append('}');
            // Those of somebody who has just come back anew don't count.
            foreach (var c in players) orders.Remove((Turn, c.Player));
            Send(text.ToString());
            sent.Add((Turn, syncNext, syncNext || back.Count > 0, text.ToString()));
            if (sent.Count > KEPT_TURNS) sent.RemoveAt(0);
            dropped = [];
            back = [];
            syncNext = false;
            Turn++;
            turnStart = Now;
            nudged = 0;
        }
    }

    // Everyone's checksum for the same turn must match. If not, the host's game is copied to
    // everyone at the next turn.
    void Compare(int n, long sum)
    {
        if (sums.TryAdd(n, sum))
        {
            if (sums.Count > 20) sums.Remove(sums.Keys.Min());
        }
        else if (sums[n] != sum && Now - lastSync > RESYNC_MS)
        {
            lastSync = Now;
            syncNext = true;
            Resyncs++;
            relay.Log?.Invoke($"room {Code}: games drifted apart at turn {n}, copying the host's");
        }
    }

    public void Check()
    {
        if (!Playing) return;
        long now = Now;
        foreach (var c in players.ToArray()) if (c.Away > 0 && now > c.Away) Leave(c);
        if (!Playing || now - turnStart < NUDGE_MS || now - nudged < NUDGE_MS) return;
        var late = Active.Where(c => !orders.ContainsKey((Turn, c.Player))).ToArray();
        if (late.Length == 0) return;
        // Said again and again: whoever hears nothing at all knows that their own connection is dead.
        nudged = now;
        var m = new JsonObject { ["t"] = "waiting", ["names"] = new JsonArray(late.Select(c => (JsonNode)c.Name).ToArray()) };
        var away = late.Where(c => c.Away > 0).ToArray();
        if (away.Length > 0) m["left"] = (int)Math.Ceiling(away.Max(c => c.Away - now) / 1000.0);
        Send(Relay.Write(m));
    }

    /// <summary>The host's game, for everybody else. Only of a turn at which it was asked for: these are long.</summary>
    public void Copy(int n, string text)
    {
        if (!sent.Exists(m => m.Turn == n && m.Copied)) return;
        copies[n] = text;
        foreach (int old in copies.Keys.Where(k => k < Turn - KEPT_TURNS).ToArray()) copies.Remove(old);
        bool all = sent.Exists(m => m.Turn == n && m.Sync);
        foreach (var c in Clients.ToArray()) if (c != Host && (all || c.CopyAt == n)) c.Send(text);
    }

    /// <summary>The connection broke, but perhaps only for a moment.</summary>
    public void Lose(Client client, int ms)
    {
        if (Playing && players.Contains(client)) client.Away = Now + ms;
        else Leave(client);
    }

    public Client Holder(string key) => players.Find(c => c.Key == key);
    public string LeftName(string key) => left.TryGetValue(key, out var l) ? l.Seat.Name : null;

    static string HostIs(bool yes) => yes ? "{\"t\":\"host\",\"is\":true}" : "{\"t\":\"host\",\"is\":false}";
    const string BACK = "{\"t\":\"back\"}";
    public const string GONE = "{\"t\":\"gone\"}";

    /// <summary>Here again, on another connection. `have` is the last turn that arrived.</summary>
    public void Welcome(Client client, long have)
    {
        client.Away = 0;
        client.Send(BACK);
        client.Send(HostIs(client == Host));
        foreach (var m in sent) if (m.Turn > have) client.Send(m.Text);
        foreach (var (n, text) in copies) if (n >= have - KEPT_TURNS) client.Send(text);
        // Now there is somebody again who can hand out a copy.
        var waiting = pending;
        pending = [];
        foreach (var c in waiting) if (c.Away == 0 && c.Open) Restore(c);
    }

    /// <summary>Here again with nothing but the key: the host's game is copied at the next turn.</summary>
    public void Restore(Client client)
    {
        // The copy has to come from somebody who has the game and is there.
        var giver = Clients.Prepend(Host).FirstOrDefault(c => c != null && c != client && c.Away == 0 && c.Ready);
        client.Ready = false;
        client.Away = 0;
        if (giver == null)
        {
            if (!Clients.Any(c => c != client && c.Ready))
            {
                client.Send(GONE);
                return;
            }
            // They are only away for a moment, or give up their place soon.
            client.CopyAt = client.From = NEVER;
            if (!pending.Contains(client)) pending.Add(client);
            return;
        }
        if (!players.Contains(client))
        {
            left.Remove(client.Key, out var place);
            seats[place.I] = place.Seat;
            place.Seat.Client = client;
            client.Room = this;
            client.Player = place.Player;
            players.Add(client);
        }
        bool change = giver != Host;
        if (change)
        {
            Host?.Send(HostIs(false));
            Host = giver;
            giver.Send(HostIs(true));
        }
        int p = client.Player;
        foreach (var key in orders.Keys.Where(k => k.Player == p).ToArray()) orders.Remove(key); // from before
        if (!back.Contains(p)) back.Add(p);
        client.CopyAt = Turn;
        client.From = Turn + Protocol.DELAY;
        client.Send(BACK);
        client.Send(new JsonObject { ["t"] = "start", ["at"] = Turn, ["game"] = new JsonObject { ["localPlayer"] = p }, ["speed"] = speed, ["host"] = false, ["code"] = Code, ["key"] = client.Key });
        Flush();
        if (change) Owed(client);
    }

    /// <summary>The host is another one. Whoever still waits for a copy from the last one gets it from the new one, at a later turn.</summary>
    void Owed(Client except = null)
    {
        foreach (var c in Clients.ToArray())
        {
            if (c == except || c.Ready || c.CopyAt >= Turn || copies.ContainsKey(c.CopyAt)) continue;
            if (c.Away > 0) c.CopyAt = NEVER; // when they are back
            else Restore(c);
        }
    }

    void Forget(Client client)
    {
        client.Room = null;
        if (Host == client) Host = null;
    }

    /// <summary>Who is host after somebody left: best one who is there, and never one without the game.</summary>
    Client Heir()
    {
        var fit = Clients.Where(c => !Playing || c.Ready).ToArray();
        return Array.Find(fit, c => c.Away == 0) ?? fit.FirstOrDefault();
    }

    /// <summary>Nobody can go on here.</summary>
    public void End()
    {
        Playing = false;
        foreach (var c in Clients.Union(pending).Union(players).ToArray())
        {
            c.Room = null;
            c.Send(GONE);
        }
    }

    public void Leave(Client client)
    {
        int i = SeatOf(client);
        var seat = i >= 0 ? seats[i] : null;
        if (i >= 0) seats[i] = EmptySeat(i);
        bool wasHost = Host == client;
        Forget(client);
        if (wasHost) Host = Heir();
        if (Playing && !Clients.Any(c => c.Ready)) Host = null; // nobody left has the game
        if (Host == null)
        {
            relay.Close(this);
            End();
            return;
        }
        if (!Playing)
        {
            Lobby();
            return;
        }
        bool played = players.Remove(client);
        if (wasHost) Host.Send(HostIs(true));
        if (!played) return;
        left[client.Key] = (seat, i, client.Player);
        dropped.Add(client.Player);
        back.Remove(client.Player);
        if (wasHost) Owed();
        Flush();
    }
}

/// <summary>A player at the meeting point. The connection may be another one after a while.</summary>
sealed class Client
{
    const int SMALL = 40_000; // only maps and copies of the game are longer

    /// <summary>A connection, and the player whose it is at the moment.</summary>
    public sealed class Seat(Line line)
    {
        public readonly Line Line = line;
        public Client Client;
        public bool Missed;
    }

    readonly Relay relay;
    Seat at;
    public string Name = "Player", Key; // to come back with
    public Room Room;
    public bool Alive = true, Ready; // has the game
    public long Away; // while the connection is broken: when the others stop waiting
    public int Player, From, CopyAt; // CopyAt: the turn whose copy of the game they need

    public Client(Relay relay, Seat at)
    {
        this.relay = relay;
        Use(at);
    }

    void Use(Seat s)
    {
        at = s;
        Alive = true;
        s.Client = this;
    }

    public bool Open => at.Line.Open;
    public void Send(string text) => at.Line.Say(text);
    public void Send(JsonObject m) => Send(Relay.Write(m));
    public void Fail(string text) => Send(new JsonObject { ["t"] = "error", ["text"] = text });

    /// <summary>Takes this connection to the place its player had before.</summary>
    void ComeBack(JsonElement m)
    {
        var room = relay.Find(Relay.Text(m, "code", 8));
        var key = Loose.Text(m, "key", 100);
        if (room is not { Playing: true } || key == "" || !Relay.Same(m, room.Rules))
        {
            Send(Room.GONE);
            return;
        }
        var old = room.Holder(key);
        if (old == null)
        {
            if (room.LeftName(key) is not { } name)
            {
                Send(Room.GONE);
                return;
            }
            Key = key;
            Name = name;
            room.Restore(this);
            return;
        }
        var before = old.at;
        old.Use(at);
        // If a page is still there, somebody opened the game a second time: the first one ends.
        before.Client = null;
        before.Line.Say(Room.GONE);
        before.Line.Close();
        if (Relay.Whole(m, "have", out long have) && old.CopyAt <= have) room.Welcome(old, have);
        else room.Restore(old);
    }

    public void Receive(string text)
    {
        JsonElement m;
        try
        {
            using var doc = JsonDocument.Parse(text, new JsonDocumentOptions { MaxDepth = Relay.MAX_DEPTH });
            m = doc.RootElement.Clone();
        }
        catch (JsonException)
        {
            return;
        }
        if (m.ValueKind != JsonValueKind.Object) return;
        var type = Loose.Text(m, "t", 20);
        if (text.Length > SMALL && type is not ("setup" or "state")) return;
        Alive = true;
        bool hosting = Room != null && Room.Host == this, setting = Room is { Playing: false };
        switch (type)
        {
            case "host" or "join":
                if (Room != null) return;
                if (!Relay.Version(m))
                {
                    Fail("Your game is a different version from this server.");
                    return;
                }
                Name = Relay.Text(m, "name", 20) is { Length: > 0 } name ? name : "Player";
                if (type == "host") relay.Open(this, m);
                else relay.Enter(this, m);
                return;
            case "back":
                if (Room == null) ComeBack(m);
                return;
            case "leave":
                Room?.Leave(this);
                return;
            case "me":
                if (setting) Room.ChangeSeat(Room.SeatOf(this), m, true);
                return;
            case "seat":
                if (hosting && setting && Relay.Whole(m, "i", out long i) && i is >= 0 and < Protocol.MAX_SEATS) Room.ChangeSeat((int)i, m, false);
                return;
            case "setup":
                if (hosting && setting) Room.ChangeSetup(m);
                return;
            case "start":
                if (hosting && setting) Room.Start(this);
                return;
            case "turn":
                if (Room is { Playing: true }) Room.Collect(this, m);
                return;
            case "state":
                if (hosting && Room.Playing && Relay.Whole(m, "n", out long n) && n is >= 0 and < int.MaxValue) Room.Copy((int)n, $"{{\"t\":\"state\",\"n\":{n},\"data\":{(m.TryGetProperty("data", out var data) ? data.GetRawText() : "null")}}}");
                return;
            case "chat":
                if (Room != null && Relay.Text(m, "text", 200) is { Length: > 0 } line) Room.Say(Name, line);
                return;
        }
    }

    public void Lost(int code)
    {
        // Closed in good order means goodbye.
        if (code is 1000 or Line.NO_STATUS) Room?.Leave(this);
        else Room?.Lose(this, code == 1001 ? relay.Closed : relay.Away);
    }
}

public sealed class Relay : IDisposable
{
    public const int MAX_DEPTH = 26; // nothing the game sends is nested deeper
    const string LETTERS = "BCDFGHJKLMNPQRSTVWXZ";
    const int MAX_ROOMS = 500, MAX_LINES = 2000;
    const int BIG = 3_000_000; // bytes; only maps and saved states come near it
    const int PING_MS = 5000;

    // One player at a time, whichever thread brings the message.
    readonly object turnstile = new();
    readonly Dictionary<string, Room> rooms = [];
    readonly List<Client.Seat> lines = [];
    readonly TcpListener listener;
    readonly Timer timer;
    readonly Answerer answerer;
    long lastPing;
    bool over;

    public readonly int Port;
    public int Away = Protocol.AWAY_MS, Closed = Protocol.CLOSED_MS;
    public Action<string> Log;

    /// <summary>Opens the door at a port of this computer, or at any free one with 0. Throws a SocketException if it is taken.</summary>
    public Relay(int port = Protocol.PORT)
    {
        try
        {
            listener = new TcpListener(IPAddress.IPv6Any, port);
            listener.Server.DualMode = true;
            listener.Start();
        }
        catch (SocketException e) when (e.SocketErrorCode is not (SocketError.AddressAlreadyInUse or SocketError.AccessDenied))
        {
            // A computer without the new kind of addresses.
            listener = new TcpListener(IPAddress.Any, port);
            listener.Start();
        }
        Port = ((IPEndPoint)listener.LocalEndpoint).Port;
        timer = new Timer(_ => Beat(), null, 500, 500);
        _ = Task.Run(Welcome);
        answerer = new Answerer(Protocol.PORT, Port, Waiting);
    }

    /// <summary>The rooms that still have a seat, for those who look for a game on the same network.</summary>
    JsonArray Waiting()
    {
        lock (turnstile) return new JsonArray(rooms.Values.Where(r => r.HasRoom).Take(8).Select(r => (JsonNode)new JsonObject { ["code"] = r.Code, ["host"] = r.Host?.Name ?? "", ["people"] = r.Count }).ToArray());
    }

    /// <summary>How many people are here, in all rooms.</summary>
    public int People
    {
        get { lock (turnstile) return rooms.Values.Sum(r => r.Count); }
    }

    async Task Welcome()
    {
        while (!over)
        {
            Socket s;
            try
            {
                s = await listener.AcceptSocketAsync();
            }
            catch (Exception) when (over)
            {
                return;
            }
            catch (SocketException)
            {
                await Task.Delay(50);
                continue;
            }
            var line = new Line(s, BIG);
            _ = Task.Run(() => line.Run(Protocol.PATH, Meet));
        }
    }

    void Meet(Line line)
    {
        var seat = new Client.Seat(line);
        lock (turnstile)
        {
            if (over || lines.Count >= MAX_LINES)
            {
                line.Cut();
                return;
            }
            lines.Add(seat);
            new Client(this, seat);
        }
        line.Message = text =>
        {
            lock (turnstile)
            {
                if (seat.Client is not { } client) return;
                // One player's nonsense must not end everyone else's games.
                try
                {
                    client.Receive(text);
                }
                catch (Exception e)
                {
                    Log?.Invoke($"dropped a player: {e}");
                    line.Cut();
                    Safely(client.Room, r => r.Leave(client));
                }
            }
        };
        line.Pong = () =>
        {
            lock (turnstile) if (seat.Client != null) seat.Client.Alive = true;
        };
        line.Closed = code =>
        {
            lock (turnstile)
            {
                lines.Remove(seat);
                if (!over && seat.Client is { } client) Safely(client.Room, _ => client.Lost(code));
            }
        };
    }

    /// <summary>If something goes wrong in a room, that is the end of this room and not of the others.</summary>
    void Safely(Room room, Action<Room> what)
    {
        if (room == null) return;
        try
        {
            what(room);
        }
        catch (Exception e)
        {
            Log?.Invoke($"closed room {room.Code}: {e}");
            Close(room);
            room.End();
        }
    }

    void Beat()
    {
        lock (turnstile)
        {
            if (over) return;
            foreach (var r in rooms.Values.ToArray()) Safely(r, x => x.Check());
            long now = Environment.TickCount64;
            if (now - lastPing < PING_MS) return;
            lastPing = now;
            foreach (var s in lines)
            {
                // Two missed pings in a row and the others play on without them.
                bool alive = s.Client?.Alive ?? false;
                if (!alive && s.Missed)
                {
                    s.Line.Cut();
                    continue;
                }
                s.Missed = !alive;
                if (s.Client != null) s.Client.Alive = false;
                s.Line.Ping();
            }
        }
    }

    internal void Open(Client client, JsonElement m)
    {
        if (rooms.Count >= MAX_ROOMS)
        {
            client.Fail("The server is full. Try again later.");
            return;
        }
        string code;
        do code = RandomNumberGenerator.GetString(LETTERS, 4);
        while (rooms.ContainsKey(code));
        var room = new Room(this, code, Rules(m));
        rooms.Add(code, room);
        room.Join(client);
    }

    internal void Enter(Client client, JsonElement m)
    {
        var room = Find(Text(m, "code", 8).ToUpperInvariant());
        if (room == null) client.Fail("There is no game with that code.");
        else if (room.Rules != Rules(m)) client.Fail("Your game is a different version from the host's. Update it and try again.");
        else room.Join(client);
    }

    internal Room Find(string code) => rooms.GetValueOrDefault(code);
    internal void Close(Room room) => rooms.Remove(room.Code);

    public int Rooms
    {
        get { lock (turnstile) return rooms.Count; }
    }

    /// <summary>How often games drifted apart in all rooms that are open.</summary>
    public int Resyncs
    {
        get { lock (turnstile) return rooms.Values.Sum(r => r.Resyncs); }
    }

    static uint Rules(JsonElement m) => Whole(m, "rules", out long r) && r is >= 0 and <= uint.MaxValue ? (uint)r : 0;
    internal static bool Version(JsonElement m) => Whole(m, "v", out long v) && v == Protocol.VERSION;
    internal static bool Same(JsonElement m, uint rules) => Version(m) && Rules(m) == rules;

    internal static bool Whole(JsonElement v, out long n)
    {
        n = 0;
        if (v.ValueKind != JsonValueKind.Number || !v.TryGetDouble(out double d) || d != Math.Floor(d) || Math.Abs(d) > 9e15) return false;
        n = (long)d;
        return true;
    }

    internal static bool Whole(JsonElement m, string name, out long n)
    {
        n = 0;
        return Loose.Get(m, name) is { } v && Whole(v, out n);
    }

    /// <summary>A line of text without line breaks and other control characters.</summary>
    internal static string Text(JsonElement m, string name, int max)
    {
        var s = Loose.Text(m, name, 100_000);
        s = new string(s.Select(c => c < 32 || c == 127 ? ' ' : c).ToArray()).Trim();
        return s.Length > max ? s[..max] : s;
    }

    static readonly JsonSerializerOptions Plain = new() { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping, TypeInfoResolver = new System.Text.Json.Serialization.Metadata.DefaultJsonTypeInfoResolver() };
    internal static string Write(JsonNode n) => n.ToJsonString(Plain);

    /// <summary>Where others on the same network find this computer.</summary>
    public static string[] Addresses()
    {
        try
        {
            return NetworkInterface.GetAllNetworkInterfaces()
                .Where(n => n.OperationalStatus == OperationalStatus.Up && n.NetworkInterfaceType is not NetworkInterfaceType.Loopback && n.GetIPProperties().GatewayAddresses.Count > 0)
                .SelectMany(n => n.GetIPProperties().UnicastAddresses).Select(a => a.Address)
                .Where(a => a.AddressFamily == AddressFamily.InterNetwork && !IPAddress.IsLoopback(a)).Select(a => a.ToString()).Distinct().ToArray();
        }
        catch (NetworkInformationException)
        {
            return [];
        }
    }

    public void Dispose()
    {
        lock (turnstile)
        {
            if (over) return;
            over = true;
            timer.Dispose();
            answerer.Dispose();
            listener.Stop();
            // There is nothing to come back to, so nobody needs to try.
            foreach (var r in rooms.Values) r.Send(Room.GONE);
            foreach (var s in lines) s.Line.Close(1001);
            rooms.Clear();
        }
    }
}
