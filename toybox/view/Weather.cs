// The seasons: light, and what is in the air. What the floor, the woods and the water
// look like is up to their shaders, which ask the global value `season`.
using System;
using Godot;

namespace Kop;

public sealed partial class Battle
{
    GpuParticles3D weather;

    static int SeasonOf(string name) => name switch { "winter" => 1, "wastes" => 2, _ => 0 };

    void Season(int season)
    {
        RenderingServer.GlobalShaderParameterSet("season", (float)season);
        bool old = Main.Renderer == "Compatibility", room = Land.Bedroom;
        if (season == 1)
        {
            // Snow light: a pale sun, blue shadows.
            Sun.LightColor = new Color(1, 0.90f, 0.78f);
            Sun.LightEnergy = old ? 0.85f : room ? 1.25f : 1.5f;
            if (old) Env.AmbientLightColor = new Color(0.62f, 0.74f, 0.98f);
            panes?.SetShaderParameter("shade", new Vector3(0.72f, 0.80f, 0.96f));
            panes?.SetShaderParameter("sunny", new Vector3(1.06f, 1.05f, 1.02f));
        }
        else if (season == 2)
        {
            // In the wastes the sun is about to set; in the bedroom it is time for bed, and a lamp is on.
            Sun.LightColor = room ? new Color(1, 0.72f, 0.42f) : new Color(1, 0.66f, 0.42f);
            Sun.LightEnergy = old ? 1.2f : room ? 1.9f : 2.5f;
            if (old) Env.AmbientLightColor = new Color(0.86f, 0.74f, 0.64f);
            if (room) Env.BackgroundColor = new Color(0.16f, 0.10f, 0.08f);
            panes?.SetShaderParameter("shade", new Vector3(0.74f, 0.68f, 0.80f));
            panes?.SetShaderParameter("sunny", new Vector3(1.10f, 1.02f, 0.92f));
        }
        // Dust that glitters in the sun; paper snow; and in the evening a few sparks of light.
        var paint = new StandardMaterial3D
        {
            ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded,
            Transparency = BaseMaterial3D.TransparencyEnum.Alpha,
            BillboardMode = season == 1 ? BaseMaterial3D.BillboardModeEnum.Disabled : BaseMaterial3D.BillboardModeEnum.Enabled,
            CullMode = BaseMaterial3D.CullModeEnum.Disabled,
            AlbedoColor = season == 1 ? new Color(1, 1, 1, 0.92f) : season == 2 ? new Color(1, 0.75f, 0.35f, 0.5f) : new Color(1, 0.96f, 0.82f, 0.38f),
            DisableReceiveShadows = true,
        };
        if (season == 1)
        {
            paint.AlbedoTexture = GD.Load<Texture2D>("res://assets/textures/toys.webp");
            paint.Uv1Scale = Vector3.One / 8;
            paint.Uv1Offset = new Vector3(0, 6 / 8f, 0);
        }
        else paint.AlbedoTexture = new GradientTexture2D { Fill = GradientTexture2D.FillEnum.Radial, FillFrom = new Vector2(0.5f, 0.5f), FillTo = new Vector2(0.5f, 0), Width = 32, Height = 32, Gradient = new Gradient { Offsets = [0.2f, 1], Colors = [Colors.White, new Color(1, 1, 1, 0)] } };
        bool snow = season == 1;
        weather = new GpuParticles3D
        {
            Amount = snow ? 420 : 170, Lifetime = snow ? 10 : 9, Preprocess = 10, FixedFps = 0,
            VisibilityAabb = new Aabb(new Vector3(-30, -16, -30), new Vector3(60, 32, 60)),
            CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
            DrawPass1 = new QuadMesh { Size = Vector2.One * (snow ? 0.22f : 0.045f), Material = paint },
            ProcessMaterial = new ParticleProcessMaterial
            {
                EmissionShape = ParticleProcessMaterial.EmissionShapeEnum.Box,
                EmissionBoxExtents = new Vector3(24, snow ? 4 : 3, 20),
                EmissionShapeOffset = new Vector3(0, snow ? 9 : 3.5f, 0),
                Direction = snow ? new Vector3(0.35f, -1, 0.15f) : new Vector3(0.5f, 0.1f, 0.2f),
                Spread = snow ? 14 : 60, InitialVelocityMin = snow ? 0.8f : 0.08f, InitialVelocityMax = snow ? 1.4f : 0.25f,
                AngularVelocityMin = snow ? -90 : 0, AngularVelocityMax = snow ? 90 : 0,
                ParticleFlagRotateY = snow,
                Gravity = Vector3.Zero, ScaleMin = 0.5f, ScaleMax = 1.2f,
                TurbulenceEnabled = true, TurbulenceNoiseStrength = 0.5f, TurbulenceNoiseScale = 5, TurbulenceInfluenceMin = 0.03f, TurbulenceInfluenceMax = 0.08f,
            },
        };
        AddChild(weather);
    }

    void Drift()
    {
        if (weather == null) return;
        weather.Position = Rig.Target;
        weather.SpeedScale = Frozen ? 0 : 1;
    }
}
