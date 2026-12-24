// Player input: camera, selection, control groups, the command card and
// turning clicks into game commands.

import { TILE, NEUTRAL, BUILD_MENU, BUILD_MENU_2 } from './config.js';
import { refuseCommand } from './commands.js';
import { isEntityVisible } from './visibility.js';

const SCROLL_SPEED = 900;
const EDGE = 10;

// What a right-click turns into -> the colour of the marker where it lands.
const MARKS = { attack: '#ff5040', harvest: '#ffd84a', board: '#6ad0ff', unload: '#6ad0ff' };
const GO = '#5aff6a';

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
    this.onMessage = () => {};
    this.onMenu = () => {};
    this.minimapDrag = false;

    this.me = game.localPlayer;
    this.faction = game.players[this.me].faction;
    this.defs = game.defs(this.me);
    // Where orders go: straight into the game, or to everyone over the network.
    this.send = (cmd) => game.issue(this.me, cmd);

    const home = game.homeTile(this.me);
    this.home = { x: (home.x + 0.5) * TILE, y: (home.y + 0.5) * TILE };
    this.centered = false;
    this.bind();
  }

  // ---- orders ------------------------------------------------------------

  /** Sends an order, unless the game would turn it down; then says why. */
  order(cmd) {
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
      if (this.mouse.inWindow && !this.drag && !this.minimapDrag) {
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
    if (dx || dy) this.view.panBy(dx * SCROLL_SPEED * dt, dy * SCROLL_SPEED * dt);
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
      markers: this.markers,
      alerts: this.alerts,
      dragRect: this.dragRect(),
      placement: this.placementPreview(),
    };
  }

  // ---- selection --------------------------------------------------------

  selected() {
    return this.selection.map((id) => this.game.get(id)).filter(Boolean);
  }

  ownSelectedUnits() {
    return this.selected().filter((e) => e.kind === 'unit' && e.owner === this.me && !e.hidden);
  }

  pruneSelection() {
    const before = this.selection.length;
    this.selection = this.selection.filter((id) => {
      const e = this.game.get(id);
      return e && !e.dead && !e.hidden && (e.owner === this.me || isEntityVisible(this.game, e));
    });
    if (before !== this.selection.length && this.selection.length === 0) {
      this.menu = 'main';
      this.mode = null;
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
    this.mode = null;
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
    const units = this.view.unitsInRect(x0, y0, x1, y1).filter((u) => u.owner === this.me && !u.hidden && !u.dead);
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
        o.owner === this.me &&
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
            this.order({ t: 'move', ids: units.map((u) => u.id), x: Math.floor(p.x / TILE), y: Math.floor(p.y / TILE) });
            this.answer(units);
          }
          return;
        }
        if (this.mode && this.mode.type === 'target') {
          this.executeTarget(p.x, p.y, null, e.shiftKey);
          return;
        }
        this.minimapDrag = true;
        this.centerOn(p.x, p.y);
      },
      opt,
    );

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
      this.rightClick(p.x, p.y);
      return;
    }
    if (e.button !== 0) return;
    if (this.mode && this.mode.type === 'place') {
      this.tryPlace(e.shiftKey);
      return;
    }
    if (this.mode && this.mode.type === 'target') {
      const w = this.view.screenToWorld(p.x, p.y);
      if (w) this.executeTarget(w.x, w.y, this.pickAt(p.x, p.y), e.shiftKey);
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
    if (this.minimapDrag) {
      const mp = this.minimapPoint(e);
      this.centerOn(mp.x, mp.y);
    }
  }

  onMouseUp(e) {
    this.minimapDrag = false;
    if (!this.drag || e.button !== 0) return;
    const d = this.drag;
    this.drag = null;
    if (Math.abs(d.x1 - d.x0) > 5 || Math.abs(d.y1 - d.y0) > 5) {
      this.boxSelect(d.x0, d.y0, d.x1, d.y1, d.shift);
      return;
    }
    const ent = this.pickAt(d.x0, d.y0);
    if (!ent) {
      if (!d.shift) this.setSelection([]);
      return;
    }
    const now = performance.now();
    const double = this.lastClick.id === ent.id && now - this.lastClick.time < 350;
    this.lastClick = { id: ent.id, time: now };
    if ((double || d.ctrl) && ent.owner === this.me) {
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

  rightClick(sx, sy) {
    const g = this.game;
    const sel = this.selected();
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
      this.order({ t: 'smart', ids: units.map((u) => u.id), x: tx, y: ty, target: target ? target.id : 0 });
      const color = MARKS[what] || GO;
      this.addMarker(target ? (target.kind === 'building' ? target.px : target.x) : wx, target ? (target.kind === 'building' ? target.py : target.y) : wy, color);
      this.answer(units, what === 'attack');
      return;
    }
    if (sel.length === 1 && sel[0].kind === 'building' && sel[0].owner === this.me && sel[0].def.trains) {
      this.order({ t: 'rally', id: sel[0].id, x: tx, y: ty, target: target ? target.id : 0 });
      this.addMarker(wx, wy, GO);
      this.audio.play('ack');
    }
  }

  addMarker(x, y, color) {
    this.markers.push({ x, y, color, t: 0, life: 0.6 });
  }

  cancelMode() {
    this.mode = null;
  }

  executeTarget(wx, wy, target, keep) {
    const g = this.game;
    const tx = Math.floor(wx / TILE);
    const ty = Math.floor(wy / TILE);
    if (!g.map.inBounds(tx, ty)) return;
    const units = this.ownSelectedUnits();
    const ids = units.map((u) => u.id);
    const at = { x: tx, y: ty, target: target ? target.id : 0 };
    const { cmd } = this.mode;
    let color = GO;
    if (cmd === 'move') {
      if (target && target.owner !== NEUTRAL && target !== units[0]) this.order({ t: 'follow', ids, ...at });
      else this.order({ t: 'move', ids, ...at });
    } else if (cmd === 'attack') {
      color = '#ff5040';
      if (target && g.isHostile({ owner: this.me }, target)) this.order({ t: 'attack', ids, ...at });
      else this.order({ t: 'move', ids, ...at, attack: true });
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
      this.mode = null;
      return;
    } else if (cmd === 'rally') {
      const b = this.selected()[0];
      if (b && b.kind === 'building') this.order({ t: 'rally', id: b.id, ...at });
    }
    this.addMarker(wx, wy, color);
    this.answer(units, cmd === 'attack');
    if (!keep) this.mode = null;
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
      return !u || u === builder || u.owner === this.me;
    };
    if (def.site === 'shore') {
      // A shipyard needs its place as a whole: every tile shows the same answer
      // unless something stands in the way.
      const at = g.canPlace(this.mode.btype, this.me, x, y, builder);
      const coast = at.ok || at.reason !== 'site';
      return { type: this.mode.btype, x, y, tileOk: (tx, ty) => coast && clear(tx, ty) && (g.map.isSea(tx, ty) || g.map.isBuildable(tx, ty)) };
    }
    return { type: this.mode.btype, x, y, tileOk: (tx, ty) => clear(tx, ty) && g.map.isBuildable(tx, ty) };
  }

  // Tankers build platforms, workers everything else.
  canBuild(u, type) {
    return this.defs.buildings[type].site === 'oil' ? u.isTanker : u.isWorker;
  }

  tryPlace(keep) {
    const pl = this.placementPreview();
    const workers = this.ownSelectedUnits().filter((u) => this.canBuild(u, this.mode.btype));
    if (!pl || !workers.length) {
      this.mode = null;
      return;
    }
    const { size } = this.defs.buildings[pl.type];
    const cx = pl.x + size / 2;
    const cy = pl.y + size / 2;
    workers.sort((a, b) => Math.hypot(a.tx - cx, a.ty - cy) - Math.hypot(b.tx - cx, b.ty - cy));
    const builder = workers.find((u) => !(u.order && u.order.type === 'build')) || workers[0];
    if (this.order({ t: 'build', ids: [builder.id], type: pl.type, x: pl.x, y: pl.y })) {
      this.answer([builder]);
      this.addMarker((pl.x + size / 2) * TILE, (pl.y + size / 2) * TILE, GO);
      if (!keep) {
        this.mode = null;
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
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    this.audio.unlock();
    const key = e.key;
    if (key.startsWith('Arrow')) {
      this.keys.add(key);
      e.preventDefault();
      return;
    }
    if (key === 'Escape') {
      if (this.mode) this.mode = null;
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
    if (key === ' ') {
      e.preventDefault();
      const sel = this.selected();
      if (sel.length) this.centerOnEntities(sel);
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const letter = key.length === 1 ? key.toUpperCase() : '';
    if (!letter) return;
    const cmd = this.getCommands().find((c) => c.hotkey === letter);
    if (cmd) {
      e.preventDefault();
      this.runCommand(cmd);
    }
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

  getCommands() {
    const g = this.game;
    const sel = this.selected();
    if (!sel.length || sel[0].owner !== this.me) return [];
    const units = sel.filter((e) => e.kind === 'unit' && !e.hidden);
    const ids = units.map((u) => u.id);
    const cmds = [];
    const target = (cmd) => () => {
      this.mode = { type: 'target', cmd };
    };

    const { locked } = g.players[this.me];
    const glyph = (type) => ({ kind: 'glyph', type });
    const place = (type) => {
      const def = this.defs.buildings[type];
      const missing = g.missingRequirements(this.me, def.requires);
      return {
        id: `build-${type}`,
        hotkey: def.hotkey,
        label: `Build ${def.name}`,
        icon: { kind: 'building', type },
        cost: def.cost,
        desc: def.desc,
        enabled: missing.length === 0,
        reason: missing.length ? `Requires: ${missing.map((m) => this.defs.buildings[m].name).join(', ')}.` : '',
        action: () => {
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
      if (armed.length) {
        cmds.push({ id: 'attack', hotkey: 'A', label: 'Attack', icon: glyph('attack'), enabled: true, action: target('attack'), desc: 'Attack a target, or attack-move to a location, fighting enemies along the way.' });
      }
      const soldiers = armed.filter((u) => !u.isWorker);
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
          cmds.push({ id: 'build2', hotkey: 'V', label: 'Build Advanced Structure', icon: glyph('build2'), enabled: true, action: () => (this.menu = 'build2'), desc: 'Shipyards, foundries and lofts.' });
        }
      } else if (tankers.length && !locked.includes('oilplatform')) cmds.push(place('oilplatform'));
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
    for (const type of b.def.trains || []) {
      if (locked.includes(type)) continue;
      const def = this.defs.units[type];
      const missing = g.missingRequirements(this.me, def.requires);
      cmds.push({
        id: `train-${type}`,
        hotkey: def.hotkey,
        label: `${def.moves === 'sea' ? 'Build' : 'Train'} ${def.name}`,
        icon: { kind: 'unit', type },
        cost: { ...def.cost, food: def.food },
        desc: def.desc,
        enabled: missing.length === 0,
        reason: missing.length ? `Requires: ${missing.map((m) => this.defs.buildings[m].name).join(', ')}.` : '',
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
        icon: glyph(type === 'weapons' ? 'upWeapons' : 'upArmor'),
        cost: maxed ? null : { gold: cost.gold, wood: cost.wood },
        desc: def.desc,
        enabled: !maxed && !p.researching[type],
        reason: maxed ? 'Already fully upgraded.' : 'Already being researched.',
        action: () => {
          if (this.order({ t: 'research', id: b.id, type })) this.audio.play('ack');
        },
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
