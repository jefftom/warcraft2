using System;
using Godot;

namespace Kop;

/// <summary>What the player has chosen, kept in user://settings.cfg.</summary>
public static class Settings
{
    const string FILE = "user://settings.cfg";
    public static readonly string[] Names = ["Low (Steam Deck, laptops)", "Medium", "High", "Ultra"];

    public static int Quality = 2;
    public static bool Fullscreen = true, VSync = true;
    public static string TaleLevel = "easy";
    /// <summary>What others see in a game with them, and the server typed last.</summary>
    public static string PlayerName = "", Server = "";
    public static readonly Skirmish Skirmish = new();
    public static float Effects = 0.8f, Voices = 0.9f, Music = 0.5f;
    /// <summary>How fast a controller moves the pointer, 1 being usual.</summary>
    public static float Pointer = 1;

    /// <summary>How much lies about on the floor, 1 being usual.</summary>
    public static float Litter => new[] { 0.35f, 0.7f, 1, 1 }[Quality];
    public static bool Shadows => true;
    /// <summary>Up to so many figures in view are drawn with every detail.</summary>
    public static int FullFigures => new[] { 0, 60, 160, 1200 }[Quality];

    public static void Load()
    {
        var f = new ConfigFile();
        if (f.Load(FILE) != Error.Ok) return;
        Quality = Math.Clamp((int)f.GetValue("video", "quality", Quality), 0, 3);
        Fullscreen = (bool)f.GetValue("video", "fullscreen", Fullscreen);
        VSync = (bool)f.GetValue("video", "vsync", VSync);
        TaleLevel = (string)f.GetValue("game", "tale", TaleLevel);
        PlayerName = (string)f.GetValue("online", "name", "");
        Server = (string)f.GetValue("online", "server", "");
        foreach (var n in Skirmish.Names) if (typeof(Skirmish).GetField(n) is { } at) at.SetValue(Skirmish, (string)f.GetValue("battle", n, (string)at.GetValue(Skirmish)));
        Skirmish.Heroes = (bool)f.GetValue("battle", "Heroes", false);
        Effects = (float)f.GetValue("sound", "effects", Effects);
        Voices = (float)f.GetValue("sound", "voices", Voices);
        Music = (float)f.GetValue("sound", "music", Music);
        Pointer = Math.Clamp((float)f.GetValue("controller", "pointer", Pointer), 0.4f, 2);
    }

    public static void Save()
    {
        if (Main.Args.Count > 0) return; // a check, whose choices are not the player's
        var f = new ConfigFile();
        f.SetValue("video", "quality", Quality);
        f.SetValue("video", "fullscreen", Fullscreen);
        f.SetValue("video", "vsync", VSync);
        f.SetValue("game", "tale", TaleLevel);
        f.SetValue("online", "name", PlayerName);
        f.SetValue("online", "server", Server);
        foreach (var n in Skirmish.Names) f.SetValue("battle", n, (string)typeof(Skirmish).GetField(n).GetValue(Skirmish));
        f.SetValue("battle", "Heroes", Skirmish.Heroes);
        f.SetValue("sound", "effects", Effects);
        f.SetValue("sound", "voices", Voices);
        f.SetValue("sound", "music", Music);
        f.SetValue("controller", "pointer", Pointer);
        f.Save(FILE);
    }

    /// <summary>Everything about the picture that hangs on the quality chosen.</summary>
    public static void Apply(Viewport view, DirectionalLight3D sun, Godot.Environment env)
    {
        view.Msaa3D = Quality switch { 0 => Viewport.Msaa.Disabled, 1 => Viewport.Msaa.Msaa2X, _ => Viewport.Msaa.Msaa4X };
        view.ScreenSpaceAA = Quality == 0 ? Viewport.ScreenSpaceAAEnum.Fxaa : Viewport.ScreenSpaceAAEnum.Disabled;
        view.Scaling3DMode = Quality == 0 && Main.Renderer == "Forward+" ? Viewport.Scaling3DModeEnum.Fsr : Viewport.Scaling3DModeEnum.Bilinear;
        view.Scaling3DScale = Quality == 0 ? 0.8f : 1;
        view.PositionalShadowAtlasSize = 0;
        RenderingServer.DirectionalShadowAtlasSetSize(new[] { 2048, 4096, 4096, 8192 }[Quality], Quality < 2);
        RenderingServer.DirectionalSoftShadowFilterSetQuality(Quality switch { 0 => RenderingServer.ShadowQuality.SoftVeryLow, 1 => RenderingServer.ShadowQuality.SoftLow, 2 => RenderingServer.ShadowQuality.SoftMedium, _ => RenderingServer.ShadowQuality.SoftHigh });
        if (sun != null)
        {
            sun.DirectionalShadowMode = Quality == 0 ? DirectionalLight3D.ShadowMode.Orthogonal : DirectionalLight3D.ShadowMode.Parallel2Splits;
            sun.LightAngularDistance = Quality >= 2 ? 0.6f : 0;
        }
        if (Main.Args.ContainsKey("lean") && sun != null) sun.ShadowEnabled = false; // for quick checks without a graphics card
        if (env != null)
        {
            env.SsaoEnabled = Quality >= 1;
            env.SsilEnabled = Quality >= 3;
            env.GlowEnabled = Quality >= 1;
        }
    }

    public static void ApplyWindow()
    {
        DisplayServer.WindowSetMode(Fullscreen ? DisplayServer.WindowMode.Fullscreen : DisplayServer.WindowMode.Windowed);
        DisplayServer.WindowSetVsyncMode(VSync ? DisplayServer.VSyncMode.Enabled : DisplayServer.VSyncMode.Disabled);
    }
}
