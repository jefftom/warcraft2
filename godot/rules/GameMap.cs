// Tiles, and the generator of the open mainland with two starts: src/map.js.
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

public sealed class Land
{
    public GameMap Map;
    public Rect[] Starts;
    public List<Rect> Mines;
}

public static class MapMaker
{
    static void Stamp(GameMap map, Rng rng, double cx, double cy, double r, T type)
    {
        int R = (int)Math.Ceiling(r + 1);
        for (int y = (int)Math.Floor(cy) - R; y <= (int)Math.Ceiling(cy) + R; y++)
            for (int x = (int)Math.Floor(cx) - R; x <= (int)Math.Ceiling(cx) + R; x++)
            {
                if (!map.InBounds(x, y)) continue;
                double d = Util.Length(x - cx, y - cy);
                if (d <= r + (rng.Next() - 0.5) * 1.4) map.Tiles[y * map.W + x] = type;
            }
    }

    static void ClearCircle(GameMap map, double cx, double cy, double r, T type = T.Grass)
    {
        double R = Math.Ceiling(r);
        for (int y = (int)Math.Floor(cy - R); y <= (int)Math.Ceiling(cy + R); y++)
            for (int x = (int)Math.Floor(cx - R); x <= (int)Math.Ceiling(cx + R); x++)
                if (map.InBounds(x, y) && Util.Length(x - cx, y - cy) <= r) map.Tiles[y * map.W + x] = type;
    }

    static Rect Mirror(GameMap map, in Rect r) => new(map.W - r.W - r.X, map.H - r.H - r.Y, r.W, r.H);

    static bool[] Reachable(GameMap map, int sx, int sy, IEnumerable<Rect> solids)
    {
        var blocked = new bool[map.W * map.H];
        foreach (var r in solids)
            for (int y = r.Y; y < r.Y + r.H; y++) for (int x = r.X; x < r.X + r.W; x++) blocked[y * map.W + x] = true;
        var seen = new bool[map.W * map.H];
        var queue = new Stack<int>();
        queue.Push(sy * map.W + sx);
        seen[sy * map.W + sx] = true;
        while (queue.Count > 0)
        {
            int i = queue.Pop();
            int x = i % map.W, y = i / map.W;
            for (int dy = -1; dy <= 1; dy++)
                for (int dx = -1; dx <= 1; dx++)
                {
                    int nx = x + dx, ny = y + dy;
                    if (!map.InBounds(nx, ny)) continue;
                    int ni = ny * map.W + nx;
                    if (seen[ni] || blocked[ni] || !map.IsWalkable(nx, ny)) continue;
                    if (dx != 0 && dy != 0 && !(map.IsWalkable(nx, y) && map.IsWalkable(x, ny))) continue;
                    seen[ni] = true;
                    queue.Push(ni);
                }
        }
        return seen;
    }

    static bool Touches(GameMap map, bool[] seen, in Rect r)
    {
        for (int y = r.Y - 1; y <= r.Y + r.H; y++)
            for (int x = r.X - 1; x <= r.X + r.W; x++)
                if (map.InBounds(x, y) && seen[y * map.W + x]) return true;
        return false;
    }

    static void Carve(GameMap map, double ax, double ay, double bx, double by)
    {
        int steps = (int)Math.Ceiling(Util.Length(bx - ax, by - ay));
        for (int s = 0; s <= steps; s++)
        {
            int x = Util.Round(ax + (bx - ax) * s / steps);
            int y = Util.Round(ay + (by - ay) * s / steps);
            for (int oy = -1; oy <= 1; oy++)
                for (int ox = -1; ox <= 1; ox++)
                    if (map.InBounds(x + ox, y + oy) && !map.IsWalkable(x + ox, y + oy)) map.Tiles[(y + oy) * map.W + x + ox] = T.Grass;
        }
    }

    static (double x, double y) Centre(in Rect r) => (r.X + r.W / 2.0 - 0.5, r.Y + r.H / 2.0 - 0.5);

    /// <summary>Open country with woods, ponds and rocks, and a start in each of two opposite corners.</summary>
    public static Land Mainland(Rng rng, int size)
    {
        int w = size, h = size;
        var map = new GameMap(w, h);
        for (int i = 0; i < w * h; i++) map.Variant[i] = (byte)Math.Floor(rng.Next() * 256);
        for (int y = 0; y < h; y++)
            for (int x = 0; x < w; x++)
            {
                int edge = Math.Min(Math.Min(x, y), Math.Min(w - 1 - x, h - 1 - y));
                if (edge < 2 + rng.Next() * 2.2) map.Tiles[y * w + x] = T.Tree;
            }
        double area = w * h;
        for (int i = 0; i < area / 170; i++) Stamp(map, rng, rng.Next() * w, rng.Next() * h, 1.5 + rng.Next() * 4, T.Tree);
        for (int i = 0; i < area / 1600; i++) Stamp(map, rng, 10 + rng.Next() * (w - 20), 10 + rng.Next() * (h - 20), 2.2 + rng.Next() * 2.5, T.Water);
        for (int i = 0; i < area / 1300; i++) Stamp(map, rng, rng.Next() * w, rng.Next() * h, 0.8 + rng.Next() * 1.3, T.Rock);
        for (int i = 0; i < area / 260; i++) Stamp(map, rng, rng.Next() * w, rng.Next() * h, 0.6 + rng.Next() * 1.8, T.Dirt);

        var human = RuleData.Current.Factions["human"].Buildings;
        int th = human["townhall"].Size, ms = human["goldmine"].Size;
        var home = new Rect(7 + rng.Int(0, 2), 7 + rng.Int(0, 2), th, th);
        bool mineRight = rng.Next() < 0.5;
        var homeMine = mineRight
            ? new Rect(home.X + th + 4, home.Y + rng.Int(0, 1), ms, ms)
            : new Rect(home.X + rng.Int(0, 1), home.Y + th + 4, ms, ms);
        // For four players there is one in the middle; its place is drawn all the same.
        rng.Int(-2, 2);
        rng.Int(-2, 2);
        var expansions = new List<Rect>
        {
            new(w - 15 + rng.Int(-1, 1), 7 + rng.Int(-1, 2), ms, ms),
            new(w / 2 - 13 + rng.Int(-2, 2), h / 2 - 8 + rng.Int(-1, 1), ms, ms),
        };
        Rect[] Copies(Rect r) => [r, Mirror(map, r)];
        var taken = new List<Rect>();
        taken.AddRange(Copies(home));
        taken.AddRange(Copies(homeMine));
        expansions = expansions.Where(e =>
        {
            var all = Copies(e);
            for (int i = 0; i < all.Length; i++)
            {
                if (taken.Any(b => Util.Dist(all[i], b) < 2)) return false;
                for (int j = 0; j < i; j++) if (Util.Dist(all[i], all[j]) < 2) return false;
            }
            taken.AddRange(all);
            return true;
        }).ToList();

        var bc = Centre(home);
        ClearCircle(map, bc.x, bc.y, 7.5);
        var mc = Centre(homeMine);
        ClearCircle(map, mc.x, mc.y, 3.2);
        ClearCircle(map, mc.x, mc.y, 2.2, T.Dirt);
        foreach (var e in expansions)
        {
            var ec = Centre(e);
            ClearCircle(map, ec.x, ec.y, 4.5);
            ClearCircle(map, ec.x, ec.y, 2.2, T.Dirt);
        }
        double woodX = mineRight ? bc.x - 1 : bc.x + 9;
        double woodY = mineRight ? bc.y + 9.5 : bc.y - 1;
        Stamp(map, rng, woodX, woodY, 2.6, T.Tree);

        int N = w * h;
        for (int i = 0; i < N / 2.0; i++) map.Tiles[N - 1 - i] = map.Tiles[i];

        var starts = Copies(home);
        var mines = new List<Rect> { homeMine };
        mines.AddRange(expansions);
        foreach (var m in new List<Rect>(mines)) mines.Add(Mirror(map, m));

        for (int attempt = 0; attempt < 6; attempt++)
        {
            int stx = home.X + th, sty = home.Y + th;
            if (!map.IsWalkable(stx, sty)) map.Tiles[sty * w + stx] = T.Grass;
            var seen = Reachable(map, stx, sty, starts.Concat(mines));
            var targets = starts.Skip(1).Concat(mines).Where(r => !Touches(map, seen, r)).ToList();
            if (targets.Count == 0) break;
            foreach (var t in targets)
            {
                var from = Copies(home);
                var to = Copies(t);
                for (int i = 0; i < to.Length; i++)
                {
                    var a = Centre(from[i]);
                    var b = Centre(to[i]);
                    Carve(map, a.x, a.y, b.x, b.y);
                }
            }
            for (int i = 0; i < N / 2.0; i++)
            {
                int j = N - 1 - i;
                bool Open(int k) => map.IsWalkable(k % w, k / w);
                if (Open(i) != Open(j)) map.Tiles[i] = map.Tiles[j] = T.Grass;
            }
        }
        for (int i = 0; i < N; i++) map.Wood[i] = map.Tiles[i] == T.Tree ? (byte)RuleData.Current.TreeWood : (byte)0;
        map.ResetRegions();
        return new Land { Map = map, Starts = starts, Mines = mines };
    }

    /// <summary>A meadow with a rim of trees, for trying out large battles.</summary>
    public static GameMap Meadow(Rng rng, int size)
    {
        var map = new GameMap(size, size);
        for (int i = 0; i < size * size; i++) map.Variant[i] = (byte)Math.Floor(rng.Next() * 256);
        for (int y = 0; y < size; y++)
            for (int x = 0; x < size; x++)
            {
                int edge = Math.Min(Math.Min(x, y), Math.Min(size - 1 - x, size - 1 - y));
                if (edge < 3 + rng.Next() * 3) map.Tiles[y * size + x] = T.Tree;
            }
        for (int i = 0; i < size / 8; i++) Stamp(map, rng, rng.Next() * size, rng.Next() * size, 0.6 + rng.Next() * 1.8, T.Dirt);
        for (int i = 0; i < size * size; i++) map.Wood[i] = map.Tiles[i] == T.Tree ? (byte)RuleData.Current.TreeWood : (byte)0;
        return map;
    }
}
