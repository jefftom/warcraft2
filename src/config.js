// Game data: terrain, unit, building and research definitions.
// Everything balance-related lives here so it can be tuned in one place.

export const TILE = 32;
export const STEP = 1 / 60;
export const MAP_SIZE = 80;

export const T = {
  GRASS: 0,
  TREE: 1,
  WATER: 2,
  ROCK: 3,
  STUMP: 4,
  DIRT: 5,
};

export const CARRY_AMOUNT = 10;
export const TREE_WOOD = 40;
export const MINE_GOLD = 10000;
export const PATCH_OIL = 6000;
export const MINE_TIME = 2.0;
export const PUMP_TIME = 3.0;
export const CHOP_TIME = 3.2;
// A worker's hammer: seconds between two knocks, what each mends, and what
// mending everything would cost compared to a new one.
export const KNOCK_TIME = 0.55;
export const REPAIR_HP = 3;
export const REPAIR_PRICE = 0.4;
// Any town hall buys lumber and oil, in lots, at a poor price: when the mines are
// empty it is the only gold left. And it sells lumber, for when the last tree has gone.
export const TRADE = { lot: 200, gold: { wood: 80, oil: 100 }, price: { wood: 320 } };
export const DEPOSIT_TIME = 0.35;
export const MAX_FOOD = 100;
export const MAX_QUEUE = 5;

export const PLAYER = 0;
export const ENEMY = 1;
export const NEUTRAL = -1;
// Four people at most, plus one more side that hand-made maps can use.
export const MAX_PEOPLE = 4;
export const MAX_PLAYERS = 5;

export const TEAM_COLORS = {
  [PLAYER]: { main: '#2f6fdb', dark: '#1b3f86', light: '#7fb0ff', line: '#4d8df0', name: 'Blue' },
  [ENEMY]: { main: '#c8322b', dark: '#7a1712', light: '#ff8a7a', line: '#e0564c', name: 'Red' },
  2: { main: '#7d4bc0', dark: '#472673', light: '#bd97f0', line: '#9a6be0', name: 'Purple' },
  3: { main: '#dd8420', dark: '#87490c', light: '#ffbf74', line: '#dd8420', name: 'Orange' },
  4: { main: '#4b4d55', dark: '#26272c', light: '#a3a6b0', line: '#8d9099', name: 'Iron' },
  [NEUTRAL]: { main: '#b8a36a', dark: '#6d5f3a', light: '#e8d9a8', name: 'Neutral' },
};

// `peasant`, `footman`, `townhall` and so on are roles that both factions
// share, so the rules and the AI treat them alike. UNITS and BUILDINGS hold the
// human versions; FACTIONS below lists what the orcs do differently.
export const UNITS = {
  peasant: {
    name: 'Peasant',
    hp: 30,
    armor: 0,
    damage: 3,
    pierce: 1,
    range: 1,
    cooldown: 1.2,
    speed: 2.4,
    sight: 4,
    cost: { gold: 75, wood: 0 },
    food: 1,
    time: 10,
    worker: true,
    hotkey: 'P',
    desc: 'Gathers gold and lumber and constructs buildings.',
  },
  footman: {
    name: 'Footman',
    hp: 60,
    armor: 2,
    damage: 6,
    pierce: 3,
    range: 1,
    cooldown: 1.0,
    speed: 2.2,
    sight: 4,
    cost: { gold: 90, wood: 0 },
    food: 1,
    time: 14,
    requires: ['barracks'],
    hotkey: 'F',
    desc: 'Sturdy infantry armed with sword and shield.',
  },
  archer: {
    name: 'Archer',
    hp: 40,
    armor: 0,
    damage: 3,
    pierce: 6,
    range: 4,
    cooldown: 1.3,
    speed: 2.2,
    sight: 6,
    cost: { gold: 80, wood: 30 },
    food: 1,
    time: 15,
    projectile: 'arrow',
    antiAir: true,
    requires: ['barracks', 'lumbermill'],
    hotkey: 'A',
    desc: 'Ranged attacker. Requires a Lumber Mill.',
  },
  knight: {
    name: 'Knight',
    hp: 100,
    armor: 4,
    damage: 8,
    pierce: 4,
    range: 1,
    cooldown: 1.0,
    speed: 3.4,
    sight: 5,
    cost: { gold: 160, wood: 40 },
    food: 1,
    time: 22,
    requires: ['barracks', 'blacksmith'],
    hotkey: 'K',
    desc: 'Fast, heavily armored cavalry. Requires a Blacksmith.',
  },
  catapult: {
    machine: true,
    name: 'Catapult',
    hp: 90,
    armor: 0,
    damage: 36,
    pierce: 8,
    range: 7,
    minRange: 2,
    cooldown: 3.6,
    speed: 1.5,
    sight: 7,
    cost: { gold: 220, wood: 160 },
    food: 1,
    time: 30,
    projectile: 'rock',
    siege: true,
    requires: ['barracks', 'foundry'],
    hotkey: 'C',
    desc: 'Lobs rocks over walls. Slow, and helpless up close. Requires a Foundry.',
  },
  // `bomb`: goes off when it gets where it is going, and is gone. Everything hostile
  // within `radius` tiles is hurt, buildings `walls` times as much; trees and rocks
  // give way. It never sets out by itself.
  barrow: {
    machine: true,
    name: 'Powder Barrow',
    hp: 45,
    armor: 0,
    damage: 80,
    pierce: 20,
    range: 1,
    cooldown: 1,
    speed: 2.3,
    sight: 4,
    cost: { gold: 140, wood: 60 },
    food: 1,
    time: 18,
    bomb: { radius: 1.5, walls: 4 },
    requires: ['barracks', 'foundry'],
    hotkey: 'P',
    desc: 'One keg, one fuse, one trip. Blows holes in buildings, woods and rocks, and in whoever stands there. Requires a Foundry.',
  },
  flyer: {
    name: 'Eagle Rider',
    moves: 'air',
    hp: 80,
    armor: 2,
    damage: 7,
    pierce: 8,
    range: 3,
    cooldown: 1.8,
    speed: 4.4,
    sight: 7,
    spots: 7,
    cost: { gold: 260, wood: 90 },
    food: 1,
    time: 28,
    projectile: 'spear',
    antiAir: true,
    requires: ['roost'],
    hotkey: 'E',
    desc: 'Flies over trees, walls and water. Only arrows, towers and frigates can reach it.',
  },
  // `scout`: finds its own way to what hasn't been seen yet.
  scout: {
    machine: true,
    name: 'Spyglass Balloon',
    moves: 'air',
    scout: true,
    hp: 60,
    armor: 0,
    damage: 0,
    pierce: 0,
    range: 1,
    cooldown: 1,
    speed: 4.8,
    sight: 9,
    spots: 9,
    cost: { gold: 120, wood: 40 },
    food: 1,
    time: 15,
    requires: ['foundry'],
    hotkey: 'B',
    desc: 'Unarmed, but it sees farther than anybody, also what swims under water. Can explore the map by itself.',
  },
  // Ships. `moves` says where a unit can go: 'sea', 'air' or, by default, land.
  tanker: {
    name: 'Oil Tanker',
    moves: 'sea',
    hp: 90,
    armor: 5,
    damage: 0,
    pierce: 0,
    range: 1,
    cooldown: 1,
    speed: 2.6,
    sight: 4,
    cost: { gold: 200, wood: 80 },
    food: 1,
    time: 18,
    tanker: true,
    load: 20,
    hotkey: 'T',
    desc: 'Builds platforms on oil patches and carries the oil home.',
  },
  transport: {
    name: 'Ferry',
    moves: 'sea',
    hp: 140,
    armor: 5,
    damage: 0,
    pierce: 0,
    range: 1,
    cooldown: 1,
    speed: 3.0,
    sight: 4,
    cost: { gold: 200, wood: 150 },
    food: 1,
    time: 20,
    cargo: 6,
    hotkey: 'F',
    desc: 'Carries up to six land units. Right-click it with your army to board, right-click a shore to land.',
  },
  destroyer: {
    name: 'Frigate',
    moves: 'sea',
    hp: 110,
    armor: 6,
    damage: 12,
    pierce: 5,
    range: 4,
    cooldown: 1.9,
    speed: 3.2,
    sight: 7,
    cost: { gold: 280, wood: 120, oil: 120 },
    food: 1,
    time: 26,
    projectile: 'ball',
    antiAir: true,
    hotkey: 'G',
    desc: 'Quick warship that can also shoot at flyers.',
  },
  battleship: {
    name: 'Ship of the Line',
    moves: 'sea',
    hp: 190,
    armor: 9,
    damage: 40,
    pierce: 12,
    range: 7,
    cooldown: 3.4,
    speed: 1.9,
    sight: 8,
    cost: { gold: 550, wood: 250, oil: 350 },
    food: 1,
    time: 45,
    projectile: 'broadside',
    siege: true,
    requires: ['shipyard', 'foundry'],
    hotkey: 'S',
    desc: 'Slow and mighty. Its guns outrange every tower. Requires a Foundry.',
  },
  // `submerged`: enemies only see it near something that `spots` that far, and for
  // `surface` seconds after it has fired. `afloat`: hits only what stands in water.
  diver: {
    name: 'Brass Pike',
    moves: 'sea',
    hp: 70,
    armor: 2,
    damage: 42,
    pierce: 8,
    range: 4,
    cooldown: 4.5,
    speed: 2.2,
    sight: 5,
    spots: 5,
    cost: { gold: 380, wood: 120, oil: 220 },
    food: 1,
    time: 34,
    projectile: 'torpedo',
    submerged: true,
    surface: 2,
    afloat: true,
    requires: ['shipyard', 'foundry'],
    hotkey: 'B',
    desc: 'A clockwork fish with a crew of two. Only towers, flyers and others of its kind can spot it, until it fires. Sinks ships and rigs; no use against land. Requires a Foundry.',
  },
  // Spellcasters. `mana` is what they can hold, `spells` what they can cast
  // (see SPELLS); the third has to be learned first.
  caster: {
    name: 'Lamplighter',
    hp: 45,
    armor: 0,
    damage: 2,
    pierce: 5,
    range: 4,
    cooldown: 1.6,
    speed: 2.2,
    sight: 7,
    cost: { gold: 140, wood: 40 },
    food: 1,
    time: 26,
    projectile: 'spark',
    antiAir: true,
    mana: 120,
    spells: ['mend', 'duck', 'lightfall'],
    requires: ['sanctum'],
    hotkey: 'L',
    desc: 'Mends friends without being asked, and turns enemies into rubber ducks when told to.',
  },
  // Called up by a spell, and gone again after `lifetime` seconds.
  bones: {
    name: 'Bone Brawler',
    hp: 40,
    armor: 0,
    damage: 5,
    pierce: 2,
    range: 1,
    cooldown: 1.0,
    speed: 2.6,
    sight: 5,
    cost: { gold: 0, wood: 0 },
    food: 0,
    time: 1,
    special: true,
    lifetime: 45,
    desc: 'Has no skin in the game. Falls apart again after a while.',
  },
  // Heroes. The campaign and hand-made maps put them where they belong. In battles with
  // `game.heroes`, each side starts with its champion, and a town hall calls them back.
  champion: {
    name: 'Marshal Edmund Thorne',
    title: 'Marshal',
    hero: true,
    hp: 260,
    armor: 5,
    damage: 13,
    pierce: 6,
    range: 1,
    cooldown: 1.0,
    speed: 2.8,
    sight: 6,
    regen: 1.5,
    cost: { gold: 400, wood: 0 },
    food: 0,
    time: 40,
    hotkey: 'M',
    special: true,
    ability: {
      id: 'guard',
      name: 'Stand Fast',
      hotkey: 'F',
      cooldown: 40,
      radius: 4.5,
      heal: 30,
      time: 8,
      desc: 'Friends close by recover 30 health and take half damage for 8 seconds.',
    },
    desc: 'Commander of the Shore Guard. He has never once run from a wave.',
  },
  captain: {
    name: 'Captain Wren Halloway',
    title: 'Captain',
    hero: true,
    hp: 190,
    armor: 2,
    damage: 8,
    pierce: 10,
    range: 5,
    cooldown: 1.1,
    speed: 2.8,
    sight: 7,
    regen: 1.5,
    cost: { gold: 400, wood: 100 },
    food: 0,
    time: 40,
    hotkey: 'C',
    requires: ['keep'],
    projectile: 'shot',
    antiAir: true,
    special: true,
    ability: {
      id: 'powder',
      name: 'Powder Keg',
      hotkey: 'F',
      cooldown: 25,
      range: 6,
      radius: 2,
      damage: 60,
      desc: 'Throws a lit keg that blows up everything hostile where it lands.',
    },
    desc: 'Smuggler, sailor and the best shot on the Shallow Sea.',
  },
};

export const BUILDINGS = {
  townhall: {
    name: 'Town Hall',
    size: 4,
    hp: 1200,
    armor: 5,
    sight: 6,
    cost: { gold: 400, wood: 250 },
    time: 60,
    food: 5,
    depot: ['gold', 'wood'],
    trains: ['peasant', 'champion', 'captain'], // see `game.trains`
    hotkey: 'H',
    desc: 'Trains Peasants. Gold and lumber are delivered here.',
    // What it can be turned into: the same building with a `tier` of 2. `bonus` is the share of extra gold in every load.
    keep: {
      name: 'Keep',
      hp: 1700,
      armor: 7,
      sight: 8,
      food: 5,
      bonus: 0.2,
      cost: { gold: 500, wood: 300 },
      time: 60,
      requires: ['barracks', 'lumbermill'],
      hotkey: 'K',
      desc: 'Stronger walls, a fifth more gold from every load, and room for a Lamp House.',
    },
  },
  farm: {
    name: 'Farm',
    size: 2,
    hp: 400,
    armor: 3,
    sight: 3,
    cost: { gold: 80, wood: 30 },
    time: 18,
    food: 4,
    hotkey: 'F',
    desc: 'Provides food for 4 more units.',
  },
  barracks: {
    name: 'Barracks',
    size: 3,
    hp: 800,
    armor: 5,
    sight: 4,
    cost: { gold: 180, wood: 80 },
    time: 35,
    trains: ['footman', 'archer', 'knight', 'catapult', 'barrow'],
    hotkey: 'B',
    desc: 'Trains Footmen, Archers, Knights, Catapults and Powder Barrows.',
  },
  lumbermill: {
    name: 'Lumber Mill',
    size: 3,
    hp: 600,
    armor: 5,
    sight: 4,
    cost: { gold: 150, wood: 60 },
    time: 30,
    depot: ['wood'],
    hotkey: 'L',
    desc: 'Lumber can be delivered here. Unlocks Archers and Guard Towers.',
  },
  blacksmith: {
    name: 'Blacksmith',
    size: 3,
    hp: 700,
    armor: 5,
    sight: 4,
    cost: { gold: 180, wood: 100 },
    time: 35,
    requires: ['barracks'],
    research: ['weapons', 'armor'],
    hotkey: 'S',
    desc: 'Researches upgrades. Unlocks Knights.',
  },
  tower: {
    name: 'Guard Tower',
    size: 2,
    hp: 500,
    armor: 8,
    sight: 7,
    cost: { gold: 120, wood: 80 },
    time: 30,
    requires: ['lumbermill'],
    spots: 6,
    attack: { damage: 4, pierce: 8, range: 6, cooldown: 1.6, antiAir: true },
    hotkey: 'T',
    desc: 'Defensive tower that fires bolts at nearby enemies, and spots what swims under water.',
    keep: {
      name: 'Cannon Tower',
      hp: 650,
      armor: 10,
      cost: { gold: 220, wood: 120 },
      time: 35,
      requires: ['foundry'],
      attack: { damage: 26, pierce: 8, range: 6, cooldown: 3, projectile: 'shell' },
      hotkey: 'C',
      desc: 'Its shells hurt every enemy near where they land. Useless against flyers. Requires a Foundry.',
    },
  },
  // `site` says where a building goes: 'shore' (part land, part water) or
  // 'oil' (on top of an oil patch); by default, on open ground.
  shipyard: {
    name: 'Shipyard',
    size: 3,
    hp: 900,
    armor: 5,
    sight: 5,
    cost: { gold: 300, wood: 150 },
    time: 40,
    site: 'shore',
    requires: ['lumbermill'],
    depot: ['oil'],
    trains: ['tanker', 'transport', 'destroyer', 'battleship', 'diver'],
    hotkey: 'S',
    desc: 'Builds ships and takes in oil. Goes on the coast, half in the water.',
  },
  foundry: {
    name: 'Foundry',
    size: 3,
    hp: 700,
    armor: 5,
    sight: 4,
    cost: { gold: 250, wood: 150 },
    time: 40,
    requires: ['blacksmith'],
    hotkey: 'F',
    trains: ['scout'],
    desc: 'Casts heavy guns and sews balloons. Unlocks Catapults, Powder Barrows, Cannon Towers, Ships of the Line, Brass Pikes and the Eagle Loft.',
  },
  roost: {
    name: 'Eagle Loft',
    size: 3,
    hp: 600,
    armor: 5,
    sight: 6,
    cost: { gold: 350, wood: 200 },
    time: 45,
    requires: ['foundry'],
    trains: ['flyer'],
    hotkey: 'E',
    desc: 'Trains Eagle Riders.',
  },
  // `keep` in `requires` means a town hall that has been turned into one.
  sanctum: {
    name: 'Lamp House',
    size: 3,
    hp: 650,
    armor: 4,
    sight: 6,
    cost: { gold: 300, wood: 200 },
    time: 45,
    requires: ['keep'],
    trains: ['caster'],
    research: ['lore'],
    hotkey: 'L',
    desc: 'Trains Lamplighters, who mend, bewitch and burn. Requires a Keep.',
  },
  // One tile each, laid in a line. Without a gate, and no reason to count a side as standing.
  wall: {
    name: 'Wall',
    size: 1,
    hp: 260,
    armor: 5,
    sight: 1,
    cost: { gold: 15, wood: 10 },
    time: 5,
    requires: ['lumbermill'],
    wall: true,
    hotkey: 'W',
    desc: 'Keeps everyone out on foot, your own men too: leave a gap. Drag to lay a whole line.',
  },
  oilplatform: {
    name: 'Oil Platform',
    size: 3,
    hp: 650,
    armor: 5,
    sight: 4,
    cost: { gold: 250, wood: 150 },
    time: 30,
    site: 'oil',
    hotkey: 'P',
    desc: 'Pumps oil from a patch at sea. Tankers fill up here.',
  },
  // Only on hand-made maps: nobody can build these two.
  belltower: {
    name: 'Tidebell',
    size: 3,
    hp: 1500,
    armor: 6,
    sight: 6,
    cost: { gold: 0, wood: 0 },
    time: 60,
    special: true,
    desc: 'The bell that calls the sea.',
  },
  cannon: {
    name: 'Cannon',
    size: 2,
    hp: 700,
    armor: 8,
    sight: 7,
    cost: { gold: 200, wood: 120 },
    time: 30,
    special: true,
    attack: { damage: 30, pierce: 10, range: 8, cooldown: 2.4, projectile: 'shell' },
    desc: 'Lobs explosive shells. Keep moving, and change direction.',
  },
  goldmine: {
    name: 'Gold Mine',
    size: 3,
    hp: 1,
    armor: 0,
    sight: 0,
    neutral: true,
    desc: 'Send Peasants here to mine gold.',
  },
  // Lies flat on the water: ships sail over it.
  oilpatch: {
    name: 'Oil Patch',
    size: 3,
    hp: 1,
    armor: 0,
    sight: 0,
    neutral: true,
    flat: true,
    desc: 'A Tanker can build a platform here.',
  },
};

// Speed in pixels per second. A `splash` projectile bursts where it lands,
// hurting everyone within that many tiles; the others follow their target.
export const PROJECTILES = {
  arrow: { speed: 430, sound: 'bow' },
  axe: { speed: 360, sound: 'axe' },
  bolt: { speed: 380, sound: 'bolt' },
  shell: { speed: 210, sound: 'cannon', splash: 1.4 },
  rock: { speed: 200, sound: 'catapult', splash: 1.2 },
  spear: { speed: 380, sound: 'bow' },
  fire: { speed: 300, sound: 'fire' },
  ball: { speed: 380, sound: 'cannon' },
  broadside: { speed: 240, sound: 'cannon', splash: 1.3 },
  shot: { speed: 520, sound: 'shot' },
  storm: { speed: 480, sound: 'storm' },
  spark: { speed: 420, sound: 'spark' },
  torpedo: { speed: 170, sound: 'torpedo' },
};

// What peasants can build, in the order the two menus show it. Tankers only
// build platforms.
export const BUILD_MENU = ['farm', 'barracks', 'lumbermill', 'blacksmith', 'tower', 'townhall'];
export const BUILD_MENU_2 = ['shipyard', 'foundry', 'roost', 'sanctum', 'wall'];

export const RESEARCH = {
  weapons: {
    name: 'Forged Blades',
    hotkey: 'W',
    desc: '+2 damage for all military units.',
    levels: [
      { gold: 200, wood: 100, time: 40 },
      { gold: 400, wood: 200, time: 55 },
    ],
  },
  armor: {
    name: 'Reinforced Plate',
    hotkey: 'R',
    desc: '+2 armor for all military units.',
    levels: [
      { gold: 200, wood: 120, time: 40 },
      { gold: 400, wood: 240, time: 55 },
    ],
  },
  lore: {
    name: 'Bright Oil',
    hotkey: 'R',
    desc: 'First the Lightfall spell, then half as much mana again for every Lamplighter.',
    levels: [
      { gold: 350, wood: 150, time: 45 },
      { gold: 500, wood: 250, time: 55 },
    ],
  },
};

/**
 * Spells. `target` is 'friend' or 'foe' (a unit) or 'ground' (a spot).
 *   mana      what it costs
 *   range     how far away, in tiles
 *   radius    how wide, for those on the ground
 *   auto      whether casters use it unasked
 *   lore      the level of research it takes
 *   buff      what it does to whoever it hits, for `time` seconds: 'warcry'
 *             (see the heroes), 'duck' (harmless, slow and unarmored) or
 *             'mire' (half as fast, on foot and in a fight)
 */
export const SPELLS = {
  mend: { name: 'Mend', hotkey: 'E', target: 'friend', mana: 20, range: 5, heal: 30, auto: true, desc: 'Closes 30 health worth of wounds. Lamplighters also do this on their own.' },
  duck: { name: 'Rubber Duck', hotkey: 'D', target: 'foe', mana: 70, range: 5, buff: 'duck', time: 10, desc: 'Turns an enemy on land into a rubber duck for 10 seconds. Heroes are too proud for it.' },
  lightfall: { name: 'Lightfall', hotkey: 'T', target: 'ground', mana: 90, range: 6, radius: 2, damage: 45, lore: 1, desc: 'Burning light falls on every enemy in the area.' },
  frenzy: { name: 'Frenzy', hotkey: 'E', target: 'friend', mana: 30, range: 5, buff: 'warcry', time: 15, auto: true, desc: 'A friend moves faster and strikes half again as often for 15 seconds. Bog Witches also do this on their own.' },
  bones: { name: 'Raise Bones', hotkey: 'D', target: 'ground', mana: 60, range: 4, radius: 1, summon: 'bones', count: 2, desc: 'Calls two Bone Brawlers out of the ground. They fall apart after 45 seconds.' },
  mire: { name: 'Mire', hotkey: 'T', target: 'ground', mana: 80, range: 6, radius: 2.5, buff: 'mire', time: 8, lore: 1, desc: 'Every enemy in the area moves and fights at half speed for 8 seconds.' },
};
export const MANA_REGEN = 1; // a second
export const LORE_MANA = 1.5; // the second level of lore: this much more mana, and faster

export const FACTIONS = {
  human: {
    name: 'Humans',
    units: {},
    buildings: {},
    research: {},
  },
  orc: {
    name: 'Orcs',
    units: {
      peasant: { name: 'Peon', desc: 'Digs gold, hauls lumber and builds the camp.' },
      footman: { name: 'Grunt', hp: 62, armor: 1, damage: 7, hotkey: 'G', desc: 'Big, loud and armed with a bigger axe.' },
      archer: {
        name: 'Axe Thrower',
        hp: 44,
        pierce: 7,
        range: 3,
        cooldown: 1.45,
        cost: { gold: 80, wood: 30 },
        projectile: 'axe',
        desc: 'Hits harder than a bow, but from closer. Requires a Saw Pit.',
      },
      knight: {
        name: 'Wolf Rider',
        hp: 90,
        armor: 3,
        damage: 9,
        speed: 3.7,
        hotkey: 'W',
        desc: 'Fast, savage raider. Requires a War Forge.',
      },
      catapult: { name: 'Rock Lobber', hotkey: 'R', desc: 'Lobs rocks over walls. Slow, and helpless up close. Requires a Smelter.' },
      barrow: { name: 'Keg Roller', hp: 55, speed: 2.1, hotkey: 'K', desc: 'Lights it, rolls it, forgets to let go. Blows holes in buildings, woods and rocks, and in whoever stands there. Requires a Smelter.' },
      scout: { name: 'Hide Kite', hp: 50, speed: 5.2, hotkey: 'K', desc: 'A small orc under a large hide. Unarmed, but sees farther than anybody, also what swims under water. Can explore the map by itself.' },
      flyer: {
        name: 'Drake',
        hp: 90,
        damage: 9,
        pierce: 7,
        range: 2,
        speed: 4.1,
        projectile: 'fire',
        hotkey: 'D',
        desc: 'A young dragon with an old grudge. Only axes, towers and longships can reach it.',
      },
      caster: {
        name: 'Bog Witch',
        hp: 50,
        spells: ['frenzy', 'bones', 'mire'],
        hotkey: 'B',
        desc: 'Whips friends into a frenzy without being asked, and wakes old bones when told to.',
      },
      tanker: { name: 'Tar Barge', desc: 'Builds rigs on oil patches and carries the oil home.' },
      transport: { name: 'War Raft', hotkey: 'W' },
      destroyer: { name: 'Longship', hp: 120, armor: 5, damage: 13, range: 3, speed: 3.4, hotkey: 'L' },
      battleship: { name: 'Ironjaw', hotkey: 'R', desc: 'Slow and mighty. Its guns outrange every tower. Requires a Smelter.' },
      diver: { name: 'Deep Angler', hp: 80, armor: 0, damage: 45, hotkey: 'D', desc: 'A hungry fish with a saddle and an air barrel. Only towers, flyers and others of its kind can spot it, until it spits. Sinks ships and rigs; no use against land. Requires a Smelter.' },
      champion: {
        name: 'Warlord Gorra Splitoak',
        title: 'Warlord',
        hotkey: 'W',
        hp: 280,
        armor: 4,
        damage: 15,
        ability: {
          id: 'warcry',
          name: 'War Cry',
          hotkey: 'F',
          cooldown: 40,
          radius: 4.5,
          time: 10,
          desc: 'Friends close by move faster and strike half again as often for 10 seconds.',
        },
        desc: 'She led the Drowned Clans out of the sea, and she would like a word with whoever sent it.',
      },
      captain: {
        name: 'Old Mog the Storm-Caller',
        title: 'Storm-Caller',
        hotkey: 'M',
        hp: 170,
        armor: 1,
        damage: 9,
        pierce: 9,
        projectile: 'storm',
        ability: {
          id: 'storm',
          name: 'Thunderhead',
          hotkey: 'F',
          cooldown: 28,
          range: 7,
          radius: 2.5,
          damage: 50,
          desc: 'Calls down lightning on everything hostile in the area.',
        },
        desc: 'Talks to the weather. The weather, regrettably, talks back.',
      },
    },
    buildings: {
      townhall: {
        name: "Chieftain's Hall",
        hotkey: 'C',
        desc: 'Trains Peons. Gold and lumber are delivered here.',
        keep: { ...BUILDINGS.townhall.keep, name: 'Stronghold', desc: 'Stronger walls, a fifth more gold from every load, and room for a Witch Hut.' },
      },
      farm: { name: 'Hog Pen', hotkey: 'P', desc: 'Provides food for 4 more units.' },
      barracks: { name: 'War Camp', hotkey: 'W', desc: 'Trains Grunts, Axe Throwers, Wolf Riders and Rock Lobbers.' },
      lumbermill: { name: 'Saw Pit', hotkey: 'S', desc: 'Lumber can be delivered here. Unlocks Axe Throwers and Spike Towers.' },
      blacksmith: { name: 'War Forge', hotkey: 'F', desc: 'Researches upgrades. Unlocks Wolf Riders.' },
      tower: {
        name: 'Spike Tower',
        hotkey: 'T',
        desc: 'Defensive tower that hurls bolts at nearby enemies, and spots what swims under water.',
        keep: { ...BUILDINGS.tower.keep, name: 'Boom Tower', hotkey: 'B', desc: 'Its shells hurt every enemy near where they land. Useless against flyers. Requires a Smelter.' },
      },
      shipyard: { name: 'Keel Yard', hotkey: 'K', desc: 'Builds ships and takes in oil. Goes on the coast, half in the water.' },
      foundry: { name: 'Smelter', hotkey: 'S', desc: 'Casts heavy guns and stitches kites. Unlocks Rock Lobbers, Keg Rollers, Boom Towers, Ironjaws, Deep Anglers and the Drake Roost.' },
      roost: { name: 'Drake Roost', hotkey: 'D', desc: 'Hatches Drakes, and feeds them, which is the hard part.' },
      sanctum: { name: 'Witch Hut', hotkey: 'W', desc: 'Trains Bog Witches, who goad, raise and bog down. Requires a Stronghold.' },
      wall: { name: 'Palisade', hotkey: 'P', desc: 'Keeps everyone out on foot, your own warriors too: leave a gap. Drag to lay a whole line.' },
      oilplatform: { name: 'Tar Rig', hotkey: 'T', desc: 'Pumps oil from a patch at sea. Tar Barges fill up here.' },
      goldmine: { desc: 'Send Peons here to mine gold.' },
      oilpatch: { desc: 'A Tar Barge can build a rig here.' },
    },
    research: {
      weapons: { name: 'Jagged Edges' },
      armor: { name: 'Thick Hides' },
      lore: { name: 'Deep Mud', desc: 'First the Mire spell, then half as much mana again for every Bog Witch.' },
    },
  },
};

const merged = {};
for (const [id, f] of Object.entries(FACTIONS)) {
  const mix = (base, changes) => Object.fromEntries(Object.entries(base).map(([k, v]) => [k, { ...v, ...changes[k] }]));
  merged[id] = { units: mix(UNITS, f.units), buildings: mix(BUILDINGS, f.buildings), research: mix(RESEARCH, f.research) };
  // A keep, or a tower with a gun, is the same building with other numbers.
  for (const b of Object.values(merged[id].buildings)) if (b.keep) b.keep = { ...b, ...b.keep, keep: null };
}

/** A faction's own definitions: { units, buildings, research }. */
export const defsOf = (faction) => merged[faction] || merged.human;

export const DIFFICULTY = {
  easy: { label: 'Easy', think: 1.6, workers: 7, firstWave: 420, wave: 4, waveGrowth: 1, gatherBonus: 1.0, menders: 0, settlers: 0, expand: Infinity },
  normal: { label: 'Normal', think: 1.0, workers: 10, firstWave: 300, wave: 5, waveGrowth: 2, gatherBonus: 1.0, menders: 2, settlers: 5, expand: 900 },
  hard: { label: 'Hard', think: 0.6, workers: 13, firstWave: 210, wave: 6, waveGrowth: 2, gatherBonus: 1.25, menders: 4, settlers: 9, expand: 720 },
};

// What a difficulty does to a campaign mission: it shifts the computer players'
// own level, and changes how hard your enemies hit (in percent).
export const TALE_LEVELS = {
  easy: { shift: -1, might: 65 },
  normal: { shift: 0, might: 100 },
  hard: { shift: 1, might: 130 },
};

/** What a map looks like: colors and trees. The rules are the same in all of them. */
export const SEASONS = { summer: 'Summer', winter: 'Winter', wastes: 'Wasteland' };

export const ADRIFT = 300; // seconds that a fleet fights on when nothing is left ashore
export const HISTORY_EVERY = 15; // seconds between two points of the graphs on the end screen
export const START_RESOURCES = { gold: 500, wood: 250, oil: 0 };
