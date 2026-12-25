// The toy people: their meshes, skins and poses. The poses of every clip are baked once into a picture.
using System;
using System.Collections.Generic;
using System.Linq;
using Godot;
using Kop.Rules;

namespace Kop;

/// <summary>One kind of figure: two meshes, a skin and its poses.</summary>
public sealed partial class FigureModel
{
    public const int RATE = 60;
    static readonly string[] TOOLS = ["weapon", "pick", "sack", "logs"];
    static readonly Dictionary<string, FigureModel> all = [];

    public struct Clip
    {
        public int First, Steps;
        public float Seconds;
    }

    public PackedScene Scene;
    public ArrayMesh Full, Light;
    public readonly Dictionary<string, Clip> Clips = [];
    public ShaderMaterial Material;
    public Texture2D Skin;
    public float Stride, Lead = 0.38f, After = 0.4f;
    public bool Works;
    public Vector4I Tools = new(-1, -1, -1, -1);
    public int Triangles;

    // How the engines (tools/export_engines.mjs) and the painted riders turn, float and shoot.
    public bool Engine, Mount;
    public float Height = 0.95f, Turn = 13, Depth, Side;
    public bool Sea;
    public float[] Size;
    public Vector3[] Muzzles = [];
    public Vector3? Lamp;

    sealed record Painted(string File, float Stride, float Lift = 1.4f, float Lead = 0.38f, float After = 0.4f, bool Works = false, bool Mount = false, float Mild = 0, float[] Muzzle = null);

    // Strides and times are measured on the figures: src/three/painted.js.
    static readonly Dictionary<string, Painted> PAINTED = new()
    {
        ["human_peasant"] = new("human_peasant", 0.61f, Works: true),
        ["human_footman"] = new("human_footman", 0.63f),
        ["human_archer"] = new("human_archer", 0.62f, Lead: 0.45f, After: 0.62f),
        ["human_knight"] = new("human_knight", 1.7f, 1.25f, After: 0.5f, Mount: true, Mild: 0.2f),
        ["human_champion"] = new("human_champion", 0.8f, 1.3f),
        ["human_captain"] = new("human_captain", 0.79f, Lead: 0.4f, After: 0.62f, Muzzle: [-0.04f, 0.88f, 0.86f]),
        ["human_regent"] = new("human_regent", 0.63f), // Lord Walnut, who is only there to talk
        ["orc_peasant"] = new("orc_peon", 0.59f, Works: true),
        ["orc_footman"] = new("orc_grunt", 0.67f),
        ["orc_archer"] = new("orc_axe_thrower", 0.68f, Lead: 0.5f, After: 0.65f),
        ["orc_knight"] = new("orc_wolf_rider", 1.9f, After: 0.5f, Mount: true),
        ["orc_champion"] = new("orc_champion", 0.82f, After: 0.5f),
        ["orc_captain"] = new("orc_captain", 0.56f, Lead: 0.55f, After: 0.6f),
        ["elf_peasant"] = new("elf_forager", 0.63f, Works: true),
        ["elf_footman"] = new("elf_briar_guard", 0.71f, 1.2f),
        ["elf_archer"] = new("elf_longbow", 0.65f, Lead: 0.45f, After: 0.62f),
        ["elf_knight"] = new("elf_stag_rider", 2, 1.3f, After: 0.5f, Mount: true, Mild: 0.12f),
        ["elf_champion"] = new("elf_champion", 0.87f, 1.2f),
        ["elf_captain"] = new("elf_captain", 0.77f, Lead: 0.45f, After: 0.62f),
    };

    public static FigureModel Of(string faction, string type)
    {
        string key = type is "duck" or "bones" ? $"human_{type}" : $"{faction}_{type}";
        if (all.TryGetValue(key, out var m)) return m;
        return all[key] = MakeToy(key) ?? (PAINTED.TryGetValue(key, out var p) ? new FigureModel(p, type) : new FigureModel(key, faction, type));
    }

    FigureModel(Painted p, string type)
    {
        string file = p.File;
        (Stride, Lead, After, Mount) = (p.Stride, p.Lead, p.After, p.Mount);
        if (p.Mount) (Turn, Height) = (9, 1.35f);
        else if (type is "champion" or "captain") Height = 1.1f;
        if (p.Muzzle != null) Muzzles = [new Vector3(p.Muzzle[0], p.Muzzle[1], p.Muzzle[2])];
        Scene = GD.Load<PackedScene>($"res://assets/figures/{file}.glb");        var root = Scene.Instantiate<Node3D>();
        var skeleton = (Skeleton3D)root.FindChild("Skeleton3D");
        var full = (MeshInstance3D)root.FindChild("Full");
        var light = (MeshInstance3D)root.FindChild("Light");
        var player = (AnimationPlayer)root.FindChild("AnimationPlayer");
        var skin = full.Skin;
        int bones = skin.GetBindCount();
        var bind = new Transform3D[bones];
        var bone = new int[bones];
        for (int i = 0; i < bones; i++)
        {
            bind[i] = skin.GetBindPose(i);
            bone[i] = skin.GetBindBone(i);
            string name = skin.GetBindName(i);
            if (bone[i] < 0) bone[i] = skeleton.FindBone(name);
            int tool = Array.IndexOf(TOOLS, skeleton.GetBoneName(bone[i]));
            if (tool >= 0 && p.Works) Tools[tool] = i;
        }
        Works = Tools.X >= 0;
        // Outside the tree nobody passes on where parents stand, but the rig stands at the origin.
        var rows = new List<float[]>();
        foreach (var name in player.GetAnimationList())
        {
            var a = player.GetAnimation(name);
            int steps = Math.Max(1, Mathf.RoundToInt(a.Length * RATE));
            Clips[name] = new Clip { First = rows.Count, Steps = steps, Seconds = (float)a.Length };
            for (int f = 0; f <= steps; f++)
            {
                Pose(skeleton, a, f / (double)steps * a.Length);
                var row = new float[bones * 12];
                for (int i = 0; i < bones; i++)
                {
                    var t = Global(skeleton, bone[i]) * bind[i];
                    int o = i * 12;
                    row[o] = t.Basis.X.X; row[o + 1] = t.Basis.Y.X; row[o + 2] = t.Basis.Z.X; row[o + 3] = t.Origin.X;
                    row[o + 4] = t.Basis.X.Y; row[o + 5] = t.Basis.Y.Y; row[o + 6] = t.Basis.Z.Y; row[o + 7] = t.Origin.Y;
                    row[o + 8] = t.Basis.X.Z; row[o + 9] = t.Basis.Y.Z; row[o + 10] = t.Basis.Z.Z; row[o + 11] = t.Origin.Z;
                }
                rows.Add(row);
            }
        }
        var bytes = new byte[rows.Count * bones * 48];
        for (int r = 0; r < rows.Count; r++) Buffer.BlockCopy(rows[r], 0, bytes, r * bones * 48, bones * 48);
        var poses = ImageTexture.CreateFromImage(Image.CreateFromData(bones * 3, rows.Count, false, Image.Format.Rgbaf, bytes));
        Skin = ((BaseMaterial3D)full.Mesh.SurfaceGetMaterial(0)).AlbedoTexture;
        Material = Look.Make("figure");
        Material.SetShaderParameter("poses", poses);
        Material.SetShaderParameter("skin", Skin);
        Material.SetShaderParameter("lift", p.Lift * 1.07f);
        Material.SetShaderParameter("mild", p.Mild);
        if (Works) Material.SetShaderParameter("tools", Tools);
        Full = Convert(full.Mesh);
        Light = Convert(light.Mesh);
        root.Free();
    }

    /// <summary>Sets a skeleton to a moment of a clip.</summary>
    static void Pose(Skeleton3D s, Animation a, double time)
    {
        s.ResetBonePoses();
        for (int t = 0; t < a.GetTrackCount(); t++)
        {
            int b = s.FindBone(a.TrackGetPath(t).GetConcatenatedSubNames());
            if (b < 0) continue;
            switch (a.TrackGetType(t))
            {
                case Animation.TrackType.Position3D: s.SetBonePosePosition(b, a.PositionTrackInterpolate(t, time)); break;
                case Animation.TrackType.Rotation3D: s.SetBonePoseRotation(b, a.RotationTrackInterpolate(t, time)); break;
                case Animation.TrackType.Scale3D: s.SetBonePoseScale(b, a.ScaleTrackInterpolate(t, time)); break;
            }
        }
    }

    static Transform3D Global(Skeleton3D s, int b)
    {
        var t = s.GetBonePose(b);
        for (int p = s.GetBoneParent(b); p >= 0; p = s.GetBoneParent(p)) t = s.GetBonePose(p) * t;
        return t;
    }

    /// <summary>The mesh with its bones as plain data, which the shader reads itself.</summary>
    ArrayMesh Convert(Mesh from)
    {
        var a = from.SurfaceGetArrays(0);
        int n = a[(int)Mesh.ArrayType.Vertex].AsVector3Array().Length;
        var bones = a[(int)Mesh.ArrayType.Bones].AsInt32Array();
        var weights = a[(int)Mesh.ArrayType.Weights].AsFloat32Array();
        int per = bones.Length / n;
        var c0 = new float[n * 4];
        var c1 = new float[n * 4];
        for (int v = 0; v < n; v++)
        {
            float sum = 0;
            for (int k = 0; k < 4; k++) sum += weights[v * per + k];
            for (int k = 0; k < 4; k++)
            {
                c0[v * 4 + k] = bones[v * per + k];
                c1[v * 4 + k] = weights[v * per + k] / sum;
            }
        }
        var to = new Godot.Collections.Array();
        to.Resize((int)Mesh.ArrayType.Max);
        foreach (var k in new[] { Mesh.ArrayType.Vertex, Mesh.ArrayType.Normal, Mesh.ArrayType.TexUV, Mesh.ArrayType.Index }) to[(int)k] = a[(int)k];
        to[(int)Mesh.ArrayType.Custom0] = c0;
        to[(int)Mesh.ArrayType.Custom1] = c1;
        var format = (Mesh.ArrayFormat)(((long)Mesh.ArrayCustomFormat.RgbaFloat << (int)Mesh.ArrayFormat.FormatCustom0Shift) | ((long)Mesh.ArrayCustomFormat.RgbaFloat << (int)Mesh.ArrayFormat.FormatCustom1Shift));
        var mesh = new ArrayMesh();
        mesh.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, to, null, null, format);
        mesh.SurfaceSetMaterial(0, Material);
        return mesh;
    }

    /// <summary>The same, but not rounded: the toys' shader mixes two rows, which is smoother on fast screens.</summary>
    public float Between(string clip, float at)
    {
        var c = Clips[clip];
        return c.First + Math.Clamp(at, 0, 1) * c.Steps;
    }

    public float Row(string clip, float at)
    {
        var c = Clips[clip];
        return c.First + Mathf.Round(Math.Clamp(at, 0, 1) * c.Steps);
    }
}
