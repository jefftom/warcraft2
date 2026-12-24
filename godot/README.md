# Kingdoms of Plastic: the Godot trial

One battle, humans against a computer-played orc side, built in Godot 4.6 to judge
whether the whole game should move there. It lives in this folder alone; the
browser game in the rest of the repository doesn't know about it.

## Run it

You need Godot 4.6 **with .NET** and the .NET 8 SDK.

```sh
godot --path godot --import      # once, after a checkout
dotnet build godot               # after changing C#
godot --path godot               # play
dotnet run -c Release --project godot/tests            # tests of the rules, without Godot
dotnet run -c Release --project godot/tests -- bench   # how long the rules take
```

## What is where

| Folder | Holds |
| --- | --- |
| `rules/` | The battle itself, in plain C# that knows nothing of Godot: sixty fixed steps a second, orders only through `Game.Issue`. A port of the land rules in `src/`, exact to the last digit |
| `view/` | What is seen and heard: `Battle` runs the rules and the layers (`Land`, `Houses`, `Crowd`, `Puffs`, `Marks`), `Controls` the mouse and keys, `Hud` the panels, `Main` the title page |
| `shaders/` | Ground, water, grass, leaves, building materials, figures, fog of war |
| `data/` | Written by the tools: `rules.json` is `src/config.js` |
| `tests/` | `golden.json` holds checksums of battles played by the original game; the port has to come to the same ones |
| `tools/` | How the assets were made from what the repository has |

## The tools

```sh
node godot/tools/export_rules.mjs                      # numbers: src/config.js -> data/rules.json
node godot/tools/golden.mjs                            # checksums of the original game -> tests/golden.json
node godot/tools/figures.mjs                           # painted figures, in a form that Godot reads
node godot/tools/sounds.mjs                            # one file for each clip (ffmpeg)
node godot/tools/export_buildings.mjs <folder>         # the buildings made in code, as triangles
python3.11 godot/tools/buildings.py <folder> godot/assets/buildings     # refined in Blender (bpy 5.0)
python3 godot/tools/textures.py godot/assets/textures  # every texture, computed (numpy, scipy, pillow)
```

## Pictures and checks without anybody there

Options after `--` start something at once:

```sh
godot --path godot -- scene=battle seed=42 minutes=5 cam=18,18,25 out=/tmp/a.png   # the computer plays both sides
godot --path godot -- scene=play seed=42 minutes=5 pick=footman out=/tmp/b.png     # with the panels
godot --path godot -- scene=field n=500 cam=39,40,30 out=/tmp/c.png                # the stress test's armies
godot --path godot -- stress n=200,500 skeletons quit                              # the stress test itself
godot --path godot --fixed-fps 60 -- playtest nopics seed=5 level=normal          # somebody plays by mouse and keys, and has to win
```

`cam` is x, y and distance; several may follow each other with `;`. `quality` runs from 0 to 3.

`godot/tools/same.html` shows the current game at the same moment (`?seed=42&minutes=8&rich=1&x=14&z=16&d=25`).

## Builds

`godot --headless --path godot --export-release Windows` (or `macOS`, `Linux`) writes into `build/`, which git
ignores. It needs the export templates of the .NET version. `PLAY-ME.txt` goes along with them.

## Decisions, and why

- **C# for the rules.** The same searches for targets and paths took 7.3 and 363 ms
  in GDScript, 0.13 and 9.1 ms in C#, 0.11 and 9.6 ms in C++ (on one slow core), and a crash in it doesn't take the program down. It is also nearest to the
  JavaScript it comes from, so files can be compared side by side.
- **One picture of poses for each kind of figure** rather than a skeleton for each soldier. A
  thousand soldiers cost the processor 1.6 ms a frame this way and 28.7 ms the other, and take some 200
  draw calls instead of 2,200. The stress test can draw both ways.
- **Not in the trial:** riders, engines, ships, flyers, spells, heroes, walls, keeps, seasons, the
  campaign, the editor, network games, saves, controllers.
