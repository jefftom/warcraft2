# Handover: Kingdoms of Plastic, Toy Box

Read `README.md` here first, then `godot/AGENTS.md`: its traps hold here too, because this game began as a copy of that one's display.

## What the owner wants

A new game beside the serious one, "more like the original" toy-brick ideas, "quirky", "for younger kids to teens, fun", with the same maps and campaigns
for now. When he saw a first cast that looked like a nursery, he wrote: "we're still doing a fantasy orcs kingdom elves thing right?" and that it was "maybe too kiddy". So: real humans, orcs and elves in a brick-built fantasy world, cool first, funny second. The serious game (`godot/`, and the browser's version in `src/`) stays as it is: **never change it from here**.

- Our own designs only. No names, logos or figure shapes of toy brands, nothing from other games or films.
- Fit for an eight-year-old, not embarrassing for a sixteen-year-old: no blood, nothing rude, no free typing with strangers, and nothing babyish either.
- Red is only for what takes a team's color (figures' textures: `shaders/dye.gdshaderinc`).
- Ask before spending credits for Tripo, ElevenLabs or Suno again. The first night's work was allowed as a whole.
- This repository is public: no personal details, keys or signed links. No names of AI models in code, commits or files.
- Say plainly what was not checked.

## Where it lives

Branch `claude/toybox`, made from `claude/godot-trial`. It has no pull request yet. The rules and the network code come from `godot/`: when they change there, merge
that branch into this one, copy `rules.json`, `net.json` and `maps/`, and run `tools/check_same.mjs` and the matches between both games.

## Traps

- Nothing in `view/` may change how a battle goes: matches with others compare checksums every second.
- Names are laid over the rules when they are read (`ToyNames`). Code compares keys (`footman`), never names.
- After a change in `assets/` or `shaders/`, import; after changing C#, build. Checks that run on old files say nothing.
- On Windows, use the `_console.exe` of Godot, or its output is lost.
