// Voices, effects and music. Everything sounds like toys: bricks that click and tumble, plungers,
// party poppers, rubber chickens. A big fight has to stay pleasant, so there is a limit to everything.
using System;
using System.Collections.Generic;
using System.Text.Json;
using Godot;
using Kop.Rules;

namespace Kop;

public sealed partial class Sounds : Node
{
    // How many seconds have to pass before the same sound may start again.
    static readonly Dictionary<string, double> GAP = new()
    {
        ["chop"] = 0.12, ["hit"] = 0.07, ["bow"] = 0.09, ["axe"] = 0.18, ["bolt"] = 0.09, ["hitBuilding"] = 0.11, ["death"] = 0.1, ["cannon"] = 0.12, ["burst"] = 0.1,
        ["splash"] = 0.11, ["fire"] = 0.12, ["shot"] = 0.1, ["spark"] = 0.12, ["build"] = 0.08, ["gold"] = 0.12, ["board"] = 0.12, ["alert"] = 4,
        ["hover"] = 0.05, ["squeak"] = 0.1, ["hooray"] = 1, ["aww"] = 1, ["windup"] = 0.8, ["chug"] = 1, ["marble"] = 0.8,
    };
    // What there is most of in a fight: it gives way when much is going on.
    static readonly HashSet<string> SMALL = ["chop", "hit", "hitBuilding", "bow", "axe", "bolt", "shot", "cannon", "fire", "spark", "death", "burst", "splash", "build", "gold", "treefall", "catapult"];
    static readonly HashSet<string> SHOTS = ["bow", "bolt", "shot", "cannon", "catapult", "fire", "spark", "storm"];
    const int CROWD = 9, SAME = 3; // so many small sounds at a time, and so many of one kind
    // These climb a scale when they come quickly one after the other, or pick any note of it.
    static readonly HashSet<string> CLIMBS = ["stud", "star"], NOTES = ["build", "snap"];
    static readonly int[] SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
    // Everything a little down, and a limiter behind it. Without one, a big battle crackles.
    const float MASTER = 0.8f, FADE = 2.5f;
    static readonly string[] STINGS = ["victory", "defeat"]; // played once
    static readonly string[] WHOLE = ["title"]; // with an end of their own: the next round doesn't fade in
    // What follows when a piece has been played: a quiet one gives everybody a rest.
    static readonly Dictionary<string, string[]> ROUNDS = new()
    {
        ["human"] = ["human", "quiet"], ["orc"] = ["orc", "quiet"], ["elf"] = ["elf", "quiet"], ["sea"] = ["sea", "quiet"], ["battle"] = ["battle", "battle2"],
    };

    static Sounds now;
    Dictionary<string, int> takes;
    readonly Dictionary<string, AudioStream> clips = [];
    readonly Dictionary<string, double> last = [];
    readonly Dictionary<string, int> lastTake = [];
    readonly Dictionary<string, int> climbed = [];
    readonly List<AudioStreamPlayer> pool = [];
    readonly AudioStreamPlayer voice = new(), around = new();
    readonly AudioStreamPlayer[] music = [new(), new()];
    int deck;
    int round;
    string track;
    float fade = FADE, duckTo = 1, quiet = 1;
    readonly List<(double at, Action what)> later = [];
    double clock, duckUntil;
    int priority;
    int clickId, clicks;
    double clickAt;
    readonly Random rng = new();

    public override void _Ready()
    {
        ProcessMode = ProcessModeEnum.Always;
        now = this;
        MakeBuses();
        takes = JsonSerializer.Deserialize<Dictionary<string, int>>(FileAccess.GetFileAsString("res://data/audio.json"));
        for (int i = 0; i < 24; i++)
        {
            var p = new AudioStreamPlayer();
            pool.Add(p);
            AddChild(p);
        }
        AddChild(voice);
        AddChild(around);
        foreach (var m in music) AddChild(m);
        voice.Bus = "Voices";
        around.Bus = "Effects";
        foreach (var m in music) m.Bus = "Music";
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
            // The noise of the battle by itself: it is pressed together when it swells, and steps back while somebody speaks.
            AudioServer.AddBus();
            int field = AudioServer.BusCount - 1;
            AudioServer.SetBusName(field, "Field");
            AudioServer.SetBusSend(field, "Effects");
            AudioServer.AddBusEffect(field, new AudioEffectCompressor { Threshold = -20, Ratio = 3, AttackUs = 800, ReleaseMs = 180 });
            AudioServer.AddBusEffect(0, new AudioEffectHardLimiter { PreGainDb = Db(MASTER), CeilingDb = -1 });
        }
        Mix();
    }

    /// <summary>Sets the volumes the player has chosen, also for what is sounding already.</summary>
    public static void Mix()
    {
        foreach (var (name, v) in new[] { ("Effects", Settings.Effects), ("Voices", Settings.Voices), ("Music", Settings.Music) }) AudioServer.SetBusVolumeDb(AudioServer.GetBusIndex(name), Db(v));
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

    /// <summary>A sound of the battle or of the room. Names that nobody has recorded are silent.</summary>
    public void Play(string name, float volume = 1)
    {
        if (Extras.On("chickens") && SHOTS.Contains(name)) name = "axe";
        if (Extras.On("confetti") && name == "hit") Start("pop", volume * 0.5f, "Field");
        Start(name, volume, "Field");
    }

    /// <summary>A sound of the menus and panels. May be called from anywhere, at any time.</summary>
    public static void Ui(string name)
    {
        if (IsInstanceValid(now)) now.Start(name, 1, "Effects");
    }

    /// <summary>A sound at a place: only where the camera looks, and softer the further away it is.</summary>
    public void At(string name, Vector3 at, float volume = 1)
    {
        var cam = GetViewport()?.GetCamera3D();
        if (cam == null || !cam.IsPositionInFrustum(at)) return;
        Play(name, volume * Mathf.Clamp(1.2f - cam.GlobalPosition.DistanceTo(at) / 70, 0.3f, 1));
    }

    void Start(string name, float volume, string bus)
    {
        double gap = GAP.GetValueOrDefault(name, 0.04);
        bool before = last.TryGetValue(name, out double at);
        if (before && clock - at < gap) return;
        int crowd = 0, same = 0;
        AudioStreamPlayer free = null;
        foreach (var p in pool)
        {
            if (!p.Playing)
            {
                free ??= p;
                continue;
            }
            string plays = (string)p.GetMeta("name", "");
            if (SMALL.Contains(plays)) crowd++;
            if (plays == name) same++;
        }
        bool small = SMALL.Contains(name);
        if (free == null || same >= SAME || (small && crowd >= CROWD)) return;
        var s = Clip(name);
        if (s == null) return;
        last[name] = clock;
        if (small) volume *= 1 - 0.05f * crowd;
        float pitch = 0.95f + 0.1f * (float)rng.NextDouble();
        if (CLIMBS.Contains(name))
        {
            int step = before && clock - at < 0.9 ? Math.Min(climbed.GetValueOrDefault(name) + 1, SCALE.Length - 1) : 0;
            climbed[name] = step;
            pitch = Note(SCALE[step]);
        }
        else if (NOTES.Contains(name)) pitch = Note(SCALE[rng.Next(5)] - 3);
        free.SetMeta("name", name);
        free.Bus = bus;
        free.Stream = s;
        free.VolumeDb = Db(volume);
        free.PitchScale = pitch;
        free.Play();
    }

    static float Note(int halves) => Mathf.Pow(2, halves / 12f);

    /// <summary>Somebody let go of the balloon gas: everybody speaks higher, and is done sooner.</summary>
    static float Throat => Extras.On("squeaky") ? 1.45f : 1;

    /// <summary>A line of the story. Returns how long it is, or 0 if nobody has recorded it.</summary>
    public double Tell(string name)
    {
        string file = $"res://assets/audio/story/{name}.mp3";
        if (string.IsNullOrEmpty(name) || !ResourceLoader.Exists(file)) return 0;
        var s = GD.Load<AudioStream>(file);
        priority = 4;
        voice.Stream = s;
        voice.VolumeDb = 0;
        voice.PitchScale = Throat;
        voice.Play();
        double takes = s.GetLength() / Throat;
        (duckUntil, duckTo) = (clock + takes, 0.4f);
        return takes;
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
        voice.PitchScale = Throat;
        voice.Play();
        (duckUntil, duckTo) = (clock + s.GetLength() / Throat, 0.55f);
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
        round = name != null && ROUNDS.TryGetValue(name, out var all) && name == "battle" ? rng.Next(all.Length) : 0;
        if (name != null) StartTrack();
    }

    void StartTrack(bool again = false)
    {
        deck ^= 1;
        var m = music[deck];
        // It may still be fading out from a moment ago: then it just comes back.
        if (m.Playing && (string)m.GetMeta("track", "") == track && Left(m) > 3 * FADE) return;
        bool once = Array.IndexOf(STINGS, track) >= 0;
        string piece = track;
        if (ROUNDS.TryGetValue(track, out var all))
        {
            if (again) round = (round + 1) % all.Length;
            if (ResourceLoader.Exists($"res://assets/audio/music_{all[round]}.mp3")) piece = all[round];
        }
        var s = GD.Load<AudioStreamMP3>($"res://assets/audio/music_{piece}.mp3");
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
        // Voices push the music and the battle down a little, so that they stay clear.
        float duck = clock < duckUntil ? duckTo : 1;
        quiet = Mathf.Lerp(quiet, Mathf.Sqrt(duck), Math.Min(1, (float)delta * 6));
        AudioServer.SetBusVolumeDb(AudioServer.GetBusIndex("Field"), Db(quiet));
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
