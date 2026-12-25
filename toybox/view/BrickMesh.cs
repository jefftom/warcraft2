// Meshes of loose bricks (tools/brickfile.mjs): every corner knows which brick it belongs to.
using System;
using Godot;

namespace Kop;

/// <summary>
/// A full mesh and a light one without studs and faces. CUSTOM0: the brick's middle and a number of its own.
/// CUSTOM1: which way up it lies flat. CUSTOM2: color and kind. UV: bone, half its height. UV2: shade, which one of all it is from below.
/// </summary>
public static class BrickMesh
{
    const Mesh.ArrayFormat FORMAT = (Mesh.ArrayFormat)(((long)Mesh.ArrayCustomFormat.RgbaFloat << (int)Mesh.ArrayFormat.FormatCustom0Shift) | ((long)Mesh.ArrayCustomFormat.RgbaFloat << (int)Mesh.ArrayFormat.FormatCustom1Shift) | ((long)Mesh.ArrayCustomFormat.Rgba8Unorm << (int)Mesh.ArrayFormat.FormatCustom2Shift));

    public static (ArrayMesh full, ArrayMesh light) Load(string path)
    {
        var data = FileAccess.GetFileAsBytes(path).AsSpan();
        int bricks = BitConverter.ToInt32(data[8..]), corners = BitConverter.ToInt32(data[12..]), lightCorners = BitConverter.ToInt32(data[16..]);
        int ends = BitConverter.ToInt32(data[20..]), lightEnds = BitConverter.ToInt32(data[24..]);
        float scale = BitConverter.ToSingle(data[28..]);
        var table = System.Runtime.InteropServices.MemoryMarshal.Cast<byte, float>(data.Slice(32, bricks * 48));
        var rows = data.Slice(32 + bricks * 48, corners * 16);
        var tri = System.Runtime.InteropServices.MemoryMarshal.Cast<byte, ushort>(data.Slice(32 + bricks * 48 + corners * 16, ends * 2));
        return (Build(table, rows, tri, corners, ends, scale), Build(table, rows, tri, lightCorners, lightEnds, scale));
    }

    static ArrayMesh Build(ReadOnlySpan<float> table, ReadOnlySpan<byte> rows, ReadOnlySpan<ushort> tri, int n, int ends, float scale)
    {
        var (pos, nor, uv, uv2) = (new Vector3[n], new Vector3[n], new Vector2[n], new Vector2[n]);
        var (middle, lies, paint) = (new float[n * 4], new float[n * 4], new byte[n * 4]);
        for (int i = 0; i < n; i++)
        {
            var r = rows.Slice(i * 16, 16);
            var b = table.Slice(BitConverter.ToUInt16(r[6..]) * 12, 12);
            pos[i] = new Vector3(BitConverter.ToInt16(r), BitConverter.ToInt16(r[2..]), BitConverter.ToInt16(r[4..])) * scale;
            nor[i] = new Vector3((sbyte)r[8], (sbyte)r[9], (sbyte)r[10]).Normalized();
            uv[i] = new Vector2(b[10], b[8]);
            uv2[i] = new Vector2(r[11] / 255f, b[9]);
            b[..4].CopyTo(middle.AsSpan(i * 4));
            b.Slice(4, 4).CopyTo(lies.AsSpan(i * 4));
            r.Slice(12, 3).CopyTo(paint.AsSpan(i * 4));
            paint[i * 4 + 3] = (byte)(r[15] * 16 + 6);
        }
        var index = new int[ends];
        // Godot's front faces go the other way round.
        for (int i = 0; i < ends; i += 3) (index[i], index[i + 1], index[i + 2]) = (tri[i], tri[i + 2], tri[i + 1]);
        var a = new Godot.Collections.Array();
        a.Resize((int)Mesh.ArrayType.Max);
        a[(int)Mesh.ArrayType.Vertex] = pos;
        a[(int)Mesh.ArrayType.Normal] = nor;
        a[(int)Mesh.ArrayType.TexUV] = uv;
        a[(int)Mesh.ArrayType.TexUV2] = uv2;
        a[(int)Mesh.ArrayType.Custom0] = middle;
        a[(int)Mesh.ArrayType.Custom1] = lies;
        a[(int)Mesh.ArrayType.Custom2] = paint;
        a[(int)Mesh.ArrayType.Index] = index;
        var mesh = new ArrayMesh();
        mesh.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, a, null, null, FORMAT);
        return mesh;
    }
}
