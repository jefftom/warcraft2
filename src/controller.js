// Player input: camera, selection, control groups, the command card and
// turning clicks into game commands.

import { TILE, NEUTRAL, BUILD_MENU, BUILD_MENU_2, SPELLS, TEAM_COLORS, TRADE } from './config.js';
import { refuseCommand } from './commands.js';
import { SIGNAL } from './colors.js';
import { herdOf } from './critters.js';
import { TouchInput } from './touch.js';
import { MAX_PLANS } from './unit.js';
import { lineOfTiles } from './util.js';
import { isEntityVisible } from './visibility.js';

const SCROLL_SPEED = 900;
export const GRID = ['KeyQ', 'KeyW', 'KeyE', 'KeyA', 'KeyS', 'KeyD', 'KeyZ', 'KeyX', 'KeyC']; // the key for each place on the command card
const EDGE = 10;
const TURN = 0.006; // radians for a pixel of the mouse
const MAX_LINE = 48; // tiles of wall in one go
export const RESEARCH_GLYPHS = { weapons: 'upWeapons', armor: 'upArmor', lore: 'upLore' };

// What a right-click turns into -> the colour of the marker where it lands.
const MARKS = { harvest: '#ffd84a', repair: '#ffd84a', board: '#6ad0ff', unload: '#6ad0ff' };
const markColor = (what) => (what === 'attack' ? SIGNAL.strike : MARKS[what] || SIGNAL.go);

export class Controller {
  // `view` is the active renderer: it owns the camera and knows how to pick
  // things on screen (see the view interface in renderer.js).
  constructor(game, canvas, minimapCanvas, audio, view) {
    this.game = game;
    this.view = view;
    this.canvas = canvas;
    this.minimapCanvas = minimapCanvas;
    this.audio = audio;
    this.selection = [];
    this.mode = null; // { type: 'target', cmd } | { type: 'place', btype }
    this.wallFrom = null; // where a line of wall being laid begins
    this.menu = 'main';
    this.groups = new Map();
    this.lastGroupKey = { key: null, time: 0 };
    this.markers = [];
    this.alerts = [];
    this.hover = null;
    this.mouse = { x: 0, y: 0, cx: -1, cy: -1, inside: false, inWindow: false };
    this.drag = null;
    this.keys = new Set();
    this.lastClick = { id: 0, time: 0 };
    this.viewW = 800;
    this.viewH = 600;
    this.enabled = true;
    this.buttons = null; // the names of a game controller's buttons, while one is in use (pad.js)
    this.watching = null; // in a replay: what the space bar does. There are no orders to give
    this.isPaused = () => false; // a menu is open in front of the game
    this.onMessage = () => {};
    this.onMenu = () => {};
    this.onTouch = () => {};
    this.minimapDrag = false;
    this.panDrag = null; // the middle button drags the map along
    this.options = { keys: 'names', scroll: 1, edges: true };
    this.keyNames = 'QWEASDZXC'; // what is written on the keys of the grid
    this.lastIdle = 0;
    this.lastAlarm = null;

    this.seeAs(game.localPlayer);
    // Where orders go: straight into the game, or to everyone over the network.
    this.send = (cmd) => game.issue(this.me, cmd);

    const home = game.homeTile(this.me);
    this.home = { x: (home.x + 0.5) * TILE, y: (home.y + 0.5) * TILE };
    this.centered = false;
    this.bind();
  }

  /** Whose side this is. It changes only in replays. */
  seeAs(player) {
    this.me = player;
    this.faction = this.game.players[player].faction;
    this.defs = this.game.defs(player);
  }

  // ---- orders ------------------------------------------------------------

  /** Sends an order, unless the game would turn it down; then says why. */
  order(cmd) {
    if (this.watching) return false;
    const why = refuseCommand(this.game, this.me, cmd);
    if (why) {
      this.game.message(this.me, ...why);
      return false;
    }
    this.send(cmd);
    return true;
  }

  // The first unit of the group answers for all of them.
  answer(units, attack = false) {
    if (units.length) this.audio.ordered(units[0], attack);
    else this.audio.play('ack');
  }

  // ---- camera ----------------------------------------------------------

  setViewSize(w, h) {
    this.viewW = w;
    this.viewH = h;
    if (!this.centered) {
      this.centered = true;
      this.centerOn(this.home.x, this.home.y);
    }
  }

  centerOn(px, py) {
    this.view.centerOn(px, py);
  }

  update(dt) {
    let dx = 0;
    let dy = 0;
    if (this.enabled) {
      if (this.keys.has('ArrowLeft')) dx -= 1;
      if (this.keys.has('ArrowRight')) dx += 1;
      if (this.keys.has('ArrowUp')) dy -= 1;
      if (this.keys.has('ArrowDown')) dy += 1;
      if (this.options.edges && this.mouse.inWindow && !this.panDrag && !this.drag && !this.minimapDrag) {
        // The edge zones extend past the battlefield into the page margins,
        // except on the left where the console sits.
        const { x, y } = this.mouse;
        const inX = x >= 0 && x <= this.viewW;
        const inY = y >= 0 && y <= this.viewH;
        if (inY && x >= 0 && x < EDGE) dx -= 1;
        if (inY && x > this.viewW - EDGE) dx += 1;
        if (inX && y < EDGE && y > -80) dy -= 1;
        if (inX && y > this.viewH - EDGE) dy += 1;
      }
    }
    const step = SCROLL_SPEED * this.options.scroll * dt;
    if (dx || dy) this.view.panBy(dx * step, dy * step);
    for (const m of this.markers) m.t += dt;
    this.markers = this.markers.filter((m) => m.t < m.life);
    for (const a of this.alerts) a.t += dt;
    this.alerts = this.alerts.filter((a) => a.t < 4);
    this.pruneSelection();
    this.updateHover();
  }

  // Everything a renderer needs to draw this frame besides the game itself.
  frame(time, dt = 0) {
    return {
      time,
      dt,
      selection: new Set(this.selection),
      hover: this.hover,
      markers: [...this.markers, ...this.planMarks()],
      alerts: this.alerts,
      dragRect: this.dragRect(),
      placement: this.placementPreview(),
      aim: this.aim(),
    };
  }

  /** Where the picked units will go after what they are doing now. */
  planMarks() {
    const marks = new Map();
    for (const u of this.ownSelectedUnits()) {
      if (!u.plans.length && !['patrol', 'explore'].includes(u.order?.type)) continue;
      for (const o of [u.order, ...u.plans]) {
        const t = o.target || o.mine ? this.game.get(o.target || o.mine) : null;
        const half = o.type === 'build' ? this.defs.buildings[o.btype].size / 2 : 0.5;
        const at = t ? { x: t.px ?? t.x, y: t.py ?? t.y } : { x: ((o.tx ?? o.x) + half) * TILE, y: ((o.ty ?? o.y) + half) * TILE };
        const color = markColor(o.type === 'attackMove' || o.type === 'patrol' ? 'attack' : o.type);
        marks.set(`${at.x},${at.y}`, { ...at, color, t: 0.55, life: 1 });
        if (o.type === 'patrol') marks.set(`${o.backX},${o.backY}`, { x: (o.backX + 0.5) * TILE, y: (o.backY + 0.5) * TILE, color, t: 0.55, life: 1 });
      }
      if (marks.size > 40) break;
    }
    return [...marks.values()].filter((m) => Number.isFinite(m.x + m.y));
  }

  // ---- selection --------------------------------------------------------

  selected() {
    return this.selection.map((id) => this.game.get(id)).filter(Boolean);
  }

  ownSelectedUnits() {
    if (this.watching) return [];
    return this.selected().filter((e) => e.kind === 'unit' && e.owner === this.me && !e.hidden);
  }

  /** Workers stay picked while they raise a piece of wall: the next line may follow at once. */
  atWall(u) {
    return u.owner === this.me && u.order?.type === 'construct' && !!this.game.get(u.inside)?.def.wall;
  }

  /** The one building of ours that is picked, if new units can come out of it. */
  ownBuilding() {
    const [b, ...more] = this.selected();
    return b && !more.length && b.kind === 'building' && b.owner === this.me && b.def.trains ? b : null;
  }

  /** Every fighter of ours on the map. */
  selectArmy() {
    const army = this.game.units.filter((u) => u.owner === this.me && u.isMilitary && !u.hidden && !u.dead);
    if (army.length) this.setSelection(army);
    else this.say('No fighters yet.');
  }

  /** Takes back whatever is going on: an aim, a page of the command card, the selection. */
  stepBack() {
    if (this.mode) this.cancelMode();
    else if (this.menu !== 'main') this.menu = 'main';
    else this.setSelection([]);
  }

  pruneSelection() {
    const before = this.selection.length;
    this.selection = this.selection.filter((id) => {
      const e = this.game.get(id);
      return e && !e.dead && (!e.hidden || this.atWall(e)) && (e.owner === this.me || isEntityVisible(this.game, e));
    });
    if (before !== this.selection.length && this.selection.length === 0) {
      this.menu = 'main';
      this.cancelMode();
    }
  }

  setSelection(entities, add = false) {
    const ids = entities.map((e) => e.id);
    if (add) {
      for (const id of ids) if (!this.selection.includes(id)) this.selection.push(id);
    } else {
      this.selection = ids;
    }
    this.menu = 'main';
    this.cancelMode();
    const own = entities.filter((e) => e.owner === this.me);
    if (!own.length) return;
    // Workers only speak for a mixed group if there is nobody else.
    const speaker = own.find((e) => e.isMilitary) || own[0];
    if (speaker.kind === 'unit') this.audio.selected(speaker);
    else this.audio.play('select');
  }

  pickAt(sx, sy) {
    return this.view.pick(sx, sy);
  }

  boxSelect(x0, y0, x1, y1, add) {
    const units = this.view.unitsInRect(x0, y0, x1, y1).filter((u) => (u.owner === this.me || (this.watching && isEntityVisible(this.game, u))) && !u.hidden && !u.dead);
    if (units.length) {
      this.setSelection(units, add);
    } else if (!add) {
      const e = this.pickAt((x0 + x1) / 2, (y0 + y1) / 2);
      this.setSelection(e ? [e] : []);
    }
  }

  selectSameType(e) {
    const g = this.game;
    const list = (e.kind === 'unit' ? g.units : g.buildings).filter(
      (o) =>
        o.owner === e.owner &&
        o.type === e.type &&
        !o.hidden &&
        !o.dead &&
        this.view.isOnScreen(o.kind === 'unit' ? o.x : o.px, o.kind === 'unit' ? o.y : o.py),
    );
    this.setSelection(e.kind === 'unit' ? list : [e]);
  }

  // ---- input binding ---------------------------------------------------------

  bind() {
    this.abort = new AbortController();
    const opt = { signal: this.abort.signal };
    const c = this.canvas;
    c.addEventListener('contextmenu', (e) => e.preventDefault(), opt);
    c.addEventListener('mousedown', (e) => this.onMouseDown(e), opt);
    window.addEventListener('mousemove', (e) => this.onMouseMove(e), opt);
    window.addEventListener('mouseup', (e) => this.onMouseUp(e), opt);
    document.addEventListener(
      'mouseout',
      (e) => {
        if (!e.relatedTarget) this.mouse.inWindow = false;
      },
      opt,
    );
    c.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        if (!this.enabled) return;
        this.view.wheel(e.deltaX, e.deltaY);
      },
      { passive: false, signal: this.abort.signal },
    );

    const mm = this.minimapCanvas;
    mm.addEventListener('contextmenu', (e) => e.preventDefault(), opt);
    mm.addEventListener(
      'mousedown',
      (e) => {
        if (!this.enabled) return;
        const p = this.minimapPoint(e);
        if (e.button === 2) {
          const units = this.ownSelectedUnits();
          if (units.length) {
            this.order({ t: 'move', ids: units.map((u) => u.id), x: Math.floor(p.x / TILE), y: Math.floor(p.y / TILE), queue: e.shiftKey });
            this.answer(units);
          }
          return;
        }
        if (this.mode && this.mode.type === 'target') {
          this.executeTarget(p.x, p.y, null, e.shiftKey);
          return;
        }
        if (e.altKey && this.friends().length) {
          this.point(p.x, p.y);
          return;
        }
        this.minimapDrag = true;
        this.centerOn(p.x, p.y);
      },
      opt,
    );

    this.touch = new TouchInput(this, () => this.onTouch());
    window.addEventListener('keydown', (e) => this.onKeyDown(e), opt);
    window.addEventListener('keyup', (e) => this.keys.delete(e.key), opt);
    window.addEventListener('blur', () => this.keys.clear(), opt);
  }

  dispose() {
    this.abort.abort();
  }

  minimapPoint(e) {
    const r = this.minimapCanvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * this.game.map.w * TILE;
    const y = ((e.clientY - r.top) / r.height) * this.game.map.h * TILE;
    return { x, y };
  }

  canvasPoint(e) {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  onMouseDown(e) {
    if (!this.enabled) return;
    this.audio.unlock();
    const p = this.canvasPoint(e);
    if (e.button === 2) {
      if (this.mode) {
        this.cancelMode();
        return;
      }
      this.rightClick(p.x, p.y, e.shiftKey);
      return;
    }
    if (e.button === 1) {
      this.panDrag = { x: e.clientX, y: e.clientY, turn: e.ctrlKey || e.metaKey || e.altKey };
      e.preventDefault();
      return;
    }
    if (e.button !== 0) return;
    if (this.mode && this.mode.type === 'place') {
      if (!this.startWall()) this.tryPlace(e.shiftKey);
      return;
    }
    if (this.mode && this.mode.type === 'target') {
      const w = this.view.screenToWorld(p.x, p.y);
      if (w) this.executeTarget(w.x, w.y, this.pickAt(p.x, p.y), e.shiftKey);
      return;
    }
    if (e.altKey && this.friends().length) {
      const w = this.view.screenToWorld(p.x, p.y);
      if (w) this.point(w.x, w.y);
      return;
    }
    this.drag = { x0: p.x, y0: p.y, x1: p.x, y1: p.y, shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey };
  }

  onMouseMove(e) {
    const p = this.canvasPoint(e);
    this.mouse.x = p.x;
    this.mouse.y = p.y;
    this.mouse.cx = e.clientX;
    this.mouse.cy = e.clientY;
    this.mouse.inWindow = true;
    this.mouse.inside = p.x >= 0 && p.y >= 0 && p.x < this.viewW && p.y < this.viewH;
    if (this.drag) {
      this.drag.x1 = p.x;
      this.drag.y1 = p.y;
    }
    if (this.panDrag) {
      const { x, y, turn } = this.panDrag;
      if (turn) this.view.turnBy((x - e.clientX) * TURN);
      else this.view.panBy(x - e.clientX, y - e.clientY);
      this.panDrag = { x: e.clientX, y: e.clientY, turn };
    }
    if (this.minimapDrag) {
      const mp = this.minimapPoint(e);
      this.centerOn(mp.x, mp.y);
    }
  }

  onMouseUp(e) {
    this.minimapDrag = false;
    if (e.button === 1) this.panDrag = null;
    if (this.wallFrom && e.button === 0) return void this.tryPlace();
    if (!this.drag || e.button !== 0) return;
    const d = this.drag;
    this.drag = null;
    if (Math.abs(d.x1 - d.x0) > 5 || Math.abs(d.y1 - d.y0) > 5) {
      this.boxSelect(d.x0, d.y0, d.x1, d.y1, d.shift);
      return;
    }
    const ent = this.pickAt(d.x0, d.y0);
    if (!ent) {
      const spot = this.view.screenToWorld(d.x0, d.y0);
      const herd = herdOf(this.game);
      if (spot && herd.poke(spot.x, spot.y)) this.audio.play(herd.kind);
      if (!d.shift) this.setSelection([]);
      return;
    }
    const now = performance.now();
    const double = this.lastClick.id === ent.id && now - this.lastClick.time < 350;
    this.lastClick = { id: ent.id, time: now };
    if ((double || d.ctrl) && (ent.owner === this.me || this.watching)) {
      this.selectSameType(ent);
      return;
    }
    if (d.shift && ent.owner === this.me && ent.kind === 'unit') {
      const sel = this.selected();
      if (sel.some((s) => s.owner !== this.me || s.kind !== 'unit')) {
        this.setSelection([ent]);
      } else if (this.selection.includes(ent.id)) {
        this.selection = this.selection.filter((id) => id !== ent.id);
      } else {
        this.setSelection([ent], true);
      }
      return;
    }
    this.setSelection([ent]);
  }

  /** With `queue`, the order comes after what the units are doing. */
  rightClick(sx, sy, queue = false) {
    if (this.watching) return;
    const g = this.game;
    const w = this.view.screenToWorld(sx, sy);
    if (!w) return;
    const wx = w.x;
    const wy = w.y;
    const tx = Math.floor(wx / TILE);
    const ty = Math.floor(wy / TILE);
    if (!g.map.inBounds(tx, ty)) return;
    const target = this.pickAt(sx, sy);
    const units = this.ownSelectedUnits();
    if (units.length) {
      const what = g.smartKind(units, tx, ty, target);
      this.order({ t: 'smart', ids: units.map((u) => u.id), x: tx, y: ty, target: target ? target.id : 0, queue });
      const color = markColor(what);
      this.addMarker(target ? (target.kind === 'building' ? target.px : target.x) : wx, target ? (target.kind === 'building' ? target.py : target.y) : wy, color);
      this.answer(units, what === 'attack');
      return;
    }
    const b = this.ownBuilding();
    if (b) {
      this.order({ t: 'rally', id: b.id, x: tx, y: ty, target: target ? target.id : 0 });
      this.addMarker(wx, wy, SIGNAL.go);
      this.audio.play('ack');
    }
  }

  addMarker(x, y, color) {
    this.markers.push({ x, y, color, t: 0, life: 0.6 });
  }

  /** Everybody else on our side who is still in the game. */
  friends() {
    const { players } = this.game;
    return this.watching ? [] : players.filter((p) => p.id !== this.me && p.team === players[this.me].team && !p.defeated && (p.controller === 'ai' || p.controller === 'human'));
  }

  /** The next click shows our allies a spot. */
  startPointing() {
    if (this.watching) return;
    this.cancelMode();
    if (this.friends().length) this.mode = { type: 'target', cmd: 'point' };
    else this.say('There is nobody on your side to show it to.');
  }

  point(wx, wy) {
    const x = Math.floor(wx / TILE);
    const y = Math.floor(wy / TILE);
    if (this.game.map.inBounds(x, y)) this.order({ t: 'point', x, y });
  }

  /** A spot that somebody on our side points at. */
  showPoint(e) {
    const color = TEAM_COLORS[e.owner].light;
    for (let i = 0; i < 4; i++) this.markers.push({ x: e.x, y: e.y, color, t: -0.7 * i, life: 1.1, size: 3 });
    this.alerts.push({ x: e.x, y: e.y, t: 0, color });
    this.lastAlarm = { x: e.x, y: e.y };
  }

  cancelMode() {
    this.mode = null;
    this.wallFrom = null;
  }

  executeTarget(wx, wy, target, keep) {
    const g = this.game;
    const tx = Math.floor(wx / TILE);
    const ty = Math.floor(wy / TILE);
    if (!g.map.inBounds(tx, ty)) return;
    if (this.mode.cmd === 'point') {
      this.point(wx, wy);
      if (!keep) this.cancelMode();
      return;
    }
    const units = this.ownSelectedUnits();
    const ids = units.map((u) => u.id);
    const at = { x: tx, y: ty, target: target ? target.id : 0, queue: !!keep };
    const { cmd } = this.mode;
    let color = SIGNAL.go;
    if (cmd === 'move') {
      if (target && target.owner !== NEUTRAL && target !== units[0]) this.order({ t: 'follow', ids, ...at });
      else this.order({ t: 'move', ids, ...at });
    } else if (cmd === 'attack') {
      color = SIGNAL.strike;
      if (target && g.isHostile({ owner: this.me }, target)) this.order({ t: 'attack', ids, ...at });
      else this.order({ t: 'move', ids, ...at, attack: true });
    } else if (cmd === 'blast') {
      color = SIGNAL.strike;
      if (target && g.isHostile({ owner: this.me }, target)) this.order({ t: 'attack', ids: units.filter((u) => u.isBomb).map((u) => u.id), ...at });
      else this.order({ t: 'blast', ids, ...at });
    } else if (cmd === 'patrol') {
      color = SIGNAL.strike;
      this.order({ t: 'patrol', ids, ...at });
    } else if (cmd === 'repair') {
      if (!g.canRepair(this.me, target)) {
        this.say('Target a damaged building, ship or siege engine.');
        return;
      }
      color = MARKS.repair;
      this.order({ t: 'repair', ids, ...at });
    } else if (cmd === 'harvest') {
      color = MARKS.harvest;
      if (target && target.type === 'goldmine') this.order({ t: 'gold', ids, ...at });
      else if (target && target.type === 'oilplatform' && target.owner === this.me) this.order({ t: 'oil', ids, ...at });
      else if (g.map.isTree(tx, ty)) this.order({ t: 'wood', ids, ...at });
      else {
        this.say(units.some((u) => u.isWorker) ? 'Target a gold mine or trees.' : 'Target one of your oil platforms.');
        return;
      }
    } else if (cmd === 'unload') {
      color = MARKS.unload;
      this.order({ t: 'unload', ids, ...at });
    } else if (cmd === 'cast') {
      color = '#c79bff';
      const hero = units.find((u) => u.def.ability && !(u.recharge > 0));
      if (hero) this.cast(hero, tx, ty);
      this.addMarker(wx, wy, color);
      this.cancelMode();
      return;
    } else if (cmd.startsWith('spell-')) {
      const id = cmd.slice(6);
      const s = SPELLS[id];
      const able = units.filter((u) => u.def.spells?.includes(id) && !g.refuseSpell(u, id));
      if (!able.length) return this.cancelMode();
      const u = able.reduce((a, b) => (b.mana > a.mana ? b : a));
      if (s.target !== 'ground' && !g.spellFits(u, s, target)) {
        this.say(s.target === 'foe' ? 'Target an enemy on land, but no hero.' : s.heal ? 'Target a wounded friend.' : 'Target a friendly soldier.');
        return;
      }
      this.order({ t: 'cast', ids: [u.id], spell: id, ...at });
      this.addMarker(target && s.target !== 'ground' ? target.x : wx, target && s.target !== 'ground' ? target.y : wy, '#c79bff');
      this.answer([u], s.target !== 'friend');
      if (!keep) this.cancelMode();
      return;
    } else if (cmd === 'rally') {
      const b = this.selected()[0];
      if (b && b.kind === 'building') this.order({ t: 'rally', id: b.id, ...at });
    }
    this.addMarker(wx, wy, color);
    this.answer(units, cmd === 'attack' || cmd === 'blast');
    if (!keep) this.cancelMode();
  }

  /** The area that the ability or spell being aimed would hit: { x, y, radius } in world units, or null. */
  aim() {
    const { mode } = this;
    if (mode?.type !== 'target') return null;
    let radius = 0;
    if (mode.cmd === 'cast') radius = this.ownSelectedUnits().find((u) => u.def.ability && !(u.recharge > 0))?.def.ability.radius;
    else if (mode.cmd === 'blast') radius = this.ownSelectedUnits().find((u) => u.isBomb)?.def.bomb.radius;
    else if (mode.cmd.startsWith('spell-')) radius = SPELLS[mode.cmd.slice(6)].radius;
    const w = radius && this.mouse.inside ? this.view.screenToWorld(this.mouse.x, this.mouse.y) : null;
    return w && { x: (Math.floor(w.x / TILE) + 0.5) * TILE, y: (Math.floor(w.y / TILE) + 0.5) * TILE, radius: radius * TILE };
  }

  cast(hero, x, y) {
    this.order({ t: 'cast', ids: [hero.id], x, y });
    this.audio.casts(hero);
  }

  // ---- placement ---------------------------------------------------------------

  placementPreview() {
    if (!this.mode || this.mode.type !== 'place') return null;
    const g = this.game;
    const def = this.defs.buildings[this.mode.btype];
    const w = this.view.screenToWorld(this.mouse.x, this.mouse.y);
    if (!w) return null;
    let x = Math.floor(w.x / TILE) - Math.floor((def.size - 1) / 2);
    let y = Math.floor(w.y / TILE) - Math.floor((def.size - 1) / 2);
    const builder = this.ownSelectedUnits().find((u) => this.canBuild(u, this.mode.btype));
    const seen = (tx, ty) => g.map.inBounds(tx, ty) && g.fog.isExplored(tx, ty);
    if (def.site === 'oil') {
      // Platforms sit exactly on a patch, so jump to one that is close.
      const patch = g.buildings.find((b) => b.type === 'oilpatch' && !b.dead && Math.abs(b.x - x) <= 2 && Math.abs(b.y - y) <= 2 && seen(b.x + 1, b.y + 1));
      if (patch) ({ x, y } = patch);
      return { type: this.mode.btype, x, y, tileOk: () => !!patch };
    }
    const clear = (tx, ty) => {
      if (!seen(tx, ty) || g.buildingAt(tx, ty)) return false;
      const u = g.unitAt(tx, ty);
      // Someone hidden by the fog is no reason to turn red: that would give them away.
      return !u || u === builder || u.owner === this.me || !isEntityVisible(g, u);
    };
    if (def.site === 'shore') {
      // A shipyard needs its place as a whole: every tile shows the same answer
      // unless something stands in the way.
      const at = g.canPlace(this.mode.btype, this.me, x, y, builder);
      const coast = at.ok || at.reason !== 'site';
      return { type: this.mode.btype, x, y, tileOk: (tx, ty) => coast && clear(tx, ty) && (g.map.isSea(tx, ty) || g.map.isBuildable(tx, ty)) };
    }
    const tileOk = (tx, ty) => clear(tx, ty) && g.map.isBuildable(tx, ty);
    if (!def.wall) return { type: this.mode.btype, x, y, tileOk };
    return { type: this.mode.btype, x, y, tileOk, cells: lineOfTiles(this.wallFrom || { x, y }, { x, y }).slice(0, MAX_LINE) };
  }

  /** While a wall is being placed: the line begins here and is laid by `tryPlace`. */
  startWall() {
    if (this.mode?.type !== 'place' || !this.defs.buildings[this.mode.btype].wall) return false;
    const pl = this.placementPreview();
    this.wallFrom = pl && { x: pl.x, y: pl.y };
    return true;
  }

  /**
   * Shares a line of wall out among the workers: each takes a stretch of it and begins at
   * the end that is closer. The mode stays on, for the next line.
   */
  layWall({ type, cells, tileOk }, workers) {
    const { me, game } = this;
    const { cost } = this.defs.buildings[type];
    const planned = new Set(game.units.filter((u) => u.owner === me).flatMap((u) => [u.order, ...u.plans]).filter((o) => o?.type === 'build').map((o) => `${o.x},${o.y}`));
    const fits = cells.filter((c) => tileOk(c.x, c.y));
    const open = fits.filter((c) => !planned.has(`${c.x},${c.y}`));
    if (fits.length && !open.length) return true; // all of it is planned
    const { gold, wood } = game.players[me];
    const crew = workers.filter((u) => u.plans.length < MAX_PLANS);
    const most = Math.min(Math.floor(gold / cost.gold), Math.floor(wood / cost.wood), crew.reduce((n, u) => n + MAX_PLANS - u.plans.length, 0));
    // Asked for one all the same, the rules say what is wrong.
    if (!open.length || most < 1) return this.order({ t: 'build', ids: [workers[0].id], type, ...(open[0] || cells.at(-1)), queue: true });
    const line = open.slice(0, most);
    const far = (u, c) => Math.hypot(u.tx - c.x, u.ty - c.y);
    const busy = [];
    for (let at = 0; at < line.length && crew.length; ) {
      const share = Math.ceil((line.length - at) / crew.length);
      const [a, b] = [line[at], line[Math.min(line.length, at + share) - 1]];
      crew.sort((u, v) => Math.min(far(u, a), far(u, b)) - Math.min(far(v, a), far(v, b)));
      const u = crew.shift();
      const stretch = line.slice(at, at + Math.min(share, MAX_PLANS - u.plans.length));
      at += stretch.length;
      if (far(u, b) < far(u, a)) stretch.reverse();
      for (const c of stretch) if (!this.order({ t: 'build', ids: [u.id], type, x: c.x, y: c.y, queue: true })) break;
      busy.push(u);
    }
    this.answer(busy);
    for (const c of [line[0], line.at(-1)]) this.addMarker((c.x + 0.5) * TILE, (c.y + 0.5) * TILE, SIGNAL.go);
    return true;
  }

  // Tankers build platforms, workers everything else.
  canBuild(u, type) {
    return this.defs.buildings[type].site === 'oil' ? u.isTanker : u.isWorker;
  }

  tryPlace(keep) {
    if (!this.mode) return this.cancelMode();
    const pl = this.placementPreview();
    const able = (u) => u.kind === 'unit' && u.owner === this.me && (!u.hidden || this.atWall(u)) && this.canBuild(u, this.mode.btype);
    const workers = this.watching ? [] : this.selected().filter(able);
    if (!pl || !workers.length) {
      this.cancelMode();
      return;
    }
    if (pl.cells) {
      this.wallFrom = null;
      this.layWall(pl, workers);
      return;
    }
    const { size } = this.defs.buildings[pl.type];
    const cx = pl.x + size / 2;
    const cy = pl.y + size / 2;
    workers.sort((a, b) => Math.hypot(a.tx - cx, a.ty - cy) - Math.hypot(b.tx - cx, b.ty - cy));
    // Whoever has the least to build already; with Shift, it can wait its turn.
    const jobs = (u) => [u.order, ...u.plans].filter((o) => o?.type === 'build').length;
    const builder = workers.reduce((a, b) => (jobs(b) < jobs(a) ? b : a));
    if (this.order({ t: 'build', ids: [builder.id], type: pl.type, x: pl.x, y: pl.y, queue: !!keep || builder.hidden })) {
      this.answer([builder]);
      this.addMarker((pl.x + size / 2) * TILE, (pl.y + size / 2) * TILE, SIGNAL.go);
      if (!keep) {
        this.cancelMode();
        this.menu = 'main';
      }
    }
  }

  dragRect() {
    const d = this.drag;
    if (!d || (Math.abs(d.x1 - d.x0) <= 5 && Math.abs(d.y1 - d.y0) <= 5)) return null;
    return { x: Math.min(d.x0, d.x1), y: Math.min(d.y0, d.y1), w: Math.abs(d.x1 - d.x0), h: Math.abs(d.y1 - d.y0) };
  }

  updateHover() {
    if (!this.mouse.inside || this.drag) {
      this.hover = null;
    } else {
      this.hover = this.pickAt(this.mouse.x, this.mouse.y);
    }
    let cursor = 'default';
    if (this.mode && this.mode.type === 'target') cursor = 'crosshair';
    else if (this.mode && this.mode.type === 'place') cursor = 'copy';
    else if (this.hover && this.ownSelectedUnits().length) {
      if (this.game.isHostile({ owner: this.me }, this.hover)) cursor = 'crosshair';
      else cursor = 'pointer';
    }
    if (this.canvas.style.cursor !== cursor) this.canvas.style.cursor = cursor;
  }

  // ---- keyboard -----------------------------------------------------------------

  onKeyDown(e) {
    if (!this.enabled) {
      if (e.key === 'Escape') this.onMenu();
      return;
    }
    if (this.isPaused()) {
      if (e.key === 'Escape') this.onMenu();
      return;
    }
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    this.audio.unlock();
    const key = e.key;
    if (key.startsWith('Arrow')) {
      this.keys.add(key);
      e.preventDefault();
      return;
    }
    if (key === 'Escape') {
      if (this.mode) this.cancelMode();
      else if (this.menu !== 'main') this.menu = 'main';
      else this.onMenu();
      return;
    }
    if (/^[0-9]$/.test(key)) {
      e.preventDefault();
      this.controlGroup(key, e.ctrlKey || e.metaKey);
      return;
    }
    if (key === '+' || key === '=' || key === '-' || key === '_') {
      e.preventDefault();
      this.view.zoomBy(key === '-' || key === '_' ? 240 : -240);
      return;
    }
    // Turning the view: by where the keys sit too, since what is printed on them varies.
    const way = { ',': 1, '<': 1, Insert: 1, '.': -1, '>': -1, Delete: -1, Home: 0 }[key];
    if (way !== undefined && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      this.view.turnStep(way);
      return;
    }
    if (key === ' ') {
      if (e.target?.matches?.('button:focus-visible')) return; // reached with Tab: press it
      e.preventDefault();
      const sel = this.selected();
      if (this.watching) this.watching();
      else if (sel.length) this.centerOnEntities(sel);
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const letter = key.length === 1 ? key.toUpperCase() : '';
    if (!letter) return;
    const grid = this.options.keys === 'grid';
    const cmd = this.getCommands().find((c) => (grid ? GRID[c.place] === e.code : c.hotkey === letter));
    if (cmd) {
      e.preventDefault();
      this.runCommand(cmd);
    } else if (letter === 'I') this.nextIdle();
    else if (letter === 'J') this.nextHero();
    else if (letter === 'N') this.lookAtAlarm();
    else if (letter === 'Z') this.startPointing();
  }

  /** Workers of ours with nothing to do. */
  idleWorkers() {
    return this.game.units.filter((u) => u.owner === this.me && u.isWorker && !u.dead && u.isIdle());
  }

  /** Picks one idle worker after the other. */
  nextIdle() {
    const idle = this.idleWorkers();
    if (!idle.length) return this.say('Everybody is busy.');
    const u = idle.find((x) => x.id > this.lastIdle) || idle[0];
    this.lastIdle = u.id;
    this.setSelection([u]);
    this.centerOn(u.x, u.y);
    return undefined;
  }

  heroes() {
    return this.game.units.filter((u) => u.owner === this.me && u.def.hero && !u.dead);
  }

  /** Picks the hero who is worst off, and then one after the other. */
  nextHero() {
    const heroes = this.heroes();
    if (!heroes.length) return this.say('No hero is with you.');
    // Whoever is aboard a ship can't be picked, but the ship can.
    const stand = (u) => (u.hidden && this.game.get(u.inside)) || u;
    const now = this.selection.length === 1 ? this.selection[0] : 0;
    // Two may share a ship: then the one shown last counts.
    const held = heroes.findIndex((u) => stand(u).id === now && (u.id === this.lastHero || !heroes.some((o) => o.id === this.lastHero && stand(o).id === now)));
    const u = held < 0 ? heroes.reduce((a, b) => (b.hp * a.maxHp < a.hp * b.maxHp ? b : a)) : heroes[(held + 1) % heroes.length];
    this.lastHero = u.id;
    const at = stand(u);
    this.setSelection([at]);
    this.centerOn(at.x, at.y);
    return undefined;
  }

  /** Shows where we were attacked last. */
  lookAtAlarm() {
    if (this.lastAlarm) this.centerOn(this.lastAlarm.x, this.lastAlarm.y);
    else this.say('All is quiet.');
  }

  controlGroup(key, assign) {
    if (assign) {
      const own = this.selected().filter((s) => s.owner === this.me);
      this.groups.set(key, own.map((s) => s.id));
      this.say(`Group ${key} assigned.`);
      return;
    }
    const ids = (this.groups.get(key) || []).filter((id) => {
      const e = this.game.get(id);
      return e && !e.dead;
    });
    if (!ids.length) return;
    const now = performance.now();
    const visible = ids.map((id) => this.game.get(id)).filter((e) => !e.hidden);
    if (this.lastGroupKey.key === key && now - this.lastGroupKey.time < 400) {
      this.centerOnEntities(visible.length ? visible : ids.map((id) => this.game.get(id)));
    }
    this.lastGroupKey = { key, time: now };
    this.setSelection(visible);
  }

  centerOnEntities(list) {
    let x = 0;
    let y = 0;
    for (const e of list) {
      x += e.kind === 'building' ? e.px : e.x;
      y += e.kind === 'building' ? e.py : e.y;
    }
    this.centerOn(x / list.length, y / list.length);
  }

  say(text) {
    this.onMessage(text);
  }

  // ---- command card ----------------------------------------------------------------

  runCommand(cmd) {
    if (!cmd.enabled) {
      if (cmd.reason) this.say(cmd.reason);
      this.audio.play('error');
      return;
    }
    cmd.action();
  }

  /**
   * The orders that can be given now, each with its `place` (0 to 8) on the command card.
   * A mixed group can have more than nine: the last place then leads to the others.
   */
  getCommands() {
    const cmds = this.listCommands();
    if (cmds.length > 9) this.addMore(cmds);
    const taken = new Set();
    // Some have a place of their own; the others fill up from the start.
    for (const c of cmds) if (c.slot !== undefined && !taken.has(c.slot)) taken.add((c.place = c.slot));
    let next = 0;
    for (const c of cmds) {
      if (c.place !== undefined || c.away) continue;
      while (taken.has(next)) next++;
      if (next < 9) c.place = next++;
    }
    if (this.options.keys === 'grid') for (const c of cmds) c.hotkey = this.keyNames[c.place] || '';
    return cmds;
  }

  /** Orders that are on the other page keep their key, but have no place. */
  addMore(cmds) {
    const more = this.menu === 'more';
    cmds.forEach((c, i) => {
      c.away = more ? i < 8 : i >= 8;
    });
    cmds.push({
      id: 'more',
      hotkey: 'X',
      label: more ? 'First Orders' : 'More Orders',
      icon: { kind: 'glyph', type: more ? 'back' : 'more' },
      enabled: true,
      action: () => (this.menu = more ? 'main' : 'more'),
      slot: 8,
    });
  }

  listCommands() {
    const g = this.game;
    const sel = this.selected();
    if (!sel.length || sel[0].owner !== this.me || this.watching) return [];
    const units = sel.filter((e) => e.kind === 'unit' && (!e.hidden || this.atWall(e)));
    const ids = units.map((u) => u.id);
    const cmds = [];
    const target = (cmd) => () => {
      this.cancelMode();
      this.mode = { type: 'target', cmd };
    };

    const { locked } = g.players[this.me];
    const glyph = (type) => ({ kind: 'glyph', type });
    const place = (type) => {
      const def = this.defs.buildings[type];
      const missing = g.requires(this.me, def.requires);
      return {
        id: `build-${type}`,
        hotkey: def.hotkey,
        label: `Build ${def.name}`,
        icon: { kind: 'building', type },
        cost: def.cost,
        desc: def.desc,
        enabled: !missing,
        reason: missing,
        action: () => {
          this.cancelMode();
          this.mode = { type: 'place', btype: type };
        },
      };
    };

    if (units.length) {
      const workers = units.filter((u) => u.isWorker);
      const tankers = units.filter((u) => u.isTanker);
      const haulers = [...workers, ...tankers];
      const pages = { build: BUILD_MENU, build2: BUILD_MENU_2 };
      if (pages[this.menu] && workers.length) {
        for (const type of pages[this.menu]) if (!locked.includes(type)) cmds.push(place(type));
        cmds.push({ id: 'back', hotkey: 'X', label: 'Back', icon: glyph('back'), enabled: true, action: () => (this.menu = 'main'), slot: 8 });
        return cmds;
      }
      cmds.push({ id: 'move', hotkey: 'M', label: 'Move', icon: glyph('move'), enabled: true, action: target('move') });
      cmds.push({
        id: 'stop',
        hotkey: 'S',
        label: 'Stop',
        icon: glyph('stop'),
        enabled: true,
        action: () => {
          this.order({ t: 'stop', ids });
          this.answer(units);
        },
      });
      const armed = units.filter((u) => u.canAttack());
      const bombs = armed.filter((u) => u.isBomb);
      if (armed.length > bombs.length) {
        cmds.push({ id: 'attack', hotkey: 'A', label: 'Attack', icon: glyph('attack'), enabled: true, action: target('attack'), desc: 'Attack a target, or attack-move to a location, fighting enemies along the way.' });
      }
      if (bombs.length) {
        cmds.push({
          id: 'blast',
          hotkey: 'F',
          label: 'Light the Fuse',
          icon: glyph('blast'),
          enabled: true,
          action: target('blast'),
          desc: `Blows up a spot, a tree or a rock.${bombs.length > 1 ? ' One goes at a time.' : ''} To blow up an enemy, right-click it.`,
        });
      }
      const soldiers = armed.filter((u) => !u.isWorker && !u.isBomb);
      if (soldiers.length) {
        cmds.push({
          id: 'hold',
          hotkey: 'H',
          label: 'Hold Position',
          icon: glyph('hold'),
          enabled: true,
          action: () => {
            this.order({ t: 'hold', ids: soldiers.map((u) => u.id) });
            this.answer(soldiers);
          },
        });
      }
      // With several heroes picked, each press uses the next one who is ready.
      const heroes = units.filter((u) => u.def.ability);
      if (heroes.length) {
        const hero = heroes.find((u) => !(u.recharge > 0)) || heroes.reduce((a, b) => (b.recharge < a.recharge ? b : a));
        const { ability } = hero.def;
        const aimed = ability.range !== undefined;
        cmds.push({
          id: `cast-${ability.id}`,
          mode: 'cast',
          hotkey: ability.hotkey,
          label: ability.name,
          icon: glyph(ability.id),
          desc: `${ability.desc} Ready again after ${ability.cooldown} seconds.`,
          enabled: !(hero.recharge > 0),
          reason: `${ability.name} is not ready yet.`,
          cooling: () => Math.max(0, hero.recharge || 0) / ability.cooldown,
          action: aimed ? target('cast') : () => this.cast(hero, hero.tx, hero.ty),
        });
      }
      // Of several casters, the one with the most mana answers.
      const casters = units.filter((u) => u.def.spells);
      if (casters.length) {
        const u = casters.reduce((a, b) => (b.mana > a.mana ? b : a));
        for (const id of u.def.spells) {
          const s = SPELLS[id];
          const why = g.refuseSpell(u, id);
          const unlearned = (s.lore || 0) > g.players[this.me].upgrades.lore;
          cmds.push({
            id: `spell-${id}`,
            mode: `spell-${id}`,
            hotkey: s.hotkey,
            label: s.name,
            icon: glyph(id),
            cost: { mana: s.mana },
            desc: s.desc,
            enabled: !why,
            reason: why ? why[0] : '',
            cooling: unlearned ? null : () => Math.max(0, 1 - u.mana / s.mana),
            action: target(`spell-${id}`),
          });
        }
      }
      const ferries = units.filter((u) => u.isTransport);
      if (ferries.length) {
        cmds.push({
          id: 'unload',
          hotkey: 'U',
          label: 'Land Passengers',
          icon: glyph('unload'),
          enabled: ferries.some((u) => u.cargo.length),
          reason: 'Nobody is on board.',
          action: target('unload'),
          desc: 'Click the shore where everyone should get off. You can also right-click it.',
        });
      }
      if (haulers.length) {
        const goods = workers.length ? 'Mine gold or chop lumber.' : 'Fetch oil from one of your platforms.';
        cmds.push({ id: 'harvest', hotkey: 'G', label: 'Harvest', icon: glyph('harvest'), enabled: true, action: target('harvest'), desc: goods });
        cmds.push({
          id: 'return',
          hotkey: 'R',
          label: 'Return Goods',
          icon: glyph('return'),
          enabled: haulers.some((u) => u.carry),
          reason: 'Not carrying anything.',
          action: () => {
            this.order({ t: 'return', ids: haulers.map((u) => u.id) });
            this.answer(haulers);
          },
        });
      }
      if (workers.length) {
        cmds.push({ id: 'build', hotkey: 'B', label: 'Build Structure', icon: glyph('build'), enabled: true, action: () => (this.menu = 'build') });
        if (BUILD_MENU_2.some((t) => !locked.includes(t))) {
          cmds.push({ id: 'build2', hotkey: 'V', label: 'Build Advanced Structure', icon: glyph('build2'), enabled: true, action: () => (this.menu = 'build2'), desc: 'Shipyards, foundries, lofts and walls.' });
        }
        cmds.push({
          id: 'repair',
          hotkey: 'Q',
          label: 'Repair',
          icon: glyph('repair'),
          enabled: true,
          action: target('repair'),
          desc: 'Mend a damaged building, ship, siege engine or scout of the air. It costs less than half of a new one. Right-clicking it does the same.',
        });
      } else if (tankers.length && !locked.includes('oilplatform')) cmds.push(place('oilplatform'));
      const scouts = units.filter((u) => u.def.scout);
      if (scouts.length) {
        cmds.push({
          id: 'explore',
          hotkey: 'E',
          label: 'Explore',
          icon: glyph('explore'),
          enabled: true,
          action: () => {
            this.order({ t: 'explore', ids: scouts.map((u) => u.id) });
            this.answer(scouts);
          },
          desc: 'Fly to whatever nobody has seen yet, one corner of the map after the other.',
        });
      }
      if (soldiers.length || scouts.length) {
        cmds.push({ id: 'patrol', hotkey: 'P', label: 'Patrol', icon: glyph('patrol'), enabled: true, action: target('patrol'), desc: soldiers.length ? 'Walk back and forth between here and there, fighting enemies along the way.' : 'Fly back and forth between here and there.' });
      }
      return cmds;
    }

    if (sel.length !== 1 || sel[0].kind !== 'building') return [];
    const b = sel[0];
    if (b.constructing) {
      cmds.push({
        id: 'cancel-build',
        hotkey: 'X',
        label: 'Cancel Construction',
        icon: glyph('cancel'),
        desc: 'Refunds 75% of the cost.',
        enabled: true,
        action: () => this.order({ t: 'abort', id: b.id }),
        slot: 8,
      });
      return cmds;
    }
    if (b.def.wall) {
      cmds.push({
        id: 'raze',
        hotkey: 'X',
        label: 'Take Down',
        icon: glyph('cancel'),
        desc: 'Makes way here. Nothing is paid back.',
        enabled: true,
        action: () => this.order({ t: 'raze', id: b.id }),
        slot: 8,
      });
      return cmds;
    }
    for (const type of g.trains(b)) {
      if (locked.includes(type)) continue;
      const def = this.defs.units[type];
      const missing = g.requires(this.me, def.requires) || (def.hero && g.heroHere(this.me, type));
      cmds.push({
        id: `train-${type}`,
        hotkey: def.hotkey,
        label: `${def.hero ? 'Call' : def.moves === 'sea' ? 'Build' : 'Train'} ${def.name}`,
        icon: { kind: 'unit', type },
        cost: { ...def.cost, food: def.food },
        desc: def.hero ? `${def.desc} ${def.ability.name}: ${def.ability.desc}` : def.desc,
        enabled: !missing,
        reason: missing,
        action: () => {
          if (!this.order({ t: 'train', id: b.id, type })) return;
          this.audio.play('ack');
          this.audio.loadVoices(this.faction, [type]);
        },
      });
    }
    for (const type of b.def.research || []) {
      const def = this.defs.research[type];
      const p = g.players[this.me];
      const level = p.upgrades[type];
      const maxed = level >= def.levels.length;
      const cost = def.levels[Math.min(level, def.levels.length - 1)];
      cmds.push({
        id: `research-${type}`,
        hotkey: def.hotkey,
        label: `${def.name} ${maxed ? '(complete)' : level + 1}`,
        icon: glyph(RESEARCH_GLYPHS[type]),
        cost: maxed ? null : { gold: cost.gold, wood: cost.wood },
        desc: def.desc,
        enabled: !maxed && !p.researching[type],
        reason: maxed ? 'Already fully upgraded.' : 'Already being researched.',
        action: () => {
          if (this.order({ t: 'research', id: b.id, type })) this.audio.play('ack');
        },
      });
    }
    const { keep } = b.def;
    if (keep && !g.keepLocked(b)) {
      const missing = g.requires(this.me, keep.requires);
      const busy = b.queue.some((q) => q.kind === 'keep');
      cmds.push({
        id: 'keep',
        hotkey: keep.hotkey,
        label: `Upgrade to ${keep.name}`,
        icon: { kind: 'building', type: b.type, tier: 2 },
        cost: keep.cost,
        desc: keep.desc,
        enabled: !missing && !busy,
        reason: missing || 'Already being built.',
        action: () => {
          if (this.order({ t: 'keep', id: b.id })) this.audio.play('ack');
        },
      });
    }
    if (b.type === 'townhall') {
      const p = g.players[this.me];
      for (const [res, name, hotkey, slot] of [['wood', 'Lumber', 'L', 3], ['oil', 'Oil', 'O', 4]]) {
        if (res === 'oil' && !p.oil) continue;
        cmds.push({
          id: `sell-${res}`,
          hotkey,
          label: `Sell ${name}`,
          icon: glyph(`sell-${res}`),
          desc: `Trade ${TRADE.lot} ${name.toLowerCase()} for ${TRADE.gold[res]} gold.${res === 'wood' ? ' A poor price, but it is all there is when the mines are empty.' : ''}`,
          enabled: p[res] >= TRADE.lot,
          reason: `You need ${TRADE.lot} ${name.toLowerCase()} for that.`,
          action: () => this.order({ t: 'trade', id: b.id, res }),
          slot,
        });
      }
      const price = TRADE.price.wood;
      cmds.push({
        id: 'buy-wood',
        hotkey: 'B',
        label: 'Buy Lumber',
        icon: glyph('buy-wood'),
        cost: { gold: price },
        desc: `Get ${TRADE.lot} lumber. A steep price, but it is all there is when the last tree is gone.`,
        enabled: true,
        action: () => this.order({ t: 'trade', id: b.id, res: 'wood', buy: true }),
        slot: 5,
      });
    }
    if (b.def.trains) {
      cmds.push({ id: 'rally', hotkey: 'Y', label: 'Set Rally Point', icon: glyph('rally'), enabled: true, action: target('rally'), desc: 'New units will head here. You can also right-click.', slot: 6 });
    }
    if (b.queue.length) {
      cmds.push({
        id: 'cancel-queue',
        hotkey: 'X',
        label: 'Cancel Last',
        icon: glyph('cancel'),
        desc: 'Cancel the last item in the queue for a full refund.',
        enabled: true,
        action: () => this.order({ t: 'cancel', id: b.id }),
        slot: 8,
      });
    }
    return cmds;
  }
}
