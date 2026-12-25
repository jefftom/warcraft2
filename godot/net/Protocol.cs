// What the players' computers and the meeting point agree on: src/protocol.js. Both versions of
// the game speak the same language, so that they can sit in one match.
//
// Network games run in lockstep: every computer runs the whole battle, and only orders are sent.
// Time is cut into turns. Orders given during turn n run at the start of turn n + DELAY on every
// computer, and nobody begins a turn before the server has collected everyone's orders for it.
using System;
using System.Text.Json;

namespace Kop.Net;

public static class Protocol
{
    /// <summary>Goes up together with PROTOCOL in src/protocol.js, whenever the rules' code or the messages change in both.</summary>
    public const int VERSION = 26;
    public const int TURN_TICKS = 6;
    public const int DELAY = 2;
    public const int SUM_EVERY = 10; // turns between checksums
    public const int MAX_SEATS = 4;
    public const int AWAY_MS = 30_000; // how long the others wait for somebody whose connection broke
    public const int CLOSED_MS = 10_000; // and for somebody who closed the page or loads it anew
    public const int PORT = 8081;
    public const string PATH = "/play";
    public static readonly double[] Speeds = [0.75, 1, 1.5];
    public static readonly string[] Levels = ["easy", "normal", "hard"];
    static readonly int[] Sizes = [64, 80, 96, 128], IslandSizes = [96, 128]; // smaller islands would run into each other

    public static int[] SizesOf(string land) => land == "islands" ? IslandSizes : Sizes;

    /// <summary>The browser's number for the balance. Only games with the same one can play together.</summary>
    public static uint Rules { get; private set; }

    /// <summary>Where people meet who aren't on one network.</summary>
    public static Uri Meeting { get; private set; }

    /// <summary>Reads data/net.json, which tools/export_rules.mjs writes. Returns what doesn't fit, or null.</summary>
    public static string Load(string json)
    {
        using var doc = JsonDocument.Parse(json);
        var d = doc.RootElement;
        Rules = d.GetProperty("rules").GetUInt32();
        Meeting = new Uri(d.GetProperty("meeting").GetString());
        foreach (var (name, here) in new[] { ("protocol", VERSION), ("turnTicks", TURN_TICKS), ("delay", DELAY), ("sumEvery", SUM_EVERY), ("maxSeats", MAX_SEATS), ("awayMs", AWAY_MS), ("closedMs", CLOSED_MS) })
            if (d.GetProperty(name).GetInt32() != here) return $"{name} is {d.GetProperty(name)} there and {here} here";
        return null;
    }

    /// <summary>The address of a server from what somebody typed: "10.0.0.5", "example.com:9000" or a whole address.</summary>
    public static Uri Address(string typed)
    {
        typed = (typed ?? "").Trim();
        if (typed.StartsWith("http", StringComparison.OrdinalIgnoreCase)) typed = "ws" + typed[4..];
        bool bare = !typed.Contains("://");
        if (!Uri.TryCreate(bare ? "ws://" + typed : typed, UriKind.Absolute, out var u) || u.Scheme is not ("ws" or "wss") || u.Host == "") return null;
        var b = new UriBuilder(u);
        // Whoever gives only a name means the port that the game itself opens.
        if (bare && u.IsDefaultPort && !typed.EndsWith(":80", StringComparison.Ordinal)) b.Port = PORT;
        if (b.Path is "" or "/") b.Path = PATH;
        return b.Uri;
    }
}
