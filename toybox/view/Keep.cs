// What is kept on the player's computer: saved games, replays, and which missions are won.
// Every file starts with a line that says what it is; the game itself comes after it.
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Nodes;
using Godot;
using Kop.Rules;

namespace Kop;

/// <summary>What a kept game was: `Kind` is battle, mission or map, `Id` says which.</summary>
public sealed class About
{
    public string Label { get; set; } = "Battle";
    public string Kind { get; set; } = "battle";
    public string Id { get; set; }
    public string Level { get; set; } = "normal";
    public DateTime When { get; set; }
    public double Time { get; set; }
    public string Result { get; set; }
}

public static class Keep
{
    public const int SLOTS = 8;
    const int REPLAYS = 12;

    /// <summary>Whatever is started with options is a check, and stays away from what the player has kept.</summary>
    public static string Home => Main.Args.Count == 0 ? OS.GetUserDataDir() : Directory.CreateDirectory(Path.Combine(OS.GetUserDataDir(), "checks", Main.Args.TryGetValue("meet", out _) && Main.Args.TryGetValue("name", out var who) ? who : "")).FullName;
    static string Folder(string name) => Directory.CreateDirectory(Path.Combine(Home, name)).FullName;
    static string Slot(string slot) => Path.Combine(Folder("saves"), $"{slot}.save");

    static bool Write(string file, About about, JsonNode data)
    {
        try
        {
            // Under another name first, so that a crash halfway leaves the old one whole.
            File.WriteAllText(file + ".new", JsonSerializer.Serialize(about) + "\n" + data.ToJsonString());
            File.Move(file + ".new", file, true);
            return true;
        }
        catch (Exception e)
        {
            GD.PushWarning($"could not write {file}: {e.Message}");
            return false;
        }
    }

    static List<(string Name, About About)> List(string folder, string ending)
    {
        var list = new List<(string, About)>();
        foreach (var f in Directory.GetFiles(Folder(folder), "*" + ending))
        {
            try
            {
                using var r = new StreamReader(f);
                list.Add((Path.GetFileNameWithoutExtension(f), JsonSerializer.Deserialize<About>(r.ReadLine())));
            }
            catch
            {
                // Damaged: show the others.
            }
        }
        return list.OrderByDescending(x => x.Item2.When).ToList();
    }

    static JsonNode Read(string file)
    {
        using var r = new StreamReader(file);
        r.ReadLine();
        return JsonNode.Parse(r.ReadToEnd());
    }

    public static List<(string Name, About About)> Saves() => List("saves", ".save");
    public static bool Save(string slot, Game g, About about) => Write(Slot(slot), Now(about, g), g.Save());
    public static Game Load(string slot) => Game.Load(Read(Slot(slot)));
    public static void DropSave(string slot) => File.Delete(Slot(slot));

    static About Now(About a, Game g) => new() { Label = a.Label, Kind = a.Kind, Id = a.Id, Level = a.Level, When = DateTime.Now, Time = g.Time, Result = a.Result };

    public static List<(string Name, About About)> Replays() => List("replays", ".replay");
    public static Replay LoadReplay(string name) => new(Read(Path.Combine(Folder("replays"), name + ".replay")));
    public static void DropReplay(string name) => File.Delete(Path.Combine(Folder("replays"), name + ".replay"));

    public static void SaveReplay(string name, Recorder r, Game g, About about)
    {
        Write(Path.Combine(Folder("replays"), name + ".replay"), Now(about, g), r.Finish(about.Label, about.Id));
        foreach (var (old, _) in Replays().Skip(REPLAYS)) DropReplay(old);
    }

    // ---- the place in a match with others -------------------------------------------------------

    /// <summary>Where one sits in a match, to find back there after the program has ended in the middle of it.</summary>
    public sealed class Place
    {
        public string Url { get; set; }
        public string Code { get; set; }
        public string Key { get; set; }
        public DateTime When { get; set; }
    }

    static string SeatFile => Path.Combine(Home, "seat.json");

    public static Place Seat
    {
        get
        {
            try
            {
                var p = JsonSerializer.Deserialize<Place>(File.ReadAllText(SeatFile));
                return p?.Url != null && p.Code != null && p.Key != null && DateTime.UtcNow - p.When < TimeSpan.FromHours(3) ? p : null;
            }
            catch
            {
                return null;
            }
        }
        set
        {
            try
            {
                if (value == null) File.Delete(SeatFile);
                else File.WriteAllText(SeatFile, JsonSerializer.Serialize(value));
            }
            catch (Exception e)
            {
                GD.PushWarning(e.Message); // then there is no way back
            }
        }
    }

    // ---- the campaign ---------------------------------------------------------------------------

    static string Won => Path.Combine(Home, "campaign.json");
    static HashSet<string> done;

    public static HashSet<string> Done
    {
        get
        {
            if (done != null) return done;
            try
            {
                done = JsonSerializer.Deserialize<HashSet<string>>(File.ReadAllText(Won));
            }
            catch
            {
                done = [];
            }
            return done;
        }
    }

    public static void MarkDone(string mission)
    {
        if (!Done.Add(mission)) return;
        try
        {
            File.WriteAllText(Won, JsonSerializer.Serialize(done));
        }
        catch (Exception e)
        {
            GD.PushWarning(e.Message);
        }
    }
}

/// <summary>The words of the campaign and the list of special maps: data/story.json.</summary>
public sealed class Story
{
    public sealed class Mission
    {
        public string Id { get; set; }
        public string Title { get; set; }
        public string Brief { get; set; }
        public string[] Goals { get; set; }
    }

    public sealed class Campaign
    {
        public string Name { get; set; }
        public string About { get; set; }
        public string End { get; set; }
        public Mission[] Missions { get; set; }
    }

    public sealed class Special
    {
        public string Id { get; set; }
        public string Name { get; set; }
        public string Description { get; set; }
        public bool Levels { get; set; }
    }

    public Dictionary<string, Campaign> Campaigns { get; set; }
    public Dictionary<string, string> Speakers { get; set; }
    public Dictionary<string, string[]> Lines { get; set; } // of every recording: who speaks, and what
    public Special[] Maps { get; set; }

    static Story told;
    public static Story Told => told ??= JsonSerializer.Deserialize<Story>(Godot.FileAccess.GetFileAsString("res://data/story.json"), new JsonSerializerOptions { PropertyNameCaseInsensitive = true });

    /// <summary>Who says what when a map lets somebody talk: the map itself has the other game's words.</summary>
    public (string Who, string Text) Line(Kop.Rules.GameEvent e, bool ours) => e.Name != null && Lines.TryGetValue(e.Name, out var l) ? (l[0], l[1]) : (e.Unit, ToyNames.Told(e.Text, ours));

    // The villain never walks about on a map. His own figure is only there to be looked at while he talks.
    public static readonly string REGENT = Godot.ResourceLoader.Exists("res://assets/figures/human_regent.glb") ? "regent" : "knight";

    /// <summary>Who lends a speaker their face.</summary>
    public static (string Faction, string Type) Face(string who) => who switch
    {
        "thorne" => ("human", "champion"), "wren" => ("human", "captain"), "regent" => ("human", REGENT), "peasant" => ("human", "peasant"), "footman" => ("human", "footman"),
        "gorra" => ("orc", "champion"), "mog" => ("orc", "captain"), "peon" => ("orc", "peasant"), "grunt" => ("orc", "footman"),
        "ilsabet" => ("elf", "champion"), "nettle" => ("elf", "captain"), "forager" => ("elf", "peasant"), "briar" => ("elf", "footman"),
        _ => (null, null),
    };

    public (string Side, int Index, Mission Mission) Find(string id)
    {
        foreach (var (side, c) in Campaigns)
            for (int i = 0; i < c.Missions.Length; i++)
                if (c.Missions[i].Id == id) return (side, i, c.Missions[i]);
        return default;
    }

    public string LabelOf(string id)
    {
        var (side, i, m) = Find(id);
        return $"{Campaigns[side].Name}, {i + 1}: {m.Title}";
    }

    public string Next(string id)
    {
        var (side, i, _) = Find(id);
        return i + 1 < Campaigns[side].Missions.Length ? Campaigns[side].Missions[i + 1].Id : null;
    }

    public static Scenario Map(string id) => Scenario.Read(Godot.FileAccess.GetFileAsString($"res://data/maps/{id}.json"));
}
