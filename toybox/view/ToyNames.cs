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

    static readonly Regex GAP = new(@"\{([^{}]+)\}");
    static Dictionary<string, string[]> plain;
    static readonly List<(Regex Old, string[] Fresh)> gapped = [];
    static readonly Dictionary<string, string[]> found = [];

    /// <summary>
    /// What the rules or a map say, in the toys' words, or unchanged if the table doesn't know it.
    /// Old texts may have gaps, {like this}: whatever stands there goes into the gap of the same name.
    /// Where the table has several answers, they take turns every so often.
    /// </summary>
    public static string Words(string said)
    {
        if (string.IsNullOrEmpty(said)) return said;
        if (plain == null) ReadTable();
        if (!found.TryGetValue(said, out var fresh))
        {
            if (found.Count > 2000) found.Clear(); // numbers in a text make a new one of it every time
            found[said] = fresh = Find(said);
        }
        return fresh.Length == 1 ? fresh[0] : fresh[Time.GetTicksMsec() / 15000 % (ulong)fresh.Length];
    }

    static string[] Find(string said)
    {
        if (plain.TryGetValue(said, out var fresh)) return fresh;
        foreach (var (old, texts) in gapped)
            if (old.Match(said) is { Success: true } m)
                return texts.Select(t => GAP.Replace(t, g => Words(m.Groups[Group(g.Groups[1].Value)].Value))).ToArray();
        return [said];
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
            var pattern = new StringBuilder("^");
            int at = 0;
            foreach (Match g in GAP.Matches(old))
            {
                pattern.Append(Regex.Escape(old[at..g.Index])).Append($"(?<{Group(g.Groups[1].Value)}>.+?)");
                at = g.Index + g.Length;
            }
            gapped.Add((new Regex(pattern.Append(Regex.Escape(old[at..])).Append('$').ToString(), RegexOptions.Singleline), texts));
        }
    }

    // The maps' gaps have names such as "lives-#", which a pattern can't have.
    static string Group(string name) => "g_" + string.Concat(name.Select(c => char.IsAsciiLetterOrDigit(c) ? c : '_'));
}
