// Silly switches: they change how things look and sound, never how the battle goes.
// They are won with golden bricks and turned on and off on a page of their own.
using System.Collections.Generic;

namespace Kop;

public static class Extras
{
    public sealed record Extra(string Id, string Name, string About, int Bricks);

    public static readonly Extra[] All =
    [
        new("bigheads", "Big Heads", "Everybody gets a head twice the size.", 1),
        new("partyhats", "Party Hats", "It is always somebody's birthday.", 2),
        new("confetti", "Confetti Bonks", "Every hit pops with confetti.", 3),
        new("comic", "Comic Book", "BONK! POW! And a plaster on every scratch.", 4),
        new("squeaky", "Squeaky Voices", "Somebody let go of the balloon gas.", 5),
        new("disco", "Disco Floor", "The play mat lights up and everybody dances when idle.", 7),
        new("rainbow", "Rainbow Bricks", "Buildings change their colors all the time.", 9),
        new("plungers", "Plumbers at War", "Arrows are plungers, boulders are cabbages. Nobody knows why.", 10),
        new("moustaches", "Moustaches", "Even on the ducks.", 11),
        new("tiny", "Tiny Toys", "Everybody shrinks. The hats don't.", 13),
        new("moonjump", "Moon Room", "Whatever falls apart takes its time to come down.", 15),
        new("chickens", "Chicken Rain", "Every shot is a rubber chicken.", 18),
    ];

    static readonly HashSet<string> on = [];

    public static bool On(string id) => on.Contains(id);

    public static void Turn(string id, bool to)
    {
        if (to) on.Add(id);
        else on.Remove(id);
    }
}
