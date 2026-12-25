// Does this version play the same game as the browser's? Follows the battles that
// tools/crossplay.mjs has written down: every order, sensible or not, and players who leave and
// come back. It also reads the browser's copies of a running game and plays on from them, and
// writes its own for the browser to play on from.
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Threading.Tasks;
using Kop.Rules;

namespace Kop.Tests;

static class Crossplay
{
    // Only for the eye, and made up anew by whoever looks.
    static readonly HashSet<string> Looks = ["effects", "angle", "facing", "dirX", "dirY", "walkAnim", "attackAnim", "workAnim", "flash", "stuck"];

    public static int Run(string folder)
    {
        int bad = 0, orders = 0, copies = 0;
        long ticks = 0;
        Parallel.ForEach(Directory.GetFiles(folder, "*.game.json").OrderBy(f => f), new ParallelOptions { MaxDegreeOfParallelism = Math.Max(1, Environment.ProcessorCount - 4) }, file =>
        {
            using var doc = JsonDocument.Parse(File.ReadAllText(file));
            var wrong = Follow(doc.RootElement, file.Replace(".game.json", ".copies.json"));
            lock (folder)
            {
                Console.WriteLine($"{(wrong == null ? "ok  " : "FAIL")} {doc.RootElement.GetProperty("seed")} {doc.RootElement.GetProperty("label")}{(wrong == null ? "" : ": " + wrong)}");
                if (wrong != null) bad++;
                orders += doc.RootElement.GetProperty("log").GetArrayLength();
                copies += doc.RootElement.GetProperty("copies").GetArrayLength();
                ticks += doc.RootElement.GetProperty("ticks").GetInt32();
            }
        });
        Console.WriteLine(bad == 0 ? $"Both versions play the same: {ticks / 3600.0:F0} minutes, {orders} orders, {copies} copies." : $"{bad} games went apart.");
        return bad == 0 ? 0 : 1;
    }

    static string Follow(JsonElement game, string copyFile)
    {
        var g = Game.Open(game.GetProperty("start"));
        var log = game.GetProperty("log").EnumerateArray().ToArray();
        var sums = game.GetProperty("sums").EnumerateArray().ToDictionary(s => s[0].GetInt32(), s => (s[1].GetUInt32(), s[2].GetUInt32()));
        var copies = game.GetProperty("copies").EnumerateArray().ToDictionary(s => s[0].GetInt32(), s => (Next: s[1].GetInt32(), Data: s[2]));
        int ticks = game.GetProperty("ticks").GetInt32(), next = 0;
        var mine = new JsonArray();
        Game copy = null; // the same game, but since the last copy it goes on from there
        string Differs(Game x)
        {
            if (!sums.TryGetValue(x.Tick, out var want)) return null;
            if (want.Item2 != x.Checksum()) return $"parts ways by tick {x.Tick}";
            return want.Item1 != x.NetSum() ? $"another number for the network at tick {x.Tick}" : null;
        }
        if (Differs(g) is { } first) return first;
        while (g.Tick < ticks)
        {
            int from = next;
            for (; next < log.Length && log[next][0].GetInt32() == g.Tick; next++)
            {
                Give(g, log[next]);
                if (copy != null) Give(copy, log[next]);
            }
            if (copies.TryGetValue(g.Tick, out var c))
            {
                if (c.Next != next) return "lost count of the orders";
                var written = JsonSerializer.SerializeToElement(g.ToBrowser());
                if (Compare(c.Data, written, "") is { } where) return $"its copy of tick {g.Tick} differs in {where}";
                mine.Add(new JsonArray(g.Tick, next, JsonNode.Parse(written.GetRawText())));
                copy = Game.FromBrowser(c.Data, g.LocalPlayer);
                if (copy.Checksum() != g.Checksum() || copy.NetSum() != g.NetSum()) return $"the browser's copy of tick {g.Tick} becomes another game";
            }
            g.Update();
            g.Events.Clear();
            if (Differs(g) is { } a) return a + $", after {string.Join(" ", log[from..next].Select(l => l.GetRawText()))}";
            if (copy == null) continue;
            copy.Update();
            copy.Events.Clear();
            if (Differs(copy) is { } d) return "the browser's copy " + d;
        }
        File.WriteAllText(copyFile, mine.ToJsonString());
        int? winner = game.GetProperty("winner").ValueKind == JsonValueKind.Null ? null : game.GetProperty("winner").GetInt32();
        return g.Winner != winner ? "another winner" : null;
    }

    static void Give(Game g, JsonElement entry)
    {
        int owner = entry[1].GetInt32();
        if (entry[2].ValueKind == JsonValueKind.String)
        {
            if (entry[2].GetString() == "left") g.Leave(owner);
            else g.ComeBack(owner);
        }
        else if (Command.Read(entry[2]) is { } c)
        {
            // What this version sends has to mean the same as what it was told.
            g.Issue(owner, Command.Read(JsonSerializer.SerializeToElement(c.Write())));
        }
    }

    static bool Empty(JsonElement? e) => e is not { } v || v.ValueKind switch
    {
        JsonValueKind.Null or JsonValueKind.False or JsonValueKind.Undefined => true,
        JsonValueKind.Number => v.GetDouble() == 0,
        JsonValueKind.String => v.GetString() == "",
        JsonValueKind.Array => v.GetArrayLength() == 0,
        JsonValueKind.Object => v.EnumerateObject().All(p => Empty(p.Value)),
        _ => false,
    };

    /// <summary>Where two copies first differ. What is missing in one may be nothing in the other.</summary>
    static string Compare(JsonElement a, JsonElement b, string path)
    {
        if (Empty(a) && Empty(b)) return null;
        if (a.ValueKind != b.ValueKind) return $"{path}: {Short(a)}, not {Short(b)}";
        switch (a.ValueKind)
        {
            case JsonValueKind.Object:
                foreach (var key in a.EnumerateObject().Select(p => p.Name).Union(b.EnumerateObject().Select(p => p.Name)))
                {
                    if (Looks.Contains(key)) continue;
                    if (Compare(Loose.Get(a, key), Loose.Get(b, key), $"{path}/{key}") is { } where) return where + (a.TryGetProperty("type", out var t) && path.Count(ch => ch == '/') == 2 ? $" of a {t}" : "");
                }
                return null;
            case JsonValueKind.Array:
                if (a.GetArrayLength() != b.GetArrayLength()) return $"{path}: {a.GetArrayLength()} of them, not {b.GetArrayLength()}";
                for (int i = 0; i < a.GetArrayLength(); i++) if (Compare(a[i], b[i], $"{path}/{i}") is { } where) return where;
                return null;
            case JsonValueKind.Number:
                return a.GetDouble() == b.GetDouble() ? null : $"{path}: {Short(a)}, not {Short(b)}";
            case JsonValueKind.String:
                return a.GetString() == b.GetString() ? null : $"{path}: {Short(a)}, not {Short(b)}";
            default:
                return null;
        }
    }

    static string Short(JsonElement e) => e.ValueKind == JsonValueKind.Undefined ? "nothing" : e.GetRawText() is var s && s.Length > 80 ? s[..80] + "..." : e.GetRawText();
}
