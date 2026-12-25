// The map editor's page: a palette on the left, the map in the middle, and
// players, regions and triggers on the right. The map itself is an EditorDoc;
// it is shown through the classic view, on a game that never runs.

import { BUILDINGS, DIFFICULTY, FACTIONS, NEUTRAL, SEASONS, T, TEAM_COLORS, TILE, UNITS, MAX_PLAYERS, defsOf } from './config.js';
import { Game } from './game.js';
import { LANDS } from './lands.js';
import { Minimap, Renderer } from './renderer.js';
import { drawBuildingIcon, drawUnitIcon } from './sprites.js';
import { EditorDoc, newPart } from './editor-doc.js';
import { SIZES, checkScenario } from './scenario.js';
import { ACTIONS, CONDITIONS, OPS, SPEAKERS } from './triggers.js';
import { keepMap } from './maps.js';
import { clamp, lineOfTiles } from './util.js';

const DRAFT = 'ironvale.draft';
const GROUNDS = [[T.GRASS, 'Grass'], [T.DIRT, 'Dirt'], [T.TREE, 'Forest'], [T.ROCK, 'Rock'], [T.WATER, 'Water']];
const GROUND_COLORS = { [T.GRASS]: '#4c7a2d', [T.DIRT]: '#8c6a42', [T.TREE]: '#1f4a20', [T.ROCK]: '#8b8781', [T.WATER]: '#2b5f93' };
const BRUSHES = [1, 2, 3, 5, 9];
const TABS = [['map', 'Map'], ['players', 'Players'], ['regions', 'Regions'], ['triggers', 'Triggers']];
const OP_NAMES = { '>=': 'at least', '<=': 'at most', '=': 'exactly', '>': 'more than', '<': 'less than' };

// el('div.name', { props }, ...children)
function el(spec, props = {}, ...children) {
  const [tag, ...classes] = spec.split('.');
  const e = Object.assign(document.createElement(tag), props);
  if (classes.length) e.className = classes.join(' ');
  e.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return e;
}

const button = (label, onclick, props = {}) => el('button', { type: 'button', textContent: label, onclick, ...props });

function dropdown(value, options, onchange, label) {
  const s = el('select', { ariaLabel: label });
  for (const [v, text] of options) s.append(el('option', { value: String(v), textContent: text, selected: String(v) === String(value) }));
  s.onchange = () => onchange(s.value);
  return s;
}

export class Editor {
  /** @param hooks onPlay(scenario), onClose() */
  constructor(root, hooks) {
    this.root = root;
    this.hooks = hooks;
    this.tool = { kind: 'select' };
    this.owner = 0;
    this.brush = 3;
    this.tab = 'map';
    this.picked = null; // the selected unit or building
    this.region = null; // the selected region
    this.openTrigger = null;
    this.hover = null;
    this.drag = null;
    this.keys = new Set();
    this.scale = 1;
    const draft = this.draft();
    this.doc = new EditorDoc(draft?.scenario || EditorDoc.random(64, 2));
    this.doc.origin.id = draft?.id ?? null;
    this.build();
    this.onKeyDown = (e) => this.keyDown(e);
    this.onKeyUp = (e) => this.keys.delete(e.key);
    this.onResize = () => this.resize();
  }

  draft() {
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT));
      return { id: d.id, scenario: checkScenario(d.scenario, { unfinished: true }).scenario };
    } catch {
      return null;
    }
  }

  /** Opens a map from the player's list, or goes on with the last one. */
  show(map = null) {
    if (map) {
      this.doc.replace(checkScenario(map.make(), { unfinished: true }).scenario, map.id);
      this.changed();
    }
    this.root.classList.add('editing');
    this.el.hidden = false;
    this.open = true;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);
    this.refresh();
    this.resize();
    this.view.centerOn((this.doc.size * TILE) / 2, (this.doc.size * TILE) / 2);
    const frame = (now) => {
      if (!this.open) return;
      this.draw(now);
      requestAnimationFrame(frame);
    };
    this.last = performance.now();
    requestAnimationFrame(frame);
  }

  hide() {
    this.saveDraft();
    this.open = false;
    this.keys.clear();
    this.el.hidden = true;
    this.root.classList.remove('editing');
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResize);
  }

  // ---- page -------------------------------------------------------------------

  build() {
    this.canvas = el('canvas', { ariaLabel: 'Map' });
    this.mini = el('canvas.ed-mini', { width: 208, height: 208, ariaLabel: 'Overview' });
    this.stage = el('div.ed-stage', {}, this.canvas);
    this.palette = el('div.ed-side');
    this.side = el('div.ed-side.right');
    this.status = el('p.ed-status', { role: 'status' });
    this.file = el('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: () => this.openFile() });
    this.undoBtn = button('Undo', () => this.step('undo'));
    this.redoBtn = button('Redo', () => this.step('redo'));
    this.el = el(
      'div',
      { id: 'editor', hidden: true },
      el(
        'div.ed-bar',
        {},
        el('b', { textContent: 'Map editor' }),
        button('New', () => this.showNew()),
        button('Open file', () => this.file.click()),
        button('Save file', () => this.saveFile()),
        this.undoBtn,
        this.redoBtn,
        this.status,
        button('Save', () => this.save()),
        button('Play', () => this.play(), { className: 'primary' }),
        button('Close', () => {
          this.hide();
          this.hooks.onClose();
        }),
      ),
      this.palette,
      this.stage,
      this.side,
      this.file,
    );
    this.root.append(this.el);
    const at = (e) => this.tileAt(e.offsetX, e.offsetY);
    this.canvas.addEventListener('pointerdown', (e) => {
      document.activeElement?.blur?.();
      if (e.isTrusted) this.canvas.setPointerCapture(e.pointerId); // not from a game controller
      this.down(at(e), e);
    });
    this.canvas.addEventListener('pointermove', (e) => this.moveTo(at(e), e));
    this.canvas.addEventListener('pointerup', (e) => this.up(at(e)));
    this.canvas.addEventListener('pointerleave', () => {
      if (!this.drag) this.hover = null;
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        if (e.ctrlKey) this.zoom(e.deltaY > 0 ? 0.5 : 2);
        else this.view.panBy(e.deltaX / this.scale, e.deltaY / this.scale);
      },
      { passive: false },
    );
    const look = (e) => {
      if (!(e.buttons & 1)) return;
      const r = this.mini.getBoundingClientRect();
      const s = this.doc.size * TILE;
      this.view.centerOn(((e.clientX - r.left) / r.width) * s, ((e.clientY - r.top) / r.height) * s);
    };
    this.mini.addEventListener('pointerdown', look);
    this.mini.addEventListener('pointermove', look);
  }

  say(text, bad = false) {
    this.status.textContent = text;
    this.status.classList.toggle('bad', bad);
  }

  icon(type, owner) {
    const c = el('canvas', { width: 80, height: 80 });
    const ctx = c.getContext('2d');
    ctx.scale(2, 2);
    const faction = this.doc.players[owner]?.faction || 'human';
    if (UNITS[type]) drawUnitIcon(ctx, type, owner, 40, faction);
    else drawBuildingIcon(ctx, type, BUILDINGS[type].neutral ? NEUTRAL : owner, 40, faction);
    return c;
  }

  nameOf(type, owner) {
    const defs = defsOf(this.doc.players[owner]?.faction || 'human');
    return (defs.units[type] || defs.buildings[type]).name;
  }

  refresh() {
    this.owner = Math.min(this.owner, this.doc.players.length - 1);
    this.undoBtn.disabled = !this.doc.undoStack.length;
    this.redoBtn.disabled = !this.doc.redoStack.length;
    this.syncGame();
    this.showPalette();
    this.showSide();
  }

  // Everything that changes the map ends here.
  changed() {
    this.undoBtn.disabled = !this.doc.undoStack.length;
    this.redoBtn.disabled = !this.doc.redoStack.length;
    this.syncGame();
    clearTimeout(this.draftTimer);
    this.draftTimer = setTimeout(() => this.saveDraft(), 1500);
  }

  /** One undoable change. `redraw` rebuilds the side panel, which drops the focus. */
  edit(fn, redraw = true) {
    this.doc.mark();
    fn();
    this.changed();
    if (redraw) this.refresh();
  }

  step(which) {
    if (!this.doc[which]()) return;
    this.picked = null;
    this.region = null;
    this.openTrigger = null;
    this.changed();
    this.refresh();
  }

  setTool(tool) {
    this.tool = tool;
    this.picked = null;
    this.showPalette();
  }

  showPalette() {
    const { tool, owner, doc } = this;
    const swatches = el(
      'div.ed-owners',
      {},
      ...doc.players.map((p, i) => {
        const b = button('', () => {
          this.owner = i;
          this.showPalette();
        }, { title: p.name, ariaLabel: p.name, ariaPressed: String(owner === i) });
        b.style.background = TEAM_COLORS[i].main;
        return b;
      }),
    );
    const things = (types) =>
      el(
        'div.ed-grid',
        {},
        ...types.map((type) =>
          el('button', { type: 'button', title: this.nameOf(type, owner), ariaLabel: this.nameOf(type, owner), ariaPressed: String(tool.type === type), onclick: () => this.setTool({ kind: 'place', type }) }, this.icon(type, owner)),
        ),
      );
    const scroll = this.palette.scrollTop;
    this.palette.replaceChildren(
      this.mini,
      el(
        'div.ed-row',
        {},
        button('Select', () => this.setTool({ kind: 'select' }), { ariaPressed: String(tool.kind === 'select'), title: 'Click to select, drag to move, Delete to remove' }),
        button('Erase', () => this.setTool({ kind: 'erase' }), { ariaPressed: String(tool.kind === 'erase'), title: 'Or right-click with any tool' }),
        button('Region', () => {
          this.setTool({ kind: 'region' });
          this.setTab('regions');
        }, { ariaPressed: String(tool.kind === 'region'), title: 'Drag out a rectangle for the triggers to use' }),
      ),
      el('h3', { textContent: 'Ground' }),
      el(
        'div.ed-grounds',
        {},
        ...GROUNDS.map(([type, name]) => {
          const b = button(name, () => this.setTool({ kind: 'ground', type }), { ariaPressed: String(tool.kind === 'ground' && tool.type === type) });
          b.style.setProperty('--ground', GROUND_COLORS[type]);
          return b;
        }),
      ),
      el(
        'div.ed-row',
        {},
        ...BRUSHES.map((n) =>
          button(String(n), () => {
            this.brush = n;
            this.showPalette();
          }, { title: `Brush ${n} wide`, ariaPressed: String(this.brush === n) }),
        ),
        button('Fill', () => {
          this.brush = 'fill';
          this.showPalette();
        }, { title: 'Repaint a whole patch', ariaPressed: String(this.brush === 'fill') }),
      ),
      el('h3', { textContent: `Belongs to ${doc.players[owner].name}` }),
      swatches,
      el('h3', { textContent: 'Units' }),
      things(Object.keys(UNITS)),
      el('h3', { textContent: 'Buildings' }),
      things(Object.keys(BUILDINGS)),
    );
    this.palette.scrollTop = scroll;
  }

  setTab(tab) {
    this.tab = tab;
    this.showSide();
  }

  showSide() {
    const scroll = this.side.scrollTop;
    const panels = { map: () => this.mapPanel(), players: () => this.playersPanel(), regions: () => this.regionsPanel(), triggers: () => this.triggersPanel(), new: () => this.newPanel() };
    this.side.replaceChildren(
      el('div.ed-row.ed-tabs', {}, ...TABS.map(([k, name]) => button(name, () => this.setTab(k), { ariaPressed: String(this.tab === k) }))),
      ...(this.picked ? this.entityPanel(this.picked) : []),
      ...panels[this.tab](),
    );
    this.side.scrollTop = scroll;
  }

  // ---- form fields ------------------------------------------------------------

  // Each edits `obj[key]` as one undoable step when the field is left.
  textField(label, obj, key, { max = 60, area = false } = {}) {
    const input = el(area ? 'textarea' : 'input', { value: obj[key] ?? '', maxLength: max, ...(area ? { rows: 3 } : { type: 'text' }) });
    input.onchange = () => this.edit(() => (obj[key] = input.value), false);
    return el('label', {}, el('span', { textContent: label }), input);
  }

  numberField(label, obj, key, lo, hi) {
    const input = el('input', { type: 'number', value: obj[key] ?? 0, min: lo, max: hi, step: 'any' });
    input.onchange = () => this.edit(() => (obj[key] = clamp(Number(input.value) || 0, lo, hi)), false);
    return el('label', {}, el('span', { textContent: label }), input);
  }

  flagField(label, obj, key) {
    const input = el('input', { type: 'checkbox', checked: !!obj[key] });
    input.onchange = () => this.edit(() => (obj[key] = input.checked), false);
    return el('label.check', {}, input, el('span', { textContent: label }));
  }

  choiceField(label, obj, key, options, { num = false, redraw = false } = {}) {
    const s = dropdown(obj[key], options, (v) => this.edit(() => (obj[key] = num && v !== 'me' && v !== 'all' ? Number(v) : v), redraw), label);
    return el('label', {}, el('span', { textContent: label }), s);
  }

  // ---- panels -------------------------------------------------------------------

  entityPanel(e) {
    const wild = !!BUILDINGS[e.type]?.neutral;
    return [
      el(
        'div.ed-card.picked',
        {},
        el('h3', { textContent: this.nameOf(e.type, e.owner) }),
        !wild && this.choiceField('Belongs to', e, 'owner', this.playerOptions(), { num: true, redraw: true }),
        e.type === 'goldmine' && this.numberField('Gold', e, 'gold', 10, 1000000),
        e.oil !== undefined && this.numberField('Oil', e, 'oil', 10, 1000000),
        !wild && this.flagField('Cannot be hurt', e, 'invincible'),
        UNITS[e.type] && this.flagField('Holds its ground', e, 'hold'),
        UNITS[e.type] && this.flagField('Never fights', e, 'peaceful'),
        BUILDINGS[e.type]?.keep && this.flagField(e.type === 'tower' ? 'Has a gun' : 'Is a keep', e, 'grown'),
        button('Remove', () => this.removePicked()),
      ),
    ];
  }

  playerOptions() {
    return this.doc.players.map((p, i) => [i, `${i + 1}: ${p.name}`]);
  }

  mapPanel() {
    const { doc } = this;
    let problems = [];
    try {
      ({ problems } = doc.check());
    } catch (err) {
      problems = [err.message];
    }
    return [
      this.textField('Name', doc, 'name'),
      this.textField('Description', doc, 'description', { max: 400, area: true }),
      this.choiceField('Season', doc, 'season', Object.entries(SEASONS)),
      this.flagField('Whoever has nothing left has lost', doc, 'elimination'),
      this.flagField('No fog of war', doc, 'reveal'),
      this.textField('Counter that is the result (or empty)', doc.score, 'counter', { max: 40 }),
      this.textField('What the result is called', doc.score, 'label', { max: 40 }),
      el('p.ed-note', { textContent: `${doc.size} × ${doc.size} tiles, ${doc.entities.length} units and buildings, ${doc.regions.length} regions, ${doc.triggers.length} triggers.` }),
      problems.length ? el('h3', { textContent: 'To look at' }) : null,
      problems.length ? el('ul.ed-problems', {}, ...problems.slice(0, 12).map((p) => el('li', { textContent: p }))) : null,
      el('h3', { textContent: 'Keys' }),
      el('p.ed-note', { textContent: 'Arrows scroll. The wheel scrolls too; with Ctrl it zooms, as do + and −. Right-click erases. Ctrl+Z undoes, Ctrl+Y redoes. Delete removes what is selected.' }),
    ].filter(Boolean);
  }

  showNew() {
    this.setTab('new');
  }

  newPanel() {
    const want = { size: 64, players: 2, ground: T.GRASS, season: 'summer', land: 'mainland' };
    const start = (s) => {
      this.doc.replace({ ...s, season: want.season });
      this.picked = null;
      this.region = null;
      this.tab = 'map';
      this.changed();
      this.refresh();
      this.view.centerOn((s.size * TILE) / 2, (s.size * TILE) / 2);
      this.say('Started a new map. Undo brings the old one back.');
    };
    const pick = (label, key, options) => el('label', {}, el('span', { textContent: label }), dropdown(want[key], options, (v) => (want[key] = Number.isNaN(Number(v)) ? v : Number(v)), label));
    return [
      el('h3', { textContent: 'A new map' }),
      pick('Size', 'size', SIZES.map((s) => [s, `${s} × ${s}`])),
      pick('Season', 'season', Object.entries(SEASONS)),
      pick('Covered in', 'ground', GROUNDS),
      button('Empty map', () => start(EditorDoc.blank(want.size, want.ground))),
      el('p.ed-note', { textContent: 'Or begin with a finished battlefield, with a town hall, workers and gold for everyone. It needs at least 64 × 64 tiles.' }),
      pick('Players', 'players', [[2, 'Two'], [3, 'Three'], [4, 'Four']]),
      pick('Kind', 'land', Object.entries(LANDS).map(([k, l]) => [k, l.label])),
      button('Random battlefield', () => start(EditorDoc.random(Math.max(want.land === 'islands' ? 96 : 64, want.size), want.players, want.land))),
    ];
  }

  playersPanel() {
    const { doc } = this;
    const count = dropdown(doc.players.length, [1, 2, 3, 4, 5].map((n) => [n, String(n)]), (v) => this.edit(() => doc.setPlayerCount(Number(v))), 'Players');
    const kinds = [['human', 'A person'], ['ai', 'The computer'], ['idle', 'Nobody (triggers only)']];
    return [
      el('label', {}, el('span', { textContent: 'Players' }), count),
      ...doc.players.map((p, i) => {
        const card = el(
          'div.ed-card',
          {},
          this.textField('Name', p, 'name', { max: 24 }),
          this.choiceField('Played by', p, 'controller', i < 4 ? kinds : kinds.slice(1), { redraw: true }),
          p.controller === 'human' && i > 0 && this.flagField('Seat may stay empty', p, 'optional'),
          p.controller === 'ai' && this.choiceField('Difficulty', p, 'difficulty', Object.entries(DIFFICULTY).map(([k, d]) => [k, d.label])),
          this.choiceField('Faction', p, 'faction', Object.entries(FACTIONS).map(([k, f]) => [k, f.name]), { redraw: true }),
          this.choiceField('Team', p, 'team', Array.from({ length: MAX_PLAYERS }, (_, t) => [t, `Team ${t + 1}`]), { num: true }),
          this.numberField('Gold', p, 'gold', 0, 100000),
          this.numberField('Lumber', p, 'wood', 0, 100000),
          this.numberField('Oil', p, 'oil', 0, 100000),
        );
        card.style.borderLeftColor = TEAM_COLORS[i].main;
        return card;
      }),
    ];
  }

  regionsPanel() {
    const { doc } = this;
    return [
      el('p.ed-note', { textContent: 'Pick the Region tool and drag on the map. Triggers use regions to know where things happen. "{p}" in a name stands for the player: gate-1, gate-2 and so on for "gate-{p}".' }),
      ...doc.regions.map((r) => {
        const name = el('input', { type: 'text', value: r.name, maxLength: 40, ariaLabel: 'Region name' });
        name.onchange = () => {
          let ok = false;
          // Rebuilding the panel now would swallow the click that ended the typing.
          this.edit(() => (ok = doc.renameRegion(r, name.value.trim())), false);
          name.value = r.name;
          if (!ok) this.say('Every region needs a name of its own.', true);
        };
        return el(
          `div.ed-card.ed-row${this.region === r ? '.picked' : ''}`,
          {},
          name,
          button('Show', () => {
            this.region = r;
            this.view.centerOn((r.x + r.w / 2) * TILE, (r.y + r.h / 2) * TILE);
            this.showSide();
          }),
          button('Remove', () => this.edit(() => (doc.regions = doc.regions.filter((x) => x !== r)))),
        );
      }),
    ];
  }

  triggersPanel() {
    const { doc } = this;
    return [
      el('p.ed-note', { textContent: 'When all of a trigger\'s conditions hold, its actions happen, from top to bottom.' }),
      button('Add a trigger', () => this.edit(() => (this.openTrigger = doc.addTrigger()))),
      ...doc.triggers.map((t, i) => (this.openTrigger === t ? this.triggerForm(t, i) : button(t.name, () => {
        this.openTrigger = t;
        this.showSide();
      }, { className: 'ed-closed' }))),
    ];
  }

  triggerForm(t, i) {
    const { doc } = this;
    const swap = (d) => this.edit(() => ([doc.triggers[i], doc.triggers[i + d]] = [doc.triggers[i + d], doc.triggers[i]]));
    return el(
      'div.ed-card.picked',
      {},
      this.textField('Name', t, 'name'),
      this.flagField('Once for each player', t, 'each'),
      this.flagField('Can happen again and again', t, 'repeat'),
      el('h3', { textContent: 'When' }),
      ...this.parts(CONDITIONS, t.when, 'Always'),
      el('h3', { textContent: 'Then' }),
      ...this.parts(ACTIONS, t.then, 'Nothing'),
      el(
        'div.ed-row.ed-foot',
        {},
        button('Up', () => swap(-1), { disabled: i === 0 }),
        button('Down', () => swap(1), { disabled: i === doc.triggers.length - 1 }),
        button('Copy', () => this.edit(() => {
          const copy = { ...JSON.parse(JSON.stringify(t)), name: `${t.name} (copy)`.slice(0, 60) };
          doc.triggers.splice(i + 1, 0, copy);
          this.openTrigger = copy;
        })),
        button('Remove', () => this.edit(() => (doc.triggers = doc.triggers.filter((x) => x !== t)))),
        button('Close', () => {
          this.openTrigger = null;
          this.showSide();
        }),
      ),
    );
  }

  parts(kinds, list, none) {
    const options = Object.entries(kinds).map(([k, v]) => [k, v.label]);
    const rows = list.map((part, i) =>
      el(
        'div.ed-part',
        {},
        el(
          'div.ed-row',
          {},
          dropdown(part.type, options, (v) => this.edit(() => (list[i] = newPart(kinds, v, this.doc.regions))), 'Kind'),
          button('×', () => this.edit(() => list.splice(i, 1)), { title: 'Remove', ariaLabel: 'Remove' }),
        ),
        ...Object.entries(kinds[part.type].fields).map(([key, kind]) => this.partField(part, key, kind)),
      ),
    );
    if (!list.length) rows.push(el('p.ed-note', { textContent: none }));
    rows.push(dropdown('', [['', 'Add…'], ...options], (v) => v && this.edit(() => list.push(newPart(kinds, v, this.doc.regions))), 'Add'));
    return rows;
  }

  partField(part, key, kind) {
    const labels = { owner: 'Player', what: 'Of what', unit: 'Kind of unit', op: 'Compared', count: 'Number', region: 'In region', goto: 'To region', name: 'Counter', text: 'Text', to: 'For', seconds: 'Seconds', percent: 'Health (%)', gold: 'Gold', wood: 'Lumber', oil: 'Oil', who: 'Speaker', clip: 'Recording (campaign only)', attack: 'Attack on the way', peaceful: 'Never fights' };
    const label = labels[key] || key;
    const units = Object.keys(UNITS).map((k) => [k, UNITS[k].name]);
    if (kind === 'number' || kind === 'whole') return this.numberField(label, part, key, -1e6, 1e6);
    if (kind === 'text') return this.textField(label, part, key, { max: 300, area: true });
    if (kind === 'name') return this.textField(label, part, key, { max: 40 });
    if (kind === 'flag') return this.flagField(label, part, key);
    if (kind === 'clip') return part[key] ? this.textField(label, part, key, { max: 40 }) : '';
    if (kind === 'res') return this.choiceField(label, part, key, [['gold', 'Gold'], ['wood', 'Lumber'], ['oil', 'Oil']]);
    if (kind === 'who') return this.choiceField(label, part, key, Object.entries(SPEAKERS).map(([k, name]) => [k, name || 'Nobody in sight']));
    if (kind === 'op') return this.choiceField(label, part, key, Object.keys(OPS).map((o) => [o, OP_NAMES[o] || o]));
    if (kind === 'owner') return this.choiceField(label, part, key, [['me', 'The trigger\'s player'], ...this.playerOptions()], { num: true });
    if (kind === 'to') return this.choiceField(label, part, key, [['all', 'Everyone'], ['me', 'The trigger\'s player'], ...this.playerOptions()], { num: true });
    if (kind === 'unit') return this.choiceField(label, part, key, [['any', 'Any unit'], ...units]);
    if (kind === 'type') return this.choiceField(label, part, key, [['any', 'Anything'], ['units', 'Any unit'], ['buildings', 'Any building'], ...units, ...Object.keys(BUILDINGS).map((k) => [k, BUILDINGS[k].name])]);
    // Regions: also offer "gate-{p}" where gate-1, gate-2… exist.
    const names = this.doc.regions.map((r) => r.name);
    const shared = [...new Set(names.filter((n) => /1/.test(n)).map((n) => n.replace('1', '{p}')))].filter((n) => names.includes(n.replace('{p}', '2')));
    const all = [...names, ...shared];
    if (!all.includes(part[key])) all.unshift(part[key]);
    return this.choiceField(label, part, key, all.map((n) => [n, n || 'Choose a region']));
  }

  // ---- files ------------------------------------------------------------------------

  saveDraft() {
    clearTimeout(this.draftTimer);
    try {
      localStorage.setItem(DRAFT, JSON.stringify({ id: this.doc.origin.id, scenario: this.doc.toScenario() }));
    } catch {
      // No room for the draft; Save will say so too.
    }
  }

  save() {
    const { origin } = this.doc;
    const id = keepMap(this.doc.check().scenario, origin.id);
    if (id) origin.id = id;
    this.saveDraft();
    this.say(id ? `Saved. You will find "${this.doc.name}" on the title screen, under Battle of the day & maps.` : 'The browser has no room for this map. Use Save file instead.', !id);
  }

  saveFile() {
    const { scenario } = this.doc.check();
    const url = URL.createObjectURL(new Blob([JSON.stringify(scenario)], { type: 'application/json' }));
    const name = scenario.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'map';
    el('a', { href: url, download: `${name}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  async openFile() {
    const [file] = this.file.files;
    this.file.value = '';
    if (!file) return;
    try {
      const { scenario } = checkScenario(JSON.parse(await file.text()), { unfinished: true });
      this.doc.replace(scenario);
      this.picked = null;
      this.changed();
      this.refresh();
      this.say(`Opened "${scenario.name}".`);
    } catch (err) {
      this.say(err instanceof SyntaxError ? 'That file is not a map.' : err.message, true);
    }
  }

  play() {
    let scenario;
    try {
      ({ scenario } = checkScenario(this.doc.toScenario()));
    } catch (err) {
      this.say(err.message, true);
      return;
    }
    this.hide();
    this.hooks.onPlay(scenario);
  }

  // ---- map ------------------------------------------------------------------------------

  // Brings the stand-in game that the view draws up to date with the map.
  syncGame() {
    const { doc } = this;
    if (this.game?.map.w !== doc.size || this.game.map.season !== doc.season) this.newGame();
    const { game } = this;
    const { map } = game;
    doc.tiles.forEach((t, i) => map.tiles[i] !== t && map.set(i % map.w, Math.floor(i / map.w), t));
    game.players.forEach((p, i) => (p.faction = doc.players[i]?.faction || 'human'));
    game.units = [];
    game.buildings = [];
    game.entities.clear();
    game.unitGrid.fill(0);
    game.airGrid.fill(0);
    game.buildingGrid.fill(0);
    this.ids = new Map();
    for (const e of doc.entities) {
      const made = UNITS[e.type] ? game.addUnit(e.type, e.owner, e.x, e.y) : game.addBuilding(e.type, e.owner, e.x, e.y);
      if (e.grown) made.promote();
      this.ids.set(e, made.id);
    }
  }

  newGame() {
    const { doc } = this;
    const players = Array.from({ length: MAX_PLAYERS }, () => ({ controller: 'idle' }));
    const scenario = { ...EditorDoc.blank(doc.size), season: doc.season, tiles: doc.toScenario().tiles, players, reveal: true };
    this.game = new Game({ scenario, seed: 1, revealMap: true });
    const { camX, camY } = this.view || {};
    this.view = new Renderer(this.canvas, this.game, { animals: false });
    this.minimap = new Minimap(this.mini, this.game);
    if (camX !== undefined) Object.assign(this.view, { camX, camY });
    this.resize();
  }

  resize() {
    const w = Math.max(1, this.stage.clientWidth);
    const h = Math.max(1, this.stage.clientHeight);
    this.view.resize(w / this.scale, h / this.scale);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
  }

  zoom(by) {
    const c = this.view.screenToWorld(this.view.width / 2, this.view.height / 2);
    this.scale = clamp(this.scale * by, 0.25, 2);
    this.resize();
    this.view.centerOn(c.x, c.y);
  }

  tileAt(sx, sy) {
    const w = this.view.screenToWorld(sx / this.scale, sy / this.scale);
    return { x: Math.floor(w.x / TILE), y: Math.floor(w.y / TILE) };
  }

  // Where a thing goes when its middle is at the pointer.
  corner(type, at) {
    const back = Math.floor((this.doc.sizeOf(type) - 1) / 2);
    return { x: at.x - back, y: at.y - back };
  }

  down(at, e) {
    const { doc, tool } = this;
    this.hover = at;
    if (e.button === 1 || (e.button === 0 && this.keys.has(' '))) {
      this.drag = { kind: 'pan', x: e.clientX, y: e.clientY };
      return;
    }
    if (e.button === 2 || tool.kind === 'erase') {
      doc.mark();
      this.drag = { kind: 'erase' };
      this.erase(at);
      return;
    }
    if (tool.kind === 'ground') {
      doc.mark();
      if (this.brush === 'fill') doc.fill(at.x, at.y, tool.type);
      else {
        doc.paint(at.x, at.y, this.brush, tool.type);
        this.drag = { kind: 'ground', ...at };
      }
      this.changed();
    } else if (tool.kind === 'place') {
      this.drag = { kind: 'place', ...at };
      this.placeAt(at, true);
    } else if (tool.kind === 'region') {
      this.drag = { kind: 'region', ...at };
    } else {
      this.picked = doc.entityAt(at.x, at.y) || null;
      if (this.picked) this.drag = { kind: 'move', dx: at.x - this.picked.x, dy: at.y - this.picked.y, marked: false };
      this.showSide();
    }
  }

  placeAt(at, first) {
    const { type } = this.tool;
    const c = this.corner(type, at);
    if (!this.doc.canPlace(type, c.x, c.y)) {
      if (first) this.say('There is no room for that here.', true);
      return;
    }
    if (first) this.doc.mark();
    this.doc.place(type, this.owner, c.x, c.y);
    this.say('');
    this.changed();
  }

  erase(at) {
    const e = this.doc.entityAt(at.x, at.y);
    if (!e) return;
    this.doc.remove(e);
    if (this.picked === e) {
      this.picked = null;
      this.showSide();
    }
    this.changed();
  }

  moveTo(at, e) {
    const { doc, drag } = this;
    this.hover = at;
    if (!drag) return;
    if (drag.kind === 'pan') {
      this.view.panBy((drag.x - e.clientX) / this.scale, (drag.y - e.clientY) / this.scale);
      Object.assign(drag, { x: e.clientX, y: e.clientY });
    } else if (drag.kind === 'erase') this.erase(at);
    else if (drag.kind === 'ground' && (at.x !== drag.x || at.y !== drag.y)) {
      doc.stroke(drag.x, drag.y, at.x, at.y, this.brush, this.tool.type);
      Object.assign(drag, at);
      this.changed();
    } else if (drag.kind === 'place' && (UNITS[this.tool.type] || BUILDINGS[this.tool.type].wall)) {
      // A quick hand skips tiles.
      for (const c of UNITS[this.tool.type] ? [at] : lineOfTiles(drag, at)) this.placeAt(c, false);
      Object.assign(drag, at);
    } else if (drag.kind === 'move') {
      const x = at.x - drag.dx;
      const y = at.y - drag.dy;
      const { picked } = this;
      if ((x === picked.x && y === picked.y) || !doc.canPlace(picked.type, x, y, picked)) return;
      if (!drag.marked) doc.mark();
      drag.marked = true;
      doc.move(picked, x, y);
      this.changed();
    }
  }

  up(at) {
    const { drag, doc } = this;
    this.drag = null;
    if (drag?.kind !== 'region') return;
    const c = (v) => clamp(v, 0, doc.size - 1);
    this.edit(() => (this.region = doc.addRegion(c(drag.x), c(drag.y), c(at.x), c(at.y))));
  }

  removePicked() {
    if (!this.picked) return;
    this.edit(() => {
      this.doc.remove(this.picked);
      this.picked = null;
    });
  }

  keyDown(e) {
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) this.step(k === 'y' || e.shiftKey ? 'redo' : 'undo');
    else if ((e.ctrlKey || e.metaKey) && k === 's') this.save();
    else if (k === 'delete' || k === 'backspace') this.removePicked();
    else if (k === 'escape') this.setTool({ kind: 'select' });
    else if (k === '+' || k === '=') this.zoom(2);
    else if (k === '-') this.zoom(0.5);
    else if (k.startsWith('arrow') || k === ' ') this.keys.add(e.key);
    else return;
    e.preventDefault();
  }

  draw(now) {
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const { view, doc } = this;
    const pan = (900 * dt) / this.scale;
    const held = (k) => (this.keys.has(k) ? 1 : 0);
    if (this.keys.size) view.panBy((held('ArrowRight') - held('ArrowLeft')) * pan, (held('ArrowDown') - held('ArrowUp')) * pan);
    view.syncTerrain(this.minimap);

    const selection = new Set(this.picked ? [this.ids.get(this.picked)] : []);
    const frame = { time: now / 1000, dt, selection, hover: null, markers: [], alerts: [], dragRect: null, placement: null };
    const { tool, hover } = this;
    if (hover && tool.kind === 'place' && BUILDINGS[tool.type]) {
      this.game.localPlayer = this.owner;
      frame.placement = { type: tool.type, ...this.corner(tool.type, hover), tileOk: (x, y) => doc.tileFree(tool.type, x, y) };
    }
    view.render(frame);
    this.game.localPlayer = 0;
    this.minimap.render(frame, view.footprint());

    const { ctx } = view;
    ctx.save();
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.translate(-view.camX, -view.camY);
    ctx.lineWidth = 2 / this.scale;
    ctx.font = `600 ${14 / this.scale}px "Alegreya Sans", sans-serif`;
    const box = (x, y, w, h, color, name) => {
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.14;
      ctx.fillRect(x * TILE, y * TILE, w * TILE, h * TILE);
      ctx.globalAlpha = 1;
      ctx.setLineDash([8 / this.scale, 5 / this.scale]);
      ctx.strokeRect(x * TILE, y * TILE, w * TILE, h * TILE);
      ctx.setLineDash([]);
      if (!name) return;
      ctx.shadowColor = '#000';
      ctx.shadowBlur = 4;
      ctx.fillText(name, x * TILE + 5 / this.scale, y * TILE + 16 / this.scale);
      ctx.shadowBlur = 0;
    };
    for (const r of doc.regions) box(r.x, r.y, r.w, r.h, r === this.region ? '#ffe28a' : '#8fd0ff', r.name);
    if (this.drag?.kind === 'region' && hover) {
      const x = Math.min(this.drag.x, hover.x);
      const y = Math.min(this.drag.y, hover.y);
      box(x, y, Math.abs(hover.x - this.drag.x) + 1, Math.abs(hover.y - this.drag.y) + 1, '#ffe28a');
    } else if (hover && doc.inside(hover.x, hover.y)) {
      const n = tool.kind === 'ground' && this.brush !== 'fill' ? this.brush : 1;
      const back = Math.floor((n - 1) / 2);
      const bad = tool.kind === 'place' && UNITS[tool.type] && !doc.tileFree(tool.type, hover.x, hover.y);
      if (tool.kind !== 'place' || UNITS[tool.type]) {
        ctx.strokeStyle = tool.kind === 'erase' || bad ? '#ff6a55' : '#fff';
        ctx.strokeRect((hover.x - back) * TILE, (hover.y - back) * TILE, n * TILE, n * TILE);
      }
    }
    ctx.restore();
  }
}
