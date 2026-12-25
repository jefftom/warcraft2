// Loose bricks: whatever breaks here falls apart into them. They fly, bounce, lie about for a
// while and are swept away. Only to be looked at: the rules know nothing of them.
using Godot;

namespace Kop;

public sealed partial class Rubble : Node3D
{
    readonly Battle battle;

    public Rubble(Battle battle)
    {
        this.battle = battle;
        Name = "Rubble";
    }

    /// <summary>
    /// Something falls apart at `at` (the ground under it): `n` bricks out of a heap `size` tiles wide and
    /// `height` high, in these colors, thrown outwards with `force` (1 is a soldier, 3 a town hall blown up).
    /// </summary>
    public void Burst(Vector3 at, float size, float height, int n, Color[] colors, float force = 1) { }

    /// <summary>Golden studs hop out of something and are gone after a moment.</summary>
    public void Studs(Vector3 at, int n) { }

    public void Draw(float dt) { }
}
