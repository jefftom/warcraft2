# 3D renderer

`index.js` (`Renderer3D`) draws the game with three.js and implements the same
view interface as the classic 2D renderer (`src/renderer.js`): `resize`,
`render(frame)`, `syncTerrain(minimap)`, `pick`, `unitsInRect`, `screenToWorld`,
`isOnScreen`, `centerOn`, `panBy`, `wheel`, `zoomBy`, `turnBy`, `turnStep`, `footprint`, `dispose`.
The game simulation knows nothing about rendering.

## Coordinates

- 1 world unit = 1 map tile. +Y is up.
- World `x` = game px / `TILE`; world `z` = game py / `TILE`.
- A unit at game position `(u.x, u.y)` stands at `(u.x / TILE, heightAt(..), u.y / TILE)`.
- A building with top-left tile `(b.x, b.y)` and `b.size` covers world
  `x ∈ [b.x, b.x + size]`, `z ∈ [b.y, b.y + size]`; its centre is `(b.x + size/2, b.y + size/2)`.
- Ships float and flyers fly, so never work out a unit's height yourself: ask the
  context. `heightAt(x, z)` is the ground (the sea bed under water),
  `surfaceAt(x, z)` the ground or the water, whichever is higher, `baseOf(u)` where
  a unit is drawn (ground, water, or `FLY_HEIGHT` = 2.7 above both) and
  `siteHeight(x, y, size)` where a building on those tiles sits. The water stands at
  `WATER_LEVEL` = -0.2 (`water.js`).
- The camera starts looking north (toward −z) from the south, pitched ~56° down. Players
  can turn it (`rig.yaw`), so models need a back, and whatever has to face the camera
  must ask `rig.camera`. Things taller than the trees beside the map have to step aside
  when the camera is behind them (`Bedroom.makeWay`). With
  north up, the sun comes from the upper left and behind (`sunOffset = (-20, 34, -13)`),
  so shadows fall toward the lower right of the screen.

## Layers

Each layer receives a `LayerContext` (see the typedef in `index.js`):
`game, scene, renderer, rig, fog, palette, particles, heightAt, surfaceAt, baseOf,
siteHeight, visible, layers`.

| File | Class | Called each frame | Also exports |
| --- | --- | --- | --- |
| `terrain.js` | `Terrain` | `update(clock)`, `onTilesChanged(indices)` | `heightAt(x, z)`, `surfaceAt(x, z)` |
| `foliage.js` | `FoliageLayer` | `update(frame, clock)`, `onTileChanged(x, y, tile)`, `onFlood(indices)`, `clear(rect)` where a building stands | |
| `buildings.js` | `BuildingLayer` | `sync(frame, clock)`, `metrics(b) → { height }`, `records` (a map by id of what is shown) | `createBuildingModel(type, owner, palette, faction = 'human')` |
| `units.js` | `UnitLayer` | `sync(frame, clock)`, `metrics(u) → { height, radius }` | `createUnitModel(type, owner, palette, faction = 'human')` |
| `effects.js` | `EffectsLayer` | `sync(frame, clock)` | |

The models themselves are spread over several files:

| File | Holds |
| --- | --- |
| `unit-kit.js` | bones, rigs, faces, limbs and poses every unit file shares |
| `units.js` | the land units, and the layer |
| `batch.js`, `painted.js` | `InstanceBatch`: many copies of a model, each in its own pose, for a few draw calls; `PaintedBatch`: the same for textured figures with soft joints (glTF, from Tripo), which take the place of units built in code as soon as they have loaded |
| `ships.js`, `divers.js`, `flyers.js`, `scouts.js`, `siege.js`, `powder.js`, `heroes.js`, `magic-units.js` | the other units, each exporting `HUMAN_…` and `ORC_…` tables that `units.js` merges into `RIGS`; `ships.js` also draws foam and wakes (`ShipWater`) |
| `magic-units.js` | the casters, the Bone Brawler, and the rubber duck drawn in place of any unit with the `duck` buff |
| `auras.js` | rings under heroes and under units with a `buff` |
| `building-kit.js` | walls, roofs, windows, flags |
| `buildings.js`, `orc-buildings.js` | the older buildings of both sides, and the layer |
| `sea-buildings.js` | shipyards, oil rigs, the Tidebell |
| `war-buildings.js` | foundries and roosts |
| `magic-buildings.js` | the casters' halls, and what a town hall with `tier` 2 looks like (drawn under the name `keep`) |
| `critters.js` | the animals of `src/critters.js`: one instanced mesh each for bodies, heads and, in the toy styles, clockwork keys |
| `gun-towers.js` | what a tower with `tier` 2 looks like (drawn under the name `guntower`), and the gun, which the cannon on special maps shares |
| `seasons.js`, `woods.js`, `weather.js` | what a season looks like (see Seasons): colours and light, trees and rocks, snowfall and embers |
| `water.js` | the sea: depth and shore field, sand and surf in the ground shader, the water material |
| `divers.js` | the boats that swim under water, and `deepWater`, which makes them show through the sea in every style |
| `powder.js`, `powder-blast.js` | the powder barrows; how a keg goes off, and how it spills if its barrow is stopped |
| `wrecks.js` | sinking ships, falling flyers, broken siege engines, floating planks |
| `spells.js` | hero powers, splashes, the flood wave |
| `magic-spells.js` | what the casters' spells look like, and the Bone Brawler's heap of bones |
| `aim.js` | the circle that `frame.aim` asks for: what a spell will cover; for both styles |

`frame` is `{ time, dt, selection: Set<id>, hover, markers, alerts, dragRect, placement, aim }`
(see `Controller.frame`). `clock` is real seconds since the renderer started; it
keeps running while the game is paused, so use it for ambient motion (water,
smoke, swaying trees, flags) and the game state for gameplay motion.

Every layer must:

- show only what `ctx.visible(entity)` allows, and remove models for entities
  that are gone or hidden (`u.hidden` is set while a peasant is inside a mine,
  a depot or a construction site);
- patch every lit material with `ctx.fog.patch(material, { key })` (the shared
  `palette` materials already are) so fog of war darkens it;
- cast and receive shadows where it makes sense (`castShadow`, `receiveShadow`);
- clean up GPU resources in `dispose()`.

### The elves

The third side has files of its own, all named `elf-…`:

| File | Holds |
| --- | --- |
| `elf-building-kit.js` | living trunks, roots, petal roofs, big leaves, round doors, lanterns |
| `elf-buildings.js`, `elf-war-buildings.js`, `elf-sea-buildings.js` | their town, with what the hall and the tower grow into; the halls for engines, moths and songs; what stands at the water |
| `elf-unit-kit.js` | slim bodies, ears, hair, bows |
| `elf-units.js`, `elf-engines.js`, `elf-air-units.js`, `elf-ships.js`, `elf-heroes.js` | their units, merged into `RIGS` in `units.js` like everybody's |
| `elf-spells.js` | their spells, shots and bursts |
| `elf-unit-spells.js` | what their songs do to the looks of anybody of any side: `dozing` (sleep) and `hushable` (half gone: every other pixel is left out). How far a unit is hushed travels in the red of its instance color |

`brick/` has the same: `elf-town-kit.js`, `elf-town.js`, `elf-harbour.js`, `elf-unit-kit.js`,
`elf-units.js`, `elf-unit-stag.js`, `elf-unit-flyers.js`, `elf-engines.js`, `elf-ships.js`,
`elf-heroes.js` and `elf-spells.js`; `elf-unit-list.js` says which figure draws which unit.

What makes them elves in every look: living wood, leaves and flowers instead of planks and
stone, the team colour on petals and leaves, and ears that can be seen from above. Ask for a
side by its name (`faction === 'elf'`, or a table by faction), never `orc or else human`.

## The brick style and the bedroom

`{ style: 'brick' }` swaps every layer for its namesake in `brick/`. `room: true` with
it (the View menu's Bedroom) keeps the bricks but plays on a bedroom floor:

| File in `brick/` | Holds |
| --- | --- |
| `bedroom.js` | the room around the map: floor, walls, window, train; laid out from the map's size |
| `bedroom-furniture.js` | bed, toy chest, teddy, blocks, books, lamp and the rest |
| `bedroom-ground.js` | `RoomTerrain`: puzzle mats, crayon dirt, paper shores |
| `bedroom-foliage.js`, `bedroom-mine.js` | pencils and dice for trees and rocks, the piggy bank |
| `bedroom-seasons.js` | colours of mats, crayons, sea and window light in each season |
| `bedroom-kit.js` | textures and shapes they share |

- The other layers ask `ctx.room` where something differs; `ctx.layers.room` is the
  surroundings.
- Materials of the room go through `windowed(fog.patch(...), true)`: that adds the light
  from the window, and cuts away whatever would lie over the map.
- Tall things belong on the north, west and east sides only, where they can't hide the
  map. Nothing on the wall casts a shadow.
- `renderer.arrive(seconds)` is the opening shot, from a look across the room down to the
  town. Any move of the camera ends it. `main.js` skips it for people who asked their
  system for less motion.

In the brick style, `powder.js` and `divers.js` hold the barrows and the boats under
water. `rigged.js` makes one skinned mesh out of a figure's hinged parts, for units
there can be a crowd of. A boat may be made that way as well: with a `rig` and a `pose` in its
model (`ships.js`) or a `move` (`divers.js`), like the elves' birds and their nautilus.

In a crowd (over 40 figures), from high up and on low quality, `thin.js` puts a thinner
version in place of every figure: corners that lie close together, look the same way and have
the same bone and color become one. It works on any figure with nothing but colors and bones,
so a new one needs no simpler version of its own.

## Seasons

`game.map.season` (`summer`, `winter`, `wastes`) never changes during a game, so everything
is chosen once, when the renderer is made. Layers find the name in `ctx.season` and the
entry of `LOOKS` in `ctx.look`.

| File | Holds for each season |
| --- | --- |
| `seasons.js` | `LOOKS`: sun, sky and haze for all three styles; ground, shore, water, dust and weather of the standard style |
| `woods.js` | `WOODS`: trees, stumps, rocks and what lies about in the standard style |
| `weather.js` | `Weather`: one draw call of points that wraps around the camera. Off at low detail, in the bedroom, and for people who asked their system for less motion |
| `brick/seasons.js` | `BRICK_LOOKS`: colours of plates, sea and floating plates, what stands in for the green plates under buildings, dust |
| `brick/woods.js` | `brickShapes`: trees, stump and rocks in bricks |
| `brick/bedroom-seasons.js` | `ROOM_LOOKS`: the same for the mat, the crayons and the light from the window |
| `brick/bedroom-foliage.js` | `roomShapes`: pencils, stubs, dice, cotton wool |

- A new season needs an entry in `SEASONS` (`src/config.js`) and one in each of these tables;
  seasonal drawings on the mat (`bedroom-ground.js`) and things in the room (`bedroom.js`)
  are extras. Summer is what everything else is measured against: leave its values alone.
- Snow is never pure white: bloom would eat the units on it. `outline: true` in a look
  gives selection rings and markers a dark edge.
- Whatever grows must read as wood one can chop, and stay clear of the team colours.
- To look at one: `focus=season` in the showcase, or `seasonwide, seasontown, seasonwoods,
  seasonrocks, seasonshore, seasonunits` (`tools/showcase-seasons.js`), with
  `&season=winter` or `&season=wastes`. `&after=1` fells trees, blasts rocks and floods
  the coast. `&season=` works with every other preset too, and `&arrive=5` plays the
  bedroom's opening shot.

## Water, ships and flyers

- **Sea.** One quad covers the map and 16 tiles beyond it. Its shader reads a small
  texture (`CoastField`: depth and distance to the shore), so foam, shallows and
  deep water cost the same on any map. The ground shader draws the wet sand.
- **Rising sea.** When `map.dirty` holds new water tiles, `Terrain.onTilesChanged`
  works out the new shore (about 15 ms for 300 tiles on a 96x96 map) and lets the
  ground sink over 1.8 s. `FoliageLayer.onFlood` takes trees and stones down with it.
- **Vanishing rocks.** Powder turns rocks into dirt while the game runs. The terrain
  repaints the ground (`clearRocks` uploads only the patch that changed) and the foliage
  makes the stones hop, roll and shrink away. In the bedroom the map of tile kinds does it.
- **Under water.** A rig with `depth` dives: `UnitLayer.dive` blends `st.rise` from 0 (down)
  to 1 (up, while `u.surfaced > 0`). The sea is all but opaque, so `deepWater` squeezes the
  depth of whatever is below the waterline into a thin slab above the surface and draws it
  tinted and see-through after the sea; a pre-pass keeps the far side of the hull from
  showing. `baseOf(u)` stays at the surface, so rings and bars do too. The brick figure is
  drawn the same way.
- **Unit rigs.** `makeRig(type, bones, opts)` takes `sea: true` with
  `size: [halfLength, halfWidth]` for foam and wake, `turn` for how quickly it
  comes about, and `broadside` for ships that show their side to a target. A pose
  function gets `st.turn` (rad/s) and `st.fired`, true for the one frame in
  which a shot leaves. `Kit.g()` adds self-lit parts.
- **Sites.** A building whose definition has a `site` stands on piles that reach
  below the water, and its scaffold does too. `def.flat` marks the oil patch, a
  sheen on the water without walls, smoke or fire.
- **Shots.** `SHOTS` in `effects.js` describes each projectile: model, arc, trail,
  where it leaves the shooter. Shots from and at flyers start and end in the sky, and a
  `flat` one stays at the height it left at. An orc's `torpedo` is drawn as a `spitfish`.
- **Game effects.** `splash`, `heal`, `warcry`, `lightning`, `powder`, `flood`, `mend`,
  `duck`, `lightfall`, `frenzy`, `bones` and `mire` take `size` in tiles as their
  radius. A `blast` with `kind: 'keg'` is a powder keg going off. A `corpse` looks up its
  `unitType`: ships sink, flyers fall, the catapult breaks up, a barrow spills its keg, the
  Bone Brawler drops in a heap.

## Shared helpers

- `geo.js`: low-poly model kit. `box`, `cyl`, `cone`, `sphere`, `ico`, `dodeca`,
  `torus`, `prism`, `gable`, `pyramid`, `polys` return transformed, vertex-coloured,
  non-indexed geometries; `merge([...])` joins them into one. Draw merged models with
  `palette.matte`, `palette.metal` or `palette.glow` (all flat-shaded, fog-patched,
  `vertexColors`).
- `palette.js`: `SWATCH` (shared material colours) and `teamColors(owner)`
  → `{ main, dark, light }`. Team colour belongs on roofs, banners, tabards,
  shields, plumes and horse caparisons.
- `particles.js`: `ctx.particles.glow` / `spark` (additive) and `smoke`
  (alpha-blended) with `emit({ x, y, z, vx, vy, vz, life, size, size1, color: [r,g,b,a], color1, gravity, drag })`.
  Sizes are world units. Particles hide themselves under fog.
- `fog.js`: `fog.patch(material, { key, beginVertex, uniforms })` can also inject
  vertex animation (for example, wind sway uses `uTime`, which is the renderer clock).

## Art direction

Stylised low poly with chunky, readable silhouettes, seen from a high RTS camera
in warm late-afternoon light. Think classic 90s fantasy strategy redone as
clean faceted models: no textures on models, two or three tones per material for
depth (lighter tops, darker undersides and trims), bold team colour.

- **Scale.** Units are about 0.8–0.9 units tall (knights about 1.2), with
  oversized heads, hands, weapons and shields so they read from far away. A
  building fills its footprint to within ~0.1 of the edges. Rough heights: farm
  1.3, barracks/lumber mill/blacksmith 1.8–2.2, town hall 3.2 including the spire, tower 3.0.
- **Materials.** Use `SWATCH` so everything matches: stone walls, timber
  framing, thatch or slate roofs, iron and steel. Team colour on roofs and
  cloth. Warm glowing windows (`palette.glow`) give life.
- **Motion.** Everything alive moves a little: walk cycles, idle breathing,
  weapon swings, chopping, smoke from chimneys, swaying trees, flags in the wind,
  glinting water.
- **Budget.** The whole scene should stay at a few hundred draw calls with 150
  units on screen. Merge static parts; share geometries per (faction, type, team); use
  `InstancedMesh` for anything numerous (trees, rocks, grass, rubble).

## Checking your work

`npm start`, then open `tools/showcase.html?focus=<preset>`, or take
screenshots headlessly:

```sh
node tools/shot.mjs --focus units,fight --out .shots/units
node tools/shot.mjs --focus all
node tools/shot.mjs --page game --view 3d
```

Presets: `overview, units, unitsclose, fight, buildings, townhall, workshops,
construction, foliage, effects, fog`, plus `warband` (orcs working and fighting)
and `siege` (cannons shelling runners); `&skip=2` starts a scene two seconds in.
`tools/showcase-sea.js` adds scenes on an island map of their own: `island, coast,
sea, flood`, `fleet, fleetclose, orcfleet, battle`, `harbour, orcharbour,
harbourbuild, arsenal, orcarsenal, bell`, `sky, skyclose, heroes, heroesclose,
siegeworks`, `shots, magic, wrecks`. They take `&move=1` (ships under way),
`&select=1`, `&burn=1` and `&progress=0.5` (for `harbourbuild`).
`tools/showcase-powder.js` adds `powder, powderclose, powderrun, powderblast` (a blast
every seven seconds; `&spell=1` adds barrows under spells) and `divers, diversclose,
torpedoes`, which also take `&select=1`.
`tools/showcase-elf.js` shows the elves beside humans and orcs: `elves, elvesclose, elfheroes,
elfwork, elfriders, elfridersclose, elfsky`, the town (`elftown`, six closer looks from
`elftown1` to `elftown6`, `elfbuild` half built, `elfhedge`), `elfspells, elfbuffs, elfshots`,
`elffleet, elffleetclose, elfharbour`. Every preset takes
`&place=<building>` for the placement preview and `&x=&z=&d=` to move the camera.
Pass such parameters with `--query "move=1&select=1"`. For a custom scene, put a page under
`.shots/` (gitignored) and shoot it with `--url /.shots/<dir>/<page>.html`. The tool prints console errors and renderer stats (draw calls,
triangles). Headless Chromium renders with SwiftShader (software), so it is
slow; judge performance by draw calls and triangles, not frame rate.
