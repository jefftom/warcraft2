// The look of panels, buttons and signs, and the pictures on the buttons.
using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Godot;
using Kop.Rules;

namespace Kop;

public static class Ui
{
    public static readonly Color Gold = new("#e9bf5a"), Paper = new("#eadfc8"), Dim = new("#a8997d"), Bad = new("#ff8a70"), Dark = new("#17110c");
    public static Font Text, Bold, Title;
    public static Theme Theme;

    public static StyleBoxFlat Box(string fill, string rim, int width = 1, int round = 4, int pad = 8, float alpha = 1)
    {
        var s = new StyleBoxFlat { BgColor = new Color(new Color(fill), alpha), BorderColor = new Color(rim) };
        s.SetBorderWidthAll(width);
        s.SetCornerRadiusAll(round);
        s.SetContentMarginAll(pad);
        s.AntiAliasing = true;
        return s;
    }

    public static void Load()
    {
        if (Theme != null) return;
        Text = GD.Load<Font>("res://assets/fonts/alegreya-sans-500.woff2");
        Bold = GD.Load<Font>("res://assets/fonts/alegreya-sans-700.woff2");
        Title = GD.Load<Font>("res://assets/fonts/grenze-gotisch.woff2");
        var t = new Theme { DefaultFont = Text, DefaultFontSize = 18 };
        t.SetColor("font_color", "Label", Paper);
        t.SetStylebox("panel", "PanelContainer", Box("#231a12", "#6d5330", 2, 6, 10, 0.96f));
        t.SetStylebox("normal", "Button", Box("#33261a", "#7b5f38", 1, 5, 9));
        t.SetStylebox("hover", "Button", Box("#4a3723", "#e9bf5a", 1, 5, 9));
        t.SetStylebox("pressed", "Button", Box("#5b4327", "#ffd97a", 2, 5, 9));
        t.SetStylebox("disabled", "Button", Box("#211a13", "#3b2f20", 1, 5, 9));
        t.SetStylebox("focus", "Button", new StyleBoxEmpty());
        t.SetFont("font", "Button", Bold);
        t.SetColor("font_color", "Button", Paper);
        t.SetColor("font_hover_color", "Button", new Color("#fff3d2"));
        t.SetColor("font_pressed_color", "Button", new Color("#fff3d2"));
        t.SetColor("font_disabled_color", "Button", new Color("#6d614d"));
        Theme = t;
    }

    public static Label Label(string text, int size = 18, Color? color = null, Font font = null)
    {
        var l = new Label { Text = text, MouseFilter = Control.MouseFilterEnum.Ignore };
        l.AddThemeFontSizeOverride("font_size", size);
        l.AddThemeColorOverride("font_color", color ?? Paper);
        if (font != null) l.AddThemeFontOverride("font", font);
        return l;
    }

    public static Button Button(string text, Action press, int size = 20, float wide = 0)
    {
        var b = new Button { Text = text, FocusMode = Control.FocusModeEnum.None, CustomMinimumSize = new Vector2(wide, 0) };
        b.AddThemeFontSizeOverride("font_size", size);
        b.Pressed += press;
        return b;
    }

    // ---- small portraits of the real models -------------------------------------------------------

    static readonly Dictionary<string, Texture2D> pictures = [];
    public static Texture2D Picture(string faction, string type) => pictures.GetValueOrDefault($"{(type == "goldmine" ? "human" : faction)}_{type}");

    /// <summary>Takes a picture of every unit and building for the buttons.</summary>
    public static async Task TakePictures(Node host)
    {
        if (pictures.Count > 0 || DisplayServer.GetName() == "headless") return;
        const int S = 160;
        var jobs = new List<(string key, SubViewport view)>();
        foreach (int owner in new[] { 0, 1 })
        {
            string faction = owner == 0 ? "human" : "orc";
            foreach (var type in new[] { "peasant", "footman", "archer", "townhall", "farm", "barracks", "lumbermill", "blacksmith", "tower", "goldmine" })
            {
                if (type == "goldmine" && owner == 1) continue;
                var view = new SubViewport { Size = new Vector2I(S, S), OwnWorld3D = true, TransparentBg = false, RenderTargetUpdateMode = SubViewport.UpdateMode.Once, Msaa3D = Viewport.Msaa.Msaa4X };
                bool unit = type is "peasant" or "footman" or "archer";
                Node3D model;
                Vector3 look, from;
                if (unit)
                {
                    var m = FigureModel.Of(faction, type);
                    var swarm = new Swarm(m.Full, 1, new Aabb(-Vector3.One * 3, Vector3.One * 6));
                    swarm.Begin();
                    swarm.Add(new Transform3D(new Basis(Vector3.Up, 0.35f), Vector3.Zero), Look.TeamPaint(owner), m.Row("Idle", 0), 0, 0, 1);
                    swarm.End();
                    model = swarm.Node;
                    look = new Vector3(0, 0.66f, 0);
                    from = new Vector3(0.15f, 0.86f, 1.9f);
                }
                else
                {
                    model = Houses.Build(faction, type, type == "goldmine" ? -1 : owner).root;
                    int size = RuleData.Current.Factions[faction].Buildings[type].Size;
                    float k = size * (type == "tower" ? 1.75f : 1.08f);
                    look = new Vector3(0, k * (type == "tower" ? 0.42f : 0.24f), 0);
                    from = look + new Vector3(0.35f, 0.85f, 1).Normalized() * k * 2.6f;
                }
                view.AddChild(model);
                var cam = new Camera3D { Fov = 26 };
                view.AddChild(cam);
                cam.LookAtFromPosition(from, look, Vector3.Up);
                var sun = new DirectionalLight3D { LightEnergy = 2.2f, LightColor = new Color(1, 0.92f, 0.8f), ShadowEnabled = false };
                view.AddChild(sun);
                sun.LookAtFromPosition(new Vector3(-2, 3, 2.4f), Vector3.Zero, Vector3.Up);
                view.AddChild(new WorldEnvironment { Environment = new Godot.Environment { BackgroundMode = Godot.Environment.BGMode.Color, BackgroundColor = new Color("#4a4334"), AmbientLightSource = Godot.Environment.AmbientSource.Color, AmbientLightColor = new Color("#a8b4c8"), AmbientLightEnergy = 0.75f, TonemapMode = Godot.Environment.ToneMapper.Aces } });
                host.AddChild(view);
                jobs.Add(($"{faction}_{type}", view));
            }
        }
        for (int i = 0; i < 2; i++) await host.ToSignal(RenderingServer.Singleton, RenderingServer.SignalName.FramePostDraw);
        foreach (var (key, view) in jobs)
        {
            var image = view.GetTexture().GetImage();
            image.GenerateMipmaps();
            pictures[key] = ImageTexture.CreateFromImage(image);
            view.QueueFree();
        }
    }
}

/// <summary>A drawn sign for an order that has no model to show.</summary>
public sealed partial class Glyph : Control
{
    public string Sign;
    public Color Team = Colors.White;

    public override void _Draw()
    {
        float s = Math.Min(Size.X, Size.Y) / 48;
        DrawSetTransform((Size - Vector2.One * 48 * s) / 2, 0, Vector2.One * s);
        Color steel = new("#d9dde2"), wood = new("#8a5f37"), gold = new("#e8c33a"), dark = new("#5a3d22");
        void Line(float x0, float y0, float x1, float y1, Color c, float w) => DrawLine(new(x0, y0), new(x1, y1), c, w, true);
        void Poly(Color c, params float[] p)
        {
            var v = new Vector2[p.Length / 2];
            for (int i = 0; i < v.Length; i++) v[i] = new(p[i * 2], p[i * 2 + 1]);
            DrawColoredPolygon(v, c);
        }
        void Sword(float x0, float y0, float x1, float y1)
        {
            var d = (new Vector2(x1, y1) - new Vector2(x0, y0)).Normalized();
            var g = new Vector2(x0, y0) + d * 9;
            var n = new Vector2(-d.Y, d.X);
            DrawLine(g, new(x1, y1), steel, 5, true);
            DrawLine(g - n * 7, g + n * 7, gold, 4, true);
            Line(x0, y0, g.X, g.Y, dark, 5);
        }
        void Shield(float x, float y, float k, Color c)
        {
            Poly(steel, x - 12 * k, y - 13 * k, x + 12 * k, y - 13 * k, x + 12 * k, y, x + 8 * k, y + 9 * k, x, y + 15 * k, x - 8 * k, y + 9 * k, x - 12 * k, y);
            Poly(c, x - 9 * k, y - 10 * k, x + 9 * k, y - 10 * k, x + 9 * k, y - 1, x + 6 * k, y + 7 * k, x, y + 11 * k, x - 6 * k, y + 7 * k, x - 9 * k, y - 1);
        }
        void Hammer(float a)
        {
            var o = new Vector2(24, 25);
            DrawSetTransform((Size - Vector2.One * 48 * s) / 2 + o * s, a, Vector2.One * s);
            DrawLine(new(0, 17), new(0, -10), wood, 5, true);
            DrawRect(new Rect2(-12, -18, 24, 11), steel);
            DrawSetTransform((Size - Vector2.One * 48 * s) / 2, 0, Vector2.One * s);
        }
        void Plus() { DrawRect(new Rect2(35, 5, 4, 12), new Color("#5aff6a")); DrawRect(new Rect2(31, 9, 12, 4), new Color("#5aff6a")); }
        switch (Sign)
        {
            case "move": Poly(new Color("#6fe07c"), 8, 20, 26, 20, 26, 10, 42, 24, 26, 38, 26, 28, 8, 28); break;
            case "stop": Poly(new Color("#c8402c"), 16, 6, 32, 6, 42, 16, 42, 32, 32, 42, 16, 42, 6, 32, 6, 16); DrawRect(new Rect2(16, 16, 16, 16), new Color("#fff0dc")); break;
            case "hold": Shield(24, 23, 1.15f, Team); Line(12, 40, 36, 40, gold, 4); break;
            case "attack": Sword(10, 38, 38, 10); Sword(38, 38, 10, 10); break;
            case "patrol": Poly(new Color("#8fd0ff"), 6, 17, 28, 17, 28, 10, 40, 20, 28, 24, 6, 23); Poly(new Color("#8fd0ff"), 42, 31, 20, 31, 20, 38, 8, 28, 20, 25, 42, 25); break;
            case "harvest": Line(14, 40, 32, 12, wood, 5); Poly(steel, 22, 8, 36, 6, 43, 16, 36, 24, 30, 17); DrawCircle(new(12, 14), 6, gold); break;
            case "return": DrawCircle(new(17, 30), 9, gold); Line(26, 40, 44, 34, wood, 7); Line(24, 33, 42, 27, wood, 7); break;
            case "build": Hammer(0.75f); break;
            case "repair": Hammer(-0.75f); Plus(); break;
            case "cancel": Line(13, 13, 35, 35, new Color("#ff6a50"), 6); Line(35, 13, 13, 35, new Color("#ff6a50"), 6); break;
            case "rally": Line(15, 42, 15, 7, wood, 4); Poly(Team, 17, 8, 40, 15, 17, 24); break;
            case "weapons": Sword(10, 38, 34, 14); Plus(); break;
            case "armor": Shield(21, 25, 1, Team); Plus(); break;
        }
    }
}
