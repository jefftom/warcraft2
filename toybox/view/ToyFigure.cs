// The toy people: stiff parts that turn in their joints. tools/figure.py cuts them, tools/moves.py makes them move.
using System;
using System.Collections.Generic;
using System.Text.Json;
using Godot;
using Kop.Rules;

namespace Kop;

public sealed partial class FigureModel
{
    sealed class ToyRig
    {
        public sealed class Bone
        {
            public string name { get; set; }
            public float[] pivot { get; set; }
        }

        public Bone[] bones { get; set; }
    }

    sealed class ToyAbout
    {
        public ToyRig rig { get; set; }
        public Dictionary<string, float[]> clips { get; set; }
        public float height { get; set; }
        public float stride { get; set; } = 0.75f;
        public float lead { get; set; } = 0.38f;
        public float after { get; set; } = 0.4f;
        public float turn { get; set; }
        public float[][] pieces { get; set; }
        public float[][] eyes { get; set; }
        public float[] lid { get; set; }
        public float[] muzzle { get; set; }
        public float[] lamp { get; set; }
        public bool works { get; set; }
        public bool mount { get; set; }
    }

    // What the rules call them, and their files.
    static readonly Dictionary<string, string> TOYS = new()
    {
        ["human_peasant"] = "human_peasant", ["human_footman"] = "human_footman", ["human_archer"] = "human_archer", ["human_knight"] = "human_knight",
        ["human_champion"] = "human_champion", ["human_captain"] = "human_captain", ["human_caster"] = "human_caster",
        ["orc_peasant"] = "orc_peon", ["orc_footman"] = "orc_grunt", ["orc_archer"] = "orc_axe_thrower", ["orc_knight"] = "orc_wolf_rider",
        ["orc_champion"] = "orc_champion", ["orc_captain"] = "orc_captain", ["orc_caster"] = "orc_caster",
        ["elf_peasant"] = "elf_forager", ["elf_footman"] = "elf_briar_guard", ["elf_archer"] = "elf_longbow", ["elf_knight"] = "elf_stag_rider",
        ["elf_champion"] = "elf_champion", ["elf_captain"] = "elf_captain", ["elf_caster"] = "elf_caster",
        ["human_bones"] = "bones", ["human_duck"] = "duck", ["human_regent"] = "human_regent",
    };

    /// <summary>Whether this one is made of parts that can fly apart.</summary>
    public bool Toy;
    /// <summary>How many of the clips Idle, Idle2 and so on there are.</summary>
    public int Idles = 1;

    static FigureModel MakeToy(string key)
    {
        if (!TOYS.TryGetValue(key, out var file) || !FileAccess.FileExists($"res://data/figures/{file}.json")) return null;
        return new FigureModel(file);
    }

    FigureModel(string file)
    {
        var about = JsonSerializer.Deserialize<ToyAbout>(FileAccess.GetFileAsString($"res://data/figures/{file}.json"));
        Toy = true;
        (Height, Stride, Lead, After, Works, Mount) = (about.height, about.stride, about.lead, about.after, about.works, about.mount);
        Turn = about.turn > 0 ? about.turn : Mount ? 9 : 13;
        if (about.muzzle != null) Muzzles = [new Vector3(about.muzzle[0], about.muzzle[1], about.muzzle[2])];
        if (about.lamp != null) Lamp = new Vector3(about.lamp[0], about.lamp[1], about.lamp[2]);
        int rows = 0;
        foreach (var (name, c) in about.clips)
        {
            Clips[name] = new Clip { First = (int)c[0], Steps = (int)c[1], Seconds = c[2] };
            rows = Math.Max(rows, (int)c[0] + (int)c[1] + 1);
        }
        while (Clips.ContainsKey($"Idle{Idles + 1}")) Idles++;
        var bones = about.rig.bones;
        int Bone(string name) => Array.FindIndex(bones, b => b.name == name);
        Vector3 Joint(string name) => Bone(name) is >= 0 and var i ? new Vector3(bones[i].pivot[0], bones[i].pivot[1], bones[i].pivot[2]) : Vector3.Zero;
        var poses = ImageTexture.CreateFromImage(Image.CreateFromData(bones.Length * 3, rows, false, Image.Format.Rgbah, FileAccess.GetFileAsBytes($"res://data/figures/{file}.poses")));
        var root = GD.Load<PackedScene>($"res://assets/figures/{file}.glb").Instantiate();
        var full = (MeshInstance3D)root.FindChild("Full");
        var light = (MeshInstance3D)root.FindChild("Light");
        Skin = ((BaseMaterial3D)full.Mesh.SurfaceGetMaterial(0)).AlbedoTexture;
        Material = Look.Make("figure_toy");
        Material.SetShaderParameter("poses", poses);
        Material.SetShaderParameter("skin", Skin);
        if (Works) Tools = new Vector4I(Bone("weapon"), Bone("pick"), Bone("sack"), Bone("logs"));
        Material.SetShaderParameter("tools", Tools);
        Material.SetShaderParameter("marks", new Vector4I(Bone("head"), Bone("plume"), Bone("hat"), Bone("tache")));
        Material.SetShaderParameter("neck", Joint("head"));
        Material.SetShaderParameter("crown", Joint("hat"));
        var parts = new Vector4[32];
        var of = new int[32];
        for (int i = 0; i < bones.Length; i++)
        {
            var p = about.pieces[i];
            of[i] = (int)p[0];
            parts[i] = new Vector4(p[1], p[2], p[3], p[4]);
        }
        Material.SetShaderParameter("parts", parts);
        Material.SetShaderParameter("part_of", of);
        if (about.eyes is { Length: 2 } eyes)
        {
            Material.SetShaderParameter("eye_right", new Vector4(eyes[0][0], eyes[0][1], eyes[0][2], eyes[0][3]));
            Material.SetShaderParameter("eye_left", new Vector4(eyes[1][0], eyes[1][1], eyes[1][2], eyes[1][3]));
        }
        if (about.lid != null) Material.SetShaderParameter("lid", new Color(about.lid[0], about.lid[1], about.lid[2]));
        Full = Dressed(full.Mesh);
        Light = Dressed(light.Mesh);
        root.Free();
    }

    ArrayMesh Dressed(Mesh from)
    {
        var a = from.SurfaceGetArrays(0);
        var to = new Godot.Collections.Array();
        to.Resize((int)Mesh.ArrayType.Max);
        foreach (var k in new[] { Mesh.ArrayType.Vertex, Mesh.ArrayType.Normal, Mesh.ArrayType.TexUV, Mesh.ArrayType.TexUV2, Mesh.ArrayType.Index }) to[(int)k] = a[(int)k];
        var mesh = new ArrayMesh();
        mesh.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, to);
        mesh.SurfaceSetMaterial(0, Material);
        return mesh;
    }

    static string wearing = "";

    /// <summary>Hats, moustaches and big heads for everybody, if somebody has turned them on.</summary>
    public static void Dress()
    {
        bool heads = Extras.On("bigheads"), hats = Extras.On("partyhats"), taches = Extras.On("moustaches"), tiny = Extras.On("tiny"), moon = Extras.On("moonjump");
        string now = $"{heads}{hats}{taches}{tiny}{moon}{all.Count}";
        if (now == wearing) return;
        wearing = now;
        foreach (var m in all.Values) if (m.Toy) m.Dress(heads, hats, taches, tiny, moon);
    }

    public void Dress(bool heads, bool hats, bool taches, bool tiny, bool moon)
    {
        Material.SetShaderParameter("head_size", heads ? 1.6f : 1);
        Material.SetShaderParameter("hat_size", !hats ? 0 : tiny ? 1.6f : 1);
        Material.SetShaderParameter("tache_size", taches ? 1 : 0);
        Material.SetShaderParameter("gravity", moon ? 1.5f : 9.5f);
    }

    /// <summary>One of them by the name of its file.</summary>
    public static FigureModel OfFile(string file)
    {
        foreach (var (key, f) in TOYS) if (f == file && MakeToy(key) is { } m) return all[key] = m;
        return null;
    }
}
