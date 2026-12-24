using System;
using System.Diagnostics;
using Kop.Rules;

namespace Kop.Tests;

static class Bench
{
    public static int Run()
    {
        foreach (int n in new[] { 200, 500, 1000, 2000 })
        {
            var g = Stress.Field(n, 1);
            var watch = new Stopwatch();
            double worst = 0;
            int ticks = 1800;
            for (int i = 0; i < ticks; i++)
            {
                if (i % 60 == 59) Stress.Reinforce(g, n);
                watch.Start();
                double before = watch.Elapsed.TotalMilliseconds;
                g.Update();
                double ms = watch.Elapsed.TotalMilliseconds - before;
                watch.Stop();
                if (i > 60) worst = Math.Max(worst, ms);
                g.Events.Clear();
            }
            Console.WriteLine($"{n} soldiers: {watch.Elapsed.TotalMilliseconds / ticks:F3} ms a tick, worst {worst:F2} ms, {g.Players[0].Kills + g.Players[1].Kills} fell, {g.PathFinder.Searches} paths");
        }
        return 0;
    }
}
