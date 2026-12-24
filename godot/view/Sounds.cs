// Voices, effects and music: the recordings of the current game, and its manners.
using System;
using System.Collections.Generic;
using System.Text.Json;
using Godot;
using Kop.Rules;

namespace Kop;

public sealed partial class Sounds : Node
{
    static readonly Dictionary<string, double> GAP = new() { ["chop"] = 0.09, ["hit"] = 0.06, ["bow"] = 0.07, ["axe"] = 0.07, ["bolt"] = 0.07, ["hitBuilding"] = 0.09, ["death"] = 0.08, ["alert"] = 4 };
    static readonly Dictionary<string, (string use, float rate, float gain)> ALIAS = new() { ["bolt"] = ("bow", 0.72f, 1.1f), ["complete"] = ("build", 1.1f, 0.7f), ["burst"] = ("hitBuilding", 0.7f, 1.2f), ["hit"] = ("hit", 1, 1) };

    Dictionary<string, int> takes;
    readonly Dictionary<string, AudioStream> clips = [];
    readonly Dictionary<string, double> last = [];
    readonly Dictionary<string, int> lastTake = [];
    readonly List<AudioStreamPlayer> pool = [];
    readonly AudioStreamPlayer voice = new(), around = new();
    readonly AudioStreamPlayer[] music = [new(), new()];
    int deck;
    string track;
    double clock, duckUntil;
    int priority;
    int clickId, clicks;
    double clickAt;
    readonly Random rng = new();

    public override void _Ready()
    {
        ProcessMode = ProcessModeEnum.Always;
        takes = JsonSerializer.Deserialize<Dictionary<string, int>>(FileAccess.GetFileAsString("res://data/audio.json"));
        for (int i = 0; i < 20; i++)
        {
            var p = new AudioStreamPlayer();
            pool.Add(p);
            AddChild(p);
        }
        AddChild(voice);
        AddChild(around);
        foreach (var m in music) AddChild(m);
        around.Finished += () => around.Play();
    }

    /// <summary>Whose voice somebody has: all ships of a side share the sailor's.</summary>
    public static string VoiceOf(string faction, string type) => type switch
    {
        "tanker" or "transport" or "destroyer" or "battleship" or "diver" => $"{faction}_sailor",
        "bones" or "duck" => "nobody",
        _ => $"{faction}_{type}",
    };

    static float Db(float v) => v <= 0.001f ? -80 : Mathf.LinearToDb(v);

    AudioStream Clip(string name)
    {
        if (!takes.TryGetValue(name, out int n)) return null;
        int k = rng.Next(n);
        if (n > 1 && lastTake.TryGetValue(name, out int before) && k == before) k = (k + 1) % n;
        lastTake[name] = k;
        string file = $"{name}_{k}";
        if (!clips.TryGetValue(file, out var s)) clips[file] = s = GD.Load<AudioStream>($"res://assets/audio/clips/{file}.ogg");
        return s;
    }

    public void Play(string name, float volume = 1)
    {
        double gap = GAP.GetValueOrDefault(name, 0.04);
        if (last.TryGetValue(name, out double at) && clock - at < gap) return;
        last[name] = clock;
        var (use, rate, gain) = ALIAS.GetValueOrDefault(name, (name, 1, 1));
        var s = Clip(use);
        var p = pool.Find(x => !x.Playing);
        if (s == null || p == null) return;
        p.Stream = s;
        p.VolumeDb = Db(volume * gain * Settings.Effects);
        p.PitchScale = rate * (0.94f + 0.12f * (float)rng.NextDouble());
        p.Play();
    }

    /// <summary>A line of the story. Returns how long it is, or 0 if nobody has recorded it.</summary>
    public double Tell(string name)
    {
        string file = $"res://assets/audio/story/{name}.mp3";
        if (string.IsNullOrEmpty(name) || !ResourceLoader.Exists(file)) return 0;
        var s = GD.Load<AudioStream>(file);
        priority = 4;
        voice.Stream = s;
        voice.VolumeDb = Db(Settings.Voices);
        voice.Play();
        duckUntil = clock + s.GetLength();
        return s.GetLength();
    }

    public void StopTelling()
    {
        if (priority < 4) return;
        voice.Stop();
        priority = 0;
        duckUntil = 0;
    }

    /// <summary>A line of speech. Who matters more cuts others off.</summary>
    public bool Say(string speaker, string what, int matters = 1, bool cut = false)
    {
        if (voice.Playing && (priority > matters || (priority == matters && !cut))) return true;
        var s = Clip($"{speaker}_{what}");
        if (s == null) return false;
        priority = matters;
        voice.Stream = s;
        voice.VolumeDb = Db(Settings.Voices);
        voice.Play();
        duckUntil = clock + s.GetLength();
        return true;
    }

    public void Selected(Unit u)
    {
        bool again = clickId == u.Id && clock - clickAt < 3;
        clicks = again ? clicks + 1 : 1;
        clickId = u.Id;
        clickAt = clock;
        Say(VoiceOf(u.Faction, u.Type), clicks > 4 ? "annoyed" : "select", 1, clicks <= 4);
    }

    public void Ordered(Unit u, bool attack) => Say(VoiceOf(u.Faction, u.Type), attack ? "attack" : "ack", 1, true);

    public void Music(string name)
    {
        if (track == name) return;
        track = name;
        deck ^= 1;
        var m = music[deck];
        if (name == null)
        {
            m.Stop();
            return;
        }
        var s = GD.Load<AudioStreamMP3>($"res://assets/audio/music_{name}.mp3");
        s.Loop = name is not ("victory" or "defeat");
        m.Stream = s;
        m.VolumeDb = -60;
        m.SetMeta("v", name is "victory" or "defeat" ? 1f : 0f);
        m.Play();
    }

    /// <summary>What the land sounds like by itself, or silence.</summary>
    public void Around(string name)
    {
        if (name == null)
        {
            around.Stop();
            return;
        }
        around.Stream = Clip(name);
        around.VolumeDb = Db(0.16f * Settings.Effects);
        around.Play();
    }

    public override void _Process(double delta)
    {
        clock += delta;
        float duck = clock < duckUntil ? 0.55f : 1;
        for (int i = 0; i < 2; i++)
        {
            var m = music[i];
            if (!m.Playing) continue;
            float v = (float)m.GetMeta("v", 0f);
            v = Mathf.MoveToward(v, i == deck && track != null ? 1 : 0, (float)delta / 2.5f);
            m.SetMeta("v", v);
            m.SetMeta("d", Mathf.Lerp((float)m.GetMeta("d", 1f), duck, Math.Min(1, (float)delta * 6)));
            m.VolumeDb = Db(v * (float)m.GetMeta("d") * Settings.Music);
            if (v <= 0 && i != deck) m.Stop();
        }
        if (around.Playing) around.VolumeDb = Db(0.16f * Settings.Effects);
    }
}
