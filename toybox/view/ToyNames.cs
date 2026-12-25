// The toys' own words. The rules know peasants, footmen and orcs; data/names.json says what
// they are called here. It is laid over the rules' words when they are read, and changes no
// number. What the rules and the maps say during a game is looked up in the same file ("said").
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Godot;
using Kop.Rules;

namespace Kop;

public static class ToyNames
{
    const string FILE = "res://data/names.json", SAID = "said";

    /// <summary>The words of data/names.json over those of the rules. Only `name` and `desc` may be put in.</summary>
    public static string Over(string rules)
    {
        if (!FileAccess.FileExists(FILE)) return rules;
        var root = JsonNode.Parse(rules);
        if (JsonNode.Parse(FileAccess.GetFileAsString(FILE)) is not JsonObject words) return rules;
        words.Remove(SAID);
        Lay(root, words, "");
        return root.ToJsonString();
    }

    static void Lay(JsonNode on, JsonNode words, string where)
    {
        if (words is JsonArray list && on is JsonArray old)
        {
            for (int i = 0; i < list.Count && i < old.Count; i++) Lay(old[i], list[i], $"{where}[{i}]");
            return;
        }
        if (words is not JsonObject o) return;
        foreach (var (key, value) in o)
        {
            if (key.StartsWith('_')) continue; // for the reader
            if (on is not JsonObject target || !target.ContainsKey(key)) GD.PushError($"data/names.json: the rules have no {where}.{key}");
            else if (value is JsonObject or JsonArray) Lay(target[key], value, $"{where}.{key}");
            else if (key is "name" or "desc") target[key] = value?.DeepClone();
            else GD.PushError($"data/names.json: {where}.{key} is not a word");
        }
    }

    // ---- what is said during a game ----------------------------------------------------------
    //
    // In a match with others the map comes from somebody else's computer, and with it whatever its
    // maker wrote. So a text is looked up once and never what was found in it again, nothing long
    // is looked up at all, no pattern can take its time, and a stranger's own words are not shown.

    const int LONGEST = 1000, KEPT = 1000;
    static readonly TimeSpan PATIENCE = TimeSpan.FromMilliseconds(50);
    static readonly Regex GAP = new(@"\{([^{}]+)\}");
    static readonly Regex NUMBER = new(@"^-?[0-9]{1,9}([.,:][0-9]{1,3})?$", RegexOptions.NonBacktracking);
    static Dictionary<string, string[]> plain;
    static readonly List<(Regex Old, string[] Fresh)> gapped = [];
    static readonly Dictionary<(string, bool), string[]> found = [];
    static HashSet<string> names;

    /// <summary>
    /// What the rules or one of our own maps say, in the toys' words, or unchanged if the table
    /// doesn't know it. Old texts may have gaps, {like this}: whatever stands there goes into the gap
    /// of the same name. Where the table has several answers, they take turns every so often.
    /// </summary>
    public static string Words(string said) => Pick(said, false) ?? said;

    /// <summary>
    /// The same for a text that may come from somebody else's computer: what the table doesn't know
    /// is "", and a gap holds only numbers and the names of our own things and people.
    /// </summary>
    public static string Theirs(string said) => Pick(said, true) ?? "";

    /// <summary>Whether the text is from here or from a stranger decides how much of it is shown.</summary>
    public static string Told(string said, bool ours) => ours ? Words(said) : Theirs(said);

    static string Pick(string said, bool strange)
    {
        if (string.IsNullOrEmpty(said) || said.Length > LONGEST) return null;
        if (plain == null) ReadTable();
        if (!found.TryGetValue((said, strange), out var fresh))
        {
            if (found.Count >= KEPT) found.Clear(); // numbers in a text make a new one of it every time
            found[(said, strange)] = fresh = Find(said, strange);
        }
        return fresh == null ? null : fresh[Time.GetTicksMsec() / 15000 % (ulong)fresh.Length];
    }

    static string[] Find(string said, bool strange)
    {
        if (plain.TryGetValue(said, out var fresh)) return fresh;
        foreach (var (old, texts) in gapped)
            try
            {
                if (old.Match(said) is not { Success: true } m) continue;
                return texts.Select(t => GAP.Replace(t, g => InGap(m.Groups[Group(g.Groups[1].Value)].Value, strange))).ToArray();
            }
            catch (RegexMatchTimeoutException) { }
        return null;
    }

    // Only the table of whole texts is asked here: a text in a gap has no gaps of its own.
    static string InGap(string text, bool strange) =>
        plain.TryGetValue(text, out var fresh) ? fresh[0]
        : !strange || NUMBER.IsMatch(text) || (names ??= Names()).Contains(text) ? text
        : "Somebody";

    static HashSet<string> Names()
    {
        var all = new HashSet<string>(Skirmish.Leaders);
        foreach (var f in RuleData.Current.Factions.Values)
        {
            all.Add(f.Name);
            foreach (var d in f.Units.Values.Concat(f.Buildings.Values))
            {
                all.Add(d.Name);
                if (d.Keep != null) all.Add(d.Keep.Name);
            }
            foreach (var r in f.Research.Values) all.Add(r.Name);
        }
        return all;
    }

    static void ReadTable()
    {
        plain = [];
        if (!FileAccess.FileExists(FILE) || JsonNode.Parse(FileAccess.GetFileAsString(FILE))?[SAID] is not JsonObject table) return;
        foreach (var (old, value) in table)
        {
            if (old.StartsWith('_')) continue; // for the reader
            string[] texts = value is JsonArray list ? list.Select(x => (string)x).ToArray() : [(string)value];
            if (!GAP.IsMatch(old))
            {
                plain[old] = texts;
                continue;
            }
            var pattern = new StringBuilder(@"\A");
            int at = 0;
            foreach (Match g in GAP.Matches(old))
            {
                pattern.Append(Regex.Escape(old[at..g.Index])).Append($"(?<{Group(g.Groups[1].Value)}>.+?)");
                at = g.Index + g.Length;
            }
            gapped.Add((new Regex(pattern.Append(Regex.Escape(old[at..])).Append(@"\z").ToString(), RegexOptions.Singleline | RegexOptions.NonBacktracking, PATIENCE), texts));
        }
    }

    // The maps' gaps have names such as "lives-#", which a pattern can't have.
    static string Group(string name) => "g_" + string.Concat(name.Select(c => char.IsAsciiLetterOrDigit(c) ? c : '_'));

    // ---- the check, with `-- rounds` ----------------------------------------------------------

    /// <summary>What is wrong with the table, or with what becomes of nonsense from a stranger.</summary>
    public static IEnumerable<string> Check()
    {
        if (plain == null) ReadTable();
        // A stranger may use every text of our own maps, so the table has to know them all.
        foreach (var id in Story.Told.Campaigns.Values.SelectMany(c => c.Missions).Select(m => m.Id).Concat(Story.Told.Maps.Select(m => m.Id)))
        {
            var map = JsonNode.Parse(FileAccess.GetFileAsString($"res://data/maps/{id}.json"));
            var texts = map["triggers"].AsArray().SelectMany(t => t["then"].AsArray()).Where(a => a["clip"] == null).Select(a => (string)a["text"]).Append((string)map["score"]?["label"]);
            foreach (var text in texts.Where(t => !string.IsNullOrEmpty(t)))
                if (Theirs(GAP.Replace(text, "7")) == "") yield return $"{id}: the table doesn't know \"{text}\"";
        }
        // Nonsense: far too long, one text within the other, and nearly right over and over.
        List<string> gaps = [];
        if (FileAccess.FileExists(FILE) && JsonNode.Parse(FileAccess.GetFileAsString(FILE))?[SAID] is JsonObject table) gaps = table.Select(t => t.Key).Where(k => !k.StartsWith('_') && GAP.IsMatch(k)).ToList();
        var bad = new List<string> { new('a', 5_000_000), new('{', LONGEST), string.Concat(Enumerable.Repeat("{a}", 300)) };
        foreach (var old in gaps)
        {
            string nested = "x", half = GAP.Replace(old, "x");
            for (int i = 0; i < 2_000 && nested.Length < 20_000; i++) nested = GAP.Replace(old, _ => nested, 1);
            bad.Add(nested);
            bad.Add(nested[..Math.Min(LONGEST, nested.Length)]);
            bad.Add(nested[^Math.Min(LONGEST, nested.Length)..]);
            bad.Add(string.Concat(Enumerable.Repeat(half[..^1], LONGEST / half.Length)));
            if (Theirs(GAP.Replace(old, "call me at home")).Contains("at home")) yield return $"a stranger's own words are shown in \"{old}\"";
        }
        double slowest = 0;
        foreach (var text in bad)
        {
            var clock = System.Diagnostics.Stopwatch.StartNew();
            Words(text);
            Theirs(text);
            slowest = Math.Max(slowest, clock.Elapsed.TotalMilliseconds);
            if (text.Length > LONGEST && (Words(text) != text || Theirs(text) != "")) yield return $"a text of {text.Length} characters was looked up";
            if (Words(text).Length > Math.Max(text.Length, 4 * LONGEST) || Theirs(text).Length > 4 * LONGEST) yield return "nonsense grew";
        }
        if (Theirs("Come to my house!") != "" || Words("Come to my house!") != "Come to my house!") yield return "a text that nobody knows";
        found.Clear();
        GD.Print($"  words: {plain.Count + gapped.Count} texts, {bad.Count} pieces of nonsense, {slowest:0.0} ms for the slowest");
        if (slowest > 250) yield return "nonsense takes too long";
    }
}
