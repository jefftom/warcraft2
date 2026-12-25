// The things made of one mesh and one skin that lie and stand about: toys, furniture, snacks.
// tools/prop.py and tools/furniture.py make them; data/props.json says how big and how glossy each is.
using System.Collections.Generic;
using System.Text.Json;
using Godot;

namespace Kop;

public static class Props
{
    sealed class About
    {
        public float[] size { get; set; }
        public float gloss { get; set; }
        public bool relief { get; set; }
        public float glow { get; set; }
    }

    static Dictionary<string, About> about;
    static readonly Dictionary<string, ArrayMesh> all = [];

    static Dictionary<string, About> List => about ??= JsonSerializer.Deserialize<Dictionary<string, About>>(FileAccess.GetFileAsString("res://data/props.json"));

    public static bool Has(string name) => List.ContainsKey(name);

    /// <summary>How wide, high and deep it is, in tiles.</summary>
    public static Vector3 Size(string name) => List.TryGetValue(name, out var a) ? new Vector3(a.size[0], a.size[1], a.size[2]) : Vector3.One;

    /// <summary>A prop with its material on, standing on the ground at the origin, its front to +Z. Null if there is none of that name.</summary>
    public static ArrayMesh Mesh(string name)
    {
        if (all.TryGetValue(name, out var mesh)) return mesh;
        if (!Has(name)) return null;
        var root = GD.Load<PackedScene>($"res://assets/props/{name}.glb").Instantiate();
        foreach (var n in root.FindChildren("*", "MeshInstance3D", true, false)) mesh = (ArrayMesh)((MeshInstance3D)n).Mesh;
        root.Free();
        mesh.SurfaceSetMaterial(0, Material(name));
        return all[name] = mesh;
    }

    static StandardMaterial3D Material(string name)
    {
        var a = List[name];
        var m = new StandardMaterial3D { AlbedoTexture = GD.Load<Texture2D>($"res://assets/props/{name}.webp"), Roughness = a.gloss, MetallicSpecular = a.gloss > 0.7f ? 0.2f : 0.5f, TextureFilter = BaseMaterial3D.TextureFilterEnum.LinearWithMipmapsAnisotropic };
        if (a.relief) (m.NormalEnabled, m.NormalTexture) = (true, GD.Load<Texture2D>($"res://assets/props/{name}_n.webp"));
        // Lamps and the like shine where they are bright.
        if (a.glow > 0) (m.EmissionEnabled, m.EmissionTexture, m.EmissionEnergyMultiplier) = (true, m.AlbedoTexture, a.glow);
        return m;
    }

    /// <summary>One of them, standing somewhere.</summary>
    public static MeshInstance3D Node(string name, Vector3 at, float yaw = 0, float scale = 1, bool shadow = true) => new()
    {
        Name = name, Mesh = Mesh(name), Position = at, Rotation = new Vector3(0, yaw, 0), Scale = Vector3.One * scale,
        CastShadow = shadow ? GeometryInstance3D.ShadowCastingSetting.On : GeometryInstance3D.ShadowCastingSetting.Off,
    };
}
