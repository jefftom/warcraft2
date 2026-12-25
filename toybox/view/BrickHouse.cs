// Reads the buildings of toy bricks that tools/export_bricks.mjs writes: what lies where in the file is said there.
using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Runtime.InteropServices;
using System.Text.Json;
using Godot;

namespace Kop;

/// <summary>The meshes of a building, or of anything else that is put together brick by brick.</summary>
public sealed class BrickHouse
{
    /// <summary>
    /// `Seen` is what one sees once it stands, `Hidden` the faces that touch each other and only show while
    /// bricks fly, `Shade` a simple shape for the shadow. Whatever moves by itself is a part of its own.
    /// </summary>
    public sealed record Part(string Name, Vector3 At, ArrayMesh Seen, ArrayMesh Hidden, ArrayMesh Shade);

    sealed class Head
    {
        public int bricks { get; set; }
        public JsonElement[][] colors { get; set; }
        public Piece[] parts { get; set; }
    }

    sealed class Piece
    {
        public string name { get; set; }
        public float[] at { get; set; }
        public float[] low { get; set; }
        public float[] size { get; set; }
        public int corners { get; set; }
        public int faces { get; set; }
        public int studs { get; set; }
        public int hidden { get; set; }
        public int shade { get; set; }
        public int shadeFaces { get; set; }
    }

    public Part[] Parts;
    /// <summary>How many bricks it is made of.</summary>
    public int Bricks;
    /// <summary>The colors most of its bricks have, for loose ones that fly about.</summary>
    public Color[] Colors;

    static readonly Dictionary<string, BrickHouse> known = [];

    public static BrickHouse Load(string file)
    {
        if (known.TryGetValue(file, out var h)) return h;
        return known[file] = new BrickHouse(file);
    }

    byte[] all;
    int at;

    ReadOnlySpan<T> Next<T>(int n) where T : unmanaged
    {
        int bytes = n * Marshal.SizeOf<T>();
        var s = MemoryMarshal.Cast<byte, T>(all.AsSpan(at, bytes));
        at += (bytes + 3) & ~3;
        return s;
    }

    BrickHouse(string file)
    {
        using (var packed = new ZLibStream(new MemoryStream(Godot.FileAccess.GetFileAsBytes(file)), CompressionMode.Decompress))
        {
            var o = new MemoryStream();
            packed.CopyTo(o);
            all = o.ToArray();
        }
        int length = (int)Next<uint>(1)[0];
        var head = JsonSerializer.Deserialize<Head>(all.AsSpan(at, length));
        at += length;
        Bricks = head.bricks;
        var paint = new Color[head.colors.Length];
        var kinds = new byte[head.colors.Length];
        for (int i = 0; i < paint.Length; i++) (paint[i], kinds[i]) = (new Color(head.colors[i][0].GetString()), (byte)head.colors[i][1].GetInt32());
        // middle, half size, order, loose
        var bricks = Next<float>(Bricks * 8).ToArray();
        var used = new int[paint.Length];
        Parts = new Part[head.parts.Length];
        for (int i = 0; i < Parts.Length; i++)
        {
            var p = head.parts[i];
            var pos = Places(p, p.corners);
            var n = Next<sbyte>(p.corners * 3);
            var nor = new Vector3[p.corners];
            for (int k = 0; k < nor.Length; k++) nor[k] = new Vector3(n[k * 3], n[k * 3 + 1], n[k * 3 + 2]).Normalized();
            var color = Next<byte>(p.corners);
            var light = Next<byte>(p.corners);
            var stud = Next<byte>(p.corners);
            var brick = Next<ushort>(p.corners);
            var col = new Color[p.corners];
            var kind = new byte[p.corners];
            for (int k = 0; k < col.Length; k++)
            {
                col[k] = paint[color[k]] with { A = light[k] / 255f };
                kind[k] = kinds[color[k]];
                used[color[k]]++;
            }
            var (middles, rest, halves) = About(brick, bricks, kind, stud);
            var faces = Ints(p.faces);
            var hidden = Ints(p.hidden);
            var lods = new Godot.Collections.Dictionary();
            // From far away nobody misses the studs.
            if (p.studs > 0 && p.studs < p.faces) lods[0.03f] = faces[..^p.studs];
            var seen = Make(pos, nor, col, middles, rest, halves, faces, lods);
            var under = p.hidden > 0 ? Make(pos, nor, col, middles, rest, halves, hidden, null) : null;
            var shadePos = Places(p, p.shade);
            var shadeBrick = Next<ushort>(p.shade);
            var shadeFaces = Ints(p.shadeFaces);
            ArrayMesh shade = null;
            if (p.shadeFaces > 0)
            {
                (middles, rest, halves) = About(shadeBrick, bricks, null, null);
                shade = Make(shadePos, null, null, middles, rest, halves, shadeFaces, null);
            }
            Parts[i] = new Part(p.name, new Vector3(p.at[0], p.at[1], p.at[2]), seen, under, shade);
        }
        var order = new int[used.Length];
        for (int i = 0; i < order.Length; i++) order[i] = i;
        Array.Sort(order, (a, b) => used[b] - used[a]);
        Colors = Array.ConvertAll(order[..Math.Min(5, order.Length)], i => kinds[i] == 1 ? new Color(1, 0, 1) : paint[i]);
        all = null;
    }

    Vector3[] Places(Piece p, int n)
    {
        var v = Next<ushort>(n * 3);
        var pos = new Vector3[n];
        for (int k = 0; k < n; k++) pos[k] = new Vector3(p.low[0] + v[k * 3] / 65535f * p.size[0], p.low[1] + v[k * 3 + 1] / 65535f * p.size[1], p.low[2] + v[k * 3 + 2] / 65535f * p.size[2]);
        return pos;
    }

    int[] Ints(int n) => MemoryMarshal.Cast<uint, int>(Next<uint>(n)).ToArray();

    /// <summary>What every corner knows of its brick; see shaders/bricks.gdshaderinc.</summary>
    static (byte[], byte[], byte[]) About(ReadOnlySpan<ushort> brick, float[] bricks, byte[] kind, ReadOnlySpan<byte> stud)
    {
        var middles = new byte[brick.Length * 8];
        var rest = new byte[brick.Length * 4];
        var halves = new byte[brick.Length * 4];
        var half = MemoryMarshal.Cast<byte, Half>(middles);
        for (int k = 0; k < brick.Length; k++)
        {
            int b = brick[k] * 8;
            half[k * 4] = (Half)bricks[b];
            half[k * 4 + 1] = (Half)bricks[b + 1];
            half[k * 4 + 2] = (Half)bricks[b + 2];
            half[k * 4 + 3] = (Half)bricks[b + 6];
            rest[k * 4] = (byte)(Look.Hash(brick[k] * 13 + 7) * 255);
            rest[k * 4 + 1] = kind == null ? (byte)0 : (byte)(kind[k] * 16 + 8);
            rest[k * 4 + 2] = (byte)(bricks[b + 7] * 255);
            rest[k * 4 + 3] = stud.IsEmpty ? (byte)0 : (byte)(stud[k] * 255);
            for (int c = 0; c < 3; c++) halves[k * 4 + c] = (byte)Math.Clamp(bricks[b + 3 + c] / 1.5f * 255, 1, 255);
            halves[k * 4 + 3] = (byte)(Look.Hash(brick[k] * 31 + 3) * 255);
        }
        return (middles, rest, halves);
    }

    static ArrayMesh Make(Vector3[] pos, Vector3[] nor, Color[] col, byte[] middles, byte[] rest, byte[] halves, int[] faces, Godot.Collections.Dictionary lods)
    {
        var a = new Godot.Collections.Array();
        a.Resize((int)Mesh.ArrayType.Max);
        a[(int)Mesh.ArrayType.Vertex] = pos;
        if (nor != null) a[(int)Mesh.ArrayType.Normal] = nor;
        if (col != null) a[(int)Mesh.ArrayType.Color] = col;
        a[(int)Mesh.ArrayType.Custom0] = middles;
        a[(int)Mesh.ArrayType.Custom1] = rest;
        a[(int)Mesh.ArrayType.Custom2] = halves;
        // Three.js runs round a face the other way.
        for (int i = 0; i < faces.Length; i += 3) (faces[i + 1], faces[i + 2]) = (faces[i + 2], faces[i + 1]);
        if (lods != null)
            foreach (var k in lods.Keys)
            {
                var l = lods[k].AsInt32Array();
                for (int i = 0; i < l.Length; i += 3) (l[i + 1], l[i + 2]) = (l[i + 2], l[i + 1]);
                lods[k] = l;
            }
        a[(int)Mesh.ArrayType.Index] = faces;
        var mesh = new ArrayMesh();
        long format = ((long)Mesh.ArrayCustomFormat.RgbaHalf << (int)Mesh.ArrayFormat.FormatCustom0Shift)
            | ((long)Mesh.ArrayCustomFormat.Rgba8Unorm << (int)Mesh.ArrayFormat.FormatCustom1Shift)
            | ((long)Mesh.ArrayCustomFormat.Rgba8Unorm << (int)Mesh.ArrayFormat.FormatCustom2Shift);
        if (nor != null) format |= (long)Mesh.ArrayFormat.FlagCompressAttributes;
        mesh.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, a, null, lods, (Mesh.ArrayFormat)format);
        return mesh;
    }
}
