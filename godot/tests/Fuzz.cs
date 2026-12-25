// What comes over the wire may have been written by anybody. Here it is spoilt at random: neither a
// copy of a running game nor a message to the meeting point may bring anything down.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Threading;
using System.Threading.Tasks;
using Kop.Net;
using Kop.Rules;

namespace Kop.Tests;

static class Fuzz
{
    static readonly double[] ODD = [-1, 0, 1, -100, 0.5, 7, 255, 256, 9999, 1e9, -1e9, 1e300];
    static readonly string[] WORDS = ["", "zzz", "human", "orc", "unit", "keep", "goldmine", "wall", "__proto__", "-1", "1,2,3,4,5"];

    /// <summary>Changes one thing, somewhere.</summary>
    static string Spoil(JsonNode root, Random rng)
    {
        while (true)
        {
            JsonNode at = root;
            string path = "";
            for (int deep = 0; deep < 12; deep++)
            {
                if (at is JsonObject { Count: > 0 } o)
                {
                    var (name, value) = o.ElementAt(rng.Next(o.Count));
                    if (value is JsonObject or JsonArray && rng.Next(12) > 0) (at, path) = (value, $"{path}.{name}");
                    else
                    {
                        if (rng.Next(6) == 0) o.Remove(name);
                        else o[name] = Other(value, rng);
                        return $"{path}.{name} = {(o.TryGetPropertyValue(name, out var now) ? Short(now) : "gone")}, was {Short(value)}";
                    }
                }
                else if (at is JsonArray { Count: > 0 } a)
                {
                    int i = rng.Next(a.Count);
                    var value = a[i];
                    if (value is JsonObject or JsonArray && rng.Next(12) > 0) (at, path) = (value, $"{path}[{i}]");
                    else
                    {
                        if (rng.Next(6) == 0) a.RemoveAt(i);
                        else if (rng.Next(6) == 0) a.Add(value?.DeepClone());
                        else a[i] = Other(value, rng);
                        return $"{path}[{i}], was {Short(value)}";
                    }
                }
                else break;
            }
        }
    }

    static string Short(JsonNode n) => n?.ToJsonString() is not { } s ? "null" : s.Length > 60 ? s[..60] + "…" : s;

    static JsonNode Other(JsonNode value, Random rng) => rng.Next(8) switch
    {
        0 => null,
        1 => WORDS[rng.Next(WORDS.Length)],
        2 => rng.Next(2) == 0,
        3 => new JsonArray(),
        _ when value is JsonValue v && v.TryGetValue(out string _) => WORDS[rng.Next(WORDS.Length)],
        _ => ODD[rng.Next(ODD.Length)],
    };

    /// <summary>Copies of running games: each is refused, or can be played.</summary>
    public static List<string> Copies(int times, int seed)
    {
        var bad = new List<string>();
        PlayerSetup Side(string f) => new() { Faction = f, Controller = Controller.Ai, Difficulty = "hard", Gold = 4000, Wood = 2500, Oil = 500 };
        var games = new[] { Game.Battle(5, [Side("human"), Side("orc")], 64, "islands", "summer", true), Game.Battle(6, [Side("elf"), Side("orc"), Side("human")], 64, "mainland", "winter", true) };
        var data = new List<string>();
        foreach (var g in games)
            for (int t = 0; t < 60 * 60 * 9; t++)
            {
                if (t % 10800 == 5400) data.Add(g.ToBrowser().ToJsonString());
                g.Update();
                g.Events.Clear();
            }
        int refused = 0;
        Parallel.For(0, times, k =>
        {
            var rng = new Random(seed + k);
            var copy = JsonNode.Parse(data[k % data.Count]);
            string what = Spoil(copy, rng);
            Game g;
            try
            {
                using var doc = JsonDocument.Parse(copy.ToJsonString());
                g = Game.FromBrowser(doc.RootElement, 0);
            }
            catch (FormatException)
            {
                Interlocked.Increment(ref refused);
                return;
            }
            catch (Exception e)
            {
                lock (bad) bad.Add($"{seed + k} {what}: reading it: {Where(e)}");
                return;
            }
            var clock = Stopwatch.StartNew();
            try
            {
                for (int t = 0; t < 900; t++)
                {
                    g.Update();
                    g.Events.Clear();
                }
                g.NetSum();
            }
            catch (Exception e)
            {
                lock (bad) bad.Add($"{seed + k} {what}: {Where(e)}");
            }
            if (clock.ElapsedMilliseconds > 8000) lock (bad) bad.Add($"{seed + k} {what}: took {clock.ElapsedMilliseconds} ms");
        });
        Console.WriteLine($"     {times} spoilt copies, {refused} refused");
        return bad;
    }

    static string Where(Exception e) => $"{e.GetType().Name} at {e.StackTrace?.Split('\n').FirstOrDefault(l => l.Contains("Kop.Rules"))?.Trim()}";

    // ---- the meeting point ------------------------------------------------------------------------

    sealed class Guest : IDisposable
    {
        readonly ClientWebSocket socket = new();
        readonly List<string> heard = [];
        public bool Gone;

        public Guest(int port)
        {
            socket.ConnectAsync(new Uri($"ws://127.0.0.1:{port}{Protocol.PATH}"), default).Wait();
            _ = Task.Run(async () =>
            {
                var part = new byte[1 << 16];
                var whole = new List<byte>();
                try
                {
                    while (true)
                    {
                        var r = await socket.ReceiveAsync(part, default);
                        if (r.MessageType == WebSocketMessageType.Close) break;
                        whole.AddRange(part.AsSpan(0, r.Count));
                        if (!r.EndOfMessage) continue;
                        lock (heard) heard.Add(Encoding.UTF8.GetString(whole.ToArray()));
                        whole.Clear();
                    }
                }
                catch (Exception)
                {
                    // Hung up on us.
                }
                Gone = true;
            });
        }

        public void Say(string text)
        {
            try
            {
                socket.SendAsync(Encoding.UTF8.GetBytes(text), WebSocketMessageType.Text, true, default).Wait();
            }
            catch (AggregateException)
            {
                Gone = true;
            }
        }

        /// <summary>The next message that has this in it.</summary>
        public string Hears(string what)
        {
            for (int i = 0; i < 300; i++)
            {
                lock (heard) if (heard.FindIndex(s => s.Contains(what)) is >= 0 and var at)
                    {
                        var s = heard[at];
                        heard.RemoveRange(0, at + 1);
                        return s;
                    }
                Thread.Sleep(10);
            }
            return null;
        }

        public void Dispose() => socket.Dispose();
    }

    static string Hello(string t, string more = "") => $"{{\"t\":\"{t}\",\"v\":{Protocol.VERSION},\"rules\":{Protocol.Rules},\"name\":\"A\"{more}}}";

    public static List<string> Meeting(int times, int seed)
    {
        var bad = new List<string>();
        var log = new List<string>();
        using var relay = new Relay(0) { Log = s => { lock (log) log.Add(s); }, Away = 300, Closed = 300 };
        void Must(bool ok, string what)
        {
            if (!ok) bad.Add(what);
        }

        // Somebody else's room, which has to live through all of it.
        using var quiet = new Guest(relay.Port);
        quiet.Say(Hello("host"));
        Must(quiet.Hears("\"room\"") != null, "nobody can open a room");

        // Maps with a name twice and with half a character, from a host who then goes.
        const string PEOPLE = "\"players\":[{\"controller\":\"human\",\"faction\":\"orc\"},{\"controller\":\"human\",\"optional\":true}]";
        foreach (var map in new[]
        {
            $"{{\"name\":\"a\",\"name\":\"b\",{PEOPLE},{PEOPLE}}}",
            "{\"players\":[{\"controller\":\"human\",\"faction\":\"\\ud800\",\"faction\":\"\\udc00\",\"team\":1e99},{\"controller\":\"human\",\"optional\":true}]}",
            "{\"\\ud800\":1,\"players\":[{\"controller\":\"human\",\"\\udfff\":2,\"team\":\"x\"},{\"controller\":\"\\ud800\"}]}",
            "{\"players\":[{\"controller\":\"human\",\"team\":-5},{\"controller\":\"human\",\"faction\":[1]}]}",
        })
            foreach (bool go in new[] { false, true })
            {
                var g = new Guest(relay.Port);
                g.Say(Hello("host"));
                g.Hears("\"room\"");
                g.Say($"{{\"t\":\"setup\",\"scenario\":{map}}}");
                Must(g.Hears("\"room\"") != null, "a map with odd names: " + map);
                g.Say("{\"t\":\"seat\",\"i\":1,\"kind\":\"open\"}");
                if (go)
                {
                    g.Say("{\"t\":\"start\"}");
                    g.Hears("\"start\"");
                    // Copies that nobody asked for.
                    for (int n = 0; n < 50; n++) g.Say($"{{\"t\":\"state\",\"n\":{1000000 + n},\"data\":[\"\\ud800\"]}}");
                }
                g.Dispose();
            }

        // And anything at all.
        Parallel.For(0, times, new ParallelOptions { MaxDegreeOfParallelism = 8 }, k =>
        {
            var rng = new Random(seed + k);
            using var g = new Guest(relay.Port);
            if (rng.Next(10) > 0)
            {
                g.Say(Hello("host"));
                g.Hears("\"room\"");
            }
            for (int i = 0; i < 12 && !g.Gone; i++)
            {
                var m = JsonNode.Parse(new[]
                {
                    "{\"t\":\"setup\",\"land\":\"islands\",\"size\":96,\"season\":\"winter\",\"speed\":1.5,\"heroes\":true}", "{\"t\":\"setup\",\"scenario\":{\"name\":\"x\",\"description\":\"y\"," + PEOPLE + "}}",
                    "{\"t\":\"seat\",\"i\":1,\"kind\":\"ai\",\"faction\":\"orc\",\"team\":2,\"difficulty\":\"hard\"}", "{\"t\":\"me\",\"faction\":\"random\",\"team\":3}", "{\"t\":\"start\"}",
                    "{\"t\":\"turn\",\"n\":2,\"c\":[{\"t\":\"stop\",\"ids\":[1]}],\"sum\":[0,5]}", "{\"t\":\"state\",\"n\":3,\"data\":{\"a\":1}}", "{\"t\":\"chat\",\"text\":\"hello\"}", Hello("back", ",\"code\":\"XXXX\",\"key\":\"abc\",\"have\":4"), "{\"t\":\"leave\"}",
                }[rng.Next(10)]);
                if (rng.Next(3) > 0) Spoil(m, rng);
                g.Say(m.ToJsonString());
            }
            if (rng.Next(2) == 0) g.Say("{\"t\":\"leave\"}");
        });

        using (var other = new Guest(relay.Port))
        {
            other.Say(Hello("host"));
            var code = other.Hears("\"room\"") is { } r ? JsonNode.Parse(r)["code"].GetValue<string>() : null;
            using var friend = new Guest(relay.Port);
            friend.Say(Hello("join", $",\"code\":\"{code}\""));
            Must(friend.Hears("\"room\"") != null, "nobody can join any more");
            other.Hears("\"room\"");
            other.Say("{\"t\":\"start\"}");
            Must(friend.Hears("\"start\"") != null, "no game can start any more");
        }
        for (int i = 0; i < 300 && relay.Rooms > 1; i++) Thread.Sleep(10);
        Must(relay.Rooms == 1, $"{relay.Rooms - 1} rooms are left over");
        quiet.Say("{\"t\":\"chat\",\"text\":\"still here\"}");
        Must(quiet.Hears("still here") != null, "somebody else's room is gone");
        bad.AddRange(log.Where(l => !l.StartsWith("room ")).Distinct().Take(5));
        return bad;
    }
}
