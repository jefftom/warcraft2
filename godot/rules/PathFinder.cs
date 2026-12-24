// Grid A* with 8-way movement and no corner cutting: src/pathfinding.js, step for step.
using System;
using System.Collections.Generic;

namespace Kop.Rules;

public struct PathResult
{
    public Pt[] Path;
    public bool Reached;
    public bool SearchedAll; // the goal is known to be out of reach
}

public sealed class PathFinder
{
    static readonly int[] DX = [1, -1, 0, 0, 1, -1, 1, -1];
    static readonly int[] DY = [0, 0, 1, -1, 1, 1, -1, -1];
    const double DIAGONAL = Util.SQRT2 - 1;

    readonly int w, h;
    readonly float[] g;
    readonly int[] parent, steps;
    readonly uint[] seen, closed, asked;
    readonly bool[] open;
    uint gen;
    int[] items = new int[1024];
    double[] prios = new double[1024];
    int count;
    public long Searches, Expanded;

    readonly Game game;
    // What one search has to know about who may stand where.
    Unit walker;
    bool avoid;
    Moves moves;
    int[] grid;

    public PathFinder(Game game, int w, int h)
    {
        this.game = game;
        this.w = w;
        this.h = h;
        int n = w * h;
        g = new float[n];
        parent = new int[n];
        steps = new int[n];
        seen = new uint[n];
        closed = new uint[n];
        asked = new uint[n];
        open = new bool[n];
    }

    void Push(int item, double prio)
    {
        if (count == items.Length)
        {
            Array.Resize(ref items, count * 2);
            Array.Resize(ref prios, count * 2);
        }
        int i = count++;
        while (i > 0)
        {
            int p = (i - 1) >> 1;
            if (prios[p] <= prio) break;
            items[i] = items[p];
            prios[i] = prios[p];
            i = p;
        }
        items[i] = item;
        prios[i] = prio;
    }

    int Pop()
    {
        int top = items[0];
        count--;
        int lastItem = items[count];
        double lastPrio = prios[count];
        int n = count;
        if (n > 0)
        {
            int i = 0;
            for (; ; )
            {
                int l = 2 * i + 1;
                if (l >= n) break;
                int r = l + 1;
                int c = r < n && prios[r] < prios[l] ? r : l;
                if (prios[c] >= lastPrio) break;
                items[i] = items[c];
                prios[i] = prios[c];
                i = c;
            }
            items[i] = lastItem;
            prios[i] = lastPrio;
        }
        return top;
    }

    bool Ok(int i, int x, int y)
    {
        if (asked[i] != gen)
        {
            asked[i] = gen;
            open[i] = Passable(i, x, y);
        }
        return open[i];
    }

    bool Passable(int i, int x, int y)
    {
        if (!game.IsPassable(x, y, moves)) return false;
        if (!avoid) return true;
        int id = grid[i];
        if (id != 0 && id != walker.Id)
        {
            int d = Math.Max(Math.Abs(x - walker.Tx), Math.Abs(y - walker.Ty));
            if (d <= Unit.SIDESTEP)
            {
                var o = game.Get(id) as Unit;
                if (o != null && (!o.Moving || d <= 1)) return false;
            }
        }
        return true;
    }

    /// <param name="longest">looks only for ways of at most so many tiles</param>
    public PathResult Find(Unit unit, in Rect goal, int range, bool avoidUnits, int longest = int.MaxValue, int maxNodes = 7000)
    {
        Searches++;
        int sx = unit.Tx, sy = unit.Ty;
        if (Util.Dist(sx, sy, goal) <= range) return new PathResult { Path = [], Reached = true };
        walker = unit;
        avoid = avoidUnits;
        moves = unit.Moves;
        grid = game.GridFor(moves);
        gen++;
        count = 0;
        int x0 = goal.X, y0 = goal.Y, x1 = goal.X + goal.W - 1, y1 = goal.Y + goal.H - 1;

        double Ahead(int x, int y)
        {
            int dx = x < x0 ? x0 - x : x > x1 ? x - x1 : 0;
            int dy = y < y0 ? y0 - y : y > y1 ? y - y1 : 0;
            double d = (dx > dy ? dx + DIAGONAL * dy : dy + DIAGONAL * dx) - range;
            return d > 0 ? d : 0;
        }

        int start = sy * w + sx;
        g[start] = 0;
        parent[start] = -1;
        steps[start] = 0;
        seen[start] = gen;
        Push(start, 0);
        int best = start;
        double bestH = Ahead(sx, sy);
        int found = -1;
        int expanded = 0;

        while (count > 0)
        {
            int cur = Pop();
            if (closed[cur] == gen) continue;
            closed[cur] = gen;
            int cx = cur % w, cy = cur / w;
            if (Util.Dist(cx, cy, goal) <= range)
            {
                found = cur;
                break;
            }
            double hCur = Ahead(cx, cy);
            if (hCur < bestH || (hCur == bestH && g[cur] < g[best]))
            {
                best = cur;
                bestH = hCur;
            }
            if (++expanded > maxNodes) break;
            for (int d = 0; d < 8; d++)
            {
                int nx = cx + DX[d], ny = cy + DY[d];
                if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
                int ni = ny * w + nx;
                if (closed[ni] == gen) continue;
                double ng = g[cur] + (d < 4 ? 1 : Util.SQRT2);
                if (seen[ni] == gen && ng >= g[ni]) continue;
                if (!Ok(ni, nx, ny)) continue;
                if (d > 3 && (!Ok(cy * w + nx, nx, cy) || !Ok(ny * w + cx, cx, ny))) continue;
                if ((long)steps[cur] + 1 + Util.Dist(nx, ny, goal) - range > longest) continue;
                seen[ni] = gen;
                g[ni] = (float)ng;
                parent[ni] = cur;
                steps[ni] = steps[cur] + 1;
                Push(ni, ng + 1.001 * Ahead(nx, ny));
            }
        }
        Expanded += expanded;

        int end = found >= 0 ? found : best;
        var path = new Pt[steps[end]];
        int at = path.Length;
        for (int i = end; i != start && i >= 0; i = parent[i]) path[--at] = new Pt(i % w, i / w);
        return new PathResult { Path = path, Reached = found >= 0, SearchedAll = found < 0 && count == 0 };
    }
}
