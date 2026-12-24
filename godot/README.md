# Kingdoms of Plastic in Godot

The game is moving here from the browser, for Steam. It began as a trial of one battle;
the browser game in the rest of the repository stays the reference until this one has
caught up, and doesn't know about this folder.

## How far it is

- [x] The rules, all of them: three sides, six kinds of land, ships, flyers, spells, heroes, walls, powder, the
      computer player. `tests/` plays 16 battles beside the original and gets the same numbers (`-- maps` and `-- saves` run a part of the tests).
- [x] Hand-made maps, triggers, saved games and replays, as far as the rules go. All 13 missions and 4 special maps are
      in `data/maps`, and played beside the original they come to the same numbers. `view/Menus.cs` has their pages, `view/Tale.cs` what they add to the panel
- [x] On screen: every unit, ship and building of the three sides, their spells and sounds, and the three seasons
- [x] The title page with everything that can be chosen for a battle, the campaign, special maps, saved games and replays; all
      orders in the panel
- [ ] The sheep and other animals, colors for color-blind players, tips for beginners, the battle of the day, controllers, deeds
- [ ] Network games, the map editor, Steam's own things

Not coming along, unless somebody misses them: the brick, bedroom and flat looks, and playing in a browser.

## Run it

On Windows, `setup-windows.cmd` fetches all that is needed into `F:\KingdomsOfPlastic`. `AGENTS.md` is the handover note.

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
| `rules/` | The battle itself, in plain C# that knows nothing of Godot: sixty fixed steps a second, orders only through `Game.Issue`. `src/game.js` is in `Game`, `Sea` and `Magic`, `src/ai.js` in `Ai` and `AiSea`, the lands in `MapMaker`. Exact to the last digit |
| `view/` | What is seen and heard: `Battle` runs the rules and the layers (`Land`, `Houses`, `Crowd`, `Puffs`, `Marks`), `Controls` the mouse and keys, `Hud` the panels, `Main` the title page |
| `shaders/` | Ground, water, grass, leaves, building materials, figures, fog of war |
| `data/` | Written by the tools: `rules.json` is `src/config.js`, `maps/` and `story.json` are the campaign and the special maps |
| `tests/` | `golden.json` holds checksums of battles played by the original game; the port has to come to the same ones |
| `tools/` | How the assets were made from what the repository has |

## The tools

```sh
node godot/tools/export_rules.mjs                      # numbers: src/config.js -> data/rules.json
node godot/tools/golden.mjs                            # checksums of the original game -> tests/golden.json
node godot/tools/golden_maps.mjs                       # the same for missions and special maps
node godot/tools/export_maps.mjs                       # missions, special maps and the stories' words -> data/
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

godot --path godot --fixed-fps 60 -- drill sides=elf                               # every order there is, by mouse and keys
godot --headless --path godot -- rounds                                            # opens all missions, maps and lands, and a replay
godot --path godot -- scene=parade sides=orc season=wastes cam=50,32,24 out=/tmp/d.png   # everything a side has
godot --path godot -- page=first,campaign,h2,battle out=/tmp/p.png                 # the pages of the title screen
```

Without a graphics card, a picture with everything takes 20 seconds. `lean quality=0` leaves out the shadows and takes one.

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
