# Kingdoms of Plastic

A real-time strategy game for the browser in the spirit of the classics of the
nineties. Mine gold, chop lumber, pump oil, build a town, an army and a fleet,
and take the enemy's base before they take yours.

Play a story campaign of humans and orcs, a skirmish as humans, orcs or elves on a fresh
map against up to three computer opponents or with an ally against two, special maps, maps
you made yourself, or a game with friends over the network. Every game is kept as a replay.

![Two fleets meet off an island harbor](docs/sea.jpg)

The battlefield can be drawn in four ways, chosen on the title screen or in the
settings, even in the middle of a game: a
stylised low-poly 3D view, the same in toy bricks, the bricks on the floor of a
child's bedroom, and a classic top-down 2D
view, which is also used when WebGL isn't available. This is the same moment in each of them:

| | |
| --- | --- |
| ![The 3D view](docs/siege-3d.jpg) | ![The toy bricks](docs/siege-brick.jpg) |
| ![The bricks on a bedroom floor](docs/siege-bedroom.jpg) | ![The classic view](docs/siege-2d.jpg) |

## Play

```sh
npm install        # three.js, the network library, and esbuild for the build
npm start          # serves the game at http://localhost:8080
```

Or build a single self-contained file you can open straight from disk:

```sh
npm run build      # writes dist/ironvale.html (about 42 MB, sound included)
```

The same command writes `dist/web/`, a folder to put on any web server. Its sounds
load when they are needed, so it starts sooner. Served over HTTPS it can be installed as
an app on a computer, tablet or phone. After the first visit it starts without a connection;
**Keep the whole game here** in the settings fetches the remaining music and voices, too.

As a desktop program, in a window of its own or on the full screen (F11):

```sh
npm install                  # once, in the main folder
cd desktop && npm install    # once; fetches Electron
npm start                    # builds the game and opens it
npm run pack                 # a program to pass on, in desktop/out/
```

It can host network games without anything else running: friends on the same network
enter `ws://<your computer's address>:8080/play` as the server.

### Controls

| Input | Action |
| --- | --- |
| Click / drag | Select a unit, or box-select a group |
| Right-click | Smart command: move, attack, mine, chop, pump, deliver, repair, board or land |
| Shift + right-click | Do this after what they are doing now; Shift also queues attacks, spells and buildings |
| Shift + click | Add or remove a unit from the selection |
| Double-click / Ctrl + click | Select all units of that type on screen |
| Ctrl + 1–9, then 1–9 | Save and recall control groups (press twice to jump to the group) |
| Arrow keys, screen edges, middle-button drag | Scroll the map |
| Mouse wheel, + / − | Zoom (3D views); the wheel scrolls in the classic view |
| , and . or Ctrl + middle-button drag | Turn the view (3D views); Home puts north back up |
| Minimap | Click to look, right-click to send the selection |
| Space | Center on the selection |
| I, or the *idle* button | Go to the next worker with nothing to do |
| J, or the *★* button | Go to your hero, or to the next one |
| N | Look where you were attacked last, or where an ally points |
| Alt + click | Show your allies a spot, on the map or the minimap; a computer ally sends its army there. Or press Z, then click |
| Enter | Write to the others in a network game |
| Esc | Cancel the current order, or open the menu |

Every button on the command card shows its hotkey. With a building that trains
units selected, right-clicking the map sets a rally point.

On a touch screen, tap to pick somebody and to give orders, drag to move the map
and use two fingers to zoom, or to turn the map in the 3D views. A finger held still for a moment is the right mouse
button; if it moves after that, it draws a box around a group. Hold a finger on an
order to read what it does. Phones have to be held sideways.

With a game controller, the left stick moves a pointer and the right one scrolls,
or turns the view while both shoulder buttons are held. **A** picks (hold it to draw a
box), **X** sends, **Y** attacks, **B** goes back. Hold the left trigger to choose an order
in the panel, and the right one as you would hold Shift. This works on every page; the
full list is under **How to play**. Any key or mouse still works alongside.

### Deeds

Some thirty small feats, from winning a first battle to coming back from half the enemy's
strength, are listed under **Deeds** on the title screen. They are kept in the browser.

### Settings

- **Order keys:** letters from the names of the orders, or a block of nine keys on
  the left of the keyboard, laid out like the buttons.
- **Text and buttons** from 90% to 130%, and how fast the map scrolls, with or
  without the screen edges. With a controller plugged in, also how fast its pointer moves.
- **Team colors** that stay apart for color-blind players; this covers teams,
  health bars, rings and marks.
- **3D detail:** low leaves out shadows and draws fewer pixels, for older
  computers.
- Volume of music, voices and effects.

## What's in the game

### The campaign

Thirteen missions with briefings, spoken conversations and heroes who have to
survive. The two long stories, five missions each, cross: they tell of the same
war from both beaches. The third is short and comes after them.

- **The Shore Guard** (humans): Marshal Edmund Thorne guards a quiet coast, until
  the sea starts sending him visitors. Captain Wren Halloway, a smuggler, has the
  ships he needs.
- **The Drowned Clans** (orcs): Warlord Gorra Splitoak wakes up one morning, and
  the sea is in her kitchen. Old Mog the Storm-Caller has an idea about that.
- **Loose Pieces** (both): somebody is cutting stones for a very large lid. Three
  missions for people who have finished the others, about powder, boats under water
  and a war with everything in it.

Progress is kept in the browser. The difficulty on the title screen applies to
the missions too.

### The three sides

| | |
| --- | --- |
| ![Elves defend their town against orcs](docs/elves-3d.jpg) | ![The same in toy bricks](docs/elves-brick.jpg) |

| Role | Humans | Orcs | Elves |
| --- | --- | --- | --- |
| Worker | Peasant | Peon | Forager |
| Foot soldier | Footman | Grunt | Briar Guard |
| Ranged | Archer | Axe Thrower | Longbow |
| Rider | Knight | Wolf Rider | Stag Rider |
| Siege engine | Catapult | Rock Lobber | Acorn Slinger |
| Powder | Powder Barrow | Keg Roller | Puffball Cart |
| Flyer | Eagle Rider | Drake | Moth Rider |
| Scout | Spyglass Balloon | Hide Kite | Dandelion Drifter |
| Spellcaster | Lamplighter | Bog Witch | Songstress |
| Oil | Oil Tanker | Tar Barge | Lily Barge |
| Carries troops | Ferry | War Raft | Leafboat |
| Light warship | Frigate | Longship | Swan Sloop |
| Heavy warship | Ship of the Line | Ironjaw | Great Heron |
| Under water | Brass Pike | Deep Angler | Nautilus |
| Heroes | Marshal Thorne, Captain Halloway | Warlord Gorra, Old Mog | Queen Ilsabet, Nettle Quickwood |

Humans wear the best armor and outrange the orcs. Orcs hit the hardest. Elves are quick,
ride the fastest and shoot the farthest, but a blow hurts them more; what they build is
alive and mends itself. Each hero has a special ability on F and recovers slowly
when left alone.

The elves can be played in quick battles, network games, the battle of the day and in maps
of your own. The campaign tells of humans and orcs.

### Magic

With a barracks and a lumber mill, a town hall can be raised to a **Keep**
(**Stronghold** for the orcs, **Crown Oak** for the elves). It is tougher, gets a fifth more
gold out of every load, and allows the **Lamp House** (**Witch Hut**, **Singing Stones**),
where spellcasters train.

| Lamplighter | Bog Witch | Songstress |
| --- | --- | --- |
| **Mend** closes a friend's wounds; cast by itself | **Frenzy** makes a friend faster and fiercer; cast by itself | **Barkskin** halves the damage a friend takes; cast by itself |
| **Rubber Duck** turns an enemy on land into one, for a while | **Raise Bones** calls two Bone Brawlers out of the ground | **Lullaby** sends enemies on foot to sleep until somebody hurts them |
| **Lightfall** burns every enemy in an area (needs research) | **Mire** slows every enemy in an area to half speed (needs research) | **Hush** hides friends in an area until they strike or are seen from close by (needs research) |

Spells cost mana, which comes back slowly.

### Powder, guns and deep water

The orcs' and the elves' words for a thing are in brackets.

- With a foundry, a **Guard Tower** (**Spike Tower**, **Watch Tree**) can be given a gun and become a
  **Cannon Tower** (**Boom Tower**, **Thistle Tree**). Its shells hurt every enemy near where they land,
  but it can't shoot at flyers any more. Catapults and big warships still outrange it.
- With a lumber mill, workers raise **Walls** (**Palisades**, **Hedges**). Drag to lay a whole line,
  which the picked workers share out. Leave a gap to walk through: there is no gate. Armies
  go around, and break through only when there is no other way in.
- **Powder Barrows** (**Keg Rollers**, **Puffball Carts**) blow up once, and hurt every enemy close by.
  Buildings take four times the damage. Light the fuse (F) at a tree or
  a rock to open a way through the woods.
- **Brass Pikes** (**Deep Anglers**, **Nautiluses**) are hidden while under water. They come up when they
  fire, and only sink ships, platforms and shipyards. Towers, flyers and other boats
  of their kind can spot them.
- **Spyglass Balloons** (**Hide Kites**, **Dandelion Drifters**) come from the foundry. They carry no weapon, but
  see farther than anybody else, also what swims under water. Press E and they explore the
  map by themselves.

### Land and sea

- **Economy:** workers mine gold and chop trees, which run out. Tankers build
  platforms on oil patches and bring the oil home. Farms and town halls feed
  the army.
- **Buildings:** town hall, farm, barracks, lumber mill, blacksmith, tower, wall,
  shipyard, foundry, a loft for flyers and a hall for spellcasters, with a tech
  tree and two levels each of weapon, armor and magic research. Workers repair
  buildings, ships, siege engines and scouts for less than half the price of new ones, and a
  town hall buys spare lumber and oil, and sells lumber when the last tree is gone.
- **Maps:** a new map every game, in three sizes, for two to four players: open
  mainland, a river with a few fords, a lake to sail on, deep forest, mountains with
  two passes (powder opens a third), or islands. Each comes in summer, in winter and as
  a wasteland. Everyone starts on equal terms, with a little or with riches.
- **Heroes,** if you like: each side starts with one, a keep makes room for a second,
  and a town hall calls them back when they fall.
- **Computer opponents** (Easy, Normal, Hard) gather, build, expand, defend, and
  attack in growing waves. They mend their towns and settle at new mines. On islands
  they build a fleet, land their army and, on normal and hard, settle on other islands.
- **Just watch:** let the computer play every side. Speed the battle up, go back, look
  over anybody's shoulder, and take over whenever you like.
- **A look back:** after a battle, graphs show how each army and its riches grew.
- **Animals:** sheep, penguins or boars, depending on the season, wander about and
  get out of the way of armies. They don't like to be poked.
- Fog of war, control groups, rally points, training queues, attack-move, hold
  position, patrols, orders that wait for their turn, and spoken replies from your
  units.

### Saving

Save from the menu (Esc) into one of several slots; the game also saves by
itself every minute and offers **Continue** on the title screen. Saves are kept in the
browser, on the device they were made on. Network games can't be saved.

### Replays

The last six games are kept in the browser as replays, also those against
friends. Watch them from the title screen or right after the battle: jump to any
moment, up to eight times as fast, seeing everything or only what one player saw.
**Play on from here** takes over at that point, to find out what would have
happened. A replay can be saved to a file and sent to somebody with the same
version of the game.

### Battle of the day

The date picks the land, the season, the sides and everything else, so whoever plays
on the same day gets the same battle. Choose a level and win as fast as you can: the
game remembers your best time on each. It is the first entry under **Battle of the
day & maps** on the title screen.

### Special maps and the map editor

Four maps come with their own rules, each for one to four players:

- **Cannon Run**: a race under cannon fire.
- **Last Stand**: twelve minutes of raiders to hold off.
- **The Long Night**: thirty waves against a snowy valley, on three levels. Few see the
  dawn there, so the game remembers how many waves you held off.
- **The Siege**: break into a walled stronghold before its relief army arrives, on three
  levels. The game remembers how many minutes you had to spare.

| | |
| --- | --- |
| ![A gate of The Long Night](docs/night.jpg) | ![Through the wall of The Siege](docs/stronghold.jpg) |

The map editor, on the title screen, can make more of the same. Paint the land, place
units and buildings for up to four players, mark regions, and add triggers that say
*when this happens, do that*: spawn a wave, show an objective, open a gate, sink a beach,
let somebody talk, win or lose. A counter can be the map's result, and the best is
remembered. Test the map right from the editor, and save it to a
file to share it. Maps you keep appear next to the built-in ones and can be
played with friends.

## Playing together

Up to four people can play over the network, with computer opponents in the
other seats if you like.

**On the same network**

1. One person runs `npm start`. It prints an address such as
   `http://192.168.1.20:8080` for the others.
2. Everyone opens that address in a browser, clicks **Play with friends** and picks
   **On your network**.
3. One person clicks **Host a game** and tells the others the four-letter code.
   They type it in and click **Join with code**.
4. The host picks the map, the seats and the teams, and starts the game.

Somebody with the Godot version (`godot/`) can host as well: enter the address
that their room shows in the **Server** field, and the code. Both versions play in
the same matches.

**From anywhere**

Pick **Over the internet** instead. Whoever hosts reads out the code, and the others
type it in, in a browser or in the Godot version. Everybody meets on our own small
server, which `server/meeting/README.md` describes.

To use a server of your own, run it on a machine the others can reach, either all of
it (`npm start`) or only the meeting point:

```sh
npm run relay      # listens on port 8081; set PORT to change it
```

Players then pick **On your network** and enter its address in the **Server** field: `example.com` is enough, or
`ws://example.com:8081/play` in full. A page opened over `https` can only talk to a server
with a certificate (`wss://…`), so put the relay behind a web server that has one.

The relay runs no game itself. It keeps the rooms and passes orders along; every
browser computes the same game from the same orders, and they compare notes to
make sure. All players need the same version of the game.

If somebody's connection breaks, the game waits up to half a minute while their
page connects again by itself. If somebody leaves, the computer takes over for
them. Whoever closed or reloaded the page by mistake only has to open it again in
the same tab: it goes back to the game and takes over from the computer.

## Sound

The voices, effects and music were made with ElevenLabs for this game; the
lines are our own (see `assets/audio/README.md`). Whatever has no recording, or
can't be loaded, is synthesized in the browser instead.

## Project layout

```
index.html, styles.css   page shell and console styling
src/
  config.js              all unit, building, research and balance data
  game.js                simulation core (no DOM; runs headless in tests)
  unit.js, building.js   unit and building behaviour
  commands.js            every order a player can give, checked in one place
  pathfinding.js         grid A* toward rectangles within a given range
  map.js, islands.js, lands.js   seeded map generators
  ai.js                  computer opponent
  fog.js, visibility.js  fog of war, and what the player may see
  scenario.js, triggers.js   maps with their own rules
  maps.js, maps/         the special maps
  daily.js               the battle of the day
  help.js                how to play, in the words of each side
  bests.js               the best results, kept in the browser
  campaign/              the thirteen missions, their story and their screens
  save.js, saves.js      game state to data and back; save slots
  replay.js, replays.js, replay-bar.js   recording games and watching them again
  net.js, protocol.js, lobby.js   network games
  editor.js, editor-doc.js        map editor
  renderer.js, sprites*.js, water2d.js, portraits.js   classic 2D view; all drawn in code
  three/                 3D view; see src/three/README.md
  three/brick/           the toy-brick style
  controller.js, ui.js   input, selection, command card and side panel
  touch.js, pad.js       the same with fingers, or with a game controller
  colors.js              team and signal colors, usual or for color-blind players
  audio.js, synth.js     recorded sound, and synthesized stand-ins
  main.js                game loop, screens and session handling
server/relay.js          meeting point for network games
desktop/                 the desktop program: a window around the web build
assets/                  recorded sound, and soldier models built with Blender
scripts/                 local server and single-file build
tools/                   showcase scenes, screenshots, 3D checks, Blender and sound scripts
test/                    node:test suites
```

All views implement the same small interface (picking, box selection,
screen-to-world conversion, camera moves), so input handling doesn't care
which one is active.

The simulation runs at a fixed 60 ticks per second and is deterministic for a
given seed. It never touches the DOM. That is what makes network games and
saves work, and lets the tests play full computer-versus-computer games in a
couple of seconds.

## Tests

```sh
npm test
npm run lint
```

GitHub runs both, and the build, on every pull request.

## Ideas for later

- A Steam release: the desktop program, controllers and deeds are there; what is missing
  is the connection to Steam's own achievements and cloud saves
