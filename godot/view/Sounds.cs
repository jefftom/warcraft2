// Voices, effects and music: the recordings of the current game, and its manners.
using System;
using System.Collections.Generic;
using System.Text.Json;
using Godot;
using Kop.Rules;

namespace Kop;

public sealed partial class Sounds : Node
{
    static readonly Dictionary<string, double> GAP = new() { ["chop"] = 0.09, ["hit"] = 0.06, ["bow"] = 0.07, ["axe"] = 0.07, ["bolt"] = 0.07, ["hitBuilding"] = 0.09, ["death"] = 0.08, ["cannon"] = 0.08, ["burst"] = 0.07, ["splash"] = 0.09, ["fire"] = 0.09, ["board"] = 0.12, ["alert"] = 4 };
    static readonly Dictionary<string, (string use, float rate, float gain)> ALIAS = new() { ["bolt"] = ("bow", 0.72f, 1.1f), ["complete"] = ("build", 1.1f, 0.7f), ["burst"] = ("collapse", 1.7f, 0.45f) };
    // As in the current game: everything a little down, and a limiter behind it. Without one, a big battle crackles.
    const float MASTER = 0.8f, FADE = 2.5f;
    static readonly string[] STINGS = ["victory", "defeat"]; // played once
    static readonly string[] WHOLE = ["title", "human"]; // with an end of their own: the next round doesn't fade in

    Dictionary<string, int> takes;
    readonly Dictionary<string, AudioStream> clips = [];
    readonly Dictionary<string, double> last = [];
    readonly Dictionary<string, int> lastTake = [];
    readonly List<AudioStreamPlayer> pool = [];
    readonly AudioStreamPlayer voice = new(), around = new();
    readonly AudioStreamPlayer[] music = [new(), new()];
    int deck;
    string track;
    float fade = FADE, duckTo = 1;
    readonly List<(double at, Action what)> later = [];
    double clock, duckUntil;
    int priority;
    int clickId, clicks;
    double clickAt;
    readonly Random rng = new();

    public override void _Ready()
    {
        ProcessMode = ProcessModeEnum.Always;
        MakeBuses();
        takes = JsonSerializer.Deserialize<Dictionary<string, int>>(FileAccess.GetFileAsString("res://data/audio.json"));
        for (int i = 0; i < 20; i++)
        {
            var p = new AudioStreamPlayer { Bus = "Effects" };
            pool.Add(p);
            AddChild(p);
        }
        AddChild(voice);
        AddChild(around);
        foreach (var m in music) AddChild(m);
        voice.Bus = "Voices";
        around.Bus = "Effects";
        foreach (var m in music) m.Bus = "Music";
        // Small signals that nobody has recorded: src/synth.js, at the volume they have there.
        clips["select_0"] = Tones((660, 0.05f, 0.15f, 0, false));
        clips["ack_0"] = Tones((520, 0.06f, 0.15f, 0, false), (780, 0.06f, 0.12f, 0.05f, false));
        clips["ready_0"] = Tones((440, 0.08f, 0.08f, 0, true), (660, 0.12f, 0.08f, 0.08f, true));
        clips["error_0"] = Tones((140, 0.15f, 0.12f, 0, true));
        foreach (var name in new[] { "select", "ack", "ready", "error" }) takes[name] = 1;
    }

    static void MakeBuses()
    {
        if (AudioServer.GetBusIndex("Effects") < 0)
        {
            foreach (var name in new[] { "Effects", "Voices", "Music" })
            {
                AudioServer.AddBus();
                AudioServer.SetBusName(AudioServer.BusCount - 1, name);
            }
            AudioServer.AddBusEffect(0, new AudioEffectHardLimiter { PreGainDb = Db(MASTER), CeilingDb = -1 });
        }
        Mix();
    }

    /// <summary>Sets the volumes the player has chosen, also for what is sounding already.</summary>
    public static void Mix()
    {
        foreach (var (name, v) in new[] { ("Effects", Settings.Effects), ("Voices", Settings.Voices), ("Music", Settings.Music) }) AudioServer.SetBusVolumeDb(AudioServer.GetBusIndex(name), Db(v));
    }

    /// <summary>Beeps that die away: how high, how long, how loud, after how many seconds, and whether harsh or soft.</summary>
    static AudioStreamWav Tones(params (float Pitch, float Long, float Loud, float After, bool Harsh)[] tones)
    {
        const int RATE = 44100;
        float all = 0;
        foreach (var t in tones) all = Math.Max(all, t.After + t.Long);
        var wave = new float[(int)((all + 0.02f) * RATE)];
        foreach (var t in tones)
            for (int i = 0; i < t.Long * RATE; i++)
            {
                float at = i / (float)RATE, k = at * t.Pitch % 1;
                float form = t.Harsh ? k < 0.5f ? 1 : -1 : 1 - 4 * Math.Abs(k - 0.5f);
                wave[(int)(t.After * RATE) + i] += form * 0.45f * t.Loud * Mathf.Pow(0.001f / t.Loud, at / t.Long);
            }
        var data = new byte[wave.Length * 2];
        for (int i = 0; i < wave.Length; i++) BitConverter.TryWriteBytes(data.AsSpan(i * 2), (short)(Math.Clamp(wave[i], -1, 1) * 32767));
        return new AudioStreamWav { Format = AudioStreamWav.FormatEnum.Format16Bits, MixRate = RATE, Data = data };
    }

    /// <summary>Does something in so many seconds, unless another battle or page comes first.</summary>
    public void Later(double seconds, Action what) => later.Add((clock + seconds, what));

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
        p.VolumeDb = Db(volume * gain);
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
        voice.VolumeDb = 0;
        voice.Play();
        (duckUntil, duckTo) = (clock + s.GetLength(), 0.4f);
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
    public bool Say(string speaker, string what, int matters = 1, bool cut = false, float volume = 1)
    {
        if (voice.Playing && (priority > matters || (priority == matters && !cut))) return true;
        var s = Clip($"{speaker}_{what}");
        if (s == null) return false;
        priority = matters;
        voice.Stream = s;
        voice.VolumeDb = Db(volume);
        voice.Play();
        (duckUntil, duckTo) = (clock + s.GetLength(), 0.55f);
        return true;
    }

    public void Selected(Unit u)
    {
        bool again = clickId == u.Id && clock - clickAt < 3;
        clicks = again ? clicks + 1 : 1;
        clickId = u.Id;
        clickAt = clock;
        if (!Say(VoiceOf(u.Faction, u.Type), clicks > 4 ? "annoyed" : "select", 1, clicks <= 4)) Play("select");
    }

    public void Ordered(Unit u, bool attack)
    {
        if (!Say(VoiceOf(u.Faction, u.Type), attack ? "attack" : "ack", 1, true)) Play("ack");
    }

    public void Trained(string faction, string type)
    {
        if (!Say(VoiceOf(faction, type), "ready", volume: 0.9f)) Play("ready", 0.5f);
    }

    public void Music(string name)
    {
        if (track == name) return;
        fade = name == "battle" ? 0.8f : FADE;
        track = name;
        if (name != null) StartTrack();
    }

    void StartTrack(bool again = false)
    {
        deck ^= 1;
        var m = music[deck];
        // It may still be fading out from a moment ago: then it just comes back.
        if (m.Playing && (string)m.GetMeta("track", "") == track && Left(m) > 3 * FADE) return;
        bool once = Array.IndexOf(STINGS, track) >= 0;
        var s = GD.Load<AudioStreamMP3>($"res://assets/audio/music_{track}.mp3");
        s.Loop = false; // the next round fades in over the end of this one
        bool full = once || (Array.IndexOf(WHOLE, track) >= 0 && (again || !music[deck ^ 1].Playing));
        m.Stream = s;
        m.VolumeDb = full ? 0 : -60;
        m.SetMeta("v", full ? 1f : 0f);
        m.SetMeta("track", track);
        m.Play(again ? 0 : float.Parse(Main.Args.GetValueOrDefault("from", "0"), System.Globalization.CultureInfo.InvariantCulture));
    }

    static double Left(AudioStreamPlayer m) => m.Stream.GetLength() - m.GetPlaybackPosition();

    /// <summary>What the land sounds like by itself, or silence.</summary>
    public void Around(string name)
    {
        later.Clear();
        if (name == null)
        {
            around.Stop();
            return;
        }
        var s = Clip(name);
        if (s is AudioStreamOggVorbis o) o.Loop = true;
        around.Stream = s;
        around.VolumeDb = Db(0.16f);
        around.Play();
    }

    public override void _Process(double delta)
    {
        clock += delta;
        for (int i = later.Count - 1; i >= 0; i--)
        {
            if (clock < later[i].at) continue;
            var what = later[i].what;
            later.RemoveAt(i);
            what();
        }
        // Voices push the music down a little, so that they stay clear.
        float duck = clock < duckUntil ? duckTo : 1;
        for (int i = 0; i < 2; i++)
        {
            var m = music[i];
            if (!m.Playing) continue;
            float v = (float)m.GetMeta("v", 0f);
            v = Mathf.MoveToward(v, i == deck && track != null ? 1 : 0, (float)delta / fade);
            m.SetMeta("v", v);
            m.SetMeta("d", Mathf.Lerp((float)m.GetMeta("d", 1f), duck, Math.Min(1, (float)delta * 6)));
            m.VolumeDb = Db(v * (float)m.GetMeta("d"));
            if (v <= 0 && (i != deck || track == null)) m.Stop();
        }
        if (track != null && Array.IndexOf(STINGS, track) < 0 && (!music[deck].Playing || Left(music[deck]) < FADE))
        {
            fade = FADE;
            StartTrack(true);
        }
    }
}
