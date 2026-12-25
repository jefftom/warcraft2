// What the choices for a new battle come to: src/skirmish.js.
using System;
using System.Collections.Generic;
using System.Linq;
using Kop.Rules;

namespace Kop;

/// <summary>What was chosen last, kept with the settings.</summary>
public sealed class Skirmish
{
    public string Side = "human", Foe = "any", Opponents = "1", Land = "mainland", Size = "medium", Stock = "low", Level = "easy", Season = "any";
    public bool Heroes;

    public static readonly string[] Names = ["Side", "Foe", "Opponents", "Land", "Size", "Stock", "Level", "Season"];

    static readonly Dictionary<string, string[]> LEADERS = new() { ["human"] = ["Duchess Orla", "Baron Wick"], ["orc"] = ["Chief Grumbold", "Old Snagga"], ["elf"] = ["Lady Marigold", "Dame Sorrel"] };
    public static IEnumerable<string> Leaders => LEADERS.Values.SelectMany(n => n);

    /// <summary>A new game of it. With Side "watch" the computer plays everybody.</summary>
    public (Game Game, About About) Make(uint seed)
    {
        var rng = new Random((int)seed);
        var data = RuleData.Current;
        string One(IEnumerable<string> list) => list.ElementAt(rng.Next(list.Count()));
        var sides = data.Factions.Keys.ToArray();
        bool watch = Side == "watch";
        string mine = watch ? One(sides) : Side;
        string foe = sides.Contains(Foe) ? Foe : One(sides.Where(s => s != mine));
        string third = sides.First(s => s != mine && s != foe);
        PlayerSetup With(PlayerSetup p)
        {
            if (Stock == "medium") (p.Gold, p.Wood, p.Oil) = (2000, 1000, 300);
            else if (Stock == "high") (p.Gold, p.Wood, p.Oil) = (6000, 3000, 1000);
            return p;
        }
        PlayerSetup Ai(string side, int? team = null) => With(new PlayerSetup { Faction = side, Controller = Controller.Ai, Difficulty = Level, Team = team });
        var players = new List<PlayerSetup> { With(new PlayerSetup { Name = "You", Faction = mine }) };
        if (Opponents == "team")
        {
            // Allies start in neighbouring corners.
            players[0].Team = 0;
            players.AddRange([Ai(foe, 1), Ai(third, 0), Ai(mine, 1)]);
        }
        else
        {
            int n = int.Parse(Opponents);
            for (int i = 0; i < n; i++) players.Add(Ai(new[] { foe, third, mine }[i]));
        }
        if (watch)
        {
            players[0] = Ai(mine, players[0].Team);
            var used = new Dictionary<string, int>();
            foreach (var p in players) p.Name = LEADERS[p.Faction][used[p.Faction] = used.GetValueOrDefault(p.Faction, -1) + 1];
        }
        int size = (Land == "islands" || players.Count > 2 ? 96 : 80) + Size switch { "small" => -16, "large" => 32, _ => 0 };
        string season = data.Seasons.ContainsKey(Season) ? Season : One(data.Seasons.Keys);
        var g = Game.Battle(seed, players.ToArray(), size, Land, season, Heroes);
        g.Difficulty = Level;
        string land = Land == "mainland" ? "" : ToyNames.Words(MapMaker.Kinds.First(k => k.Id == Land).Label) + ", ";
        string who = watch ? "armies of the computer" : $"{data.Factions[mine].Name} " + Opponents switch { "1" => "against one enemy", "2" => "against two enemies", "3" => "against three enemies", _ => "and an ally against two" };
        return (g, new About { Label = $"{land}{who}, {data.Difficulty[Level].Label.ToLowerInvariant()}{(Heroes ? ", with heroes" : "")}", Kind = watch ? "watch" : "battle", Level = Level });
    }
}
