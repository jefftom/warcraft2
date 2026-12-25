// Measures a real battle with everything in it, panels and sound included, which the stress test
// leaves out:   -- fight=300 gauge=10 wav=/tmp/a.wav     (or battle, mission=h2 in place of fight)
// To hear how a piece of music begins anew:   -- page=first gauge=12 from=118 wav=/tmp/a.wav
using System;
using System.Collections.Generic;
using System.Linq;
using Godot;

namespace Kop;

public sealed partial class Gauge(Main main, double seconds) : Node
{
    const double WARM = 3;
    static readonly string[] BUSES = ["Effects", "Voices", "Music", "Master"];
    readonly List<double> frames = [], gpu = [];
    readonly float[] peak = [-99, -99, -99, -99];
    readonly AudioEffectRecord tape = new();
    int[] garbage;
    double t;
    ulong last;
    Rid view;

    public override void _Ready()
    {
        ProcessMode = ProcessModeEnum.Always;
        view = GetViewport().GetViewportRid();
        RenderingServer.ViewportSetMeasureRenderTime(view, true);
        DisplayServer.WindowSetVsyncMode(DisplayServer.VSyncMode.Disabled);
        AudioServer.AddBusEffect(0, tape);
        tape.SetRecordingActive(true);
    }

    static int[] Garbage => [GC.CollectionCount(0), GC.CollectionCount(1), GC.CollectionCount(2)];

    public override void _Process(double delta)
    {
        ulong now = Time.GetTicksUsec();
        double ms = (now - last) / 1000.0;
        last = now;
        t += delta;
        for (int i = 0; i < 4; i++)
        {
            int b = AudioServer.GetBusIndex(BUSES[i]);
            peak[i] = Math.Max(peak[i], Math.Max(AudioServer.GetBusPeakVolumeLeftDb(b, 0), AudioServer.GetBusPeakVolumeRightDb(b, 0)));
        }
        if (t < WARM) return;
        garbage ??= Garbage;
        frames.Add(ms);
        gpu.Add(RenderingServer.ViewportGetMeasuredRenderTimeGpu(view));
        if (t < WARM + seconds) return;
        SetProcess(false);
        var slow = frames.OrderByDescending(x => x).ToList();
        double mean = frames.Average();
        GD.Print(FormattableString.Invariant($"{Settings.Names[Settings.Quality]}, {DisplayServer.WindowGetSize()}: {1000 / mean:0} fps, slowest 1% {1000 / slow[slow.Count / 100]:0} fps, worst frames {string.Join(" ", slow.Take(5).Select(x => x.ToString("0.0")))} ms, graphics card {gpu.Average():0.0} ms, processor and waiting {mean - gpu.Average():0.0} ms"));
        GD.Print($"garbage collected: {string.Join(" ", Garbage.Zip(garbage, (a, b) => a - b))}");
        GD.Print(FormattableString.Invariant($"loudest: {string.Join(", ", BUSES.Zip(peak, (n, p) => FormattableString.Invariant($"{n} {p:0.0} dB")))}"));
        tape.SetRecordingActive(false);
        if (Main.Args.TryGetValue("wav", out var file)) tape.GetRecording()?.SaveToWav(file);
        main.Leave();
    }
}
