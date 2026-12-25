// The map being edited: plain data with undo, no screen. The editor's page
// (editor.js) draws it and turns clicks into calls to this class.

import { BUILDINGS, MINE_GOLD, NEUTRAL, PATCH_OIL, T, UNITS } from './config.js';
import { Game } from './game.js';
import { packBytes, unpackBytes } from './pack.js';
import { SCENARIO_FORMAT, checkScenario } from './scenario.js';
import { ACTIONS, CONDITIONS } from './triggers.js';

const UNDO_STEPS = 80;
const WALKABLE = [T.GRASS, T.DIRT, T.STUMP];

// The ground that each kind of thing can stand on.
function suits(type, ground) {
  const wet = ground === T.WATER;
  const dry = WALKABLE.includes(ground);
  if (UNITS[type]) return { sea: wet, air: true }[UNITS[type].moves] ?? dry;
  if (type === 'oilpatch' || BUILDINGS[type].site === 'oil') return wet;
  return dry || (wet && BUILDINGS[type].site === 'shore');
}

export const newPlayer = (i) => ({ name: `Player ${i + 1}`, faction: ['human', 'orc', 'elf'][i % 3], team: i, controller: i ? 'ai' : 'human', difficulty: 'normal', gold: 500, wood: 250, optional: false });

/** A condition or action with sensible first values for every field. */
export function newPart(kinds, type, regions) {
  const first = {
    number: 1, whole: 1, text: '', name: 'counter', flag: false, op: '>=', owner: 0, to: 'all', unit: 'footman', type: 'any', res: 'gold', who: 'narrator', clip: '', region: regions[0]?.name || '',
  };
  const usual = { seconds: 10, percent: 50 };
  const out = { type };
  for (const [key, kind] of Object.entries(kinds[type].fields)) out[key] = usual[key] ?? first[kind];
  return out;
}

export class EditorDoc {
  constructor(scenario) {
    this.origin = { id: null }; // where the map is saved; goes back and forth with undo
    this.undoStack = [];
    this.redoStack = [];
    this.load(scenario);
  }

  /** An empty field with two players and nothing on it. */
  static blank(size = 64, ground = T.GRASS) {
    return {
      format: SCENARIO_FORMAT,
      name: 'My map',
      description: '',
      size,
      season: 'summer',
      tiles: packBytes(new Uint8Array(size * size).fill(ground)),
      players: [newPlayer(0), newPlayer(1)],
      entities: [],
      regions: [],
      triggers: [],
      elimination: true,
      reveal: false,
    };
  }

  /** The kind of map the game makes for a quick battle, ready to change. */
  static random(size, players, map = 'mainland', seed = Math.floor(Math.random() * 2 ** 31)) {
    const list = Array.from({ length: players }, (_, i) => newPlayer(i));
    const g = new Game({ seed, map, mapSize: size, players: list.map((p) => ({ ...p, controller: 'idle' })) });
    const entities = [
      ...g.buildings.map((b) => ({ type: b.type, owner: b.owner, x: b.x, y: b.y, ...(b.type === 'goldmine' ? { gold: b.gold } : b.oil ? { oil: b.oil } : {}) })),
      ...g.units.map((u) => ({ type: u.type, owner: u.owner, x: u.tx, y: u.ty })),
    ];
    return { ...EditorDoc.blank(size), players: list, tiles: packBytes(g.map.tiles), entities };
  }

  load(s) {
    const { tiles, ...rest } = JSON.parse(JSON.stringify(s));
    Object.assign(this, { season: 'summer' }, rest);
    this.score = { counter: '', label: '', ...rest.score };
    this.tiles = unpackBytes(tiles, s.size * s.size);
  }

  /** The map as a scenario, just as it stands. */
  toScenario() {
    const { name, description, size, season, players, entities, regions, triggers, elimination, reveal, score } = this;
    return JSON.parse(JSON.stringify({ format: SCENARIO_FORMAT, name, description, size, season, tiles: packBytes(this.tiles), players, entities, regions, triggers, elimination, reveal, score }));
  }

  /** Tidied for playing, with a list of things the author should look at. */
  check() {
    return checkScenario(this.toScenario(), { unfinished: true });
  }

  // ---- undo -------------------------------------------------------------------

  /** Call before a change (once per brush stroke). */
  mark() {
    this.undoStack.push(this.step());
    if (this.undoStack.length > UNDO_STEPS) this.undoStack.shift();
    this.redoStack.length = 0;
  }

  undo() {
    return this.swap(this.undoStack, this.redoStack);
  }

  redo() {
    return this.swap(this.redoStack, this.undoStack);
  }

  step() {
    return { scenario: this.toScenario(), origin: this.origin };
  }

  swap(from, to) {
    if (!from.length) return false;
    to.push(this.step());
    const { scenario, origin } = from.pop();
    this.load(scenario);
    this.origin = origin;
    return true;
  }

  /** Starts over with another map, saved as `id`; undo brings the old one back. */
  replace(scenario, id = null) {
    this.mark();
    this.load(scenario);
    this.origin = { id };
  }

  // ---- terrain ----------------------------------------------------------------

  inside(x, y) {
    return x >= 0 && y >= 0 && x < this.size && y < this.size;
  }

  get(x, y) {
    return this.tiles[y * this.size + x];
  }

  /** Changes one tile, unless something stands there that needs the ground as it is. */
  setTile(x, y, type) {
    if (!this.inside(x, y) || this.get(x, y) === type) return;
    const e = this.entityAt(x, y);
    if (e && !suits(e.type, type)) return;
    this.tiles[y * this.size + x] = type;
  }

  /** Paints a round brush, `brush` tiles across. */
  paint(cx, cy, brush, type) {
    const lo = -Math.floor((brush - 1) / 2);
    const mid = (brush - 1) / 2 + lo;
    const r = brush / 2;
    for (let dy = lo; dy < lo + brush; dy++) {
      for (let dx = lo; dx < lo + brush; dx++) {
        if ((dx - mid) ** 2 + (dy - mid) ** 2 <= r * r) this.setTile(cx + dx, cy + dy, type);
      }
    }
  }

  /** Paints along a line, so that quick strokes leave no gaps. */
  stroke(x0, y0, x1, y1, brush, type) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) this.paint(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), brush, type);
  }

  /** Repaints the whole patch of one kind of ground around a tile. */
  fill(x, y, type) {
    const from = this.get(x, y);
    if (!this.inside(x, y) || from === type) return;
    const { size } = this;
    const seen = new Uint8Array(size * size);
    const queue = [y * size + x];
    seen[queue[0]] = 1;
    while (queue.length) {
      const i = queue.pop();
      const tx = i % size;
      const ty = (i / size) | 0;
      this.setTile(tx, ty, type);
      for (const [nx, ny] of [[tx + 1, ty], [tx - 1, ty], [tx, ty + 1], [tx, ty - 1]]) {
        const j = ny * size + nx;
        if (!this.inside(nx, ny) || seen[j] || this.tiles[j] !== from) continue;
        seen[j] = 1;
        queue.push(j);
      }
    }
  }

  // ---- units and buildings ------------------------------------------------------

  sizeOf(type) {
    return UNITS[type] ? 1 : BUILDINGS[type].size;
  }

  entityAt(x, y) {
    return this.entities.find((e) => {
      const s = this.sizeOf(e.type);
      return x >= e.x && y >= e.y && x < e.x + s && y < e.y + s;
    });
  }

  /** Whether this tile could be part of the place where such a unit or building stands. */
  tileFree(type, x, y, except = null) {
    if (!this.inside(x, y) || !suits(type, this.get(x, y))) return false;
    const e = this.entityAt(x, y);
    return !e || e === except;
  }

  canPlace(type, x, y, except = null) {
    const s = this.sizeOf(type);
    let wet = 0;
    for (let ty = y; ty < y + s; ty++) {
      for (let tx = x; tx < x + s; tx++) {
        if (!this.tileFree(type, tx, ty, except)) return false;
        if (this.get(tx, ty) === T.WATER) wet++;
      }
    }
    return BUILDINGS[type]?.site !== 'shore' || (wet > 0 && wet < s * s);
  }

  place(type, owner, x, y) {
    if (!this.canPlace(type, x, y)) return null;
    const e = { type, owner: BUILDINGS[type]?.neutral ? NEUTRAL : owner, x, y };
    if (type === 'goldmine') e.gold = MINE_GOLD;
    if (type === 'oilpatch' || type === 'oilplatform') e.oil = PATCH_OIL;
    this.entities.push(e);
    return e;
  }

  move(e, x, y) {
    if (!this.canPlace(e.type, x, y, e)) return false;
    e.x = x;
    e.y = y;
    return true;
  }

  remove(e) {
    this.entities = this.entities.filter((x) => x !== e);
  }

  // ---- players, regions, triggers -------------------------------------------------

  /** Changes how many sides there are; what belonged to removed ones goes too. */
  setPlayerCount(n) {
    while (this.players.length < n) this.players.push({ ...newPlayer(this.players.length), ...(this.players.length === 4 ? { controller: 'idle' } : {}) });
    this.players.length = n;
    this.entities = this.entities.filter((e) => e.owner < n);
  }

  addRegion(x0, y0, x1, y1) {
    const x = Math.min(x0, x1);
    const y = Math.min(y0, y1);
    let n = this.regions.length + 1;
    while (this.regions.some((r) => r.name === `region ${n}`)) n++;
    const r = { name: `region ${n}`, x, y, w: Math.abs(x1 - x0) + 1, h: Math.abs(y1 - y0) + 1 };
    this.regions.push(r);
    return r;
  }

  /** Renames a region everywhere it is used. */
  renameRegion(r, name) {
    if (!name || this.regions.some((x) => x !== r && x.name === name)) return false;
    for (const t of this.triggers) {
      for (const [kinds, list] of [[CONDITIONS, t.when], [ACTIONS, t.then]]) {
        for (const part of list) {
          for (const [key, kind] of Object.entries(kinds[part.type].fields)) if (kind === 'region' && part[key] === r.name) part[key] = name;
        }
      }
    }
    r.name = name;
    return true;
  }

  addTrigger() {
    const t = { name: `Trigger ${this.triggers.length + 1}`, each: false, repeat: false, when: [newPart(CONDITIONS, 'time', this.regions)], then: [newPart(ACTIONS, 'say', this.regions)] };
    this.triggers.push(t);
    return t;
  }
}
