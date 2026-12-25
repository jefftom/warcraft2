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
- [x] Game controllers, on the battlefield and on every page. Tried only with made-up presses so far, not with a real one or a Steam Deck
- [ ] The sheep and other animals, colors for color-blind players, tips for beginners, the battle of the day, deeds
- [x] Games with others, in the same matches as players of the browser's version. Tried between programs on one computer, on this
      network and by way of our server on the internet, not yet by people on different ones
- [ ] The map editor, Steam's own things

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

## With a controller

These are the names on an Xbox controller. On others, the buttons in the same places do the same, and the hints on the screen call them
by what is written on them.

| | |
| --- | --- |
| Left stick | The pointer, on every page. Pushed against the edge, it scrolls the map |
| Right stick | Scroll |
| A | Pick, press or put down. Hold it to draw a box or a line of wall; press it twice, or press the left stick, for everybody of that kind |
| X | Send the picked there: move, attack, mine or board, depending on what is there |
| Y | Attack there, and fight whoever is met on the way |
| B | Cancel, let go, or back to the last page |
| Hold LT | The orders in the panel: point the left stick at one of the nine, then A |
| Hold RT | Like Shift: add to the selection, or give an order for afterwards |
| LB, RB | Zoom out and in. Hold both to turn the map with the right stick |
| D-pad | Up: everybody who can fight. Right: a worker with nothing to do. Down: the last alarm. Left: the town hall |
| RT + D-pad | Pick one of four groups. Keep it pressed to make the group |
| View, Menu | The next line of a conversation, or back to the selection; the menu |
| While watching | X: pause. D-pad left and right: slower and faster |

## Playing with others

"Play with others" on the title page. "Host online" opens a game that friends anywhere join with its four letters: everybody meets on
our own small server (`server/meeting/README.md`), so nobody has to open a port or allow anything in a firewall.

"Host on this network" needs no internet: the host's computer is then the place where the others meet. The host's game turns up in the others' list by itself; where it doesn't, and in the browser, they type the address and the
four letters that stand in the room. The first time, Windows asks whether the game may use the network: say yes for private networks. It asks only once. Afterwards it is
under "Allow an app through Windows Firewall", where the game's line needs a tick at "Private".

Up to four people play, on any mix of Windows, Mac, Linux and the browser, with a mouse or a controller. Everybody's computer plays
the whole battle and only orders are sent, so both versions have to come to the same numbers. Every second they compare them; if one
went astray, it gets the host's copy. If a connection breaks, the others wait up to half a minute, then the computer takes over until
the player is back. Somebody whose program ended in the middle finds "Back into your match" on the title page. When the host's program
ends, everybody else plays on alone.

For a server of your own instead, which runs `npm run relay`, type its address and choose "Host there". A browser page opened over https reaches only servers with a certificate (`wss://`).

## What is where

| Folder | Holds |
| --- | --- |
| `rules/` | The battle itself, in plain C# that knows nothing of Godot: sixty fixed steps a second, orders only through `Game.Issue`. `src/game.js` is in `Game`, `Sea` and `Magic`, `src/ai.js` in `Ai` and `AiSea`, the lands in `MapMaker`. Exact to the last digit |
| `view/` | What is seen and heard: `Battle` runs the rules and the layers (`Land`, `Houses`, `Crowd`, `Puffs`, `Marks`), `Controls` the mouse and keys, `Pad` a controller, `Hud` the panels, `Main` the title page |
| `net/` | Games with others: `Protocol` is `src/protocol.js`, `Link` and `Match` are `src/net.js`, `Relay` is `server/relay.js` on `Line`, a WebSocket of our own, and `Finder` looks for games on the network. `view/Online.cs` has the pages, `view/Keyboard.cs` letters for controllers |
| `shaders/` | Ground, water, grass, leaves, building materials, figures, fog of war |
| `data/` | Written by the tools: `rules.json` is `src/config.js`, `net.json` what network games agree on, `maps/` and `story.json` are the campaign and the special maps |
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
python3 godot/tools/music.py title.wav title 0.137 126.932   # a new piece of music, cut and as loud as the others (numpy, scipy, av)
```

Whether both versions still play the same, which every change to the rules has to go through. GitHub does it for each push, on Linux,
Mac and Windows (`.github/workflows/godot.yml`):

```sh
node godot/tools/crossplay.mjs make /tmp/cross 24      # random battles in the browser's version, with wise, foolish and nonsensical orders,
dotnet run -c Release --project godot/tests -- crossplay /tmp/cross     # the same in C#,
node godot/tools/crossplay.mjs check /tmp/cross        # and copies of running games, on from where they are
node godot/tools/table.mjs                             # 34 whole matches between both versions, with everything that can go wrong
node godot/tools/windows.mjs people=3 cut=8            # copies of the game itself that find each other, press their buttons and play
node godot/tools/windows.mjs online people=3 cut=8     # the same, meeting on the internet
node server/meeting/check.mjs                          # whether the server on the internet is well, and how fast it answers
dotnet run -c Release --project godot/tests -- fuzz 3000 7      # spoilt messages and spoilt copies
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
godot --path godot --fixed-fps 60 -- pads sides=orc out=/tmp/p.png                 # somebody with a controller, on the drill's ground and through the pages
godot --path godot -- fight=300 gauge=10 quality=3 wav=/tmp/s.wav                  # a fight with everything on: speed, worst frames, loudness, a recording
godot --headless --path godot -- rounds                                            # opens all missions, maps and lands, and a replay
godot --path godot -- scene=parade sides=orc season=wastes cam=50,32,24 out=/tmp/d.png   # everything a side has
godot --path godot -- page=first,campaign,h2,battle out=/tmp/p.png                 # the pages of the title screen
```

The music of the title page and of the humans was made with Suno, the rest with ElevenLabs. Both marches have an end of their own, so
they stand in `Sounds.WHOLE` and begin anew right after it, on the beat; the others fade into themselves. `-- page=first gauge=14 from=118
wav=/tmp/a.wav` records how the title begins anew.

`gauge` and `wav` go with everything that starts a battle or a page, such as `mission=h1` or `page=first`. Saved games, settings and
summaries of whatever is started with options go into a folder `checks`, away from the player's own.

Whatever is started with options also listens for errors in our own code (`Slips`) and ends with `FAIL` and exit code 1 if there was one.
The engine itself only writes them down and goes on, so look for `FAIL` first.

Without a graphics card, a picture with everything takes 20 seconds. `lean quality=0` leaves out the shadows and takes one.

`cam` is x, y and distance; several may follow each other with `;`. `quality` runs from 0 to 3.

`godot/tools/same.html` shows the current game at the same moment (`?seed=42&minutes=8&rich=1&x=14&z=16&d=25`).

## Builds

`godot --headless --path godot --export-release Windows` (or `macOS`, `Linux`) writes into `build/`, which git
ignores. It needs the export templates of the .NET version, and the folder it writes into must be there. `PLAY-ME.txt` goes along with
them. The Windows build takes all options above, too, so `KingdomsTrial.exe --headless --fixed-fps 60 -- pads` checks the very files that
are passed on. If the export writes its files but doesn't end, stop it and run it again: the first one on a PC did that, the next took 7 seconds.

`node godot/tools/installer.mjs` packs the Windows build into `build/KingdomsOfPlastic-Setup.exe`, with NSIS 3 (free, also for games that
are sold), unpacked beside the checkout as `NSIS/`. It takes two and a half minutes, with `quick` seconds. The installer (`installer/windows.nsi`):

- installs for one person into `%LOCALAPPDATA%\Programs`, so nobody is asked for an administrator; `/S` installs without a window
- takes the place of an older version, and waits if the game still runs
- removes only what it installed. Saved games and settings are in `%APPDATA%\kingdoms-of-plastic-trial` and always stay
- leaves other shortcuts of the same name alone, such as the one of `setup-windows.cmd`, and gives its own another name then

It is not signed, so Windows warns about it. `tools/installer_art.py` makes its pictures.

## Decisions, and why

- **C# for the rules.** The same searches for targets and paths took 7.3 and 363 ms
  in GDScript, 0.13 and 9.1 ms in C#, 0.11 and 9.6 ms in C++ (on one slow core), and a crash in it doesn't take the program down. It is also nearest to the
  JavaScript it comes from, so files can be compared side by side.
- **One picture of poses for each kind of figure** rather than a skeleton for each soldier. A
  thousand soldiers cost the processor 1.6 ms a frame this way and 28.7 ms the other, and take some 200
  draw calls instead of 2,200. The stress test can draw both ways.
