// The toys' own names. The rules know peasants, footmen and orcs; data/names.json says what
// they are called here. It is laid over the rules' words when they are read, and changes no number.
using System.Text.Json.Nodes;
using Godot;

namespace Kop;

public static class ToyNames
{
    /// <summary>The words of data/names.json over those of the rules. Only `name` and `desc` may be put in.</summary>
    public static string Over(string rules)
    {
        if (!FileAccess.FileExists("res://data/names.json")) return rules;
        var root = JsonNode.Parse(rules);
        Lay(root, JsonNode.Parse(FileAccess.GetFileAsString("res://data/names.json")), "");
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
}
