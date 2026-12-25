// Random lands with a fair start for everybody: the second half of src/map.js, src/lands.js
// and src/islands.js. Every random number is drawn in the same order as there.
using System;
using System.Collections.Generic;
using System.Linq;

namespace Kop.Rules;

public sealed class Land
{
    public GameMap Map;
    public Rect[] Starts;
    public List<Rect> Mines;
    public List<Rect> Patches = [];
    public int MineGold; // 0 for the usual
}

public struct Spot(double x, double y)
{
    public double X = x, Y = y;
}

public static class MapMaker
{
    /// <summary>What a shape has to know about the first player's part, and may add to the land.</summary>
    sealed class Info
    {
        public bool Four;
        public Spot Base, HomeMine;
        public List<Spot> Expansions;
        public List<Rect> Taken;
        public Func<Rect, Rect[]> Copies;
        public Action Mirror;
        public readonly List<Rect> Mines = [], Patches = [];
    }

    sealed class Plan
    {
        public double Woods, Ponds, Rocks;
        public Func<int, int, Rng, bool, List<Rect>> Expansions;
        public Action<GameMap, Rng, Info> Shape;
    }

    public static readonly (string Id, string Label, string About)[] Kinds =
    [
        ("mainland", "Mainland", "Open country with woods and ponds."),
        ("river", "River", "A river between you, and only a few fords."),
        ("lake", "Lake", "Armies walk around it, fleets fight on it. There is oil in the water and gold on the island."),
        ("forest", "Forest", "Trails and clearings in deep woods. Axes make new ways."),
        ("mountains", "Mountains", "A ridge with two passes. Powder can open a third."),
        ("islands", "Islands", "Everyone on an island of their own. You will need ships."),
    ];

    static Plan PlanFor(string kind) => kind switch
    {
        "river" => new Plan { Woods = 1, Ponds = 0, Rocks = 0.8, Shape = River, Expansions = (w, h, rng, four) => four ? [At(w * 0.33 - 2, h * 0.33 - 2)] : [At(w * 0.6 + rng.Int(-1, 1), 8 + rng.Int(-1, 1)), At(w / 2.0 - 14, h / 2.0 - 7)] },
        "lake" => new Plan { Woods = 0.8, Ponds = 0, Rocks = 0.8, Shape = Lake, Expansions = (w, h, rng, four) => four ? [At(w / 2.0 - 8, 6 + rng.Int(-1, 1))] : [At(w - 13 + rng.Int(-1, 1), 9 + rng.Int(-1, 1)), At(w * 0.55, 6 + rng.Int(-1, 1))] },
        "forest" => new Plan { Woods = 0, Ponds = 0.4, Rocks = 0.5, Shape = Forest },
        "mountains" => new Plan { Woods = 0.8, Ponds = 0.6, Rocks = 1.6, Shape = Mountains, Expansions = (w, h, rng, four) => four ? [At(w * 0.33 - 2, h * 0.33 - 2)] : [At(w * 0.6 + rng.Int(-1, 1), 8 + rng.Int(-1, 1)), At(w / 2.0 - 14, h / 2.0 - 6)] },
        _ => new Plan { Woods = 1, Ponds = 1, Rocks = 1 },
    };

    public static Land Make(string kind, Rng rng, int size, int players) => kind == "islands" ? Islands(rng, size, players) : Mainland(rng, size, players, PlanFor(kind));

    // ---- brushes --------------------------------------------------------------------------

    static int HallSize => RuleData.Current.Factions["human"].Buildings["townhall"].Size;
    static int MineSize => RuleData.Current.Factions["human"].Buildings["goldmine"].Size;
    static int Floor(double v) => (int)Math.Floor(v);
    static int Ceil(double v) => (int)Math.Ceiling(v);
    static Rect At(double x, double y) => new(Util.Round(x), Util.Round(y), MineSize, MineSize);
    static Spot Centre(in Rect r) => new(r.X + r.W / 2.0 - 0.5, r.Y + r.H / 2.0 - 0.5);
    static bool Near(List<Rect> list, in Rect r, int d)
    {
        foreach (var t in list) if (Util.Dist(t, r) < d) return true;
        return false;
    }

    /// <summary>The same for a place between tiles.</summary>
    static bool Near(List<Rect> list, double x, double y, int d)
    {
        foreach (var r in list)
        {
            double dx = Math.Max(0, Math.Max(r.X - x, x - (r.X + r.W - 1))), dy = Math.Max(0, Math.Max(r.Y - y, y - (r.Y + r.H - 1)));
            if (Math.Max(dx, dy) < d) return true;
        }
        return false;
    }

    public static void Stamp(GameMap map, Rng rng, double cx, double cy, double r, T type)
    {
        int R = Ceil(r + 1);
        for (int y = Floor(cy) - R; y <= Ceil(cy) + R; y++)
            for (int x = Floor(cx) - R; x <= Ceil(cx) + R; x++)
            {
                if (!map.InBounds(x, y)) continue;
                double d = Util.Length(x - cx, y - cy);
                if (d <= r + (rng.Next() - 0.5) * 1.4) map.Tiles[y * map.W + x] = type;
            }
    }

    public static void ClearCircle(GameMap map, double cx, double cy, double r, T type = T.Grass)
    {
        double R = Math.Ceiling(r);
        for (int y = Floor(cy - R); y <= Ceil(cy + R); y++)
            for (int x = Floor(cx - R); x <= Ceil(cx + R); x++)
                if (map.InBounds(x, y) && Util.Length(x - cx, y - cy) <= r) map.Tiles[y * map.W + x] = type;
    }

    /// <summary>Rounds off single-tile spikes of a coast, and channels nobody could sail through.</summary>
    public static void Smooth(GameMap map)
    {
        for (int pass = 0; pass < 3; pass++)
        {
            var old = (T[])map.Tiles.Clone();
            for (int y = 1; y < map.H - 1; y++)
                for (int x = 1; x < map.W - 1; x++)
                {
                    int sea = 0;
                    for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) if (old[(y + dy) * map.W + x + dx] == T.Water) sea++;
                    int i = y * map.W + x;
                    if (old[i] == T.Water ? sea < 4 : sea > 5) map.Tiles[i] = old[i] == T.Water ? T.Grass : T.Water;
                }
        }
    }

    static Rect Mirror(GameMap map, in Rect r) => new(map.W - r.W - r.X, map.H - r.H - r.Y, r.W, r.H);

    static Rect[] CopiesOf(GameMap map, Rect r, bool four)
    {
        if (!four) return [r, Mirror(map, r)];
        var across = new Rect(map.W - r.W - r.X, r.Y, r.W, r.H);
        return [r, Mirror(map, r), across, Mirror(map, across)];
    }

    static void MirrorTiles(GameMap map, bool four)
    {
        int w = map.W, h = map.H, N = w * h;
        // Four starts: copy the left half onto the right half first.
        if (four) for (int y = 0; y < h; y++) for (int x = 0; x < w / 2.0; x++) map.Tiles[y * w + w - 1 - x] = map.Tiles[y * w + x];
        for (int i = 0; i < N / 2.0; i++) map.Tiles[N - 1 - i] = map.Tiles[i];
    }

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

    public static void Carve(GameMap map, double ax, double ay, double bx, double by)
    {
        int steps = Ceil(Util.Length(bx - ax, by - ay));
        if (steps == 0) return;
        for (int s = 0; s <= steps; s++)
        {
            int x = Util.Round(ax + (bx - ax) * s / steps);
            int y = Util.Round(ay + (by - ay) * s / steps);
            for (int oy = -1; oy <= 1; oy++)
                for (int ox = -1; ox <= 1; ox++)
                    if (map.InBounds(x + ox, y + oy) && !map.IsWalkable(x + ox, y + oy)) map.Tiles[(y + oy) * map.W + x + ox] = T.Grass;
        }
    }

    // ---- lands to walk on -----------------------------------------------------------------------

    /// <summary>Two starts in opposite corners, or four, one per corner.</summary>
    static Land Mainland(Rng rng, int size, int players, Plan plan)
    {
        bool four = players > 2;
        int w = size, h = size;
        var map = new GameMap(w, h);
        for (int i = 0; i < w * h; i++) map.Variant[i] = (byte)Floor(rng.Next() * 256);
        for (int y = 0; y < h; y++)
            for (int x = 0; x < w; x++)
            {
                int edge = Math.Min(Math.Min(x, y), Math.Min(w - 1 - x, h - 1 - y));
                if (edge < 2 + rng.Next() * 2.2) map.Tiles[y * w + x] = T.Tree;
            }
        double area = w * h;
        for (int i = 0; i < area / 170 * plan.Woods; i++) Stamp(map, rng, rng.Next() * w, rng.Next() * h, 1.5 + rng.Next() * 4, T.Tree);
        for (int i = 0; i < area / 1600 * plan.Ponds; i++) Stamp(map, rng, 10 + rng.Next() * (w - 20), 10 + rng.Next() * (h - 20), 2.2 + rng.Next() * 2.5, T.Water);
        for (int i = 0; i < area / 1300 * plan.Rocks; i++) Stamp(map, rng, rng.Next() * w, rng.Next() * h, 0.8 + rng.Next() * 1.3, T.Rock);
        for (int i = 0; i < area / 260; i++) Stamp(map, rng, rng.Next() * w, rng.Next() * h, 0.6 + rng.Next() * 1.8, T.Dirt);

        int th = HallSize, ms = MineSize;
        var home = new Rect(7 + rng.Int(0, 2), 7 + rng.Int(0, 2), th, th);
        bool mineRight = rng.Next() < 0.5;
        var homeMine = mineRight
            ? new Rect(home.X + th + 4, home.Y + rng.Int(0, 1), ms, ms)
            : new Rect(home.X + rng.Int(0, 1), home.Y + th + 4, ms, ms);
        var toCentre = new Rect(w / 2 - 13 + rng.Int(-2, 2), h / 2 - 11 + rng.Int(-2, 2), ms, ms);
        var expansions = plan.Expansions != null ? plan.Expansions(w, h, rng, four) : four ? [toCentre] :
        [
            new(w - 15 + rng.Int(-1, 1), 7 + rng.Int(-1, 2), ms, ms),
            new(w / 2 - 13 + rng.Int(-2, 2), h / 2 - 8 + rng.Int(-1, 1), ms, ms),
        ];

        Rect[] Copies(Rect r) => CopiesOf(map, r, four);
        // On a tiny map there may be no room for more mines than the first ones.
        var taken = new List<Rect>();
        taken.AddRange(Copies(home));
        taken.AddRange(Copies(homeMine));
        expansions = expansions.Where(e =>
        {
            var all = Copies(e);
            for (int i = 0; i < all.Length; i++)
            {
                if (Near(taken, all[i], 2)) return false;
                for (int j = 0; j < i; j++) if (Util.Dist(all[i], all[j]) < 2) return false;
            }
            taken.AddRange(all);
            return true;
        }).ToList();

        var bc = Centre(home);
        ClearCircle(map, bc.X, bc.Y, 7.5);
        var mc = Centre(homeMine);
        ClearCircle(map, mc.X, mc.Y, 3.2);
        ClearCircle(map, mc.X, mc.Y, 2.2, T.Dirt);
        foreach (var e in expansions)
        {
            var ec = Centre(e);
            ClearCircle(map, ec.X, ec.Y, 4.5);
            ClearCircle(map, ec.X, ec.Y, 2.2, T.Dirt);
        }
        // A reliable patch of lumber near the base, on the side away from the mine.
        Stamp(map, rng, mineRight ? bc.X - 1 : bc.X + 9, mineRight ? bc.Y + 9.5 : bc.Y - 1, 2.6, T.Tree);

        int N = w * h;
        var info = new Info { Four = four, Base = bc, HomeMine = mc, Expansions = expansions.Select(e => Centre(e)).ToList(), Taken = taken, Copies = Copies, Mirror = () => MirrorTiles(map, four) };
        plan.Shape?.Invoke(map, rng, info);
        MirrorTiles(map, four);

        var starts = Copies(home);
        var mines = new List<Rect> { homeMine };
        mines.AddRange(expansions);
        foreach (var m in mines.ToArray()) mines.AddRange(Copies(m).Skip(1));

        // Make sure every base and every mine can be reached on foot.
        for (int attempt = 0; attempt < 6; attempt++)
        {
            int stx = home.X + th, sty = home.Y + th;
            if (!map.IsWalkable(stx, sty)) map.Tiles[sty * w + stx] = T.Grass;
            var seen = Reachable(map, stx, sty, starts.Concat(mines));
            var targets = starts.Skip(1).Concat(mines).Where(r => !Touches(map, seen, r)).ToList();
            if (targets.Count == 0) break;
            foreach (var t in targets)
            {
                // The same way for everyone, or the map would favour somebody.
                var from = Copies(home);
                var to = Copies(t);
                for (int i = 0; i < to.Length; i++)
                {
                    var a = Centre(from[i]);
                    var b = Centre(to[i]);
                    Carve(map, a.X, a.Y, b.X, b.Y);
                }
            }
            // Rounding may still have opened a tile for one side only.
            for (int i = 0; i < N / 2.0; i++)
            {
                int j = N - 1 - i;
                if (map.IsWalkable(i % w, i / w) != map.IsWalkable(j % w, j / w)) map.Tiles[i] = map.Tiles[j] = T.Grass;
            }
        }
        for (int i = 0; i < N; i++) map.Wood[i] = map.Tiles[i] == T.Tree ? (byte)RuleData.Current.TreeWood : (byte)0;
        map.ResetRegions();
        mines.AddRange(info.Mines);
        return new Land { Map = map, Starts = starts, Mines = mines, Patches = info.Patches };
    }

    /// <summary>A wavering number for every t from 0 to 1, starting from 0.</summary>
    static Func<double, double> Waver(Rng rng, int bends, double most)
    {
        var stops = new double[bends + 1];
        for (int i = 1; i <= bends; i++) stops[i] = (rng.Next() * 2 - 1) * most;
        return t =>
        {
            double p = Math.Min(bends - 0.001, Math.Max(0, t * bends));
            int i = Floor(p);
            double k = p - i;
            k = k * k * (3 - 2 * k);
            return stops[i] * (1 - k) + stops[i + 1] * k;
        };
    }

    /// <summary>
    /// The line that keeps the players apart: from one empty corner to the other, or a cross
    /// between four. Tells for a tile how far it is from the line and from the middle of the map.
    /// </summary>
    static Func<int, int, (double Off, double Along)> Divide(GameMap map, Rng rng, bool four)
    {
        double cx = (map.W - 1) / 2.0, cy = (map.H - 1) / 2.0;
        if (four)
            return (x, y) =>
            {
                double dx = Math.Abs(x - cx), dy = Math.Abs(y - cy);
                return dx < dy ? (dx, dy) : (dy, dx);
            };
        double length = map.W * 0.71;
        var bend = Waver(rng, 4, map.W / 14.0);
        return (x, y) =>
        {
            double along = (x - cx - (y - cy)) * 0.7071;
            double side = (x - cx + (y - cy)) * 0.7071;
            // The far half mirrors this one, so the line has to pass through the middle.
            return (Math.Abs(side - (along < 0 ? -1 : 1) * bend(Math.Abs(along) / length)), Math.Abs(along));
        };
    }

    /// <summary>Paints a band along the line with gaps to cross it, clear of the mines and towns.</summary>
    static void PaintBand(GameMap map, Rng rng, Info info, T type, double half, double[] gaps, double gap, T floor, double thin = 0)
    {
        bool four = info.Four;
        var where = Divide(map, rng, four);
        var thick = Waver(rng, 6, half * 0.35);
        double reach = map.W * (four ? 0.5 : 0.71);
        // A way from the first town to each of its crossings, whatever grows there.
        foreach (double g in gaps)
            for (int arm = 0; arm < (four ? 2 : 1); arm++)
            {
                double bestD = double.PositiveInfinity;
                int bx = 0, by = 0;
                for (int y = 0; y < map.H / 2.0; y++)
                    for (int x = 0; x < (four ? map.W / 2.0 : map.W); x++)
                    {
                        if (four && x > y == (arm == 1)) continue;
                        var (off, along) = where(x, y);
                        double d = off + Math.Abs(along - g * reach);
                        if (d < bestD) (bx, by, bestD) = (x, y, d);
                    }
                Carve(map, info.Base.X, info.Base.Y, bx, by);
            }
        for (int y = 0; y < map.H; y++)
            for (int x = 0; x < map.W; x++)
            {
                var (off, along) = where(x, y);
                double width = (along < thin ? 1 : half + thick(along / reach)) + (rng.Next() - 0.5) * 0.7;
                bool inGap = Array.Exists(gaps, g => Math.Abs(along - g * reach) <= gap / 2);
                int i = y * map.W + x;
                if (inGap && off <= width + 3) map.Tiles[i] = off <= width ? floor : T.Grass;
                else if (off <= width && !Near(info.Taken, Rect.Tile(x, y), 4)) map.Tiles[i] = type;
            }
    }

    static void River(GameMap map, Rng rng, Info info)
    {
        // Two or three fords, or one on each side of the crossing.
        PaintBand(map, rng, info, T.Water, Math.Min(4, map.W / 26.0), info.Four ? [0.5] : map.W < 80 ? [0.4] : [0, 0.5], 4.5, T.Dirt);
        if (info.Four) Stamp(map, rng, (map.W - 1) / 2.0, (map.H - 1) / 2.0, map.W / 14.0, T.Water);
    }

    static void Mountains(GameMap map, Rng rng, Info info)
    {
        // Foothills: short walls of rock that armies have to walk around.
        for (int i = 0; i < map.W / 9.0; i++)
        {
            double x = rng.Next() * map.W, y = rng.Next() * map.H;
            double dx = rng.Next() * 2 - 1, dy = rng.Next() * 2 - 1;
            for (int s = 0; s < 6; s++, x += dx * 1.5, y += dy * 1.5) if (!Near(info.Taken, x, y, 6)) Stamp(map, rng, x, y, 0.9, T.Rock);
        }
        // Two passes. In the middle the ridge is thin enough for a barrow of powder.
        PaintBand(map, rng, info, T.Rock, 2.4, info.Four ? [0.55] : [0.42], 5, T.Dirt, info.Four ? 0 : 3);
    }

    static void Forest(GameMap map, Rng rng, Info info)
    {
        int w = map.W, h = map.H;
        var home = info.Base;
        var keep = (T[])map.Tiles.Clone();
        Array.Fill(map.Tiles, T.Tree);
        // Clearings stay as they were: towns and mines, and glades without gold.
        void Open(Spot c, double r)
        {
            for (int y = Math.Max(0, Floor(c.Y - r)); y <= Math.Min(h - 1, c.Y + r); y++)
                for (int x = Math.Max(0, Floor(c.X - r)); x <= Math.Min(w - 1, c.X + r); x++)
                {
                    int i = y * w + x;
                    if (Util.Length(x - c.X, y - c.Y) <= r - rng.Next() * 1.6) map.Tiles[i] = keep[i] is T.Water or T.Rock ? T.Grass : keep[i];
                }
        }
        Open(home, 11);
        Open(info.HomeMine, 5);
        var middle = new Spot((w - 1) / 2.0, (h - 1) / 2.0);
        Open(middle, w / 13.0);
        foreach (var e in info.Expansions) Open(e, 6.5);
        var glades = new List<Spot>();
        for (int i = 0; i < 40 && glades.Count < w * h / (info.Four ? 2600.0 : 1300.0); i++)
        {
            var c = new Spot(7 + rng.Next() * ((info.Four ? w / 2.0 : w) - 14), 7 + rng.Next() * (h / 2.0 - 11));
            if (Near(info.Taken, c.X, c.Y, 9) || glades.Exists(g => Util.Length(g.X - c.X, g.Y - c.Y) < 9)) continue;
            glades.Add(c);
            Open(c, 2.5 + rng.Next() * 2.5);
        }
        // Trails wind from clearing to clearing.
        void Trail(Spot a, Spot b)
        {
            double mx = (a.X + b.X) / 2 + (rng.Next() * 2 - 1) * 7, my = (a.Y + b.Y) / 2 + (rng.Next() * 2 - 1) * 7;
            mx = Math.Min(w - 4, Math.Max(3, mx));
            my = Math.Min(h - 4, Math.Max(3, my));
            Carve(map, a.X, a.Y, mx, my);
            Carve(map, mx, my, b.X, b.Y);
        }
        foreach (var e in info.Expansions) Trail(home, e);
        Trail(info.Expansions.Count > 0 ? info.Expansions[^1] : home, middle);
        // Each glade hangs on whatever clearing is nearest; a few stay hidden.
        var known = new List<Spot> { home, middle };
        known.AddRange(info.Expansions);
        foreach (var g in glades)
        {
            if (rng.Next() < 0.25) continue;
            Trail(g, known.Aggregate((a, b) => Util.Length(b.X - g.X, b.Y - g.Y) < Util.Length(a.X - g.X, a.Y - g.Y) ? b : a));
            known.Add(g);
        }
        if (info.Four)
        {
            Trail(home, new Spot(middle.X, home.Y + 4));
            Trail(home, new Spot(home.X + 4, middle.Y));
        }
    }

    /// <summary>Four towns, or two and two camps, around a lake with oil and an island of gold.</summary>
    static void Lake(GameMap map, Rng rng, Info info)
    {
        int w = map.W, h = map.H;
        double cx = (w - 1) / 2.0, cy = (h - 1) / 2.0;
        var home = info.Base;
        void Wet(double x, double y, double r)
        {
            for (int ty = Floor(y - r); ty <= y + r; ty++)
                for (int tx = Floor(x - r); tx <= x + r; tx++)
                    if (map.InBounds(tx, ty) && Util.Length(tx - x, ty - y) <= r && !Near(info.Taken, Rect.Tile(tx, ty), 4)) map.Tiles[ty * w + tx] = T.Water;
        }
        // A road all the way around.
        var stops = new List<Spot>();
        if (info.Four) stops.AddRange([new(cx, home.Y), home, new(home.X, cy)]);
        else
        {
            stops.AddRange([new(home.X, h - 1 - home.Y), home]);
            stops.AddRange(Enumerable.Reverse(info.Expansions));
            stops.Add(new(w - 1 - home.X, h - 1 - home.Y));
        }
        for (int i = 1; i < stops.Count; i++) Carve(map, stops[i - 1].X, stops[i - 1].Y, stops[i].X, stops[i].Y);
        double R = w * 0.215;
        Wet(cx, cy, R);
        for (int i = 0; i < 14; i++) Wet(cx + (rng.Next() * 2 - 1) * R * 0.8, cy + (rng.Next() * 2 - 1) * R * 0.8, R * (0.4 + rng.Next() * 0.25));
        info.Mirror();
        Smooth(map);

        var isle = At(w / 2.0 - 2, h / 2.0 - 2);
        ClearCircle(map, cx, cy, 4.6);
        ClearCircle(map, isle.X + 1, isle.Y + 1, 2.3, T.Dirt);
        info.Mirror();
        info.Mines.Add(isle);
        for (int tries = 0; tries < 600 && info.Patches.Count < 4; tries++)
        {
            var all = info.Copies(new Rect(rng.Int(4, w - 8), rng.Int(4, h / 2 - 2), 3, 3));
            bool fits = true;
            for (int i = 0; i < all.Length && fits; i++)
            {
                fits = OffShore(map, all[i]) && !Near(info.Patches, all[i], 5);
                for (int j = 0; j < i; j++) fits &= Util.Dist(all[i], all[j]) >= 5;
            }
            if (fits) info.Patches.AddRange(all);
        }
    }

    static bool OffShore(GameMap map, in Rect r)
    {
        for (int y = r.Y - 2; y < r.Y + r.H + 2; y++) for (int x = r.X - 2; x < r.X + r.W + 2; x++) if (!map.IsSea(x, y)) return false;
        return true;
    }

    // ---- islands ------------------------------------------------------------------------------------

    /// <summary>An island is a few overlapping circles, so no two coasts look alike.</summary>
    static void Island(GameMap map, Rng rng, double cx, double cy, double r, bool[] keepOff = null)
    {
        var circles = new List<(double, double, double)> { (cx, cy, r) };
        for (int i = 0; i < 7; i++) circles.Add((cx + (rng.Next() * 2 - 1) * r * 0.8, cy + (rng.Next() * 2 - 1) * r * 0.8, r * (0.3 + rng.Next() * 0.25)));
        foreach (var (x, y, s) in circles)
            for (int ty = Floor(y - s); ty <= y + s; ty++)
                for (int tx = Floor(x - s); tx <= x + s; tx++)
                {
                    int edge = Math.Min(Math.Min(tx, ty), Math.Min(map.W - 1 - tx, map.H - 1 - ty));
                    if (edge >= 3 && Util.Length(tx - x, ty - y) <= s && !(keepOff != null && keepOff[ty * map.W + tx])) map.Tiles[ty * map.W + tx] = T.Grass;
                }
    }

    /// <summary>All tiles less than `d` away from land.</summary>
    static bool[] Shallows(GameMap map, int d)
    {
        var near = new bool[map.W * map.H];
        for (int i = 0; i < near.Length; i++)
        {
            if (map.Tiles[i] == T.Water) continue;
            int x = i % map.W, y = i / map.W;
            for (int ty = Math.Max(0, y - d); ty <= Math.Min(map.H - 1, y + d); ty++)
                for (int tx = Math.Max(0, x - d); tx <= Math.Min(map.W - 1, x + d); tx++) near[ty * map.W + tx] = true;
        }
        return near;
    }

    /// <summary>Paints on land only.</summary>
    static void Patch(GameMap map, Rng rng, double cx, double cy, double r, T type)
    {
        for (int y = Floor(cy - r - 1); y <= cy + r + 1; y++)
            for (int x = Floor(cx - r - 1); x <= cx + r + 1; x++)
            {
                if (!map.InBounds(x, y) || map.IsSea(x, y)) continue;
                if (Util.Length(x - cx, y - cy) <= r + (rng.Next() - 0.5) * 1.4) map.Tiles[y * map.W + x] = type;
            }
    }

    /// <summary>Only one sea: anything cut off from it becomes land.</summary>
    static void DrainLakes(GameMap map)
    {
        map.ResetRegions();
        int open = map.Region(0, 0);
        for (int i = 0; i < map.Tiles.Length; i++) if (map.Tiles[i] == T.Water && map.Region(i % map.W, i / map.W) != open) map.Tiles[i] = T.Grass;
        map.ResetRegions();
    }

    static Land Islands(Rng rng, int size, int players)
    {
        bool four = players > 2;
        int w = size, h = size;
        var map = new GameMap(w, h);
        Array.Fill(map.Tiles, T.Water);
        for (int i = 0; i < w * h; i++) map.Variant[i] = (byte)Floor(rng.Next() * 256);
        double k = size / 96.0;

        // Everything is laid out for the first player and mirrored for the others.
        int hx = Util.Round((four ? 19 : 21) * k + rng.Int(-1, 1)), hy = Util.Round((four ? 19 : 21) * k + rng.Int(-1, 1));
        double hr = (four ? 13 : 14.5) * Math.Sqrt(k);
        Island(map, rng, hx, hy, hr);
        (double X, double Y, double R)[] others = four
            ? [(w / 2.0, 13 * k, 6.5), (13 * k, h / 2.0, 6.5), (w / 2.0 - 1, h / 2.0 - 1, 9)]
            : [(w - 20 * k, 18 * k, 9), (w / 2.0 - 5, h / 2.0 - 3, 8.5), (13 * k, 55 * k, 4), (54 * k, 12 * k, 4)];
        int N = w * h;
        MirrorTiles(map, four);
        // A strait stays open around everyone's home, or nobody would need a ship.
        var strait = Shallows(map, 5);
        foreach (var o in others) Island(map, rng, o.X, o.Y, o.R, strait);
        MirrorTiles(map, four);
        Smooth(map);
        DrainLakes(map);

        int th = HallSize, ms = MineSize;
        var home = new Rect(hx - 2, hy - 2, th, th);
        bool flip = rng.Next() < 0.5;
        Rect Place(int dx, int dy) => flip ? new(hx - 1 + dy, hy - 1 + dx, ms, ms) : new(hx - 1 + dx, hy - 1 + dy, ms, ms);
        var mines = new List<Rect> { Place(8, 1), Place(-2, -9) };
        var far = others[0];
        var middle = four ? others[2] : others[1];
        mines.Add(new Rect(Util.Round(far.X) - 1, Util.Round(far.Y) - 1, ms, ms));
        if (!four) mines.Add(new Rect(Util.Round(middle.X) - 1, Util.Round(middle.Y) - 1, ms, ms));

        // Woods around the edges of the home island, some on the others.
        for (int i = 0; i < 26; i++)
        {
            double x = hx + (rng.Next() * 2 - 1) * hr, y = hy + (rng.Next() * 2 - 1) * hr;
            if (Util.Length(x - hx, y - hy) > hr * 0.55) Patch(map, rng, x, y, 1.5 + rng.Next() * 1.6, T.Tree);
        }
        foreach (var o in others)
            for (int i = 0; i < o.R * 0.7; i++) Patch(map, rng, o.X + (rng.Next() * 2 - 1) * o.R, o.Y + (rng.Next() * 2 - 1) * o.R, 0.8 + rng.Next() * 1.6, rng.Next() < 0.2 ? T.Rock : T.Tree);
        // Open ground for the base, its mines and a way down to the beach.
        var land = map.Tiles.Select(t => t != T.Water).ToArray();
        ClearCircle(map, hx, hy, hr * 0.62);
        foreach (var m in mines)
        {
            var c = Centre(m);
            ClearCircle(map, c.X, c.Y, 3.4);
            ClearCircle(map, c.X, c.Y, 2.3, T.Dirt);
        }
        int ax = flip ? -8 : 7, ay = flip ? 7 : -8;
        for (int s = 0; s <= 10; s++) ClearCircle(map, hx + ax * s / 8.0, hy + ay * s / 8.0, 2.2);
        // Clearing must not have filled in the sea, except under the mines.
        var dry = new bool[N];
        foreach (var m in mines) for (int y = m.Y - 2; y < m.Y + m.H + 2; y++) for (int x = m.X - 2; x < m.X + m.W + 2; x++) dry[y * w + x] = true;
        for (int i = 0; i < N; i++) if (!land[i] && !dry[i]) map.Tiles[i] = T.Water;
        MirrorTiles(map, four);
        DrainLakes(map);

        var starts = CopiesOf(map, home, four);
        var allMines = new List<Rect>();
        for (int i = 0; i < mines.Count; i++) allMines.AddRange(CopiesOf(map, mines[i], four).Take(four && i == 2 ? 2 : 4));
        if (four)
        {
            // One rich island in the middle, for whoever takes it.
            ClearCircle(map, w / 2.0, h / 2.0, 5);
            ClearCircle(map, w / 2.0 - 0.5, h / 2.0 - 0.5, 2.6, T.Dirt);
            allMines.Add(new Rect(w / 2 - 2, h / 2 - 2, ms, ms));
        }

        // Oil: open water a few tiles off the coast, near home first.
        var patches = new List<Rect>();
        var bc = Centre(home);
        var wanted = new List<(double, double)> { (hr + 1, hr + 8), (hr + 1, hr + 11), (hr + 10, hr + 24) };
        if (!four) wanted.Add((hr + 14, hr + 34));
        foreach (var (near, most) in wanted)
            for (int tries = 0; tries < 400; tries++)
            {
                var r = new Rect(rng.Int(4, w - 8), rng.Int(4, (four ? h / 2 : h) - 8), 3, 3);
                double d = Util.Length(r.X + 1 - bc.X, r.Y + 1 - bc.Y);
                if (d < near || d > most || (four && r.X > w / 2.0 - 6) || !OffShore(map, r)) continue;
                var all = CopiesOf(map, r, four);
                bool clash = false;
                for (int i = 0; i < all.Length; i++)
                {
                    clash |= Near(patches, all[i], 6);
                    for (int j = 0; j < i; j++) clash |= Util.Dist(all[i], all[j]) < 6;
                }
                if (clash) continue;
                patches.AddRange(all);
                break;
            }
        // Room is short out here, so there is more in every tree and mine.
        for (int i = 0; i < N; i++) map.Wood[i] = map.Tiles[i] == T.Tree ? (byte)120 : (byte)0;
        map.ResetRegions();
        return new Land { Map = map, Starts = starts, Mines = allMines, MineGold = RuleData.Current.MineGold * 3 / 2, Patches = patches };
    }

    /// <summary>A meadow with a rim of trees, for trying out large battles.</summary>
    public static GameMap Meadow(Rng rng, int size)
    {
        var map = new GameMap(size, size);
        for (int i = 0; i < size * size; i++) map.Variant[i] = (byte)Floor(rng.Next() * 256);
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
