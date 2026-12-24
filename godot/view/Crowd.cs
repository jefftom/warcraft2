// The soldiers and workers: Tripo's painted figures. The poses of every clip are baked once
// into a picture, and all figures of a kind are drawn in one call (shaders/figure.gdshader).
// SkeletonCrowd draws the same with a skeleton for each, for the stress test's comparison.
using System;
using System.Collections.Generic;
using Godot;
using Kop.Rules;

namespace Kop;

/// <summary>One kind of figure: two meshes, a skin and its poses.</summary>
public sealed class FigureModel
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

    public static FigureModel Of(string faction, string type)
    {
        string file = (faction, type) switch
        {
            ("human", "peasant") => "human_peasant",
            ("human", "archer") => "human_archer",
            ("human", _) => "human_footman",
            (_, "peasant") => "orc_peon",
            (_, "archer") => "orc_axe_thrower",
            _ => "orc_grunt",
        };
        if (all.TryGetValue(file, out var m)) return m;
        m = new FigureModel(file) { Stride = file switch { "human_peasant" => 0.61f, "human_footman" => 0.63f, "human_archer" => 0.62f, "orc_peon" => 0.59f, "orc_grunt" => 0.67f, _ => 0.68f } };
        if (file == "human_archer") (m.Lead, m.After) = (0.45f, 0.62f);
        if (file == "orc_axe_thrower") (m.Lead, m.After) = (0.5f, 0.65f);
        return all[file] = m;
    }

    FigureModel(string file)
    {
        Scene = GD.Load<PackedScene>($"res://assets/figures/{file}.glb");
        var root = Scene.Instantiate<Node3D>();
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
            if (tool >= 0 && file is "human_peasant" or "orc_peon" && tool >= 0) Tools[tool] = i;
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

    public float Row(string clip, float at)
    {
        var c = Clips[clip];
        return c.First + Mathf.Round(Math.Clamp(at, 0, 1) * c.Steps);
    }
}

/// <summary>What the eye remembers of a unit between two frames.</summary>
public sealed class UnitLook
{
    public float Px, Py, Cx, Cy; // places at the last two steps of the rules, in tiles
    public float X, Y, Z, Yaw;
    public float Swing = -1, Shot, Row, From, Share;
    public int Mode, Beat = -1, Frame;
    public float Seed;
    public bool Seen;
}

public abstract partial class CrowdBase : Node3D
{
    protected const float STRUCK = 0.36f, LANDED = 0.55f, STRIKE = 0.12f;
    protected Battle battle;
    public readonly Dictionary<int, UnitLook> Looks = [];
    protected int frame;
    public int Drawn, DrawnTriangles;

    protected CrowdBase(Battle battle)
    {
        this.battle = battle;
    }

    /// <summary>After every step of the rules: where everybody was and is.</summary>
    public void Step()
    {
        foreach (var u in battle.Game.Units)
        {
            float x = (float)(u.X / Util.TILE), y = (float)(u.Y / Util.TILE);
            if (!Looks.TryGetValue(u.Id, out var st))
            {
                Looks[u.Id] = st = new UnitLook { Px = x, Py = y, Cx = x, Cy = y, Seed = Look.Hash(u.Id * 7919 + 13), Yaw = Mathf.Atan2(u.DirX, u.DirY) };
                continue;
            }
            st.Px = st.Cx;
            st.Py = st.Cy;
            st.Cx = x;
            st.Cy = y;
            // Out of a mine, a hall or a site: nobody glides there.
            if (Math.Abs(st.Cx - st.Px) + Math.Abs(st.Cy - st.Py) > 0.5f)
            {
                st.Px = x;
                st.Py = y;
            }
        }
    }

    protected static bool InCombat(Unit u) => !u.Moving && u.Order != null && (u.Order.Type == OrderType.Attack || (u.Order.Type == OrderType.Hold && u.Order.Target != 0));

    protected void Follow(Unit u, UnitLook st, FigureModel m, float alpha, float dt)
    {
        st.X = Mathf.Lerp(st.Px, st.Cx, alpha);
        st.Z = Mathf.Lerp(st.Py, st.Cy, alpha);
        if (u.DirX != 0 || u.DirY != 0)
        {
            float goal = Mathf.Atan2(u.DirX, u.DirY);
            float d = Mathf.Wrap(goal - st.Yaw, -Mathf.Pi, Mathf.Pi);
            st.Yaw += d * Math.Min(1, dt * 13);
        }
        float shot = (float)Math.Max(0, u.AttackAnim);
        if (shot > st.Shot + 0.05f) st.Swing = 0;
        else if (st.Swing >= 0) st.Swing += dt;
        st.Shot = shot;
        if (st.Swing > STRIKE + m.After) st.Swing = -1;
    }

    /// <summary>What somebody is seen doing: clip and moment.</summary>
    protected (string clip, float at, int mode) Doing(Unit u, UnitLook st, FigureModel m, float clock)
    {
        bool swings = st.Swing >= 0 && !u.Moving;
        if (swings || InCombat(u))
        {
            float at = 0;
            if (swings) at = st.Swing < STRIKE ? Mathf.Lerp(STRUCK, LANDED, st.Swing / STRIKE) : Mathf.Lerp(LANDED, 1, (st.Swing - STRIKE) / m.After);
            else if (u.AttackAnim <= 0)
            {
                float k = Math.Clamp(1 - (float)u.Cooldown / m.Lead, 0, 1);
                at = STRUCK * k * k * (3 - 2 * k);
            }
            return ("Attack", at, 1);
        }
        if (m.Works && u.IsHammering) return ("Work", (float)(u.WorkAnim / 0.55) % 1, 2);
        bool loaded = m.Works && u.Carry != Res.None;
        if (u.Moving) return (loaded ? "Haul" : "Walk", ((float)u.WalkAnim / m.Stride + st.Seed) % 1, loaded ? 4 : 3);
        string rest = loaded ? "Load" : "Idle";
        return (rest, (clock / m.Clips[rest].Seconds + st.Seed) % 1, loaded ? 6 : 5);
    }

    /// <summary>0 the axe, 1 the pick, 2 a sack of gold, 3 logs.</summary>
    protected static int ToolOf(Unit u)
    {
        if (u.Carry != Res.None) return u.Carry == Res.Gold ? 2 : 3;
        var job = u.Order?.Type == OrderType.Harvest ? u.Order : u.LastHarvest;
        return job?.Res == Res.Wood ? 0 : 1;
    }

    public abstract void Draw(float alpha, float dt, float clock);
    public abstract void Bury(in GameEvent e);

    protected void Forget()
    {
        if (frame % 300 != 0) return;
        var gone = new List<int>();
        foreach (var (id, _) in Looks) if (battle.Game.Get(id) == null) gone.Add(id);
        foreach (int id in gone) Looks.Remove(id);
    }
}

public sealed partial class Crowd : CrowdBase
{
    sealed class Kinds
    {
        public FigureModel Model;
        public Swarm Near, Far; // the full mesh, and the light one, which also casts the shadow for both
    }

    sealed class Body
    {
        public Kinds Kind;
        public Vector3 At;
        public float Yaw, T;
        public Color Team;
        public float Row, Tool;
    }

    readonly Dictionary<(string, string), Kinds> kinds = [];
    readonly List<Body> bodies = [];

    public Crowd(Battle battle) : base(battle)
    {
        Name = "Crowd";
    }

    Kinds Of(string faction, string type)
    {
        if (kinds.TryGetValue((faction, type), out var k)) return k;
        var model = FigureModel.Of(faction, type);
        var box = new Aabb(new Vector3(-10, -2, -10), new Vector3(battle.Game.Map.W + 20, 6, battle.Game.Map.H + 20));
        k = new Kinds { Model = model, Near = new Swarm(model.Full, 64, box), Far = new Swarm(model.Light, 64, box) };
        k.Near.Node.CastShadow = GeometryInstance3D.ShadowCastingSetting.Off;
        AddChild(k.Near.Node);
        AddChild(k.Far.Node);
        return kinds[(faction, type)] = k;
    }

    public override void Bury(in GameEvent e)
    {
        if (!Looks.TryGetValue(e.Id, out var st) || !st.Seen) return;
        bodies.Add(new Body { Kind = Of(e.Faction, e.Unit), At = new Vector3(st.X, st.Y, st.Z), Yaw = st.Yaw, Team = Look.TeamPaint(e.Owner), Row = st.Row, Tool = 1 });
        if (bodies.Count > 160) bodies.RemoveAt(0);
    }

    public override void Draw(float alpha, float dt, float clock)
    {
        frame++;
        foreach (var k in kinds.Values) k.Near.Begin();
        var paint = new[] { Look.TeamPaint(0), Look.TeamPaint(1) };
        var view = battle.Rig.View;
        Drawn = 0;
        foreach (var u in battle.Game.Units)
        {
            if (!Looks.TryGetValue(u.Id, out var st)) continue;
            var k = Of(u.Faction, u.Type);
            Follow(u, st, k.Model, alpha, dt);
            st.Seen = !u.Hidden && !u.Dead && battle.Sees(u);
            if (!st.Seen) continue;
            st.Y = battle.Land.Height(st.X, st.Z);
            var (clip, at, mode) = Doing(u, st, k.Model, clock);
            if (mode != st.Mode)
            {
                st.From = st.Row;
                st.Share = st.Mode == 0 ? 0 : 1;
                st.Mode = mode;
            }
            st.Share = Math.Max(0, st.Share - dt / 0.16f);
            st.Row = k.Model.Row(clip, at);
            if (mode == 2)
            {
                int beat = (int)(u.WorkAnim / 0.55);
                if (beat > st.Beat && st.Beat >= 0) battle.Puffs.Chips(new Vector3(st.X, st.Y + 0.45f, st.Z) + new Vector3(Mathf.Sin(st.Yaw), 0, Mathf.Cos(st.Yaw)) * 0.45f);
                st.Beat = beat;
            }
            else st.Beat = -1;
            if (!view.Holds(st.X, st.Y + 0.5f, st.Z, 1.6f)) continue;
            Drawn++;
            var c = paint[u.Owner];
            c.A = Math.Clamp((float)u.Flash / 0.12f, 0, 1);
            k.Near.Add(new Transform3D(new Basis(Vector3.Up, st.Yaw), new Vector3(st.X, st.Y, st.Z)), c, st.Row, st.From, st.Share * st.Share * (3 - 2 * st.Share), k.Model.Works ? ToolOf(u) : -1);
        }
        for (int i = bodies.Count - 1; i >= 0; i--)
        {
            var b = bodies[i];
            b.T += dt;
            if (b.T > 14)
            {
                bodies.RemoveAt(i);
                continue;
            }
            float fall = Math.Min(1, b.T / 0.42f);
            float sink = Math.Max(0, b.T - 9) * 0.09f;
            var basis = new Basis(Vector3.Up, b.Yaw) * new Basis(Vector3.Right, -1.45f * fall * fall);
            c_ = b.Team;
            c_.A = 0;
            if (view.Holds(b.At.X, b.At.Y, b.At.Z, 1.6f)) b.Kind.Near.Add(new Transform3D(basis, b.At + Vector3.Up * (0.09f * fall - sink)), c_, b.Row, b.Row, 0, b.Tool);
        }
        bool far = Settings.Quality == 0 || Drawn > Settings.FullFigures || battle.Rig.Distance > 34;
        DrawnTriangles = 0;
        foreach (var k in kinds.Values)
        {
            k.Far.CopyFrom(k.Near);
            k.Far.Node.CastShadow = !Settings.Shadows ? GeometryInstance3D.ShadowCastingSetting.Off : far ? GeometryInstance3D.ShadowCastingSetting.On : GeometryInstance3D.ShadowCastingSetting.ShadowsOnly;
            k.Far.End();
            if (far) k.Near.Count = 0;
            k.Near.End();
            if (!far || Settings.Shadows) { }
        }
        Forget();
    }

    Color c_;
}

/// <summary>A skeleton, an animation player and a mesh for each figure: the usual way in Godot.</summary>
public sealed partial class SkeletonCrowd : CrowdBase
{
    sealed class Puppet
    {
        public Node3D Root;
        public AnimationPlayer Player;
        public MeshInstance3D Full, Light;
        public FigureModel Model;
        public int Seen;
    }

    readonly Dictionary<int, Puppet> puppets = [];
    readonly Dictionary<FigureModel, ShaderMaterial> paint = [];

    public SkeletonCrowd(Battle battle) : base(battle)
    {
        Name = "SkeletonCrowd";
    }

    public override void Bury(in GameEvent e) { }

    public override void Draw(float alpha, float dt, float clock)
    {
        frame++;
        Drawn = 0;
        var view = battle.Rig.View;
        bool far = Settings.Quality == 0 || puppets.Count > Settings.FullFigures;
        foreach (var u in battle.Game.Units)
        {
            if (!Looks.TryGetValue(u.Id, out var st)) continue;
            var m = FigureModel.Of(u.Faction, u.Type);
            Follow(u, st, m, alpha, dt);
            if (u.Hidden || u.Dead || !view.Holds(st.X, 0.5f, st.Z, 1.6f)) continue;
            st.Y = battle.Land.Height(st.X, st.Z);
            if (!puppets.TryGetValue(u.Id, out var p))
            {
                p = new Puppet { Root = m.Scene.Instantiate<Node3D>(), Model = m };
                p.Player = (AnimationPlayer)p.Root.FindChild("AnimationPlayer");
                p.Full = (MeshInstance3D)p.Root.FindChild("Full");
                p.Light = (MeshInstance3D)p.Root.FindChild("Light");
                if (!paint.TryGetValue(m, out var material))
                {
                    paint[m] = material = Look.Make("figure_bones");
                    material.SetShaderParameter("skin", m.Skin);
                }
                foreach (var mesh in new[] { p.Full, p.Light })
                {
                    mesh.MaterialOverride = material;
                    mesh.SetInstanceShaderParameter("team", Look.Team(u.Owner));
                }
                p.Full.CastShadow = GeometryInstance3D.ShadowCastingSetting.Off;
                puppets[u.Id] = p;
                AddChild(p.Root);
            }
            p.Seen = frame;
            p.Root.Visible = true;
            p.Root.Transform = new Transform3D(new Basis(Vector3.Up, st.Yaw), new Vector3(st.X, st.Y, st.Z));
            p.Full.Visible = !far;
            p.Light.CastShadow = !Settings.Shadows ? GeometryInstance3D.ShadowCastingSetting.Off : far ? GeometryInstance3D.ShadowCastingSetting.On : GeometryInstance3D.ShadowCastingSetting.ShadowsOnly;
            var (clip, at, mode) = Doing(u, st, m, clock);
            if (mode != st.Mode)
            {
                st.Mode = mode;
                p.Player.Play(clip, 0.16);
                p.Player.SpeedScale = 0;
            }
            p.Player.Seek(at * m.Clips[clip].Seconds, true);
            Drawn++;
        }
        List<int> gone = null;
        foreach (var (id, p) in puppets)
        {
            if (p.Seen == frame) continue;
            p.Root.Visible = false;
            if (battle.Game.Get(id) == null) (gone ??= []).Add(id);
        }
        if (gone != null)
            foreach (int id in gone)
            {
                puppets[id].Root.QueueFree();
                puppets.Remove(id);
            }
        Forget();
    }
}
