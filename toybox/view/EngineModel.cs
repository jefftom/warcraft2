// Whoever is built of bricks and stiff parts: machines, ships and flyers. Their poses lie ready in a file.
using System;
using System.Collections.Generic;
using System.Linq;
using Godot;
using Kop.Rules;

namespace Kop;

public sealed partial class FigureModel
{
    sealed class About
    {
        public Dictionary<string, float[]> clips { get; set; }
        public int bones { get; set; }
        public float height { get; set; }
        public float turn { get; set; }
        public float depth { get; set; }
        public bool broadside { get; set; }
        public bool sea { get; set; }
        public float[] size { get; set; }
        public float[][] muzzles { get; set; } = [];
        public float[] light { get; set; }
        public float force { get; set; } = 1;
        public float @float { get; set; } = 0.5f;
    }

    static Dictionary<string, About> engines;

    // Those built of bricks can burst into them: their poses, how hard, and which share of the bricks swims.
    public Texture2D Poses;
    public float Force = 1, Afloat = 0.5f;

    /// <summary>An engine: its poses lie ready in a file.</summary>
    FigureModel(string key, string faction, string type)
    {
        engines ??= System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, About>>(FileAccess.GetFileAsString("res://data/engines.json"));
        var about = engines[key];
        Engine = true;
        (Height, Turn, Depth, Sea, Size, Side) = (about.height, about.turn, about.depth, about.sea, about.size, about.broadside ? Mathf.Pi / 2 : 0);
        Muzzles = Array.ConvertAll(about.muzzles, v => new Vector3(v[0], v[1], v[2]));
        if (about.light != null) Lamp = new Vector3(about.light[0], about.light[1], about.light[2]);
        int rows = 0;
        foreach (var (name, c) in about.clips)
        {
            Clips[name] = new Clip { First = (int)c[0], Steps = (int)c[1], Seconds = c[2] };
            rows = Math.Max(rows, (int)c[0] + (int)c[1] + 1);
        }
        float speed = RuleData.Current.Factions[faction].Units.TryGetValue(type, out var def) ? (float)def.Speed : 2;
        Stride = speed * Clips["Walk"].Seconds;
        var poses = ImageTexture.CreateFromImage(Image.CreateFromData(about.bones * 3, rows, false, Image.Format.Rgbah, FileAccess.GetFileAsBytes($"res://data/engines/{key}.poses")));
        string bricks = $"res://data/engines/{key}.bricks";
        if (FileAccess.FileExists(bricks))
        {
            (Poses, Force, Afloat) = (poses, about.force, about.@float);
            Material = Look.Make("machine");
            Material.SetShaderParameter("poses", poses);
            (Full, Light) = BrickMesh.Load(bricks);
            Full.SurfaceSetMaterial(0, Material);
            Light.SurfaceSetMaterial(0, Material);
            return;
        }
        // Whoever has no bricks yet still has the other game's figure.
        Material = Look.Make("engine");
        Material.SetShaderParameter("poses", poses);
        Material.SetShaderParameter("ao_tex", GD.Load<Texture2D>($"res://assets/engines/{key}_ao.webp"));
        var root = GD.Load<PackedScene>($"res://assets/engines/{key}.glb").Instantiate();
        var from = ((MeshInstance3D)root.GetChild(0)).Mesh.SurfaceGetArrays(0);
        root.Free();
        var colors = from[(int)Mesh.ArrayType.Color].AsColorArray();
        var paint = new float[colors.Length * 4];
        for (int i = 0; i < colors.Length; i++) (paint[i * 4], paint[i * 4 + 1], paint[i * 4 + 2], paint[i * 4 + 3]) = (colors[i].R, colors[i].G, colors[i].B, colors[i].A);
        var to = new Godot.Collections.Array();
        to.Resize((int)Mesh.ArrayType.Max);
        foreach (var k in new[] { Mesh.ArrayType.Vertex, Mesh.ArrayType.Normal, Mesh.ArrayType.TexUV, Mesh.ArrayType.TexUV2, Mesh.ArrayType.Index }) to[(int)k] = from[(int)k];
        to[(int)Mesh.ArrayType.Custom0] = paint;
        Full = new ArrayMesh();
        Full.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, to, null, null, (Mesh.ArrayFormat)((long)Mesh.ArrayCustomFormat.RgbaFloat << (int)Mesh.ArrayFormat.FormatCustom0Shift));
        Full.SurfaceSetMaterial(0, Material);
        Light = Full;
    }
}
