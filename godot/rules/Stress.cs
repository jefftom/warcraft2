// Two armies on a meadow, for measuring.
using System;
using System.Linq;

namespace Kop.Rules;

public static class Stress
{
    /// <summary>`count` soldiers in all, half on each side, marching at each other.</summary>
    public static Game Field(int count, uint seed, int size = 0)
    {
        if (size == 0) size = Math.Clamp((int)Math.Sqrt(count) * 2 + 34, 56, 128);
        PlayerSetup Side(string faction) => new() { Faction = faction, Controller = Controller.Idle };
        PlayerSetup[] sides = [Side("human"), Side("orc")];
        var g = Game.Empty(seed, sides, rng => MapMaker.Meadow(rng, size));
        g.Elimination = false;
        Reinforce(g, count);
        g.Begin(sides);
        foreach (var f in g.Fogs) f.RevealAll();
        return g;
    }

    /// <summary>Fills both armies up again, so that there are always as many in view.</summary>
    public static void Reinforce(Game g, int count)
    {
        int size = g.Map.W, half = count / 2;
        int wide = Math.Min(size - 16, (int)Math.Ceiling(Math.Sqrt(half) * 1.9));
        for (int owner = 0; owner < 2; owner++)
        {
            int missing = half - g.Units.Count(u => !u.Dead && u.Owner == owner);
            for (int row = 0; missing > 0 && row < size / 2 - 8; row++)
                for (int col = 0; col < wide && missing > 0; col++)
                {
                    int x = size / 2 - wide / 2 + col;
                    int y = owner == 0 ? size / 2 + 4 + row : size / 2 - 5 - row;
                    if (!g.IsPassable(x, y) || g.UnitAt(x, y) != null) continue;
                    var u = g.AddUnit(row % 3 == 2 ? "archer" : "footman", owner, x, y);
                    u.SetOrder(g, new Order { Type = OrderType.AttackMove, X = x, Y = Math.Clamp(size - 1 - y, 6, size - 7) });
                    missing--;
                }
        }
    }
}
