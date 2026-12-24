// Entry point: owns the game loop, the screens and the session lifecycle.

import { Game } from './game.js';
import { STEP, T, TILE, DIFFICULTY, FACTIONS, HISTORY_EVERY, SEASONS, TALE_LEVELS, TEAM_COLORS } from './config.js';
import { LANDS } from './lands.js';
import { Renderer, Minimap } from './renderer.js';
import { Controller, GRID } from './controller.js';
import { useClearColors } from './colors.js';
import { UI } from './ui.js';
import { Coach, STEP_IDS } from './coach.js';
import { GamePad } from './pad.js';
import { OPPONENTS, SIZES, STOCKS, skirmish } from './skirmish.js';
import { lineChart } from './chart.js';
import { Audio } from './audio.js';
import { formatTime, length2 } from './util.js';
import { NetGame } from './net.js';
import { SLOTS, listSaves, readSave, removeSave, writeSave } from './saves.js';
import { Live, Recorder, Replay } from './replay.js';
import { ReplayBar } from './replay-bar.js';
import { DEEDS, DeedBook, factsOf } from './deeds.js';
import { startOffline } from './offline.js';
import { listReplays, readReplay, removeReplay, writeReplay } from './replays.js';
import { checkScenario } from './scenario.js';
import { allMaps, forgetMap, keepMap } from './maps.js';
import { bestOf, countOf, noteResult } from './bests.js';
import { battleOf, dailyBattle, dayId, isDay } from './daily.js';
import { dropSeat, findSeat, keepSeat, Lobby, seatKept } from './lobby.js';
import { CampaignPages, Conversation, campaignDone, markDone, missionLabel, missionMap, nextMission } from './campaign/screens.js';
import { findMission } from './campaign/story.js';

const $ = (id) => document.getElementById(id);
const els = {
  app: $('app'),
  canvas: $('game'),
  stage: $('stage'),
  minimap: $('minimap'),
  info: $('info'),
  commands: $('commands'),
  tooltip: $('tooltip'),
  messages: $('messages'),
  objective: $('objective'),
  idle: $('btn-idle'),
  hero: $('btn-hero'),
  point: $('btn-point'),
  stepBack: $('btn-back-step'),
  gold: $('gold'),
  wood: $('wood'),
  oil: $('oil'),
  food: $('food'),
  clock: $('clock'),
  overlay: $('overlay'),
};
const SCREENS = ['title', 'campaign', 'brief', 'pause', 'saves', 'settings', 'maps', 'replays', 'deeds', 'online', 'room', 'end'];
const screens = Object.fromEntries(SCREENS.map((n) => [n, $(`screen-${n}`)]));

const HELP_HTML = `
<h3>Controls</h3>
<table>
<tr><td>Click or drag</td><td>Select a unit or box a group</td></tr>
<tr><td>Right-click</td><td>Move, attack, mine, chop or deliver, depending on what you click</td></tr>
<tr><td>Shift + right-click</td><td>Do this after what they are doing now. Shift also queues attacks, spells and buildings</td></tr>
<tr><td>Shift + click</td><td>Add or remove a unit from the selection</td></tr>
<tr><td>Drag with a wall</td><td>Lays a whole line of it. The picked workers share the work</td></tr>
<tr><td>Double-click</td><td>Select every unit of that type on screen</td></tr>
<tr><td>Ctrl + 1 to 9</td><td>Save a control group. Press the number to recall it, twice to jump there</td></tr>
<tr><td>Arrows or screen edges</td><td>Scroll the map</td></tr>
<tr><td>Mouse wheel, + and −</td><td>Zoom in and out (3D view); the wheel scrolls in the classic view</td></tr>
<tr><td>Minimap</td><td>Click to look; right-click to send the selection</td></tr>
<tr><td>Space</td><td>Center on the selection</td></tr>
<tr><td>I</td><td>Go to a worker with nothing to do</td></tr>
<tr><td>J</td><td>Go to your hero, or to the next one</td></tr>
<tr><td>N</td><td>Look where you were attacked last, or where an ally points</td></tr>
<tr><td>Alt + click</td><td>Show your allies a spot, on the map or the minimap. A computer ally sends its army there. Or press Z first, then click</td></tr>
<tr><td>Middle button</td><td>Drag the map along. With Ctrl, turn it (3D view)</td></tr>
<tr><td>, and .</td><td>Turn the map by an eighth (3D view). Home turns it back</td></tr>
<tr><td>Touch screen</td><td>Tap to pick and to give orders, drag to look around, two fingers to zoom, or twist them to turn the map. Hold a finger still for the other mouse button, or to draw a box; hold it on an order to read about it</td></tr>
<tr><td>Enter</td><td>Write to the others in a network game</td></tr>
<tr><td>Esc</td><td>Cancel an order, or open the menu, where you can also save</td></tr>
</table>
<details><summary>With a game controller</summary>
<table>
<tr><td>Left stick</td><td>The pointer, on every page. Pushed against the edge, it scrolls the map</td></tr>
<tr><td>Right stick</td><td>Scroll</td></tr>
<tr><td>A</td><td>Pick, press or put down. Hold it to draw a box; press it twice for everybody of that kind</td></tr>
<tr><td>X</td><td>Send the picked units there: move, attack, mine or board, depending on what is there</td></tr>
<tr><td>Y</td><td>Attack there, and fight whoever is met on the way</td></tr>
<tr><td>B</td><td>Cancel, let go, or back to the last page</td></tr>
<tr><td>Hold LT</td><td>The orders in the panel: point the left stick at one of the nine, then A</td></tr>
<tr><td>Hold RT</td><td>Like Shift: add to the selection, or give an order for afterwards</td></tr>
<tr><td>LB, RB</td><td>Zoom. Hold both to turn the map with the right stick (3D view)</td></tr>
<tr><td>D-pad</td><td>Up: everybody who can fight. Right: a worker with nothing to do. Down: the last alarm. Left: your town hall</td></tr>
<tr><td>RT + D-pad</td><td>Pick one of four groups. Keep it pressed to make the group</td></tr>
<tr><td>View</td><td>The next line of a conversation, or back to the selection</td></tr>
<tr><td>Menu</td><td>The menu</td></tr>
</table>
<p>These are the names on an Xbox controller. On others, the buttons in the same places do the same.</p>
</details>
<p>Every order button shows its hotkey in the corner. The settings can put these keys in a block on the left of the keyboard instead. With a town hall or barracks selected, right-click the map to set a rally point.</p>
<h3>Getting started</h3>
<ul>
<li>Right-click the gold mine or the forest edge with your workers selected. They carry 10 gold or lumber per trip back to the town hall.</li>
<li>Every unit eats 1 food. Each Farm (Hog Pen for the orcs) feeds 4 more.</li>
<li>A Barracks (War Camp) trains fighters. A Lumber Mill (Saw Pit) unlocks archers or axe throwers and towers. A Blacksmith (War Forge) unlocks riders and upgrades.</li>
<li>A Foundry (Smelter) unlocks catapults and the largest warships, and lets you raise an Eagle Loft (Drake Roost) for flyers. It also sews Spyglass Balloons (Hide Kites): unarmed, but they see far and can explore the map by themselves (E).</li>
<li>Humans are better armored and outrange the orcs. Orcs hit harder and ride faster.</li>
<li>The computer attacks in waves: the first comes around minute 7 on Easy, 5 on Normal and 3½ on Hard. Destroy every enemy building and unit to win.</li>
</ul>
<h3>Powder</h3>
<ul>
<li>A Powder Barrow (Keg Roller) blows up once. Send it at a building, or light the fuse (F) next to trees or rocks to open a way through.</li>
<li>It dies quickly, so let somebody else go first.</li>
</ul>
<h3>Magic</h3>
<ul>
<li>With a Barracks and a Lumber Mill, a town hall can grow into a Keep (Stronghold). It brings in a fifth more gold, and makes room for a Lamp House (Witch Hut), where spellcasters train.</li>
<li>Spells cost mana, the violet bar, which comes back by itself. Lamplighters mend wounds on their own, and Bog Witches goad your fighters on their own; everything else waits for your word.</li>
<li>Click a spell, then its target. Hold Shift to cast it again. The Lamp House (Witch Hut) researches the third spell, and after that more mana.</li>
</ul>
<h3>At sea</h3>
<ul>
<li>Build a Shipyard (Keel Yard) where land meets water. Workers find it under Build Advanced Structure.</li>
<li>Ships need oil. Right-click an oil patch with a tanker to build a platform there; it then ferries the oil home.</li>
<li>Right-click a ferry with your troops to board it. Then right-click any shore with the ferry to land them, or click a passenger in the panel to put just that one ashore.</li>
<li>Frigates (Longships) are quick and can hit flyers. Ships of the Line (Ironjaws) outrange towers and flatten coasts.</li>
<li>Brass Pikes (Deep Anglers) hide under water and only sink what floats. Towers, flyers and others of their kind can spot them, a balloon or a kite from farthest away.</li>
</ul>
<h3>Heroes</h3>
<ul>
<li>Heroes heal on their own and have a special ability on F. Most missions are lost if they fall. In a battle with heroes, a town hall can call them back.</li>
<li>Click a conversation to skip to the next line.</li>
</ul>`;
document.querySelectorAll('.help-body').forEach((el) => {
  el.innerHTML = HELP_HTML;
});

const ERROR_RE = /^(Not |No |Can't|Requires|The |That |There is|Too close|You must|Something|Already|Food limit|Target)/;
const AUTOSAVE_EVERY = 60; // seconds of play

const audio = new Audio();
const settings = loadSettings();
let session = null;
let state = 'title'; // title, playing, paused, over
let acc = 0;
let last = performance.now();
let demoClock = 0;
let coached = loadCoached();
let ending = null;

// The 3D renderer pulls in three.js; it is loaded lazily so the classic view
// still works if WebGL (or the library) is unavailable.
let Renderer3D = null;
let looking = false; // for the network game that this page was in the middle of
let starting = true; // until the 3D code is there, or known to be missing
let renderer3dError = null;

function loadSettings() {
  const fallback = { difficulty: 'normal', speed: 1, view: '3d', faction: 'human', opponents: 1, map: 'mainland', season: 'summer', mapSize: 'medium', stock: 'low', heroes: false, quality: 'high', size: 1, scroll: 1, edges: true, pointer: 1, keys: 'names', colors: 'usual' };
  try {
    const s = JSON.parse(localStorage.getItem('ironvale.settings') || '{}');
    return {
      difficulty: DIFFICULTY[s.difficulty] ? s.difficulty : fallback.difficulty,
      speed: [0.75, 1, 1.5].includes(s.speed) ? s.speed : fallback.speed,
      view: ['brick', 'bedroom', '3d', '2d'].includes(s.view) ? s.view : fallback.view,
      faction: Object.hasOwn(FACTIONS, s.faction) || s.faction === 'watch' ? s.faction : fallback.faction,
      opponents: OPPONENTS.includes(s.opponents) ? s.opponents : fallback.opponents,
      mapSize: Object.hasOwn(SIZES, s.mapSize) ? s.mapSize : fallback.mapSize,
      stock: Object.hasOwn(STOCKS, s.stock) ? s.stock : fallback.stock,
      map: Object.hasOwn(LANDS, s.map) ? s.map : fallback.map,
      season: Object.hasOwn(SEASONS, s.season) ? s.season : fallback.season,
      heroes: s.heroes === true,
      quality: ['low', 'medium', 'high'].includes(s.quality) ? s.quality : fallback.quality,
      size: [0.9, 1, 1.15, 1.3].includes(s.size) ? s.size : fallback.size,
      scroll: [0.6, 1, 1.6].includes(s.scroll) ? s.scroll : fallback.scroll,
      edges: s.edges !== false,
      pointer: [0.6, 1, 1.5].includes(s.pointer) ? s.pointer : fallback.pointer,
      keys: s.keys === 'grid' ? 'grid' : 'names',
      colors: s.colors === 'clear' ? 'clear' : 'usual',
    };
  } catch {
    return fallback;
  }
}

// What the coach has already taught here, or 'off'.
function loadCoached() {
  try {
    const known = JSON.parse(localStorage.getItem('ironvale.coach') || '[]');
    return known === 'off' ? 'off' : STEP_IDS.filter((id) => Array.isArray(known) && known.includes(id));
  } catch {
    return [];
  }
}

function saveCoached(known) {
  coached = known;
  try {
    localStorage.setItem('ironvale.coach', JSON.stringify(known));
  } catch {
    // The same hints will come again next time.
  }
}

function makeCoach(game, controller) {
  const look = { game, controller, me: game.localPlayer, center: viewCenter, zooms: !!Renderer3D && settings.view !== '2d', touch: () => els.app.classList.contains('touch') || matchMedia('(pointer: coarse)').matches, pad: () => pad.on && pad.labels };
  return new Coach(look, $('coach'), coached, (id) => saveCoached(id === null ? 'off' : [...new Set([...coached, id])]));
}

function saveSettings() {
  try {
    localStorage.setItem('ironvale.settings', JSON.stringify(settings));
  } catch {
    // Settings simply won't persist.
  }
}

// The choices that are listed with the rules rather than on the page.
function fillChoices(key, choices) {
  document.querySelector(`.seg[data-setting="${key}"]`).replaceChildren(
    ...choices.map(([v, textContent, title = '']) => {
      const b = Object.assign(document.createElement('button'), { type: 'button', textContent, title });
      b.dataset.v = v;
      return b;
    }),
  );
}
fillChoices('map', Object.entries(LANDS).map(([v, { label, about }]) => [v, label, about]));
fillChoices('season', Object.entries(SEASONS));

function syncSettingButtons() {
  document.querySelectorAll('.seg[data-setting]').forEach((seg) => {
    const key = seg.dataset.setting;
    seg.querySelectorAll('button').forEach((b) => {
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(String(settings[key]) === b.dataset.v));
    });
  });
  // Whoever only watches has no opponents, but one army more to look at.
  const watch = settings.faction === 'watch';
  $('lbl-opponents').textContent = watch ? 'Armies' : 'Opponents';
  const counts = document.querySelectorAll('.seg[data-setting="opponents"] button');
  (watch ? ['Two', 'Three', 'Four'] : ['One', 'Two', 'Three']).forEach((word, i) => (counts[i].textContent = word));
}

document.querySelectorAll('.seg[data-setting]').forEach((seg) => {
  seg.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const key = seg.dataset.setting;
    const { v } = b.dataset;
    if (v === String(settings[key])) return;
    settings[key] = typeof settings[key] === 'boolean' ? v === 'true' : Number.isNaN(Number(v)) ? v : Number(v);
    saveSettings();
    syncSettingButtons();
    audio.unlock();
    audio.play('select');
    applySettings();
    if (key === 'view' || key === 'quality') moveOver();
    if (key === 'keys') note('settings-note', v === 'grid' ? `The nine order buttons are now on ${[...keyNames].join(' ')}, laid out like the buttons themselves.` : 'Every order is back on a letter from its name.');
    // Everything on screen is painted in these colours, so the page starts over.
    if (key === 'colors' && state === 'title') window.location.reload();
    else if (key === 'colors') note('settings-note', 'The colors change the next time you open the game.');
  });
});

// Keyboards differ: a French one has A where others have Q.
let keyNames = 'QWEASDZXC';
navigator.keyboard?.getLayoutMap?.().then(
  (map) => {
    keyNames = GRID.map((code, i) => map.get(code)?.toUpperCase() || keyNames[i]);
    if (session) session.controller.keyNames = keyNames;
  },
  () => {},
);

function applySettings() {
  document.documentElement.style.fontSize = settings.size === 1 ? '' : `${settings.size * 100}%`;
  els.app.classList.toggle('low', window.innerHeight < 720 * settings.size);
  els.app.classList.toggle('flat', window.innerHeight < 480 * settings.size);
  resize();
}

// ---- sessions -----------------------------------------------------------

// A canvas keeps whichever context it first hands out (2D or WebGL), so every
// session gets a fresh one.
function freshCanvas() {
  const c = document.createElement('canvas');
  c.id = 'game';
  c.setAttribute('aria-label', 'Battlefield');
  els.canvas.replaceWith(c);
  els.canvas = c;
  return c;
}

function makeRenderer(game) {
  if (settings.view !== '2d' && Renderer3D) {
    try {
      const room = settings.view === 'bedroom';
      return new Renderer3D(freshCanvas(), game, els.stage, { style: room || settings.view === 'brick' ? 'brick' : 'standard', room, quality: settings.quality });
    } catch (err) {
      renderer3dError = err;
      console.warn('3D view unavailable; using the classic view.', err);
    }
  }
  return new Renderer(freshCanvas(), game);
}

const isCoast = (map) => map.tiles.reduce((n, t) => n + (t === T.WATER), 0) > map.tiles.length * 0.3;

/**
 * Puts a game on screen.
 * @param {{demo?: boolean, net?: NetGame, again?: () => void, label?: string}} opts
 *   `again` starts another game of the same kind; `label` names it in saved games;
 *   `mission` is the campaign mission being played, `replay` the replay being watched.
 */
const pad = new GamePad({
  session: () => session,
  root: () => (els.app.classList.contains('editing') ? $('editor') : document.querySelector('.screen:not([hidden])') || (state === 'playing' && session ? null : document.body)),
  get talk() {
    return talk;
  },
  get bar() {
    return replayBar;
  },
  speed: () => settings.pointer,
  used: (on) => els.app.classList.toggle('pad', on),
  pointer: $('pad-pointer'),
  hints: $('pad-hints'),
});

function createSession(game, opts = {}) {
  const same = session?.game === game; // only the view is new
  if (session) {
    // The others in a network game must not wait for somebody who went on to something else.
    if (session.net && session.net !== opts.net) {
      session.net.leave();
      keepSeat();
    }
    if (!same) keepReplay();
    session.dispose();
  }
  const renderer = makeRenderer(game);
  const minimap = new Minimap(els.minimap, game);
  const controller = new Controller(game, els.canvas, els.minimap, audio, renderer);
  const ui = new UI(game, controller, els);
  controller.onMessage = (t) => ui.message(t);
  controller.onMenu = () => togglePause();
  controller.enabled = !opts.demo;
  controller.isPaused = () => state !== 'playing';
  controller.onTouch = () => els.app.classList.add('touch');
  if (opts.net) controller.send = (cmd) => opts.net.order(cmd);
  if (opts.replay) controller.watching = () => replayBar.toggle();
  else replayBar.close();
  if (!opts.demo && !opts.replay && !opts.testing && !game.recorder) new Recorder(game);
  controller.options = settings;
  controller.keyNames = keyNames;
  session = {
    demo: false,
    net: null,
    replay: null,
    began: Date.now(),
    lastSaved: game.time,
    lookedAt: game.time,
    newDeeds: [],
    ...opts,
    game,
    renderer,
    minimap,
    controller,
    ui,
    me: game.localPlayer,
    faction: game.players[game.localPlayer].faction,
    tune: isCoast(game.map) ? 'sea' : null, // music and sounds of the coast
    heat: 0,
    dispose() {
      controller.dispose();
      session.coach?.dispose();
      ui.dispose();
      renderer.dispose();
    },
  };
  acc = 0;
  resize();
  if (same) return;
  els.messages.textContent = '';
  talk.clear();
  // What was about to end was the last game, unless this one is over already.
  const { winner, players } = game;
  const mine = players[game.localPlayer];
  ending = null;
  if (!opts.demo && !opts.replay && winner !== null) ending = { won: winner === mine.team };
  else if (!opts.demo && !opts.net && !opts.replay && mine.defeated) ending = { won: false };
}

/** Goes on with the same game in another view, or with a new copy of the game in the same one. */
function moveOver(game = session.game) {
  const { demo, net, replay, testing, again, fresh, label, mission, map, level, began, lastSaved, keptAt, newDeeds, controller, coach } = session;
  const { selection, groups, lastAlarm } = controller;
  const { pose } = session.renderer;
  const at = viewCenter();
  createSession(game, { demo, net, replay, testing, again, fresh, label, mission, map, level, ...(game === session.game ? { began, lastSaved, keptAt, newDeeds } : {}) });
  Object.assign(session.controller, { selection, groups, lastAlarm });
  if (pose && !demo) session.renderer.pose = pose;
  if (at && !demo) session.renderer.centerOn(at.x, at.y);
  if (coach && coached !== 'off' && game === session.game) session.coach = makeCoach(game, session.controller);
  if (replay) watchAs(replayBar.eyes);
}

/** The battle behind the title. With `again` it only starts over; the screen in front stays, as does one that was opened while the page was still starting. */
function startDemo(again = false) {
  const players = ['human', 'orc'].map((faction) => ({ faction, controller: 'ai', difficulty: 'normal' }));
  const game = new Game({ players, revealMap: true });
  // Skip the quiet opening so the title screen shows towns already growing.
  for (let t = 0; t < 150; t += STEP) game.update(STEP);
  game.events.length = 0;
  createSession(game, { demo: true });
  demoClock = Math.random() * 100;
  if (again) return;
  state = 'title';
  els.app.classList.add('attract');
  if (starting && $('screen-title').hidden) return;
  showScreen('title');
  audio.ambience(null);
  audio.music('title');
}

function play(game, opts) {
  audio.unlock();
  createSession(game, opts);
  state = 'playing';
  els.app.classList.remove('attract');
  showScreen(null);
  if (!opts.net && !opts.testing && !opts.replay && coached !== 'off' && coached.length < STEP_IDS.length) session.coach = makeCoach(game, session.controller);
  const own = game.units.filter((u) => u.owner === session.me);
  audio.loadVoices(session.faction, [...new Set(own.map((u) => u.type))]);
  audio.loadStory(game.triggers ? game.triggers.recordings() : []);
  audio.ambience(session.tune || (game.map.season === 'summer' ? 'meadow' : game.map.season));
  audio.music(session.tune || session.faction);
  els.canvas.focus?.();
}

/** In the bedroom a battle opens with a look across the room. */
function lookAround() {
  if (settings.view === 'bedroom' && !matchMedia('(prefers-reduced-motion: reduce)').matches) session.renderer.arrive?.();
}

function startGame(faction = settings.faction) {
  const { label, ...opts } = skirmish({ ...settings, faction });
  const game = new Game(opts);
  if (faction === 'watch') return watchBattle(game, label);
  play(game, { again: () => startGame(faction), fresh: true, label });
  sendOff(settings.map);
}

/** The battle of a day, by its id, is the same for everybody. */
function startDay(id, level) {
  const { label, ...opts } = dailyBattle(id, level);
  play(new Game(opts), { again: () => startDay(id, level), label, map: id, level });
  sendOff(battleOf(id).choices.map);
}

/** A few words to begin with. */
function sendOff(land) {
  lookAround();
  const { units, buildings } = session.game.defs(0);
  const first = land === 'islands' ? `, a ${buildings.barracks.name} and a ${buildings.shipyard.name} on the coast` : ` and a ${buildings.barracks.name}`;
  session.ui.message(`Put your ${units.peasant.name}s to work, then build ${buildings.farm.name}s${first}.`);
  setTimeout(() => audio.herald(session.faction, 'start'), 900);
}

/** Plays a special map; `level` says how hard its raiders hit, if it can be played on several. */
function startMap(scenario, { testing = false, map = null, level } = {}) {
  // The first seat meant for a person is yours; the others stay empty.
  const me = scenario.players.findIndex((p) => p.controller === 'human');
  const players = scenario.players.map((p, i) => (p.controller !== 'human' ? { might: TALE_LEVELS[level]?.might ?? 100 } : i !== me ? { controller: 'none' } : {}));
  play(new Game({ scenario, players, localPlayer: me, difficulty: level }), { again: () => startMap(scenario, { testing, map, level }), label: scenario.name, testing, map, level });
}

function startMission(id) {
  const { scenario } = checkScenario(missionMap(id));
  const levels = Object.keys(DIFFICULTY);
  const me = scenario.players.findIndex((p) => p.controller === 'human');
  const tale = TALE_LEVELS[settings.difficulty];
  const players = scenario.players.map((p) => {
    const level = levels.indexOf(p.difficulty) + tale.shift;
    return {
      difficulty: levels[Math.max(0, Math.min(levels.length - 1, level))],
      might: p.team === scenario.players[me].team ? 100 : tale.might,
    };
  });
  play(new Game({ scenario, players, localPlayer: me, difficulty: settings.difficulty }), { again: () => startMission(id), label: missionLabel(id), mission: id });
  lookAround();
}

/** What a game from a save or a replay is about, and how to start the same thing again. */
function whatItWas(game, { label, mission, map: id }) {
  if (findMission(mission)) return { label, mission, again: () => startMission(mission) };
  if (isDay(id)) return { label, map: id, level: game.difficulty, again: () => startDay(id, game.difficulty) };
  // Before saves told the map's id, its name had to do.
  const map = game.triggers && (allMaps().find((m) => m.id === id) || allMaps().find((m) => m.name === label));
  const { faction } = game.players[game.localPlayer];
  if (!map) return { label, fresh: true, again: () => startGame(faction) };
  const level = map.levels ? game.difficulty : undefined;
  return { label, map: map.id, level, again: () => startMap(checkScenario(map.make()).scenario, { map: map.id, level }) };
}

function resumeSave(slot) {
  let game;
  try {
    game = readSave(slot);
  } catch (err) {
    showSaves(false); // the button may have been on another screen
    note('saves-note', err.message, true);
    return;
  }
  play(game, whatItWas(game, listSaves().find((s) => s.slot === slot) || {}));
  session.ui.message('Game loaded.');
}

function autosave() {
  if (state === 'over' || ending) return; // lost, even if others fight on
  if (!session || session.demo || session.net || session.testing || session.replay || session.game.winner !== null) return;
  if (session.game.time - session.lastSaved < 5) return;
  session.lastSaved = session.game.time;
  writeSave('auto', session.game, session);
}

// ---- replays ----------------------------------------------------------------

/** Keeps the game that is being played as a replay, unless it has hardly begun. */
function keepReplay() {
  const { game, label, mission, map, began, me } = session;
  const { recorder } = game;
  if (!recorder || game.time < 60 || session.keptAt === game.tick) return;
  const about = { label: label || 'Battle', mission, map, when: Date.now() };
  const result = game.winner === null ? (game.players[me].defeated ? 'lost' : '') : game.winner === game.players[me].team ? 'won' : 'lost';
  if (writeReplay(began.toString(36), { ...about, time: game.time, result }, recorder.finish(game, about))) session.keptAt = game.tick;
}

const replayBar = new ReplayBar($('replay'), {
  seek(tick) {
    const { replay } = session;
    talk.clear();
    if (replay.seek(tick)) followReplay();
  },
  see: watchAs,
  takeOver() {
    const { replay, me } = session;
    const at = viewCenter();
    const { pose } = session.renderer;
    const game = replay.takeOver(me);
    play(game, whatItWas(game, replay));
    if (pose) session.renderer.pose = pose;
    if (at) session.renderer.centerOn(at.x, at.y);
    session.ui.message(`You are now playing for ${session.game.players[session.me].name}.`);
  },
  leave() {
    const { live } = session.replay;
    startDemo();
    if (!live) showReplays();
  },
});

function watchReplay(data) {
  const replay = new Replay(data);
  play(replay.game, { replay, label: replay.label || 'Replay', mission: replay.mission });
  replayBar.open(replay);
  watchAs('all');
}

function watchBattle(game, label) {
  const live = new Live(game, label);
  play(live.game, { replay: live, label, again: () => startGame('watch'), fresh: true });
  replayBar.open(live);
  watchAs('all');
  lookAround();
  session.ui.message('The computer plays every side. Speed it up below, look over a shoulder, or take over.');
}

/** A jump back in a replay needs a new game object: the screen moves over to it. */
function followReplay() {
  moveOver(session.replay.game);
}

function watchAs(eyes) {
  const { game, controller, ui } = session;
  game.seeAll = eyes === 'all';
  if (eyes === 'all') return;
  game.localPlayer = eyes;
  session.me = eyes;
  controller.seeAs(eyes);
  ui.seeAs(eyes);
  // Nobody wants to stare at a black screen.
  const at = viewCenter();
  if (at && game.fog.isExplored(Math.floor(at.x / TILE), Math.floor(at.y / TILE))) return;
  const home = game.homeTile(eyes);
  if (home) session.renderer.centerOn((home.x + 0.5) * TILE, (home.y + 0.5) * TILE);
}

function showReplays() {
  note('replays-note', '');
  const rows = listReplays().map((r) =>
    row(r.label || 'Battle', `${formatTime(r.time || 0)} played${r.result ? ` · ${r.result}` : ''} · ${when(r.when)}`, [
      [
        'Watch',
        () =>
          tryReplay(() => {
            watchReplay(readReplay(r.id));
            deeds.earn('hindsight');
          }),
      ],
      ['Save file', () => tryReplay(() => download(readReplay(r.id), `${r.label || 'battle'}-replay`))],
      [
        'Delete',
        twice(() => {
          removeReplay(r.id);
          showReplays();
        }),
      ],
    ]),
  );
  $('replays-list').replaceChildren(...rows);
  if (!rows.length) note('replays-note', 'Nothing yet. Play a game first.');
  showScreen('replays');
}

function tryReplay(fn) {
  try {
    fn();
  } catch (err) {
    if ($('screen-replays').hidden) showReplays();
    note('replays-note', err instanceof SyntaxError ? 'That file is not a replay.' : err instanceof TypeError ? 'That replay is damaged.' : err.message, true);
  }
}

$('btn-open-replay').addEventListener('click', () => $('replay-file').click());
$('replay-file').addEventListener('change', async (e) => {
  const [file] = e.target.files;
  e.target.value = '';
  if (!file) return;
  const text = await file.text();
  tryReplay(() => watchReplay(JSON.parse(text)));
});

// ---- network games ----------------------------------------------------------

const lobby = new Lobby({
  show: (name) => showScreen(name),
  leave: () => (state === 'title' ? showScreen('online') : startDemo()),
  start: startNet,
});

/** Starts a network game, or goes back to one: then the host's copy has to arrive first. */
function startNet(link, msg) {
  const net = new NetGame(link, msg);
  keepSeat({ url: link.url, code: msg.code, key: msg.key });
  if (net.game) playNet(net);
  else returning = net;
  net.onReplaced = (game, back) => {
    if (session.net !== net) return elsewhere() ? giveUpSeat(net) : playNet(net);
    moveOver(game);
    session.ui.message(back ? 'You are back in the game.' : "The games had drifted apart; you now have the host's copy.");
  };
  net.onBack = (p) => session.ui.message(p === net.me ? 'You have taken over from the computer again.' : `${net.game.players[p].name} is back.`);
  net.onDropped = (p) => {
    const { players } = net.game;
    session.ui.message(players[p].controller === 'ai' ? `${players[p].name} has left. The computer plays on for them.` : `${players[p].name} has left.`);
  };
  // Browsers stop drawing hidden tabs, but the others are waiting for us.
  net.onTurn = () => {
    if (document.hidden) playHidden(net);
  };
  if (document.hidden) playHidden(net);
  link.on({
    chat: (m) => session.net === net && session.ui.message(`${m.from}: ${m.text}`),
    closed: () => {
      dropSeat(net.key);
      if (returning === net) returning = null;
      if (session.net !== net) return;
      net.goLocal();
      session.net = null;
      session.controller.send = (cmd) => session.game.issue(session.me, cmd);
      session.ui.message('The connection is lost. You can play on against the computer.');
    },
  });
}

/** The network game that this page goes back to, until the copy of it is here. */
let returning = null;

/** Something else was begun, or is about to be: a room for a new game, a map in the editor. */
function elsewhere() {
  return !session.demo || els.app.classList.contains('editing') || !$('screen-online').hidden || !$('screen-room').hidden;
}

/** The others must not wait for somebody who went elsewhere instead of coming back. */
function giveUpSeat(net) {
  dropSeat(net.key);
  net.leave();
  returning = null;
}

function playHidden(net) {
  while (net.step());
  // Nobody hears what went on meanwhile, but how it ended still matters.
  const { game } = net;
  if (!game) return; // still on its way
  if (game.events.length > 500) game.events = game.events.filter((e) => !['sound', 'alert', 'point'].includes(e.type));
}

function playNet(net) {
  returning = null;
  play(net.game, { net, label: 'Network game' });
  const { players } = net.game;
  const { team } = players[net.me];
  const names = (mine) => players.filter((p) => p.id !== net.me && !p.defeated && p.controller !== 'idle' && (p.team === team) === mine).map((p) => p.name).join(', ');
  const sides = [names(true) && `with ${names(true)}`, names(false) && `against ${names(false)}`].filter(Boolean).join(' ');
  session.ui.message(`Playing ${sides || 'alone'}. Press Enter to write to the others.`);
}

// Esc leaves a page the way its Back button does.
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  const back = document.querySelector('.screen:not([hidden]) :is(.btn-back, #btn-brief-back, #btn-room-leave, #btn-title):not([hidden])');
  if (!back) return;
  e.stopPropagation();
  back.click();
});

const chat = $('chat');
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || !session?.net || state !== 'playing' || !chat.hidden) return;
  chat.hidden = false;
  $('chat-text').focus();
  e.preventDefault();
});
chat.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('chat-text').value.trim();
  if (text) session?.net?.link.send({ t: 'chat', text });
  $('chat-text').value = '';
  chat.hidden = true;
});
$('chat-text').addEventListener('keydown', (e) => {
  if (e.key === 'Escape') chat.hidden = true;
});
$('chat-text').addEventListener('blur', () => {
  chat.hidden = true;
});

// ---- the campaign ---------------------------------------------------------------

const talk = new Conversation(audio);
const campaign = new CampaignPages({
  audio,
  show: (name) => showScreen(name),
  begin: startMission,
});

function openCampaign() {
  audio.unlock();
  if (state !== 'title') startDemo();
  campaign.list();
}

// ---- screens ------------------------------------------------------------------

function showScreen(name) {
  if (name && screens[name].hidden) els.overlay.scrollTop = 0;
  // Nobody gets at the orders behind a page, not even with the Tab key.
  for (const part of [$('console'), $('field')]) part.inert = !!name;
  for (const [key, el] of Object.entries(screens)) el.hidden = key !== name;
  els.overlay.classList.toggle('dim', !!name && state !== 'title');
  if (!name) return;
  if (name === 'title') {
    const auto = listSaves()[0];
    $('btn-continue').hidden = !auto;
    if (auto) $('btn-continue').textContent = `Continue (${auto.label || 'last game'}, ${formatTime(auto.time)})`;
  }
  // Enter should do what the screen is for.
  const seen = (e) => e.offsetParent && !e.disabled;
  const wanted = name === 'online' ? ['input'] : ['button.primary', 'button'];
  const first = wanted.map((q) => [...screens[name].querySelectorAll(q)].find(seen)).find(Boolean);
  first?.focus({ preventScroll: true });
}

function home() {
  showScreen(state === 'title' ? 'title' : state === 'over' ? 'end' : 'pause');
  if (state === 'title') audio.music('title');
}

function note(id, text, bad = false) {
  $(id).textContent = text;
  $(id).classList.toggle('bad', bad);
}

function togglePause() {
  // The game is decided and only the last words are left: skip those.
  if (state === 'playing' && ending) talk.clear();
  else if (state === 'playing') {
    state = 'paused';
    const { net, replay } = session;
    $('pause-title').textContent = net ? 'Menu' : replay && !replay.live ? 'Replay' : 'Paused';
    for (const id of ['btn-restart', 'btn-save', 'btn-pause-load']) $(id).hidden = !!net || (!!replay && !(replay.live && id === 'btn-restart'));
    $('btn-restart').textContent = session.fresh ? 'Restart on a new map' : 'Start again';
    $('btn-quit').textContent = net ? 'Leave the game' : replay ? (replay.live ? 'Leave the battle' : 'Leave the replay') : session.testing ? 'Back to the editor' : session.mission ? 'Leave the mission' : 'Quit to title';
    const goals = session.mission && !replay ? findMission(session.mission).mission.goals : [];
    $('pause-goals').hidden = !goals.length;
    $('pause-goals').replaceChildren(...goals.map((textContent) => Object.assign(document.createElement('li'), { textContent })));
    autosave();
    showScreen('pause');
  } else if (state === 'paused') {
    state = 'playing';
    showScreen(null);
  }
}

function row(title, detail, buttons) {
  const li = document.createElement('li');
  const text = document.createElement('div');
  text.className = 'grow';
  text.append(Object.assign(document.createElement('b'), { textContent: title }), Object.assign(document.createElement('small'), { textContent: detail }));
  li.append(text);
  for (const [label, action] of buttons) {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: label });
    b.addEventListener('click', action);
    li.append(b);
  }
  return li;
}

// What can't be undone takes a second click.
const twice = (action) => (e) => {
  const b = e.currentTarget;
  if (b.dataset.sure) return action();
  b.dataset.sure = 'yes';
  b.textContent = 'Really delete?';
  return undefined;
};

function download(data, name) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
  const file = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'game';
  Object.assign(document.createElement('a'), { href: url, download: `${file}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

const when = (t) => new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

function showSaves(saving) {
  $('saves-title').textContent = saving ? 'Save this game' : 'Load a game';
  note('saves-note', '');
  const saves = listSaves();
  const list = $('saves-list');
  const describe = (s) => `${formatTime(s.time)} played · saved ${when(s.when)}`;
  if (saving) {
    list.replaceChildren(
      ...SLOTS.map((slot) => {
        const s = saves.find((x) => x.slot === slot);
        return row(s ? s.label || `Game ${slot}` : `Slot ${slot}`, s ? describe(s) : 'Empty', [
          [
            s ? 'Overwrite' : 'Save',
            () => {
              const ok = writeSave(slot, session.game, session);
              if (ok) showSaves(true);
              note('saves-note', ok ? 'Saved.' : 'The browser has no room for this game. Delete an old one first.', !ok);
            },
          ],
        ]);
      }),
    );
  } else {
    list.replaceChildren(
      ...saves.map((s) =>
        row(`${s.label || 'Saved game'}${s.slot === 'auto' ? ' (automatic)' : ''}`, describe(s), [
          ['Load', () => resumeSave(s.slot)],
          [
            'Delete',
            twice(() => {
              removeSave(s.slot);
              showSaves(false);
            }),
          ],
        ]),
      ),
    );
    if (!saves.length) note('saves-note', 'No saved games yet. Open the menu with Esc while playing to save.');
  }
  showScreen('saves');
}

function showMaps() {
  note('maps-note', '');
  $('maps-list').replaceChildren(
    dayRow(),
    ...allMaps().map((m) => {
      const start = (level) => () => tryMap(() => startMap(checkScenario(m.make()).scenario, { map: m.id, level }));
      const levels = m.levels ? Object.entries(DIFFICULTY) : [];
      const buttons = levels.length ? levels.map(([level, { label }]) => [label, start(level)]) : [['Play', start()]];
      if (m.own) {
        buttons.push(['Edit', () => openEditor(m)]);
        buttons.push([
          'Delete',
          twice(() => {
            forgetMap(m.id);
            showMaps();
          }),
        ]);
      } else buttons.push(['Edit a copy', () => openEditor({ id: null, make: () => ({ ...m.make(), name: `${m.name} (my copy)` }) })]);
      const bests = (levels.length ? levels : [[undefined, { label: '' }]])
        .map(([level, { label }]) => [bestOf(m.id, level), label])
        .filter(([n]) => n !== null)
        .map(([n, label]) => (label ? `${n} on ${label}` : n));
      return row(m.name, m.description + (bests.length ? ` Your best: ${bests.join(', ')}.` : ''), buttons);
    }),
  );
  showScreen('maps');
}

/** The battle of the day, with the best times. */
function dayRow() {
  const id = dayId();
  const { date, about } = battleOf(id);
  const levels = Object.entries(DIFFICULTY);
  const bests = levels.map(([level, { label }]) => [bestOf(id, level), label]).filter(([t]) => t !== null);
  const won = countOf('day-');
  const text = [
    `${date}: ${about}. The same battle for everybody today, and a new one tomorrow.`,
    bests.length && `Your best: ${bests.map(([t, label]) => `${formatTime(t)} on ${label}`).join(', ')}.`,
    won > 1 && `Won on ${won} days so far.`,
  ];
  // The date may have changed since the list was made.
  return row('Battle of the day', text.filter(Boolean).join(' '), levels.map(([level, { label }]) => [label, () => tryMap(() => startDay(dayId(), level))]));
}

function tryMap(fn) {
  try {
    fn();
  } catch (err) {
    note('maps-note', err.message, true);
  }
}

$('btn-import').addEventListener('click', () => $('map-file').click());
$('map-file').addEventListener('change', async (e) => {
  const [file] = e.target.files;
  e.target.value = '';
  if (!file) return;
  try {
    const { scenario } = checkScenario(JSON.parse(await file.text()));
    const kept = keepMap(scenario);
    showMaps();
    if (kept) note('maps-note', `Added "${scenario.name}" to your maps.`);
    else note('maps-note', 'There is no room left for another map. Delete a saved game or a map first.', true);
  } catch (err) {
    note('maps-note', err instanceof SyntaxError ? 'That file is not a map.' : err.message, true);
  }
});

let editor = null;
async function openEditor(map = null) {
  // Kept as a promise, so that a second click while it loads gets the same one.
  editor ||= import('./editor.js').then(
    ({ Editor }) =>
      new Editor(els.app, {
        onPlay: (scenario) => {
          startMap(scenario, { testing: true });
          deeds.earn('maker');
        },
        onClose: () => showScreen('title'),
      }),
  );
  const page = await editor;
  if (page.open) return;
  // The title's demo battle waits behind the editor.
  if (state !== 'title') startDemo();
  showScreen(null);
  page.show(map);
}

const WIN_TEXT = 'The enemy stronghold lies in ruins. The land is yours.';
const LOSE_TEXT = 'Your last stronghold has fallen. Enemy banners fly over the land.';

function endGame(won) {
  const g = session.game;
  const { net, faction, mission } = session;
  state = 'over';
  talk.clear();
  if (won && mission) markDone(mission);
  judge(won);
  if (!net && !session.testing) removeSave('auto');
  keepReplay();
  $('btn-replay').hidden = !session.keptAt;
  audio.sting(won ? 'victory' : 'defeat');
  audio.ambience(null);
  setTimeout(() => audio.herald(faction, won ? 'victory' : 'defeat'), 1200);
  $('end-eyebrow').textContent = `${session.label || 'Battle'} · ${formatTime(g.time)}`;
  $('end-title').textContent = won ? 'Victory' : 'Defeat';
  $('end-text').textContent = g.elimination ? (won ? WIN_TEXT : LOSE_TEXT) : g.triggers.status(session.me).text;
  const result = g.triggers?.result(session.me);
  $('end-result').hidden = !result;
  if (result) {
    const alone = !net && !session.testing && session.map;
    const before = alone ? noteResult(session.map, result.value, session.level) : null;
    const best = before === null ? '' : result.value > before ? ` Your best yet; it was ${before}.` : ` Your best: ${before}.`;
    $('end-result').textContent = `${result.label}: ${result.value}.${best}`;
  }
  if (won && isDay(session.map)) {
    const time = Math.floor(g.time);
    const before = noteResult(session.map, time, session.level, { time: true });
    const best = before === null ? ' That is the time to beat now.' : time < before ? ` Your best yet; it was ${formatTime(before)}.` : ` Your best: ${formatTime(before)}.`;
    $('end-result').hidden = false;
    $('end-result').textContent = `Won in ${formatTime(time)}.${best}`;
  }
  $('btn-again').hidden = !!net;
  $('btn-again').textContent = mission && !won ? 'Try again' : 'Play again';
  $('btn-again').classList.toggle('primary', !(won && mission));
  $('btn-next').hidden = !(won && mission);
  if (mission) $('btn-next').textContent = nextMission(mission) ? 'Next mission' : 'How it ends';
  $('btn-title').textContent = session.testing ? 'Back to the editor' : mission ? 'All missions' : 'Title screen';
  $('btn-watch').hidden = !net || g.winner !== null;
  const rows = [
    ['Gold mined', 'goldMined'],
    ['Lumber harvested', 'woodHarvested'],
    ['Oil pumped', 'oilPumped'],
    ['Units trained', 'unitsTrained'],
    ['Units lost', 'unitsLost'],
    ['Enemies slain', 'kills'],
    ['Buildings completed', 'buildingsBuilt'],
    ['Buildings razed', 'razed'],
  ];
  const table = document.createElement('table');
  const cells = (tr, tag, texts) => tr.append(...texts.map((t) => Object.assign(document.createElement(tag), { textContent: t })));
  const played = g.players.filter((p) => p.controller !== 'none' && p.controller !== 'idle');
  const head = table.createTHead().insertRow();
  cells(head, 'th', ['', ...played.map((p) => (p.id === session.me ? 'You' : p.name))]);
  played.forEach((p, i) => (head.children[i + 1].style.color = TEAM_COLORS[p.id].light));
  const body = table.createTBody();
  for (const [label, key] of rows) if (played.some((p) => p.stats[key])) cells(body.insertRow(), 'td', [label, ...played.map((p) => p.stats[key])]);
  $('end-stats').replaceChildren(...table.children);
  showPast(g, played);
  showScreen('end');
  showEndTab();
}

// ---- deeds ------------------------------------------------------------------

const DEED_SOUNDS = { duck: 'quack', keg: 'fuse' };
const deeds = new DeedBook((deed) => {
  session?.newDeeds.push(deed.name);
  if (state === 'over') return; // the end screen lists them
  const box = $('deed');
  box.querySelector('b').textContent = deed.name;
  box.querySelector('p').textContent = deed.text;
  box.hidden = true;
  void box.offsetWidth; // starts the animation again
  box.hidden = false;
  audio.play('gold');
  clearTimeout(deedTimer);
  deedTimer = setTimeout(() => (box.hidden = true), 6500);
});
let deedTimer = 0;
storyDeeds(true);

/** Only real battles count: no demos, no replays, no trying out a map in the editor. */
function deedsCount() {
  return !session.demo && !session.replay && !session.testing;
}

function facts(won = false) {
  const { game, me, mission, net, tune } = session;
  return factsOf(game, me, { won, mission, net, view: Renderer3D ? settings.view : '2d', islands: tune === 'sea', map: session.map });
}

function storyDeeds(quiet = false) {
  if (campaignDone('human')) deeds.earn('coast', quiet);
  if (campaignDone('orc')) deeds.earn('dry', quiet);
  if (campaignDone('loose')) deeds.earn('loose', quiet);
}

/** A battle is over: what was it good for? */
function judge(won) {
  $('deed').hidden = true;
  if (deedsCount()) {
    deeds.finish(facts(won));
    storyDeeds();
  }
  const { newDeeds } = session;
  $('end-deeds').hidden = !newDeeds.length;
  $('end-deeds').textContent = `${newDeeds.length > 1 ? 'Deeds done' : 'A deed is done'}: ${newDeeds.join(', ')}`;
}

function showDeeds() {
  const make = (tag, props, ...children) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...children);
    return e;
  };
  const groups = [...new Set(DEEDS.map((d) => d.group))];
  $('deeds-list').replaceChildren(
    ...groups.flatMap((group) => [
      make('h3', { textContent: group }),
      make(
        'ul',
        { className: 'deeds' },
        ...DEEDS.filter((d) => d.group === group).map((d) => {
          const done = deeds.done[d.id];
          const count = deeds.counts[d.id];
          const state = done ? (done > 1 ? `Done ${when(done)}` : 'Done') : count ? `${count} of ${d.goal} so far` : 'Not yet';
          return make('li', { className: done ? 'done' : '' }, make('span', { className: 'medal', ariaHidden: 'true' }), make('div', {}, make('b', { textContent: d.name }), make('p', { textContent: d.text }), make('small', { textContent: state })));
        }),
      ),
    ]),
  );
  note('deeds-note', deeds.total ? `${deeds.total} of ${DEEDS.length} done.` : 'Nothing to boast about yet. That can change.');
  showScreen('deeds');
}

// The end screen shows numbers, or a graph of one of them over time.
let past = null;

function showPast(g, played) {
  const count = played[0]?.history.army.length || 0;
  const times = [0, ...Array.from({ length: count }, (_, i) => (i + 1) * HISTORY_EVERY)];
  // The last stretch, up to the end.
  const last = g.time - times.at(-1) > 1;
  if (last) times.push(g.time);
  past = {
    times,
    lines: (what) => played.map((p) => ({
      name: p.id === session.me ? 'You' : p.name,
      color: TEAM_COLORS[p.id].line,
      values: [0, ...p.history[what], ...(last ? [g.standing(p.id)[what]] : [])].slice(0, times.length),
    })),
  };
  // Old saves know nothing of the time before.
  const known = times.length > 3 && played.every((p) => p.history.army.length === count && count * HISTORY_EVERY > g.time - 2 * HISTORY_EVERY);
  $('end-tabs').hidden = !known;
  $('screen-end').dataset.shown = known ? 'army' : 'numbers';
}

const PAST_LABELS = {
  army: 'What each army was worth, in gold, lumber and oil',
  riches: 'Everything gathered so far: gold, lumber and oil',
};

function showEndTab() {
  const { shown } = $('screen-end').dataset;
  $('end-tabs').querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.v === shown)));
  $('end-numbers').hidden = shown !== 'numbers';
  $('end-graph').hidden = shown === 'numbers';
  if (shown === 'numbers') return;
  $('end-caption').textContent = PAST_LABELS[shown];
  lineChart($('end-chart'), { series: past.lines(shown), times: past.times, label: PAST_LABELS[shown] });
}

$('end-tabs').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  $('screen-end').dataset.shown = b.dataset.v;
  audio.play('select');
  showEndTab();
});

const on = (id, fn) => $(id).addEventListener('click', fn);
on('btn-start', () => startGame());
on('btn-continue', () => resumeSave(listSaves()[0].slot));
on('btn-campaign', openCampaign);
on('btn-hints', () => {
  saveCoached([]);
  $('btn-hints').textContent = 'The hints will come back in your next game.';
});
on('btn-next', () => {
  const { mission } = session;
  startDemo();
  const next = nextMission(mission);
  if (next) campaign.brief(next);
  else campaign.finale(findMission(mission).campaign);
});
on('btn-maps', showMaps);
on('btn-online', () => {
  audio.unlock();
  lobby.open();
});
on('btn-load', () => showSaves(false));
on('btn-editor', () => openEditor());
on('btn-resume', togglePause);
on('btn-save', () => showSaves(true));
on('btn-pause-load', () => showSaves(false));
on('btn-restart', () => (session.again || startGame)());
on('btn-again', () => (session.again || startGame)());
function leaveGame() {
  if (session.testing) return openEditor();
  if (session.replay) {
    const { live } = session.replay;
    startDemo();
    return live ? undefined : showReplays();
  }
  autosave();
  if (session.mission) return openCampaign();
  startDemo();
}
on('btn-quit', leaveGame);
on('btn-title', leaveGame);
on('btn-replay', () => {
  const id = session.began.toString(36);
  tryReplay(() => watchReplay(readReplay(id)));
});
on('btn-replays', showReplays);
function showSettings() {
  note('settings-note', '');
  // Only for those who have a controller.
  $('opt-pointer').hidden = !pad.on && ![...(navigator.getGamepads?.() || [])].some(Boolean);
  showScreen('settings');
}
on('btn-deeds', showDeeds);
on('btn-settings', showSettings);
on('btn-pause-settings', showSettings);
on('btn-idle', () => session.controller.nextIdle());
on('btn-hero', () => session.controller.nextHero());
on('btn-point', () => session.controller.startPointing());
on('btn-back-step', () => session.controller.stepBack());
on('btn-army', () => session.controller.selectArmy());
on('btn-watch', () => {
  state = 'playing';
  showScreen(null);
});
document.querySelectorAll('.btn-back').forEach((b) => b.addEventListener('click', home));
on('btn-menu', () => {
  audio.unlock();
  togglePause();
});

// ---- sound --------------------------------------------------------------------

const soundBtn = $('btn-sound');
function syncSound() {
  soundBtn.textContent = audio.muted ? 'Sound off' : 'Sound on';
  soundBtn.setAttribute('aria-pressed', String(audio.muted));
}
on('btn-sound', () => {
  audio.unlock();
  audio.setMuted(!audio.muted);
  syncSound();
});
syncSound();

const VOLUMES = [
  ['music', 'Music'],
  ['voices', 'Voices'],
  ['effects', 'Effects'],
];
document.querySelectorAll('.volumes').forEach((box) => {
  for (const [kind, label] of VOLUMES) {
    const input = Object.assign(document.createElement('input'), { type: 'range', min: 0, max: 100, value: Math.round(audio.volume[kind] * 100) });
    input.dataset.kind = kind;
    input.addEventListener('input', () => {
      audio.unlock();
      audio.setVolume(kind, input.value / 100);
      document.querySelectorAll(`.volumes input[data-kind="${kind}"]`).forEach((x) => (x.value = input.value));
    });
    input.addEventListener('change', () => {
      if (kind === 'effects') audio.play('hit');
      if (kind === 'voices') audio.say(`${session.faction}_footman`, 'select', { cut: true });
    });
    const l = document.createElement('label');
    l.append(label, input);
    box.append(l);
  }
});
// Browsers keep a page silent until the first click or key press.
for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, () => audio.unlock(), { once: true });

// ---- events from the simulation -------------------------------------------

function handleEvents() {
  const { game, controller, ui, demo, me, faction } = session;
  for (const e of game.events) {
    if (e.type === 'gameOver' && session.replay) {
      const winners = game.players.filter((p) => p.team === e.winner && p.controller !== 'none' && p.controller !== 'idle').map((p) => p.name);
      ui.message(`This is where it was decided: victory for ${winners.join(' and ') || 'nobody'}.`);
      continue;
    }
    if (e.type === 'gameOver') {
      ending = demo ? 'demo' : { won: e.winner === game.players[me].team };
      continue;
    }
    if (demo || (session.replay && replayBar.speed > 2)) continue; // too fast to follow
    if (e.type === 'sound') {
      playPositional(e);
      if (e.owner === me && DEED_SOUNDS[e.name] && deedsCount()) deeds.count(DEED_SOUNDS[e.name]);
    } else if (e.type === 'message' && e.owner === me) {
      ui.message(e.text);
      if (e.cue === 'built') audio.say(`${faction}_peasant`, 'done') || audio.herald(faction, 'built');
      else if (e.cue) audio.herald(faction, e.cue);
      else if (ERROR_RE.test(e.text)) audio.play('error');
    } else if (e.type === 'alert' && e.owner === me) {
      audio.play('alert', 0.6);
      controller.alerts.push({ x: e.x, y: e.y, t: 0 });
      controller.lastAlarm = { x: e.x, y: e.y };
    } else if (e.type === 'point' && game.isAlly(e.owner, me)) {
      audio.play('guard');
      controller.showPoint(e);
      if (e.owner !== me) ui.message(`${game.players[e.owner].name} points at something. Press N to look.`);
    } else if (e.type === 'talk' && e.owner === me) {
      talk.add(e);
    } else if (e.type === 'look' && e.owner === me) {
      // What the map shows at the very start is where the game begins: stay there.
      session.glance = { from: session.game.time < 1 ? null : session.glance?.from || viewCenter() };
      session.renderer.centerOn(e.x, e.y);
      // With a single unit to command, have it ready.
      const own = game.units.filter((u) => u.owner === me && !u.dead);
      if (own.length === 1) controller.setSelection(own);
    } else if (e.type === 'adrift') {
      if (session.replay || e.owner !== me) ui.message(`${game.players[e.owner].name} has nothing left but a few ships.`);
      else ui.message('Nothing is left ashore. The fleet can hold out for five more minutes.');
    } else if (e.type === 'defeated') {
      if (e.owner === me && !session.replay) ending = ending || { won: false };
      else ui.message(`${game.players[e.owner].name} is out of the game.`);
    }
  }
  game.events.length = 0;
}

function playPositional(e) {
  const { game, me, faction } = session;
  const mine = e.owner === me;
  if (mine && e.name === 'ready') {
    audio.trained({ faction, type: e.unit });
    return;
  }
  if (e.x === undefined) {
    if (mine) audio.play(e.name);
    return;
  }
  if (e.name === 'flood') audio.herald(faction, 'flood');
  if (e.name === 'hit' || e.name === 'hitBuilding') session.heat += near(e) ? 1 : 0;
  if (!game.fog.isVisible(Math.floor(e.x / TILE), Math.floor(e.y / TILE))) return;
  if (session.renderer.isOnScreen(e.x, e.y, 160)) audio.play(e.name);
}

// Whether a blow landed close to something of ours.
function near(e) {
  const { game, me } = session;
  return mineAround(game, me, e.x / TILE, e.y / TILE);
}

function mineAround(game, me, x, y) {
  const close = (u) => u.owner === me && Math.abs((u.tx ?? u.x) - x) < 10 && Math.abs((u.ty ?? u.y) - y) < 10;
  return game.units.some(close) || game.buildings.some(close);
}

// The battle track plays while blows keep landing around our units.
function scoreMusic(dt) {
  session.heat = Math.max(0, Math.min(30, session.heat - dt * 1.2));
  const { heat, faction } = session;
  if (heat > 8) audio.music('battle');
  else if (heat === 0) audio.music(session.tune || faction);
}

// A clicked button would keep the focus, and with it the space bar.
els.app.addEventListener('click', (e) => {
  if (e.detail && !els.overlay.contains(e.target)) e.target.closest('button')?.blur();
});

// ---- layout and loop ----------------------------------------------------------

function resize() {
  if (!session) return;
  const r = els.stage.getBoundingClientRect();
  const w = Math.max(1, Math.floor(r.width));
  const h = Math.max(1, Math.floor(r.height));
  session.renderer.resize(w, h);
  session.controller.setViewSize(w, h);
}

window.addEventListener('resize', applySettings);
if (typeof ResizeObserver !== 'undefined') new ResizeObserver(resize).observe(els.stage);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  if (session?.net) playHidden(session.net);
  else if (state === 'playing') togglePause();
});
window.addEventListener('pagehide', () => {
  autosave();
  if (session) keepReplay();
});

function panDemo(dt) {
  const { game, renderer } = session;
  demoClock += dt;
  const W = game.map.w * TILE;
  const H = game.map.h * TILE;
  renderer.centerOn(W * (0.5 + 0.36 * Math.sin(demoClock * 0.045)), H * (0.5 + 0.36 * Math.sin(demoClock * 0.031 + 1.3)));
}

function advance(dt) {
  const { demo, net, replay } = session;
  if (net) {
    // Everyone's clock runs on its own; one that lags behind catches up.
    acc += dt * net.speed * (net.behind > 4 ? 2 : 1);
    for (let n = 0; acc >= STEP && n < 24; n++) {
      if (!net.step()) {
        acc = 0;
        break;
      }
      acc -= STEP;
    }
    return;
  }
  if (replay) {
    replayBar.update();
    if (state !== 'playing' || !replayBar.playing) return;
    acc += dt * replayBar.speed;
    for (const until = performance.now() + 60; acc >= STEP; acc -= STEP) {
      if (!replay.step() || performance.now() > until) acc = 0;
    }
    if (replay.drifted && !session.warned) {
      session.warned = true;
      session.ui.message('This replay has gone astray: the real game went differently from here on.');
    }
    return;
  }
  if (!demo && state !== 'playing') return;
  acc += dt * (demo ? 1 : settings.speed);
  let n = 0;
  while (acc >= STEP && n < 12) {
    session.game.update(STEP);
    acc -= STEP;
    n++;
  }
  if (n === 12) acc = 0;
}

const viewCenter = () => session.renderer.screenToWorld(session.controller.viewW / 2, session.controller.viewH / 2);

/**
 * When the map showed the player a place to talk about, the camera goes back
 * once everything is said, unless the player has moved it by then.
 */
function endGlance() {
  const { glance } = session;
  if (!glance) return;
  if (!glance.at) {
    glance.at = viewCenter();
    if (!talk.busy) session.glance = null; // nothing was said: stay
    return;
  }
  if (talk.busy) return;
  session.glance = null;
  if (!glance.from) return;
  const now = viewCenter();
  if (glance.at && now && length2(now.x - glance.at.x, now.y - glance.at.y) < TILE * 0.5) session.renderer.centerOn(glance.from.x, glance.from.y);
}

function showObjective() {
  const { game, net, me, demo } = session;
  let text = '';
  let clock = '';
  if (!demo && game.triggers) {
    const s = game.triggers.status(me);
    ({ text } = s);
    if (s.countdown) {
      clock = formatTime(Math.ceil(s.countdown.left));
      if (s.countdown.text) text = `${s.countdown.text}\n${text}`;
    }
  }
  if (net?.link.trying) text = 'The connection broke off. Trying to get it back…';
  else if (net?.waitingFor.length) text = `Waiting for ${net.waitingFor.join(', ')}…${net.left ? `\nThe computer takes over in ${net.left} s.` : ''}`;
  const sig = `${clock}|${text}`;
  if (sig === session.objectiveSig) return;
  session.objectiveSig = sig;
  els.objective.hidden = !text && !clock;
  els.objective.textContent = text;
  if (clock) els.objective.prepend(Object.assign(document.createElement('b'), { textContent: clock }));
}

// Whoever plays at a crawl should know that the picture can be made lighter.
const pace = { time: 0, frames: 0, told: false };
function watchPace(seconds) {
  if (pace.told || seconds > 1 || settings.view === '2d' || !Renderer3D || document.hidden) return;
  pace.time += seconds;
  pace.frames++;
  if (pace.time < 10) return;
  if (pace.time / pace.frames > 0.05) {
    pace.told = true;
    session.ui.message(settings.quality === 'low' ? 'The picture is slow on this computer. The Classic view in the settings is much lighter.' : 'The picture is slow on this computer. A lower 3D detail in the settings helps.');
  }
  pace.time = pace.frames = 0;
}

function frame(now) {
  const gap = (now - last) / 1000;
  const dt = Math.max(0, Math.min(0.1, gap));
  last = now;
  pad.update(dt);
  if (returning && elsewhere()) giveUpSeat(returning);
  if (session && !els.app.classList.contains('editing')) {
    $('title-back').hidden = !returning && !looking;
    advance(dt);
    // A network game may have been replaced by the host's copy just now.
    const { game, controller, renderer, minimap, ui, demo } = session;
    if (demo) panDemo(dt);
    handleEvents();
    controller.update(state === 'playing' ? dt : 0);
    renderer.syncTerrain(minimap);
    const view = controller.frame(game.time, dt);
    renderer.render(view);
    minimap.render(view, renderer.footprint());
    ui.update();
    showObjective();
    if (state === 'playing') {
      watchPace(gap);
      talk.update(dt);
      endGlance();
      scoreMusic(dt);
      session.coach?.update(dt, talk.busy);
      if (deedsCount() && game.time - session.lookedAt > 2) {
        session.lookedAt = game.time;
        deeds.look(facts());
      }
      if (game.time - session.lastSaved > AUTOSAVE_EVERY) autosave();
    }
  }
  // Let people finish what they are saying before the curtain falls.
  if (ending && !talk.busy) {
    const e = ending;
    ending = null;
    if (e === 'demo') startDemo(true);
    else if (state !== 'over') endGame(e.won);
  }
  requestAnimationFrame(frame);
}

// Handy for poking at the game from the browser console.
window.__ironvale = {
  get session() {
    return session;
  },
  get renderer3dError() {
    return renderer3dError;
  },
  audio,
  Game,
  play,
  startMission,
};

// The desktop program (desktop/main.js) says so in the address.
$('btn-exit').hidden = !new URLSearchParams(location.search).has('desktop');
on('btn-exit', () => window.close());

const screenChoice = [...document.querySelectorAll('[data-full]')];
function showFull() {
  const full = !!document.fullscreenElement;
  for (const b of screenChoice) b.setAttribute('aria-checked', String(!!b.dataset.full === full));
  // Esc is the menu here; where the browser allows it, only holding it down leaves the full screen.
  if (full) navigator.keyboard?.lock?.(['Escape']).catch(() => {});
  else navigator.keyboard?.unlock?.();
}
$('opt-screen').hidden = !document.fullscreenEnabled;
for (const b of screenChoice) {
  b.addEventListener('click', () => {
    if (!b.dataset.full) document.exitFullscreen?.().catch(() => {});
    else document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
  });
}
document.addEventListener('fullscreenchange', showFull);
showFull();

startOffline({ section: $('offline'), keep: $('btn-keep'), install: $('btn-install'), note: $('offline-note') });

async function boot(data) {
  if (data && data.settings) {
    Object.assign(settings, data.settings);
  }
  syncSettingButtons();
  applySettings();
  if (settings.colors === 'clear') useClearColors();
  try {
    ({ Renderer3D } = await import('./three/index.js'));
  } catch (err) {
    renderer3dError = err;
    console.warn('Could not load the 3D renderer; using the classic view.', err);
  }
  // The buttons work while the 3D code is on its way. Whoever was quicker keeps their game.
  if (!session) startDemo();
  else if (settings.view !== '2d') moveOver();
  starting = false;
  requestAnimationFrame(frame);
  const old = seatKept();
  if (!old) return;
  looking = true;
  const seat = await findSeat(() => !elsewhere());
  looking = false;
  if (!elsewhere()) return seat && startNet(...seat);
  seat?.[0].close(); // too late
  dropSeat(old.key);
}

const hot = typeof window !== 'undefined' ? window.claude?.hot : undefined;
if (hot && typeof hot.snapshot === 'function') hot.snapshot(() => ({ settings }));
if (hot && typeof hot.ready === 'function') hot.ready(boot);
else boot(hot?.data ?? {});
