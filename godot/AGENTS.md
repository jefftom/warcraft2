# Handover: Kingdoms of Plastic in Godot

Read `README.md` here first (what is where, tools, checks), and the `AGENTS.md` one folder up for the
browser game, which stays the reference for how everything should behave.

## Where things stand

The whole game is moving from the browser to Godot, for Steam; the owner decided so. C# stays, no GDScript.
Work happens on the branch `claude/godot-trial`, in draft pull request 2, which is **not to be merged** yet.
Work in one place at a time: pull before you start, commit and push often.

Done: all rules, all units and buildings of three sides, seasons, spells, campaign, special maps, saves, replays,
menus, every order in the panel, game controllers, and games with others, in the same matches as players of the browser's version. The checklist is in `README.md`.

Next, in this order:

1. What still needs a person: how it sounds. The levels are measured (nothing clips, voices lie above the music), but nobody has
   listened to the mixing since it was redone. The owner is choosing new music, one track at a time: the title page and the humans have
   theirs (dark, proud marches, nothing toy-like), the other seven wait for a choice. A real controller and a Steam Deck: `Pad` has only been tried with made-up presses.
   And play some missions to the end: only their opening has been tried on screen. A match between people on two computers, and one over
   the internet: so far only programs on one computer have played each other, a real browser page among them, on this network and by way
   of the server on the internet.
2. The Windows build on another PC, one without .NET and with a weaker graphics card. On the owner's PC it runs, passes all checks
   and is as fast as the game from the editor. An installer packs it (`tools/installer.mjs`), tried on the owner's PC only. Neither is
   signed, so Windows warns about them.
3. Deeds (`src/deeds.js`), animals (`src/critters.js`), colors for color-blind players (`src/colors.js`), tips for beginners
   (`src/coach.js`, `src/help.js`), the battle of the day (`src/daily.js`), best results (`src/bests.js`).
4. The map editor (`src/editor.js`), then Steam's SDK.

Set aside by the owner for now: Linux and Mac. On GitHub, the rules came out the same as in the browser on Linux, Mac and Windows, and
copies of the game itself played each other on Linux. On a Mac the game itself has not got that far: importing takes over ten minutes there.
No build for either has been made.

Not coming along unless somebody misses them: the brick, bedroom and flat looks, and playing in a browser.

Measured on the owner's PC (RTX 5070 Ti, 3440x1369), with 200 and 1000 soldiers in the stress test: Ultra 112 and 84 frames a second,
High 230 and 150, Medium 345 and 236, Low 681 and 426. The graphics card is the limit, not the processor. A real fight of 300 with
panels and sound runs at 116 on Ultra, and its worst frame took 12 ms.

People meet over the internet on a small server of the owner's, in Azure: `server/meeting/README.md`. **Whoever raises `PROTOCOL` has to
bring that server up to date as well**, or nobody can play over the internet; that turns away everybody with the older version.
Its address stands in `src/protocol.js` (`MEETING`), from where `export_rules.mjs` takes it to `data/net.json`.

## The owner's rules

- Ask before spending Tripo or ElevenLabs credits. Moving the game should need neither.
- Our own design: no names, designs or lines from Blizzard's games, no LEGO name or logo.
- The elves live on `claude/nifty-albattani-qisu26` (pull request 1), another piece of work. Leave that branch alone;
  merging it into this one is fine.
- Don't commit engine files or builds. This repository is public: no personal details, keys or license codes in it.
- No names of AI models in code, commits or files.
- Say plainly what was not checked. Speed counts only when measured on a real graphics card.

## On Windows

`setup-windows.cmd` puts everything into `F:\KingdomsOfPlastic`: `Godot\` beside the checkout `warcraft2\`.
Use the `_console.exe` there from the command line, or its output is lost. From the `warcraft2` folder:

```powershell
$godot = "..\Godot\Godot_v4.6-stable_mono_win64\Godot_v4.6-stable_mono_win64_console.exe"
dotnet build godot
& $godot --path godot                                       # play
& $godot --path godot --fixed-fps 60 -- drill sides=elf     # tries every order, moves the mouse by itself
& $godot --headless --path godot --fixed-fps 60 -- pads     # somebody with a controller
& $godot --headless --path godot -- rounds                  # opens everything once
dotnet run -c Release --project godot/tests                 # the rules
```

Where `README.md` writes `/tmp/a.png`, use a Windows path. Building a version to pass on needs the export templates
of the .NET edition (`Editor > Manage Export Templates`, over 1 GB). GodotIQ, the owner's add-on for the editor, may be installed:
don't commit it. Blender and Python are only needed to make models anew.

## Traps

- After changing a file in `assets/`, run `--import`. After changing C#, `dotnet build godot`.
- Both versions play in the same matches. Whoever changes the rules or the protocol in one has to change the other the same way and raise
  `PROTOCOL` in `src/protocol.js`, then run `export_rules.mjs` and the checks in `README.md` ("Whether both versions still play the same").
- In a match with others, orders go through `Controls.Issue` to everybody and happen a little later. Nothing in `view/` may change the game.
- The rules must stay exact: no `Math.Pow`, `Sin` or `Random` in `rules/`, and nothing there may know of Godot.
- Unprojecting a point outside the picture gives nonsense; `Controls.At` guards against it.
- Events for `Input.ParseInputEvent` are in pixels of the window, but `UnprojectPosition`, controls and `GetMousePosition` in those of
  the picture, which is 900 high whatever the window is. Send them through `GetViewport().GetFinalTransform()`.
- While somebody plays with a controller, the pointer is at `Pad.At`, not where the real mouse is.
- A page's main button is made with `Ui.Chief`, the one that leads out of it with `Ui.Back`: a controller goes by these.
- The small map takes aimed orders. A script that scrolls with it has to do so before it presses the key.
- On quitting, `Main.Leave` lets go of everything first and ends the program itself after three seconds if the engine hangs.
