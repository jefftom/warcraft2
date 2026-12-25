# Kingdoms of Plastic: Toy Box

A game of its own, the quirky sister of the serious one in `godot/`: the same rules, maps, missions and online matches of humans, orcs and elves, but the whole
world is built of toy bricks. Castles, strongholds and tree cities snap together brick by brick and burst into them again; whoever is beaten falls to pieces.
For ages 8 to 18: cool first, funny second.

`AGENTS.md` is the handover note. The serious game does not know about this folder and is not changed by it.

## Two games, one battle

- `ToyBox.csproj` compiles `../godot/rules` and `../godot/net` as they are. There is no second copy of the rules or of the network code.
- `data/rules.json`, `data/net.json` and `data/maps/` are copies of those in `../godot/data` and have to stay the same to the byte:
  `node toybox/tools/check_same.mjs`. When the rules change there, copy them here.
- Other names and descriptions are laid over the rules' words when they are read: `data/names.json`, `view/ToyNames.cs`. No number is ever changed.
- So people with either game play in the same matches. Here nobody types: there are only ready-made phrases and made-up funny names, and whatever
  others send that is none of these isn't shown.

## Run it

You need Godot 4.6 **with .NET** and the .NET 8 SDK, as for the other game (`godot/README.md`).

```sh
godot --path toybox --import      # once after a checkout, and after a change in assets/ or shaders/
dotnet build toybox               # after changing C#
godot --path toybox               # play
```

Settings, saved games and golden bricks lie in a folder of their own (`kingdoms-of-plastic-toybox` among Godot's user data), away from the other game's.

## What is where

| Folder | Holds |
| --- | --- |
| `view/` | What is seen and heard. `Battle` runs the rules and the layers: `Land` (ground, woods, water), `Room` and `Critters` (what lies around the map and lives there), `Houses` (brick buildings), `Crowd` with `FigureModel` (people) and `EngineModel` (brick machines), `Rubble` (loose bricks), `Puffs` and `Spells`, `Marks`. `Hud`, `Menus`, `Ui` are panels and pages, `Online` and `Phrases` playing with others, `Bricks` the golden ones, `Extras` the silly switches, `Coach` the first steps |
| `shaders/` | Studded ground, brick water, glossy plastic, figures that fall to bits |
| `data/` | Names, story, extra goals, places on buildings, poses of machines; and the copies named above |
| `assets/` | Figures and props (made with Tripo, finished in Blender), buildings and machines (put together from bricks in code), sounds, music, fonts |
| `source/` | The drawings the figures were made from. Not part of the game |
| `tools/` | How all of it was made. `bricks/` is the kit: every building and machine as an ordered list of pieces |

## Checks and pictures

The same options as in the other game, after `--`; `godot/README.md` lists them all. The most useful:

```sh
godot --path toybox -- scene=battle seed=42 minutes=5 cam=18,18,25 out=/tmp/a.png        # the computer plays both sides
godot --path toybox -- scene=parade sides=orc season=wastes cam=50,32,24 out=/tmp/b.png  # everything a side has
godot --path toybox -- scene=effect what=bricks,duck,mend at=0.1,0.5,1.2 d=8 out=/tmp/c.png   # an effect as a strip of pictures
godot --path toybox -- page=first,campaign,h2,battle out=/tmp/p.png                      # pages of the menu
godot --headless --path toybox --fixed-fps 60 -- drill sides=elf                         # every order there is, by mouse and keys
godot --headless --path toybox --fixed-fps 60 -- pads                                    # the same and all pages with a controller
godot --headless --path toybox -- rounds                                                 # opens all missions, maps and lands
godot --path toybox --fixed-fps 60 -- playtest nopics seed=5 level=normal                # somebody plays, and has to win
godot --path toybox -- fight=300 gauge=10 quality=3                                      # a fight with everything on: speed
node toybox/tools/check_same.mjs                                                         # the shared numbers
node toybox/tools/windows.mjs people=2                                                   # two of this game play each other
node toybox/tools/windows.mjs people=2 other=godot                                       # this game against the serious one
```

Whatever starts with options ends with `FAIL` if our own code threw an error; look for that first.

## Builds

```sh
godot --headless --path toybox --export-release Windows     # needs the export templates of the .NET edition; if it doesn't end the first time, run it again
node toybox/tools/installer.mjs                             # packs toybox/build/windows into toybox/build/ToyBox-Setup.exe, needs NSIS
```

The Toy Box installs beside the other game, with an entry of its own in the Start menu. Neither is signed, so Windows warns about them.
