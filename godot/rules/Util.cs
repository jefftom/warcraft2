// Seeded random numbers and grid geometry: src/util.js, to the last digit.
// Only + - * / and square roots are used on fractions, whose results are the same on
// every computer. That is what network games and replays rest on.
using System;

namespace Kop.Rules;

public sealed class Rng(uint seed)
{
    public uint State = seed;

    public double Next()
    {
        unchecked
        {
            State += 0x6d2b79f5;
            uint t = State;
            t = (t ^ (t >> 15)) * (t | 1);
            t ^= t + (t ^ (t >> 7)) * (t | 61);
            return (t ^ (t >> 14)) / 4294967296.0;
        }
    }

    public int Int(int min, int max) => min + (int)Math.Floor(Next() * (max - min + 1));
}

public struct Pt(int x, int y)
{
    public int X = x, Y = y;
}

public struct Rect(int x, int y, int w, int h)
{
    public int X = x, Y = y, W = w, H = h;
    public readonly bool Same(in Rect r) => X == r.X && Y == r.Y && W == r.W && H == r.H;
    public static Rect Tile(int x, int y) => new(x, y, 1, 1);
}

public static class Util
{
    public const int TILE = 32;
    public const double STEP = 1.0 / 60;
    public const double SQRT2 = 1.4142135623730951;

    public static double Length(double dx, double dy) => Math.Sqrt(dx * dx + dy * dy);
    public static double Sq(double x) => x * x;
    /// <summary>Rounds as JavaScript does: halves go up.</summary>
    public static int Round(double v) => (int)Math.Floor(v + 0.5);

    /// <summary>King's moves from a tile to a rectangle of tiles.</summary>
    public static int Dist(int x, int y, in Rect r)
    {
        int dx = x < r.X ? r.X - x : x >= r.X + r.W ? x - (r.X + r.W - 1) : 0;
        int dy = y < r.Y ? r.Y - y : y >= r.Y + r.H ? y - (r.Y + r.H - 1) : 0;
        return dx > dy ? dx : dy;
    }

    public static int Dist(in Rect a, in Rect b)
    {
        int dx = Math.Max(0, Math.Max(a.X - (b.X + b.W - 1), b.X - (a.X + a.W - 1)));
        int dy = Math.Max(0, Math.Max(a.Y - (b.Y + b.H - 1), b.Y - (a.Y + a.H - 1)));
        return Math.Max(dx, dy);
    }
}
