// One battle on the screen: runs the rules sixty times a second and shows what they come to.
// The rules know nothing of this; whatever the player wants goes through Game.Issue.
using System;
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
    public Marks Marks;
    public CameraRig Rig;
    public Controls Controls;
    public Hud Hud;
    public Sounds Sounds;
    public bool ShowBars = true, Frozen;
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
    public bool Sees(Unit u) => Demo || Game.IsAlly(u.Owner, Me) || Game.Fog.IsVisible(u.Tx, u.Ty) || Game.IsExposed(u.Owner);
    public bool Knows(Building b) => Demo || Game.IsAlly(b.Owner, Me) || (b.SeenBy & (1 << Me)) != 0;
    public bool SeesAt(double px, double py) => SeesPlace((float)(px / Util.TILE), (float)(py / Util.TILE));
    public bool SeesPlace(float x, float y) => Demo || Game.Fog.IsVisible((int)x, (int)y);

    public override void _Ready()
    {
        int w = Game.Map.W, h = Game.Map.H;
        Look.Load();
        MakeLight();
        AddChild(Land = new Land(Game.Map));
        AddChild(Rig = new CameraRig(w, h));
        AddChild(Houses = new Houses(this));
        AddChild(Puffs = new Puffs(this, w, h));
        AddChild(Crowd = skeletons ? new SkeletonCrowd(this) : new Crowd(this));
        AddChild(Controls = new Controls(this));
        AddChild(Marks = new Marks(this, w, h));
        if (!Demo) MakeFog(w, h);
        if (Game.Starts != null) Rig.CentreOn(Game.Starts[Me].X + 2, Game.Starts[Me].Y + 3);
        Crowd.Step();
        Settings.Apply(GetViewport(), Sun, Env);
        Houses.Update(0, 0);
    }

    void MakeLight()
    {
        // Late afternoon, from the upper left and behind, as in the current game.
        Sun = new DirectionalLight3D
        {
            LightColor = new Color(1.0f, 0.89f, 0.72f),
            LightEnergy = 1.85f,
            ShadowEnabled = true,
            DirectionalShadowMaxDistance = 75,
            ShadowBias = 0.03f,
            ShadowNormalBias = 1.0f,
            ShadowBlur = 1.0f,
            DirectionalShadowSplit1 = 0.42f,
            DirectionalShadowBlendSplits = true,
            DirectionalShadowFadeStart = 0.95f,
        };
        if (Main.Renderer == "Compatibility") Sun.LightEnergy = 1.1f;
        AddChild(Sun);
        Sun.LookAtFromPosition(new Vector3(-20, 31, -13), Vector3.Zero, Vector3.Up);
        var sky = new Sky
        {
            SkyMaterial = new ProceduralSkyMaterial { SkyTopColor = new Color(0.32f, 0.47f, 0.72f), SkyHorizonColor = new Color(0.78f, 0.78f, 0.74f), GroundBottomColor = new Color(0.16f, 0.15f, 0.10f), GroundHorizonColor = new Color(0.62f, 0.58f, 0.46f), SunAngleMax = 20 },
            RadianceSize = Sky.RadianceSizeEnum.Size64,
        };
        Env = new Godot.Environment
        {
            BackgroundMode = Godot.Environment.BGMode.Color,
            BackgroundColor = Colors.Black,
            Sky = sky,
            AmbientLightSource = Godot.Environment.AmbientSource.Sky,
            AmbientLightEnergy = Main.Renderer == "Compatibility" ? 0.8f : 1.7f,
            AmbientLightSkyContribution = 1,
            ReflectedLightSource = Godot.Environment.ReflectionSource.Sky,
            TonemapMode = Godot.Environment.ToneMapper.Aces,
            TonemapExposure = 0.98f,
            TonemapWhite = 6,
            SsaoRadius = 0.7f,
            SsaoIntensity = 2.6f,
            SsaoPower = 1.4f,
            SsaoLightAffect = 0.12f,
            SsilRadius = 2.5f,
            SsilIntensity = 0.8f,
            GlowIntensity = 0.55f,
            GlowStrength = 0.95f,
            GlowBloom = 0.02f,
            GlowHdrThreshold = 1.25f,
            GlowBlendMode = Godot.Environment.GlowBlendModeEnum.Additive,
            AdjustmentEnabled = true,
            AdjustmentSaturation = 1.02f,
            AdjustmentContrast = 1.0f,
        };
        if (Main.Renderer == "Compatibility") (Env.AmbientLightSource, Env.AmbientLightColor, Env.AmbientLightSkyContribution) = (Godot.Environment.AmbientSource.Color, new Color(0.66f, 0.72f, 0.82f), 0);
        if (Main.Args.TryGetValue("tone", out var tone))
        {
            // tone=mapper,exposure,saturation,contrast,ambient,sun: for trying out the light
            var v = tone.Split(',').Select(x => float.Parse(x, System.Globalization.CultureInfo.InvariantCulture)).ToArray();
            Env.TonemapMode = (Godot.Environment.ToneMapper)(int)v[0];
            (Env.TonemapExposure, Env.AdjustmentSaturation, Env.AdjustmentContrast, Env.AmbientLightEnergy, Sun.LightEnergy) = (v[1], v[2], v[3], v[4], v[5]);
        }
        AddChild(new WorldEnvironment { Environment = Env });
    }

    void MakeFog(int w, int h)
    {
        seenBytes = new byte[w * h * 2];
        seenNow = new float[w * h * 2];
        seenGoal = new float[w * h * 2];
        seenImage = Image.CreateFromData(w, h, false, Image.Format.Rg8, seenBytes);
        seenTex = ImageTexture.CreateFromImage(seenImage);
        var m = Look.Make("fog");
        m.RenderPriority = 100;
        m.SetShaderParameter("seen", seenTex);
        AddChild(new MeshInstance3D { Mesh = new QuadMesh { Size = Vector2.One }, MaterialOverride = m, ExtraCullMargin = 16384, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off });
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
        Land.Settle();
        Crowd.Step();
        Crowd.Step();
    }

    public override void _Process(double delta)
    {
        float dt = (float)Math.Min(delta, 0.1);
        FrameRulesMs = 0;
        Steps = 0;
        if (!Frozen)
        {
            owed += dt * Speed;
            // After a hitch, rather fall behind than choke on what is owed.
            for (; owed >= Util.STEP && Steps < 8 * Math.Max(1, Speed); owed -= Util.STEP)
            {
                long before = Stopwatch.GetTimestamp();
                Game.Update();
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
        Controls.Update(dt);
        Land.Update(move, Puffs);
        Houses.Update(move, Clock);
        Crowd.Draw((float)(owed / Util.STEP), move, Clock);
        Puffs.Draw(move, (float)owed, Clock);
        Marks.Draw(move, Clock);
        UpdateFog(dt);
        heat = Math.Clamp(heat - dt * 1.2, 0, 30);
        if (Sounds != null && !Demo && Game.Winner == null)
        {
            if (heat > 8) Sounds.Music("battle");
            else if (heat <= 0) Sounds.Music(Game.Players[Me].Faction);
        }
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
                        if (e.Owner == Me && !Demo) Sounds?.Say($"{e.Faction}_{e.Unit}", "ready");
                        break;
                    }
                    if (Sounds == null) break;
                    if (e.X < 0)
                    {
                        if (e.Owner == Me && !Demo) Sounds.Play(e.Name);
                        break;
                    }
                    if (!Demo && e.Name is "hit" or "hitBuilding" && MineNear(x, y)) heat += 1;
                    if (SeesPlace(x, y) && Rig.View.Holds(x, 0.5f, y, 2.5f)) Sounds.Play(e.Name, Demo ? 0.35f : Mathf.Clamp(1.2f - Rig.Distance / 70, 0.3f, 1));
                    break;
                case EventType.Message when e.Owner == Me && !Demo:
                    Hud?.Say(e.Text);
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
                    if (SeesPlace(x, y)) Houses.Heap(new Vector3(x, Land.Height(x, y), y), e.Size, Game.Players[e.Owner].Faction == "orc");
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
