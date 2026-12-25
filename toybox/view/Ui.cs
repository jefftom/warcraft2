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
        t.SetStylebox("normal", "LineEdit", Box("#17110c", "#7b5f38", 1, 5, 9));
        t.SetStylebox("focus", "LineEdit", Box("#17110c", "#e9bf5a", 1, 5, 9));
        t.SetStylebox("read_only", "LineEdit", Box("#17110c", "#3b2f20", 1, 5, 9));
        t.SetColor("font_color", "LineEdit", Paper);
        t.SetColor("font_placeholder_color", "LineEdit", new Color("#7d705a"));
        t.SetColor("caret_color", "LineEdit", Gold);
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

    /// <summary>The button that leads out of a page. A controller's B presses it from anywhere.</summary>
    public static Button Back(string text, Action press, int size = 19, float wide = 0)
    {
        var b = Button(text, press, size, wide);
        b.Name = "Back";
        return b;
    }

    /// <summary>The main button of a page: a controller's pointer starts there.</summary>
    public static Button Chief(string text, Action press, int size = 26, float wide = 0)
    {
        var b = Button(text, press, size, wide);
        b.Name = "Chief";
        return b;
    }

    // ---- small portraits of the real models -------------------------------------------------------

    static readonly Dictionary<string, Texture2D> pictures = [];
    static readonly Queue<(string Key, string Faction, string Type, int Tier, int Owner)> wanted = [];

    /// <summary>A unit or building in its owner's colors. The first time, it takes a moment until it is there.</summary>
    public static Texture2D Picture(string faction, string type, int owner, int tier = 1)
    {
        string key = $"{faction}_{type}_{owner}_{tier}";
        if (pictures.TryGetValue(key, out var t)) return t;
        pictures[key] = null;
        if (DisplayServer.GetName() != "headless") wanted.Enqueue((key, faction, type, tier, owner));
        return null;
    }

    /// <summary>Develops whatever pictures are wanted, a few in every frame.</summary>
    public static async void OpenBooth(Node host)
    {
        while (GodotObject.IsInstanceValid(host) && host.IsInsideTree())
        {
            var jobs = new List<(string key, SubViewport view)>();
            while (wanted.Count > 0 && jobs.Count < 4)
            {
                var w = wanted.Dequeue();
                jobs.Add((w.Key, Pose(host, w.Faction, w.Type, w.Tier, w.Owner)));
            }
            await host.ToSignal(RenderingServer.Singleton, RenderingServer.SignalName.FramePostDraw);
            if (jobs.Count == 0) continue;
            await host.ToSignal(RenderingServer.Singleton, RenderingServer.SignalName.FramePostDraw);
            foreach (var (key, view) in jobs)
            {
                if (!GodotObject.IsInstanceValid(view)) return;
                var image = view.GetTexture().GetImage();
                image.GenerateMipmaps();
                pictures[key] = ImageTexture.CreateFromImage(image);
                view.QueueFree();
            }
        }
    }

    /// <summary>Whether all pictures asked for are there.</summary>
    public static bool Developed => wanted.Count == 0 && !pictures.ContainsValue(null);

    static SubViewport Pose(Node host, string faction, string type, int tier, int owner)
    {
        const int S = 160;
        var view = new SubViewport { Size = new Vector2I(S, S), OwnWorld3D = true, TransparentBg = false, RenderTargetUpdateMode = SubViewport.UpdateMode.Once, Msaa3D = Viewport.Msaa.Msaa4X };
        Node3D model;
        Vector3 look, from;
        if (RuleData.Current.Factions["human"].Units.ContainsKey(type) || type is "duck" or "regent")
        {
            var m = FigureModel.Of(faction, type);
            var swarm = new Swarm(m.Full, 1, new Aabb(-Vector3.One * 3, Vector3.One * 6));
            swarm.Begin();
            swarm.Add(new Transform3D(new Basis(Vector3.Up, m.Engine || m.Mount ? 0.75f : 0.35f), Vector3.Zero), Look.TeamPaint(Math.Max(0, owner)), m.Row("Idle", 0), 0, 0, m.Engine ? 0 : 1);
            swarm.End();
            model = swarm.Node;
            if (m.Engine || m.Mount)
            {
                float k = Math.Max(m.Height, m.Size != null ? m.Size[0] * 1.5f : 0.8f);
                look = new Vector3(0, m.Sea && m.Depth == 0 ? k * 0.36f : m.Depth > 0 ? 0.1f : m.Height * 0.48f, 0);
                from = look + new Vector3(0.15f, 0.35f, 1).Normalized() * (k * 2.5f + 0.35f);
            }
            else
            {
                float k = m.Height / 0.95f;
                look = new Vector3(0, 0.66f * k, 0);
                from = new Vector3(0.15f, 0.86f * k, 1.9f * k);
            }
        }
        else
        {
            model = Houses.Build(faction, type, owner, tier).root;
            var def = RuleData.Current.Factions[faction].Buildings[type];
            bool slim = type is "tower" or "belltower";
            float k = def.Size * (slim ? 1.75f : 1.08f) * (tier == 2 ? 1.12f : 1);
            look = new Vector3(0, k * (slim ? 0.42f : 0.24f), 0);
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
        return view;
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
        void Dot(float x, float y, float r, string c) => DrawCircle(new(x, y), r, new Color(c));
        void Arc(float x, float y, float r, float a, float b, string c, float w) => DrawArc(new(x, y), r, a, b, 24, new Color(c), w, true);
        void Bolt(float x, float y, float k, string c) => Poly(new Color(c), x + 5 * k, y, x - 7 * k, y + 13 * k, x - 1 * k, y + 13 * k, x - 5 * k, y + 26 * k, x + 8 * k, y + 9 * k, x + 2 * k, y + 9 * k);
        void Arrow(float x0, float y0, float x1, float y1)
        {
            var d = (new Vector2(x1, y1) - new Vector2(x0, y0)).Normalized();
            var n = new Vector2(-d.Y, d.X);
            var tip = new Vector2(x1, y1);
            DrawLine(new(x0, y0), tip - d * 4, wood, 2.5f, true);
            DrawColoredPolygon([tip, tip - d * 9 + n * 4, tip - d * 9 - n * 4], steel);
            DrawLine(new(x0, y0), new Vector2(x0, y0) + d * 7, new Color("#e8e0cc"), 5, true);
        }
        void Leaf(float x, float y, float r, float a, string c)
        {
            var d = Vector2.FromAngle(a) * r;
            var n = new Vector2(-d.Y, d.X) * 0.45f;
            var o = new Vector2(x, y);
            DrawColoredPolygon([o, o + d * 0.45f + n, o + d, o + d * 0.45f - n], new Color(c));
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
            case "build2": Hammer(0.75f); Dot(36, 37, 9, "#2f6f8f"); Arc(33, 38, 3, Mathf.Pi, Mathf.Tau, "#bfe6f2", 2); Arc(39, 38, 3, Mathf.Pi, Mathf.Tau, "#bfe6f2", 2); break;
            case "unload": Poly(wood, 4, 26, 28, 26, 24, 36, 9, 36); Line(16, 26, 16, 8, dark, 3); Poly(new Color("#e8e0cc"), 18, 8, 27, 20, 18, 22); Poly(new Color("#6fe07c"), 27, 30, 36, 30, 36, 24, 45, 33, 36, 42, 36, 36, 27, 36); break;
            case "explore": DrawCircle(new(22, 21), 14, gold); DrawCircle(new(22, 21), 11, new Color("#5fa8c8")); Poly(new Color("#6f9a3f"), 14, 18, 22, 13, 27, 18, 24, 25, 16, 26); Line(32, 31, 42, 42, dark, 6); break;
            case "keg" or "powder": DrawRect(new Rect2(12, 17, 22, 24), new Color("#a8442e")); DrawRect(new Rect2(12, 21, 22, 3), steel); DrawRect(new Rect2(12, 34, 22, 3), steel); Line(23, 17, 30, 8, new Color("#e8e0cc"), 2); Dot(31, 7, 5, "#ffb52e"); Dot(31, 7, 2.5f, "#fff6c8"); if (Sign == "powder") { Arc(24, 28, 20, -0.5f, 0.6f, "#e8e0cc", 2); Arc(24, 28, 20, 2.6f, 3.6f, "#e8e0cc", 2); } break;
            case "sell" or "selloil" or "buy":
                bool sell = Sign != "buy";
                Dot(sell ? 35 : 13, sell ? 34 : 14, 9, "#e8c33a");
                if (Sign == "selloil")
                {
                    DrawRect(new Rect2(5, 6, 16, 19), new Color("#3a4150"));
                    DrawRect(new Rect2(5, 10, 16, 2), steel);
                    DrawRect(new Rect2(5, 19, 16, 2), steel);
                }
                else
                {
                    Line(sell ? 5 : 26, sell ? 12 : 32, sell ? 21 : 42, sell ? 12 : 32, wood, 6);
                    Line(sell ? 7 : 28, sell ? 19 : 39, sell ? 23 : 44, sell ? 19 : 39, dark, 6);
                }
                Poly(new Color("#6fe07c"), 19, 25, 25, 19, 22, 16, 32, 16, 32, 26, 29, 23, 23, 29);
                break;
            case "lore": Poly(new Color("#6a4a8a"), 6, 12, 24, 16, 42, 12, 42, 38, 24, 42, 6, 38); Poly(new Color("#f0e6cc"), 9, 10, 23, 14, 23, 38, 9, 34); Poly(new Color("#e2d6b8"), 25, 14, 39, 10, 39, 34, 25, 38); Plus(); break;
            case "mend": Dot(24, 24, 17, "#2d6a3a"); DrawRect(new Rect2(20, 11, 8, 26), new Color("#c8ffd0")); DrawRect(new Rect2(11, 20, 26, 8), new Color("#c8ffd0")); break;
            case "duck": Dot(22, 31, 12, "#ffd02e"); Poly(new Color("#ffd02e"), 26, 28, 44, 22, 36, 38); Dot(16, 17, 8, "#ffd02e"); Poly(new Color("#ff8a2e"), 10, 16, 2, 19, 10, 22); Dot(14, 15, 1.7f, "#1a120c"); Arc(25, 31, 6, 0.3f, 2.6f, "#d89a10", 2.5f); break;
            case "lightfall": for (int i = 0; i < 3; i++) { Line(12 + i * 12, 3, 9 + i * 12, 25 + i % 2 * 6, new Color("#ffe08a"), 5); Dot(9 + i * 12, 29 + i % 2 * 6, 5, "#fff6c8"); } Arc(23, 34, 16, 0.3f, 2.8f, "#ff9a3a", 4); break;
            case "frenzy": Poly(new Color("#ff5a2e"), 24, 2, 33, 15, 38, 12, 41, 28, 34, 42, 24, 45, 14, 42, 7, 28, 11, 15, 17, 20); Poly(new Color("#ffc83a"), 24, 17, 31, 28, 30, 38, 24, 41, 18, 38, 16, 29); break;
            case "bones": Dot(24, 19, 13, "#ece4cf"); DrawRect(new Rect2(17, 27, 14, 10), new Color("#ece4cf")); Dot(18.5f, 19, 4, "#1a120c"); Dot(29.5f, 19, 4, "#1a120c"); for (int i = 0; i < 3; i++) Line(20 + i * 4, 31, 20 + i * 4, 37, new Color("#1a120c"), 1.5f); break;
            case "mire": Dot(24, 32, 15, "#4a5a22"); Dot(12, 34, 9, "#4a5a22"); Dot(36, 35, 9, "#4a5a22"); Dot(20, 28, 5, "#7f9a35"); Dot(31, 32, 4, "#7f9a35"); Dot(26, 13, 4, "#7f9a35"); Dot(34, 20, 2.5f, "#7f9a35"); break;
            case "bark": Shield(24, 23, 1.2f, new Color("#7a5230")); Line(18, 12, 17, 29, dark, 2); Line(24, 11, 24, 33, dark, 2); Line(30, 12, 31, 29, dark, 2); Leaf(30, 14, 13, -0.6f, "#7fc04a"); break;
            case "lullaby": Dot(20, 24, 15, "#ffe9a0"); Dot(27, 20, 13, "#2b2017"); for (int i = 0; i < 2; i++) { float z = 28 + i * 9, y = 26 - i * 13, q = 7 - i; Line(z, y, z + q, y, new Color("#bcd2ff"), 2.5f); Line(z + q, y, z, y + q, new Color("#bcd2ff"), 2.5f); Line(z, y + q, z + q, y + q, new Color("#bcd2ff"), 2.5f); } break;
            case "hush": Arc(24, 40, 22, Mathf.Pi * 1.18f, Mathf.Pi * 1.82f, "#8fd8b0", 4); Arc(24, 12, 22, Mathf.Pi * 0.18f, Mathf.Pi * 0.82f, "#8fd8b0", 4); Dot(24, 26, 6, "#8fd8b0"); Line(7, 42, 41, 8, new Color("#ff8a70"), 4); break;
            case "guard": Shield(24, 24, 1.3f, Team); Line(24, 14, 24, 32, gold, 4); Line(17, 21, 31, 21, gold, 4); break;
            case "warcry": Poly(gold, 6, 20, 28, 9, 28, 37, 6, 28); Dot(28, 23, 4, "#8a5f37"); for (int i = 0; i < 3; i++) Arc(26, 23, 9 + i * 6, -0.7f, 0.7f, "#ffb52e", 3); break;
            case "storm": Dot(15, 17, 10, "#8a94a8"); Dot(28, 14, 12, "#a4aec2"); Dot(37, 20, 8, "#8a94a8"); Bolt(25, 20, 1, "#ffe45a"); break;
            case "bloom": for (int i = 0; i < 6; i++) Leaf(24, 24, 20, i * Mathf.Tau / 6, i % 2 == 0 ? "#ff9ac0" : "#ffc2da"); Dot(24, 24, 6, "#ffe45a"); break;
            case "volley": Arrow(6, 6, 16, 36); Arrow(18, 3, 27, 41); Arrow(31, 5, 39, 33); break;
            case "cancel": Line(13, 13, 35, 35, new Color("#ff6a50"), 6); Line(35, 13, 13, 35, new Color("#ff6a50"), 6); break;
            case "rally": Line(15, 42, 15, 7, wood, 4); Poly(Team, 17, 8, 40, 15, 17, 24); break;
            case "weapons": Sword(10, 38, 34, 14); Plus(); break;
            case "armor": Shield(21, 25, 1, Team); Plus(); break;
        }
    }
}
