// One battle on the screen: runs the rules sixty times a second and shows what they come to.
// The rules know nothing of this; whatever the player wants goes through Game.Issue.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using Godot;
using Kop.Rules;

namespace Kop;

public sealed partial class Battle : Node3D
{
    public readonly Game Game;
    public readonly bool Demo; // the computer plays both sides, and everything is shown
    public Land Land;
    public CrowdBase Crowd;
    public Houses Houses;
    public Puffs Puffs;
    public Rubble Rubble;
    public Room Room;
    public Marks Marks;
    public CameraRig Rig;
    public Controls Controls;
    public Hud Hud;
    public Sounds Sounds;
    public bool ShowBars = true, Frozen;
    /// <summary>Somebody only looks on: at a replay, or at computers among themselves.</summary>
    public bool Watching;
    public Replay Replay;
    /// <summary>Others play along: their clock decides, and orders go to everybody.</summary>
    public Net.Match Net;
    /// <summary>Whether everything here is from this computer. In a match with others, or a record of one, the map is somebody else's.</summary>
    public bool Ours => Net == null && Replay == null;
    public bool Open => Demo || Watching;
    /// <summary>Whether this is a place for ships.</summary>
    public bool Coast;
    public DirectionalLight3D Sun;
    public Godot.Environment Env;
    public Action<int> Over;

    /// <summary>How long the rules took, in milliseconds: the last step, and all steps of the last frame.</summary>
    public double RulesMs, FrameRulesMs;
    public int Steps;
    public double Speed = 1;
    public float Clock;

    double owed;
    Image seenImage;
    ImageTexture seenTex;
    float[] seenNow, seenGoal;
    byte[] seenBytes;
    int fogVersion = -1;
    double heat;
    readonly bool skeletons;

    public Battle(Game game, bool demo, Sounds sounds, bool skeletons = false)
    {
        Game = game;
        Demo = demo;
        Sounds = sounds;
        this.skeletons = skeletons;
        Name = "Battle";
    }

    public int Me => Game.LocalPlayer;
    public bool Sees(Unit u) => Open || Game.IsAlly(u.Owner, Me) || (Game.Fog.IsVisible(u.Tx, u.Ty) && Game.MakesOut(Me, u)) || Game.IsExposed(u.Owner);
    public bool Knows(Building b) => Open || Game.IsAlly(b.Owner, Me) || (b.SeenBy & (1 << Me)) != 0;
    public bool SeesAt(double px, double py) => SeesPlace((float)(px / Util.TILE), (float)(py / Util.TILE));
    public bool SeesPlace(float x, float y) => Open || Game.Fog.IsVisible((int)x, (int)y);

    public override void _Ready()
    {
        int w = Game.Map.W, h = Game.Map.H;
        Look.Load();
        Coast = Game.Buildings.Exists(b => b.Type is "oilpatch" or "oilplatform" or "shipyard") || Game.Units.Exists(u => u.Def.Moves == Moves.Sea);
        Land.Bedroom = Main.Args.GetValueOrDefault("place") == "bedroom";
        MakeLight();
        Season(SeasonOf(Game.Map.Season));
        AddChild(Land = new Land(Game.Map));
        if (Main.Args.GetValueOrDefault("place") == "bedroom") AddChild(Room = Room.For(Game.Map));
        AddChild(Rig = new CameraRig(w, h));
        AddChild(Houses = new Houses(this));
        AddChild(Puffs = new Puffs(this, w, h));
        AddChild(Rubble = new Rubble(this));
        AddChild(Crowd = skeletons ? new SkeletonCrowd(this) : new Crowd(this));
        AddChild(Controls = new Controls(this));
        AddChild(Marks = new Marks(this, w, h));
        if (!Open) MakeFog(w, h);
        if (Game.Starts != null) Rig.CentreOn(Game.Starts[Me].X + 2, Game.Starts[Me].Y + 3);
        else if (Game.Buildings.Find(b => b.Owner == Me && b.Type == "townhall") is { } hall) Rig.CentreOn(hall.X + 2, hall.Y + 3);
        else if (Game.Units.Where(u => u.Owner == Me && !u.Dead).ToList() is { Count: > 0 } own) Rig.CentreOn((float)own.Average(u => u.Tx) + 0.5f, (float)own.Average(u => u.Ty) + 0.5f);
        Crowd.Step();
        Settings.Apply(GetViewport(), Sun, Env);
        Houses.Update(0, 0);
    }

    void MakeLight()
    {
        // Warm and rather low, from the upper left and behind; in the bedroom it comes through the window.
        bool room = Land.Bedroom, old = Main.Renderer == "Compatibility";
        Sun = new DirectionalLight3D
        {
            LightColor = room ? new Color(1.0f, 0.90f, 0.74f) : new Color(1.0f, 0.85f, 0.64f),
            LightEnergy = old ? 1.1f : room ? 1.75f : 2.1f,
            ShadowEnabled = true,
            DirectionalShadowMaxDistance = 75,
            ShadowBias = 0.03f,
            ShadowNormalBias = 1.0f,
            ShadowBlur = 1.3f,
            DirectionalShadowSplit1 = 0.42f,
            DirectionalShadowBlendSplits = true,
            DirectionalShadowFadeStart = 0.95f,
        };
        AddChild(Sun);
        Sun.LookAtFromPosition(room ? new Vector3(-20, 31, -13) : new Vector3(-22, 21, -14), Vector3.Zero, Vector3.Up);
        // What shiny things mirror, and the light that comes from all around.
        Material above = room ? Look.Make("room") : new ProceduralSkyMaterial { SkyTopColor = new Color(0.24f, 0.45f, 0.80f), SkyHorizonColor = new Color(0.92f, 0.80f, 0.66f), GroundBottomColor = new Color(0.20f, 0.24f, 0.12f), GroundHorizonColor = new Color(0.62f, 0.58f, 0.42f), SunAngleMax = 24 };
        Env = new Godot.Environment
        {
            BackgroundMode = Godot.Environment.BGMode.Color,
            BackgroundColor = room ? new Color(0.55f, 0.47f, 0.38f) : new Color(0.55f, 0.62f, 0.70f),
            Sky = new Sky { SkyMaterial = above, RadianceSize = Sky.RadianceSizeEnum.Size256 },
            AmbientLightSource = Godot.Environment.AmbientSource.Sky,
            AmbientLightEnergy = old ? 0.8f : room ? 0.5f : 0.85f,
            AmbientLightSkyContribution = 1,
            ReflectedLightSource = Godot.Environment.ReflectionSource.Sky,
            TonemapMode = Godot.Environment.ToneMapper.Filmic,
            TonemapExposure = 1.0f,
            TonemapWhite = 5,
            SsaoRadius = 0.8f,
            SsaoIntensity = 2.2f,
            SsaoPower = 1.4f,
            SsaoLightAffect = 0.12f,
            SsilRadius = 2.5f,
            SsilIntensity = 0.8f,
            GlowIntensity = 0.5f,
            GlowStrength = 0.95f,
            GlowBloom = 0.02f,
            GlowHdrThreshold = 1.3f,
            GlowBlendMode = Godot.Environment.GlowBlendModeEnum.Additive,
            AdjustmentEnabled = true,
            AdjustmentSaturation = 1.06f,
            AdjustmentContrast = 1.03f,
        };
        if (old) (Env.AmbientLightSource, Env.AmbientLightColor, Env.AmbientLightSkyContribution) = (Godot.Environment.AmbientSource.Color, new Color(0.66f, 0.72f, 0.82f), 0);
        if (Main.Args.TryGetValue("tone", out var tone))
        {
            // tone=mapper,exposure,saturation,contrast,ambient,sun: for trying out the light
            var v = tone.Split(',').Select(x => float.Parse(x, System.Globalization.CultureInfo.InvariantCulture)).ToArray();
            Env.TonemapMode = (Godot.Environment.ToneMapper)(int)v[0];
            (Env.TonemapExposure, Env.AdjustmentSaturation, Env.AdjustmentContrast, Env.AmbientLightEnergy, Sun.LightEnergy) = (v[1], v[2], v[3], v[4], v[5]);
        }
        AddChild(new WorldEnvironment { Environment = Env });
        if (room) AddChild(Overlay(panes = Look.Make("window"), 99));
    }

    ShaderMaterial panes;

    /// <summary>A sheet over the whole picture, drawn after everything else.</summary>
    static MeshInstance3D Overlay(ShaderMaterial m, int order)
    {
        m.RenderPriority = order;
        return new MeshInstance3D { Mesh = new QuadMesh { Size = Vector2.One }, MaterialOverride = m, ExtraCullMargin = 16384, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off };
    }

    void MakeFog(int w, int h)
    {
        seenBytes = new byte[w * h * 2];
        seenNow = new float[w * h * 2];
        seenGoal = new float[w * h * 2];
        seenImage = Image.CreateFromData(w, h, false, Image.Format.Rg8, seenBytes);
        seenTex = ImageTexture.CreateFromImage(seenImage);
        var m = Look.Make("fog");
        m.SetShaderParameter("seen", seenTex);
        AddChild(Overlay(m, 100));
    }

    void UpdateFog(float dt)
    {
        if (seenTex == null) return;
        var f = Game.Fog;
        if (f.Version != fogVersion)
        {
            fogVersion = f.Version;
            for (int i = 0; i < f.Visible.Length; i++)
            {
                seenGoal[i * 2] = f.Visible[i];
                seenGoal[i * 2 + 1] = f.Explored[i];
            }
        }
        bool any = false;
        float k = Clock < 0.1f ? 1 : Math.Min(1, dt * 5);
        for (int i = 0; i < seenNow.Length; i++)
        {
            float d = seenGoal[i] - seenNow[i];
            if (d == 0) continue;
            seenNow[i] = Math.Abs(d) < 0.004f ? seenGoal[i] : seenNow[i] + d * k;
            seenBytes[i] = (byte)(seenNow[i] * 255);
            any = true;
        }
        if (!any) return;
        seenImage.SetData(Game.Map.W, Game.Map.H, false, Image.Format.Rg8, seenBytes);
        seenTex.Update(seenImage);
    }

    /// <summary>Runs the rules for so many steps without showing them, for tests and pictures.</summary>
    public void Skip(int steps)
    {
        for (int i = 0; i < steps && Game.Winner == null; i++)
        {
            Game.Update();
            Game.Events.Clear();
        }
        Skipped();
    }

    /// <summary>The rules have run on by themselves: catches up with them.</summary>
    public void Skipped()
    {
        Land.Settle();
        Crowd.Step();
        Crowd.Step();
    }

    public override void _Process(double delta)
    {
        float dt = (float)Math.Min(delta, 0.1);
        FrameRulesMs = 0;
        Steps = 0;
        if (Net != null) Together(Math.Min(delta, 0.5), dt);
        else if (!Frozen)
        {
            owed += dt * Speed;
            // After a hitch, rather fall behind than choke on what is owed.
            for (; owed >= Util.STEP && Steps < 8 * Math.Max(1, Speed); owed -= Util.STEP)
            {
                long before = Stopwatch.GetTimestamp();
                if (Replay == null) Game.Update();
                else if (!Replay.Step())
                {
                    owed = 0;
                    break;
                }
                RulesMs = Stopwatch.GetElapsedTime(before).TotalMilliseconds;
                FrameRulesMs += RulesMs;
                Steps++;
                Crowd.Step();
                Hear();
            }
            if (owed > 0.2) owed = 0;
            Clock += dt;
        }
        float move = Frozen ? 0 : dt;
        RenderingServer.GlobalShaderParameterSet("wind_time", Clock);
        Rig.Update(dt);
        Drift();
        Controls.Update(dt);
        Land.Update(move, Puffs, Rubble);
        Houses.Update(move, Clock);
        Crowd.Draw((float)(owed / Util.STEP), move, Clock);
        Puffs.Draw(move, (float)owed, Clock);
        Rubble.Draw(move);
        Room?.Draw(dt);
        Marks.Draw(move, Clock);
        UpdateFog(dt);
        heat = Math.Clamp(heat - dt * 1.2, 0, 30);
        if (Sounds != null && !Demo && Game.Winner == null)
        {
            if (heat > 8) Sounds.Music("battle");
            else if (heat <= 0) Sounds.Music(Coast ? "sea" : Game.Players[Me].Faction);
        }
    }

    /// <summary>A frame of a match with others. Everybody's clock runs by itself; one that lags behind catches up.</summary>
    void Together(double time, float dt)
    {
        const int MOST = 24;
        owed += time * Net.Speed * (Net.Behind > 4 ? 2 : 1);
        for (; owed >= Util.STEP && Steps < MOST; owed -= Util.STEP)
        {
            long before = Stopwatch.GetTimestamp();
            // Another game now, copied from the host: that needs a new picture, which Main makes.
            if (Net.Game != Game || !Net.Step() || Net.Game != Game)
            {
                owed = 0;
                break;
            }
            RulesMs = Stopwatch.GetElapsedTime(before).TotalMilliseconds;
            FrameRulesMs += RulesMs;
            Steps++;
            Crowd.Step();
            Hear();
        }
        if (owed > 0.2) owed = 0;
        Clock += dt;
    }

    /// <summary>Passes on what the rules had to tell since the last step.</summary>
    void Hear()
    {
        string side = Game.Players[Me].Faction;
        for (int i = 0; i < Game.Events.Count; i++)
        {
            var e = Game.Events[i];
            float x = (float)(e.X / Util.TILE), y = (float)(e.Y / Util.TILE);
            switch (e.Type)
            {
                case EventType.Sound:
                    if (e.Name == "ready")
                    {
                        if (e.Owner == Me && !Demo) Sounds?.Trained(e.Faction, e.Unit);
                        break;
                    }
                    if (Sounds == null) break;
                    if (e.Name == "flood") Sounds.Say($"{side}_herald", "flood", 2);
                    if (e.X < 0)
                    {
                        if (e.Owner == Me && !Demo) Sounds.Play(e.Name);
                        break;
                    }
                    if (!Demo && e.Name is "hit" or "hitBuilding" && MineNear(x, y)) heat += 1;
                    if (SeesPlace(x, y) && Rig.View.Holds(x, 0.5f, y, 2.5f)) Sounds.Play(e.Name, Demo ? 0.35f : Mathf.Clamp(1.2f - Rig.Distance / 70, 0.3f, 1));
                    break;
                case EventType.Talk when e.Owner == Me && !Demo:
                    Hud?.Talk(e);
                    break;
                case EventType.Look when e.Owner == Me && !Demo:
                    Hud?.LookAt(x, y);
                    break;
                case EventType.Point when Game.IsAlly(e.Owner, Me) && !Demo:
                    Sounds?.Play("guard");
                    Marks.Note(new Vector3(x, 0, y), new Color(1, 0.85f, 0.3f), 3);
                    if (e.Owner != Me) Hud?.Say($"{ToyNames.Words(Game.Players[e.Owner].Name)} found something and is pointing at it. Press N to look.");
                    Hud?.Alarm(x, y);
                    break;
                case EventType.Adrift when !Demo:
                    Hud?.Say(e.Owner == Me && !Watching ? "There is nothing left of yours on dry land. The ships can bob about for five more minutes." : $"{ToyNames.Words(Game.Players[e.Owner].Name)} has nothing left but a few boats.");
                    break;
                case EventType.Defeated when !Demo:
                    if (e.Owner == Me && !Watching) Over?.Invoke(-1);
                    else Hud?.Say($"{ToyNames.Words(Game.Players[e.Owner].Name)} is out of the game, and gone for a snack.");
                    break;
                case EventType.Message when e.Owner == Me && !Demo:
                    if (ToyNames.Told(e.Text, Ours) is { Length: > 0 } told) Hud?.Say(told);
                    if (e.Name == "built") Sounds?.Say($"{side}_peasant", "done");
                    else if (!string.IsNullOrEmpty(e.Name)) Sounds?.Say($"{side}_herald", e.Name, 2);
                    break;
                case EventType.Alert when e.Owner == Me && !Demo:
                    Sounds?.Play("alert", 0.6f);
                    Hud?.Alarm(x, y);
                    break;
                case EventType.Hit:
                    if (SeesPlace(x, y)) Puffs.Hit(new Vector3(x, Land.Height(x, y) + (e.Size > 1 ? 0.9f : 0.62f), y), e.Size > 1);
                    break;
                case EventType.Corpse:
                    Crowd.Bury(e);
                    break;
                case EventType.Dust:
                    if (SeesPlace(x, y)) Puffs.Finished(new Vector3(x, Land.Height(x, y), y), e.Size);
                    break;
                case EventType.Explosion:
                    if (SeesPlace(x, y)) Puffs.Collapse(new Vector3(x, Land.Height(x, y), y), e.Size);
                    break;
                case EventType.Rubble when e.Owner >= 0:
                    if (SeesPlace(x, y)) Houses.Heap(new Vector3(x, Land.Height(x, y), y), e.Size, Game.Players[e.Owner].Faction);
                    break;
                case EventType.Effect:
                    if (SeesPlace(x, y)) Puffs.Effect(e, new Vector3(x, Math.Max(Land.Height(x, y), Land.WATER), y));
                    break;
                case EventType.Shot:
                    if (Game.Get(e.Id) is Unit gunner) Crowd.Fired(gunner);
                    break;
                case EventType.GameOver:
                    Over?.Invoke(e.Owner);
                    break;
            }
        }
        Game.Events.Clear();
    }

    bool MineNear(float x, float y)
    {
        foreach (var u in Game.Units) if (u.Owner == Me && Math.Abs(u.Tx - x) < 10 && Math.Abs(u.Ty - y) < 10) return true;
        foreach (var b in Game.Buildings) if (b.Owner == Me && Math.Abs(b.X - x) < 10 && Math.Abs(b.Y - y) < 10) return true;
        return false;
    }
}
