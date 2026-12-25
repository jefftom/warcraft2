# Kingdoms of Plastic: notes for coding agents

A Warcraft II–style real-time strategy game that runs in the browser: plain
JavaScript ES modules, three.js for the 3D view, no framework. Player-facing
docs are in `README.md`; the 3D renderer's architecture and art rules are in
`src/three/README.md`. Read both before changing rendering code.

The repo's default branch is `claude/funny-meitner-73avif`; work happens on
branches that are merged into it by pull request.

## Commands

```sh
npm install          # three.js, ws and esbuild
npm start            # http://localhost:8080, with the relay for network games
npm run relay        # the relay alone, on port 8081
node server/meeting/check.mjs   # whether the relay on the internet is well (server/meeting/README.md)
npm test             # node:test suites in test/ (headless AI-vs-AI games included)
npm run lint         # eslint: undefined names, unused code
npm run build        # dist/ironvale.html, one self-contained file (dist/ is gitignored)
node tools/check3d.mjs                       # scripted 3D interaction checks; exits 1 on failure
node tools/check3d.mjs --view brick --part interact   # one style (3d, brick, bedroom), one half (interact or switch)
node tools/playthrough.mjs h2,l3 easy,hard 1,2,3     # plays missions from the player's seat: won or lost, and when
node tools/pictures.mjs                      # takes the README's pictures again (docs/)
node tools/shot.mjs --page game --view 3d    # headless screenshots into .shots/
node tools/shot.mjs --focus brickarmies --style brick  # or --style bedroom
node tools/shot.mjs --focus island,fleet,heroes      # scenes from tools/showcase-sea.js
node tools/shot.mjs --focus casters,keeps,spells,guntowers,walls  # scenes from tools/showcase-magic.js
node tools/shot.mjs --focus elves,elftown,elffleet,elfspells      # scenes from tools/showcase-elf.js
```

The two tools in `tools/` need Playwright with Chromium
(`npm install --no-save playwright && npx playwright install chromium`).
Headless Chromium renders in software, so it is slow: the brick scenes take
seconds per frame. Judge performance by the draw-call and triangle counts the
tools print, not by frame rate.

Before committing: `npm test` and `npm run lint` always; `node tools/check3d.mjs` after changes to
input, views or the controller; screenshots after visual changes.

## Ground rules

- The simulation (`src/game.js`, `unit.js`, `building.js`, `ai.js`, `map.js`,
  `islands.js`, `lands.js`, `pathfinding.js`, `fog.js`, `scenario.js`, `triggers.js`,
  `commands.js`) is deterministic, runs at a fixed 60 ticks per second and never
  touches the DOM. Network games (lockstep) and saves depend on it. So no
  `Math.random`, no clock, no locale, and no `Math.hypot`, `sin`, `cos` or `pow`,
  whose last digits differ between browsers: use `length2` and `sq` from `util.js`.
- Players' orders reach the simulation only through `game.issue(player, command)`
  (`src/commands.js`), which checks them: they may come from another computer. An
  order keeps only the fields listed in `FIELDS` there, so a new one has to be added.
- Units, buildings and players are saved and sent to other computers as JSON, whole
  (`src/save.js`). Keep only plain data on them, and refer to other units by id,
  never by reference. The AI and the triggers list what they save in their own
  `save()`; new state there has to be added to it. The tests compare checksums
  after loading.
- Anything that changes the rules or the messages means raising `PROTOCOL` in
  `src/protocol.js`, so that old and new versions refuse to play each other, or to
  play each other's replays. (Changes to the balance data alone are noticed by
  themselves, see `src/rules.js`.)
- A replay is a snapshot of the start plus every `game.issue()` with its tick
  (`src/replay.js`). Whatever changes a running game from outside has to go
  through `issue()` or, like `game.leave()` and `game.comeBack()`, record itself.
- Players of a network game may drop out and come back (`src/protocol.js` tells how).
  `player.person` marks those who left; their fog is kept up to date for that. In the relay,
  `client.ready` says who has the game: nobody else may be the host or hand out copies.
- An order with `queue: true` waits in `unit.plans`: while it runs, `game.queueing`
  is set and `setOrder` adds to the plans instead. Code that changes a unit's order by
  hand must keep that in mind (`dropPlans` pays back buildings that were only planned).
- `game.localPlayer`, `seeAll` and `allFogs` are for the view. The rules may ask
  only for the fog of people's own players. Allies share their sight.
- Text from other players or from map files is untrusted: put it on the page
  with `textContent`, never `innerHTML`.
- Marks, rings, bars and team colours come from `src/colors.js` and `TEAM_COLORS`,
  which have a second set for colour-blind players. Don't write such a colour
  into a view.
- `src/touch.js` and `src/pad.js` (game controllers) turn fingers and buttons into the
  controller's own methods. On other pages, `pad.js` sends the events a mouse would:
  whatever can be clicked works with it, but a list (`<select>`) can't be opened.
- All balance data lives in `src/config.js`. `UNITS` and `BUILDINGS` are the human
  side; `FACTIONS.orc` and `FACTIONS.elf` list what differs. Use `game.defs(owner)` or `unit.def`.
- The classic 2D renderer (`src/renderer.js`) and the 3D renderer
  (`src/three/index.js`) implement the same view interface; `src/controller.js`
  talks only to `this.view`. A new view must implement the whole interface.
- Some internal names still say "ironvale" (the dist file name, the
  `ironvale.settings` localStorage key, the `window.__ironvale` debug handle).
  Renaming the localStorage key resets players' settings.
- If the art is ever published, avoid the LEGO name and logo, and don't copy
  the minifigure's shape. The toy style should stay generic.

## Art styles

| Style | Where | Status |
| --- | --- | --- |
| Standard 3D | `src/three/` | Default in the game |
| Bricks (toy plastic) | `src/three/brick/` | In the View menu: `Renderer3D(canvas, game, stage, { style: 'brick', assetBase })` |
| Bedroom | `src/three/brick/bedroom*.js` | In the View menu: the brick style plus `room: true`. Same figures and buildings; ground, woods, rocks, mines and surroundings differ |
| Classic 2D | `src/renderer.js`, `src/sprites*.js`, `src/water2d.js` | View option and WebGL fallback |

All of them draw all three sides and every unit and building. A new type needs a look
in each of them, a portrait (`src/portraits.js`) and an icon in the command card,
which is drawn from the 2D sprites. In the brick style the humans' and orcs' worker,
foot soldier, ranged soldier and rider are glTF models from Blender. In the standard 3D
style all three sides' workers, foot soldiers, ranged soldiers, riders, spellcasters, heroes, siege
engines and powder carriers are painted figures from Tripo (see below). Everything else is built in code.

### Figure models (`src/three/brick/figures.js`)

- `MODELS` maps `'faction:unitType'` to a `.glb` under `assets/models/`. A
  missing or failing file falls back to the built-in figure.
- Each model is one skinned mesh with vertex colours. Pure magenta
  (`#ff00ff`) vertices are swapped for the owner's team colour per team.
- Clips must be named `Idle`, `Walk` and `Attack`. Attack is played once per
  swing and stretched to 0.42 s; Walk speed follows the unit's speed.

### Painted figures (`src/three/painted.js`)

The owner prefers these detailed, textured figures to the simple ones, so they are to
replace the units of the standard 3D style one by one, and the game has to stay fast
with big armies (the goal is Steam).

- `MODELS` maps `'faction:unitType'` to a `.glb` under `assets/models/painted/`. While it
  loads, or if it can't be, the figure built in code is drawn.
- A file has one skeleton, one texture, the clips `Idle`, `Walk` and `Attack`, and two
  meshes: `Full` (about 8,000 triangles) and `Light` (about 2,300) for shadows, crowds and
  high up. `test/painted.test.js` holds the limits. What counts as a crowd is all painted
  figures in the picture together (`layer.crowd`).
- Workers also have `Work` (one swing of 0.55 s), `Haul` and `Load` (walking and standing with a
  load), and four bones, `weapon` (the axe), `pick`, `sack` and `logs`, of which the game shows
  one at most (`toolOf`, `show`).
- Riders (`mount` in `MODELS`) are one figure with their mount, so they may have about 10,500 and
  3,000 triangles. Their Walk is a gallop. The bone `head` is the rider's: it nods in sleep.
- Heroes come one at a time, so their light mesh may have up to 4,000 triangles. `muzzle` and `sparks` in
  `MODELS` say where a gun smokes and where the storm-caller's bottle glows; measure both again
  if the Attack clip changes.
- Spellcasters also have `Cast` (1 s), played when a spell takes its mana. `glow` in `MODELS` says what
  they carry that shines: the bone (`lamp`, which hangs from the staff and swings, or `harp`), its color and
  how strong it is at `rest`. Its place is found from the points on that bone, so nothing has to be measured.
- Siege engines (`engine` in `MODELS`) have one or two of their crew with them, and a rider's limits. Their
  bones are those of the machine first (`base`, `front` and `rear`, the axles, `arm`, `shot`, `winch`), then those of
  the crew, with `a_` or `b_` before the name. Their `Attack` is the whole 3.6 s from one shot to the
  next, and the game goes through it by the cooldown: the machine always, the crew while it isn't pushing.
  The game rolls the wheels itself (`operate`). `LOADED` says when the next shot lies in the bowl.
- Powder carriers (`powder` in `MODELS`: a burning `'fuse'`, or `'spores'`) have a rider's limits too, and one `a_` who pushes. Their
  bones are `base` (the barrow, turning about its axle), `wheel` (the game rolls it; the orcs' whole keg is one),
  `load`, `fuse` and `tip`, where it burns. They never fight: instead of `Attack` they have `Run`, for the last stretch
  (`dash`: tiles in a round of it), which `st.rush` blends in.
- Whatever is strongly red in the texture is cloth and gets the team's color. So keep red
  for the cloth, and off the skin, the leather and the metal.
- But for the engines, the first 36% of `Attack` is shown while a blow or a shot comes due (the last `lead` seconds of
  the cooldown), the rest once it is struck (over `after` seconds). An arrow or a throwing axe
  leaves the hand right after the 36%, when the game sends its own on the way.

## Lands and seasons

- `src/lands.js` lists the kinds of random map. All but the islands go through
  `generateMap` in `map.js` with a `plan`; only the first player's part is painted, the
  rest is copied. `test/lands.test.js` checks that a map is fair and can be walked.
- `map.season` (`SEASONS` in `config.js`) is only a matter of looks and never changes
  during a game. The classic view keeps its colors for it in `src/sprites-land.js`, the
  small map too; the 3D views in `src/three/seasons.js`.

## The sea

- `def.moves` is `'sea'`, `'air'` or missing (land). Ask `game.isPassable(x, y, moves)`
  and `game.unitAt(x, y, moves)`; flyers have a grid of their own.
- `map.region(x, y)` numbers connected land and water. Trees count as land there;
  use `game.onFoot(x, y)` for ground that can really be walked to.
- Passengers are units with `hidden` set whose ids are in `ship.cargo`.
- A boat with `def.submerged` is hidden from the other side unless something with `def.spots`
  (tiles) is near or it has just fired (`surfaced`, `spotted`). Rules and the computer player
  ask `game.makesOut(owner, e)` before they aim at anything.
- `def.scout` marks the unarmed scouts of the air. Their order `explore` goes by the player's
  own fog, which only people have; a lone scout doesn't keep a lost war going.
- `def.afloat` limits an attacker to ships and buildings with a `site`; ask `game.canHit(u, e)`.
- The `flood` trigger turns land into water while the game runs: views must handle
  tiles in `map.dirty` that change to `T.WATER`.

## Better versions of a building

`def.keep` says what a building can be turned into: a town hall into a keep, a tower into one
with a gun. `building.promote()` sets `tier` to 2 and `def` to `def.keep`. So `tier === 2` alone
doesn't make a keep; ask for the type as well, or for `requirementsMet(owner, ['keep'])`.

## Walls

`def.wall` marks the one-tile wall. Nobody aims at one by themselves: `findTarget` skips them,
and `breach()` in `unit.js` turns on one when the way to a goal is blocked. They count
for nothing (deeds, razed buildings, still being in the war), and `raze` takes down one's own.
Computer players build none, and take down other people's in their own town
(`manageWalls` in `ai.js`). The controller lays them in lines (`startWall`, `layWall`); a
preview with `cells` has more than one spot, which every view must draw.

## Heroes

In missions, heroes are placed and nobody can train them. With `game.heroes` (a choice for quick
and network battles), each side starts with its champion and `townhall.trains` counts for heroes
too. So ask `game.trains(b)`, never `b.def.trains`, for what a building can train.

## The three sides

- Code that lists the sides asks `Object.keys(FACTIONS)`; nothing may assume that there are two.
  `skirmish()` gives the opponents different sides, and `foe` picks the first one's.
- The campaign knows humans and orcs only. The elves are for battles, network games, the battle
  of the day and maps from the editor. They are mostly women, as the owner wants it.
- `def.mends` is what a building heals by itself per second (the elves' are alive).
- `hush` hides units on land: ask `game.makesOut(owner, e)`, as for boats under water. A sleeper
  (`isAsleep`) does nothing until it is hurt. `help.js` writes the help in each side's own words.
- A new kind of sound or speaker is checked by `test/voices.test.js`.

## Powder

Units with `def.bomb` never attack by themselves. An `attack` order, or `{ t: 'blast', x, y }`
for a spot on the ground, ends in `game.detonate(u, at)`, which also turns trees around it into
stumps and rocks into dirt: views must handle `T.ROCK` in `map.dirty` changing to `T.DIRT`.

## Campaign and special maps

- A mission is a scenario (`src/scenario.js` documents the format) built by a
  function in `src/campaign/humans.js`, `orcs.js` or `loose.js` (the short third
  story). `kit.js` has the drawing board and the short names for triggers. The words
  are in `campaign/story.js`; each line's key is also the name of its recording.
- `src/triggers.js` lists every condition and action. The editor builds its forms
  from the same tables, so a new action needs a `label` and `fields`.
- `test/campaign-*.test.js` hold what must stay true of each mission. If you change
  balance, check that the missions can still be won: `tools/playthrough.mjs` plays them
  with a stand-in for a middling player, who should win on easy always, on normal most of
  the time and on hard now and then. A new mission needs a script there.

- A map with `score: { counter, label }` shows that counter at the end; `src/bests.js` keeps
  the best in the browser. The Long Night (`src/maps/long-night.js`) is one: an undefended town
  there should fall after 5 or 6 waves, and dawn should stay hard to reach. The Siege
  (`src/maps/siege.js`) is another: its wall has to be shut, and an idle camp should fall.
- `grown: true` on a building of a map makes it a keep or a tower with its gun from the start.

## Animals

The sheep, penguins and boars (`src/critters.js`) are for the eye only. They live outside the
simulation, like the deeds: the rules, saves, replays and network messages know nothing about
them, so they may use `Math.random`. All views of a game share `herdOf(game)`.

## Deeds

`src/deeds.js` lists the deeds and keeps them in the browser. They look at a game from
outside: nothing about them belongs in the simulation, in saves or in network messages.

## The web build

`web/` holds what only `dist/web/` needs: the icons (drawn by `node tools/icon.mjs`), the
manifest, and `sw.js`, the service worker that keeps the game for playing without a
connection. `scripts/build.js` writes the list of files and hashes into it. The page's side
is `src/offline.js`, which does nothing unless the script tag names a worker.

## The desktop program

`desktop/` is a package of its own, so that nobody else has to fetch Electron. `assemble.mjs`
puts the web build, `main.js` and the relay (bundled into one file) into `desktop/app/`.
The page gets no special powers and no preload script; it learns from `?desktop` in its
address that there is a program to quit. Saved games belong to the address `kop://game`:
changing it would lose them. In a container it starts with
`xvfb-run electron --no-sandbox --use-angle=swiftshader --enable-unsafe-swiftshader app`.

## Sound

Recordings are in `assets/audio/`, made with ElevenLabs; `src/audio-manifest.js` is
generated by `tools/audio/cut.py`. Every sound also needs a stand-in in
`src/synth.js`. The lines must stay our own: don't quote other games.

## Blender pipeline (`tools/blender/`)

Scripts run headless, either with Blender 5.x
(`blender -b -P tools/blender/figures.py -- --out assets/models --renders .shots/blender`)
or with the `bpy==5.0.1` pip package, which needs Python 3.11
(`python tools/blender/figures.py --out assets/models --renders .shots/blender`).

- `figures.py` exports the eight figures in `assets/models/` (`--only` picks some)
  and can render preview images. `bodies.py` holds the footman and the grunt,
  `workers.py`, `ranged.py` and `riders.py` the rest, `kit.py` the shared tools.
  Models are built from primitives; each part is rigidly bound to one bone
  through a vertex group.
- `reference_sheets.py` renders front, left, back, right and three-quarter
  views of each figure in its rest pose into `assets/source/reference/`, as
  input for image-to-3D tools.
- `unpack.mjs` and `tripo.py` turn a model from Tripo into a game figure: the
  first undoes the file's compression, the second scales it, cuts the single skin
  into parts along the figure built by hand, and gives it flat colours, team
  colour, skeleton and clips. The raw download is `assets/source/tripo/orc_grunt.glb`.
  Another figure needs an entry in `SOURCES`; only those on the simple skeleton in
  `figures.py` work so far.
- `painted.py` makes the painted figures, in two steps: `lower` takes the raw downloads
  (2 million triangles, unpacked with `unpack.mjs`) down to game size with one baked
  texture and keeps the result in `assets/source/tripo/painted/`; `rig` adds the light
  mesh, skeleton, soft weights and clips. Then `node tools/blender/pack.mjs <file>`
  shrinks the numbers in the file. Another figure needs an entry in `FIGURES` (where its
  joints are, measured on front and side views of the model); `clips` there names one of the sets
  in `painted_moves.py`: axe, sword, spear, bow, throw, work, gun, great (an axe for two hands), staff,
  blade (a long sword, no shield) or harp. Look at the poses with `--sheet`.
  Figures are right-handed (−X in Blender). What they carry is one model with its parts
  side by side, told apart by `gear`; the human's and the orc's worker share theirs. A bow gets
  its string there, and a harp its `strings`; a staff may have a `lamp` that hangs by its `hinge`.
  `turn` and `cut` straighten a part and take off what Tripo added to it.
  A `cape` (or the skirts of a coat) gets two bones of its own, and every clip swings them (`drape`); `own`
  gives a box of points to a bone where the automatic weights go wrong (a beard, a pauldron, a flap). `even`
  evens out the weights of a cloak of many loose leaves, which would tear.
  Where Blender's automatic weights fail on a mesh, they are taken from a sealed copy of it.
- `painted_riders.py` is the part of it for figures with a `mount`: a skeleton with four legs and
  someone in the saddle, which points belong to whom (`settle`), and their clips. How a mount
  runs and how its rider holds the weapon are numbers in `ways`. The three share one model
  of their weapons (`shared`: each takes its own from it).
- `painted_engines.py` makes the siege engines, with the same two steps. A machine is modeled without its arm;
  arm, shot and winch of all three are one more model. `lower` cuts off one wheel and drops the rest, `rig`
  puts it on four times; the crew are painted workers from `assets/source/tripo/painted/`. All measures are
  in `ENGINES`, the times of loading in `clips_of`.
- `painted_powder.py` makes the powder carriers, with the tools of `painted_engines.py`. Barrow and cart are modeled without
  their wheels and loads. The loads and the fuse of all three sides are one more model, the wheels come from the siege engines
  and the carriers from the workers, both painted already. All measures are in `CARRIERS`.
- Conventions: Blender is Z-up and figures face −Y; the glTF export turns that
  into Y-up facing +Z, which the game expects. `import bpy` must come before
  `bmesh` and `mathutils`. Budget is about 7–9k triangles and under 500 KB
  per figure.

## Next steps

1. **Painted figures for the rest of the standard 3D style.** Workers, foot soldiers,
   ranged soldiers, riders, spellcasters, heroes, siege engines and powder carriers of all three sides are done: all on
   land but the Bone Brawler. Next would be that one, then flyers, ships and buildings.
   What worked: a concept picture of the figure from the front, empty-handed, arms a little
   away from the body (`assets/source/concept/`); Tripo's other three views of
   it; a model from the four views; the weapon (and the shield beside it) as a model of its own. A
   feather or hat must not touch the edge of the picture. For the riders one picture showed an
   exact side view and front view side by side, and a second one the back; mirrored, the side view is
   the fourth. For the siege engines the drawings of the four sides were first stretched to one height. Tripo's own views of an animal don't fit together. Tripo copies what it
   is shown: our own reference sheets only gave us our own toy grunt back. Each model costs
   the owner credits (about 40 with its texture), so ask before making more.
2. An idea the owner has raised: a Steam release. The desktop program (`desktop/`),
   controllers (`src/pad.js`) and deeds (`src/deeds.js`) are ready for it; Steam's
   achievements and cloud saves need its SDK and an app id.

## Gotchas

- three r186 removed `PCFSoftShadowMap`; use `PCFShadowMap`.
- Strong bloom washes out the glossy plastic. The tuned values are in
  `src/three/post.js` and the brick branch of `Renderer3D`.
- Peasants inside a mine, depot or construction site have `u.hidden` set.
  Views must not draw them, and tests that click units must account for it.
- `node --test test/` doesn't work; use `npm test`.
- Browser checks in software rendering draw a frame in seconds, and a slow frame
  advances the game by 0.1 s at most. To move a game forward in a script, call
  `__ironvale.session.game.update(1 / 60)` in a loop. `__ironvale.startMission('h3')`
  opens a mission.
