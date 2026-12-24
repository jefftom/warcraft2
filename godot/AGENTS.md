# Handover: Kingdoms of Plastic in Godot

Read `README.md` here first (what is where, tools, checks), and the `AGENTS.md` one folder up for the
browser game, which stays the reference for how everything should behave.

## Where things stand

The whole game is moving from the browser to Godot, for Steam; the owner decided so. C# stays, no GDScript.
Work happens on the branch `claude/godot-trial`, in draft pull request 2, which is **not to be merged** yet.
Work in one place at a time: pull before you start, commit and push often.

Done: all rules, all units and buildings of three sides, seasons, spells, campaign, special maps, saves, replays,
menus and every order in the panel. The checklist is in `README.md`.

Next, in this order:

1. What only a real computer can show, never checked so far: the Windows build itself, how it sounds (volumes,
   music, voices), how fast it runs (`Stress test` on the title page), how it looks with everything switched on.
   Then play some missions to the end: only their opening has been tried on screen.
2. Controllers (`src/pad.js` is the model) and the Steam Deck; deeds (`src/deeds.js`).
3. Animals (`src/critters.js`), colors for color-blind players (`src/colors.js`), tips for beginners
   (`src/coach.js`, `src/help.js`), the battle of the day (`src/daily.js`), best results (`src/bests.js`).
4. Network games (`src/protocol.js`, `src/net.js`), then the map editor (`src/editor.js`), then Steam's SDK.

Not coming along unless somebody misses them: the brick, bedroom and flat looks, and playing in a browser.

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
& $godot --headless --path godot -- rounds                  # opens everything once
dotnet run -c Release --project godot/tests                 # the rules
```

Where `README.md` writes `/tmp/a.png`, use a Windows path. Building a version to pass on needs the export templates
of the .NET edition (`Editor > Manage Export Templates`, over 1 GB). GodotIQ, the owner's add-on for the editor, may be installed:
don't commit it. Blender and Python are only needed to make models anew.

## Traps

- After changing a file in `assets/`, run `--import`. After changing C#, `dotnet build godot`.
- The rules must stay exact: no `Math.Pow`, `Sin` or `Random` in `rules/`, and nothing there may know of Godot.
- Unprojecting a point outside the picture gives nonsense; `Controls.At` guards against it.
- The small map takes aimed orders. A script that scrolls with it has to do so before it presses the key.
- On quitting, `Main.Leave` lets go of everything first and ends the program itself after three seconds if the engine hangs.
