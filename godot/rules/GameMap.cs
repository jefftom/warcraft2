// The tiles: the first half of src/map.js. The random lands are in MapMaker.cs.
using System;
using System.Collections.Generic;
using System.Linq;

namespace Kop.Rules;

public enum T : byte { Grass, Tree, Water, Rock, Stump, Dirt }

public sealed class GameMap
{
    public readonly int W, H;
    public readonly T[] Tiles;
    public readonly byte[] Wood, Variant;
    /// <summary>Tiles whose terrain has changed; the view empties this.</summary>
    public readonly List<int> Dirty = [];
    public string Season = "summer"; // only a matter of looks
    ushort[] regions;

    public GameMap(int w, int h)
    {
        W = w;
        H = h;
        Tiles = new T[w * h];
        Wood = new byte[w * h];
        Variant = new byte[w * h];
    }

    public bool InBounds(int x, int y) => x >= 0 && y >= 0 && x < W && y < H;
    public T Get(int x, int y) => InBounds(x, y) ? Tiles[y * W + x] : T.Rock;
    public bool IsTree(int x, int y) => Get(x, y) == T.Tree;
    public bool IsSea(int x, int y) => Get(x, y) == T.Water;
    public bool IsWalkable(int x, int y) => Get(x, y) is T.Grass or T.Stump or T.Dirt;

    // 0: nothing gets through, 1: land, 2: sea.
    static int KindOf(T t) => t == T.Rock ? 0 : t == T.Water ? 2 : 1;

    public void Set(int x, int y, T t)
    {
        if (!InBounds(x, y)) return;
        int i = y * W + x;
        if (KindOf(Tiles[i]) != KindOf(t)) regions = null;
        Tiles[i] = t;
        Wood[i] = t == T.Tree ? (byte)RuleData.Current.TreeWood : (byte)0;
        Dirty.Add(i);
    }

    /// <summary>The same number for all tiles of one island or one sea, and 0 for rock. Woods can be felled, so they count as land.</summary>
    public int Region(int x, int y)
    {
        if (!InBounds(x, y)) return 0;
        if (regions == null) FindRegions();
        return regions[y * W + x];
    }

    void FindRegions()
    {
        regions = new ushort[W * H];
        var stack = new Stack<int>();
        ushort next = 0;
        for (int i = 0; i < regions.Length; i++)
        {
            int kind = KindOf(Tiles[i]);
            if (regions[i] != 0 || kind == 0) continue;
            regions[i] = ++next;
            stack.Push(i);
            while (stack.Count > 0)
            {
                int c = stack.Pop();
                int x = c % W;
                void Visit(int n)
                {
                    if (regions[n] != 0 || KindOf(Tiles[n]) != kind) return;
                    regions[n] = next;
                    stack.Push(n);
                }
                if (x > 0) Visit(c - 1);
                if (x < W - 1) Visit(c + 1);
                if (c >= W) Visit(c - W);
                if (c < W * (H - 1)) Visit(c + W);
            }
        }
    }

    public void ResetRegions() => regions = null;
}
