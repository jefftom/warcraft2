// The seasons: light, haze, and what falls from the sky. What the ground, the woods and the water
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
        if (season == 0) return;
        bool old = Main.Renderer == "Compatibility", snow = season == 1;
        var sky = (ProceduralSkyMaterial)Env.Sky.SkyMaterial;
        if (snow)
        {
            // A low, pale sun, and blue shadows.
            Sun.LightColor = new Color(1, 0.90f, 0.80f);
            Sun.LightEnergy = old ? 0.85f : 1.45f;
            Sun.LookAtFromPosition(new Vector3(-25, 27, -15), Vector3.Zero, Vector3.Up);
            (sky.SkyTopColor, sky.SkyHorizonColor, sky.GroundHorizonColor, sky.GroundBottomColor) = (new Color(0.36f, 0.52f, 0.86f), new Color(0.72f, 0.80f, 0.94f), new Color(0.60f, 0.66f, 0.76f), new Color(0.40f, 0.44f, 0.52f));
            Env.AmbientLightEnergy = old ? 0.7f : 1.15f;
            if (old) Env.AmbientLightColor = new Color(0.62f, 0.74f, 0.98f);
        }
        else
        {
            Sun.LightColor = new Color(1, 0.82f, 0.60f);
            Sun.LightEnergy = old ? 1.2f : 2.05f;
            Sun.LookAtFromPosition(new Vector3(-23, 30, -14), Vector3.Zero, Vector3.Up);
            (sky.SkyTopColor, sky.SkyHorizonColor, sky.GroundHorizonColor, sky.GroundBottomColor) = (new Color(0.62f, 0.50f, 0.42f), new Color(0.88f, 0.70f, 0.52f), new Color(0.62f, 0.44f, 0.32f), new Color(0.26f, 0.16f, 0.11f));
            if (old) Env.AmbientLightColor = new Color(0.86f, 0.74f, 0.64f);
        }
        var paint = new StandardMaterial3D
        {
            ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded,
            Transparency = BaseMaterial3D.TransparencyEnum.Alpha,
            BillboardMode = BaseMaterial3D.BillboardModeEnum.Enabled,
            AlbedoColor = snow ? new Color(1, 1, 1, 0.8f) : new Color(1, 0.45f, 0.12f, 0.75f),
            AlbedoTexture = new GradientTexture2D { Fill = GradientTexture2D.FillEnum.Radial, FillFrom = new Vector2(0.5f, 0.5f), FillTo = new Vector2(0.5f, 0), Width = 32, Height = 32, Gradient = new Gradient { Offsets = [0.3f, 1], Colors = [Colors.White, new Color(1, 1, 1, 0)] } },
            DisableReceiveShadows = true,
        };
        if (!snow) (paint.EmissionEnabled, paint.Emission, paint.EmissionEnergyMultiplier) = (true, new Color(1, 0.4f, 0.1f), 2);
        float size = snow ? 0.075f : 0.05f;
        weather = new GpuParticles3D
        {
            Amount = snow ? 1500 : 260, Lifetime = snow ? 9 : 7, Preprocess = 9, FixedFps = 0,
            VisibilityAabb = new Aabb(new Vector3(-30, -16, -30), new Vector3(60, 32, 60)),
            CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
            DrawPass1 = new QuadMesh { Size = Vector2.One * size, Material = paint },
            ProcessMaterial = new ParticleProcessMaterial
            {
                EmissionShape = ParticleProcessMaterial.EmissionShapeEnum.Box,
                EmissionBoxExtents = new Vector3(24, snow ? 4 : 1, 20),
                EmissionShapeOffset = new Vector3(0, snow ? 9 : 0.5f, 0),
                Direction = snow ? new Vector3(0.35f, -1, 0.15f) : new Vector3(0.5f, 0.8f, 0.2f),
                Spread = 14, InitialVelocityMin = snow ? 1.0f : 0.5f, InitialVelocityMax = snow ? 1.7f : 1.2f,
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
