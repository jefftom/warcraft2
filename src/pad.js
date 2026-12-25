// A game controller instead of a mouse. The left stick moves a pointer that does
// what the mouse does, on the battlefield and on every page; the buttons have the
// orders that are needed most, and holding the left trigger opens the orders in
// the panel, where the stick points at one of the nine places.
//
// On the battlefield everything ends in the controller's own methods, as clicks do.
// Everywhere else the page gets the events that a mouse would send.

/** What is written on the buttons, by maker. */
const LABELS = {
  xbox: { a: 'A', b: 'B', x: 'X', y: 'Y', lb: 'LB', rb: 'RB', lt: 'LT', rt: 'RT', view: 'View', start: 'Menu' },
  sony: { a: '✕', b: '○', x: '□', y: '△', lb: 'L1', rb: 'R1', lt: 'L2', rt: 'R2', view: 'Create', start: 'Options' },
  nintendo: { a: 'B', b: 'A', x: 'Y', y: 'X', lb: 'L', rb: 'R', lt: 'ZL', rt: 'ZR', view: '−', start: '+' },
};

// In the order of the "standard" layout. The names are the places on an Xbox controller.
const BUTTONS = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'view', 'start', 'ls', 'rs', 'up', 'down', 'left', 'right'];
const ARROWS = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] };

const DEAD = 0.18; // how far a stick at rest may be off
const SPEED = 1100; // pixels a second with the stick pushed all the way
const SCROLL = 1100;
const ZOOM = 900;
const TURN = 1.6; // radians a second
const SLACK = 5; // pixels the pointer may move in a press that is no box
const KEEP = 0.5; // seconds until a held arrow stores a group instead of picking it
const PRESSABLE = 'button, a[href], summary, label, select, input, textarea, [role="button"]';

export function labelsFor(id) {
  if (/054c|sony|playstation|dualshock|dualsense/i.test(id)) return LABELS.sony;
  if (/057e|nintendo|switch|joy-con/i.test(id)) return LABELS.nintendo;
  return LABELS.xbox;
}

/** A stick without its dead middle, and gentle near it. */
export function stick(x = 0, y = 0) {
  const far = Math.sqrt(x * x + y * y);
  if (far < DEAD) return { x: 0, y: 0 };
  const push = Math.min(1, (far - DEAD) / (1 - DEAD));
  const k = (push * (0.35 + 0.65 * push)) / far;
  return { x: x * k, y: y * k };
}

/** The place (0 to 8) on the command card that a stick points at. */
export function placeOf(x, y) {
  const part = (v) => (v > 0.4 ? 2 : v < -0.4 ? 0 : 1);
  return part(y) * 3 + part(x);
}

export class GamePad {
  /**
   * @param page what is around the game:
   *   session() the running game, with its controller and ui;
   *   root() the page in front, or null while playing;
   *   talk the conversation;
   *   bar the replay's bar;
   *   speed() how fast the pointer moves, 1 being usual;
   *   used(on) called when the player takes up the controller or puts it down;
   *   pointer, hints the elements that this draws into.
   */
  constructor(page) {
    this.page = page;
    this.on = false;
    this.labels = LABELS.xbox;
    this.held = {};
    this.x = this.y = 0;
    this.root = undefined;
    this.place = null; // on the command card, while the left trigger is held
    this.down = null; // what was pressed on the page and not let go yet
    this.over = null;
    this.stamps = new Map();
    for (const type of ['pointermove', 'pointerdown']) window.addEventListener(type, (e) => this.on && e.isTrusted && (e.movementX || e.movementY || type === 'pointerdown') && this.sleep(), true);
  }

  // ---- what the hands do -----------------------------------------------------

  /** The controller that moved last. */
  find() {
    // On wheels, pedals and the like, nobody knows which button is which.
    const pads = [...(navigator.getGamepads?.() || [])].filter((p) => p?.connected && p.mapping === 'standard');
    for (const p of pads) {
      if (this.stamps.get(p.index) === p.timestamp) continue;
      this.stamps.set(p.index, p.timestamp);
      this.index = p.index;
    }
    return pads.find((p) => p.index === this.index) || pads[0];
  }

  update(dt) {
    const pad = document.hasFocus() ? this.find() : null;
    if (!pad) {
      if (this.on) this.sleep();
      return;
    }
    const was = this.held;
    const now = {};
    BUTTONS.forEach((name, i) => {
      const b = pad.buttons[i];
      now[name] = !!b && (b.pressed || b.value > 0.4);
    });
    this.held = now;
    const hit = BUTTONS.filter((name) => now[name] && !was[name]);
    const left = stick(pad.axes[0], pad.axes[1]);
    const right = stick(pad.axes[2], pad.axes[3]);
    if (!this.on) {
      // The first press only says that somebody is there. A worn stick may never rest in the middle.
      this.rest ||= left;
      if (hit.length || Math.abs(left.x - this.rest.x) + Math.abs(left.y - this.rest.y) > 0.3) this.wake(pad);
      return;
    }
    const root = this.page.root();
    if (root !== this.root) this.arrive(root);
    if (root) this.onPage(root, dt, hit, left, right);
    else this.onField(dt, hit, was, left, right);
    this.look();
    this.hint(root);
    this.show();
  }

  wake(pad) {
    this.on = true;
    this.labels = labelsFor(pad.id);
    this.root = undefined;
    this.page.used(true);
    this.arrive(this.page.root());
    this.show();
  }

  /** The mouse is back, or the controller is gone. */
  sleep() {
    this.release(true);
    this.dropBox();
    this.leaveCard();
    this.look(null);
    this.on = false;
    this.rest = null;
    const ctl = this.page.session()?.controller;
    if (ctl) ctl.buttons = null;
    this.page.pointer.hidden = true;
    this.page.hints.hidden = true;
    this.hinted = null;
    this.page.used(false);
  }

  /** Another page is in front: start at its main button. On the field, in the middle. */
  arrive(root) {
    this.release(true);
    this.dropBox();
    this.leaveCard();
    this.root = root;
    const at = root && document.activeElement !== document.body && root.contains(document.activeElement) ? document.activeElement : root ? null : this.page.session()?.controller.canvas;
    if (at) this.goTo(at);
    else if (!this.x && !this.y) Object.assign(this, { x: innerWidth / 2, y: innerHeight / 2 });
  }

  /** Forgets a box that was being drawn. */
  dropBox() {
    const ctl = this.page.session()?.controller;
    if (ctl) ctl.drag = null;
  }

  goTo(el) {
    const r = el.getBoundingClientRect();
    this.x = r.left + r.width / 2;
    this.y = r.top + r.height / 2;
  }

  /** Moves the pointer; what would lead out of the window comes back. */
  move(left, dt, slow = 1) {
    const far = SPEED * this.page.speed() * slow * dt;
    const x = this.x + left.x * far;
    const y = this.y + left.y * far;
    this.x = Math.max(1, Math.min(innerWidth - 2, x));
    this.y = Math.max(1, Math.min(innerHeight - 2, y));
    return { x: x - this.x, y: y - this.y };
  }

  // ---- on the battlefield ------------------------------------------------------

  onField(dt, hit, was, left, right) {
    const { controller: ctl } = this.page.session();
    const { held } = this;
    const queue = held.rt;
    ctl.buttons = this.labels;
    if (hit.length) ctl.audio.unlock();
    if (held.lt && !this.shut && this.onCard(ctl, hit, left)) return;
    if (!held.lt) this.shut = false;
    this.leaveCard();

    const pace = SCROLL * ctl.options.scroll * dt;
    // The pointer slows down over what can be picked, and pushes the map at the edge.
    const push = this.move(left, dt, ctl.hover ? 0.55 : 1);
    // Both shoulder buttons: the right stick turns the view instead.
    const turning = held.lb && held.rb;
    if (turning) ctl.view.turnBy(-right.x * TURN * dt);
    if (push.x || push.y || (!turning && (right.x || right.y))) ctl.view.panBy(push.x + (turning ? 0 : right.x * pace), push.y + (turning ? 0 : right.y * pace));
    if (held.lb !== held.rb) ctl.view.zoomBy((held.lb ? 1 : -1) * ZOOM * dt);
    ctl.onMouseMove({ clientX: this.x, clientY: this.y });
    ctl.mouse.inWindow = false; // the map scrolls at the edges, but not by itself

    const p = ctl.canvasPoint({ clientX: this.x, clientY: this.y });
    const el = document.elementFromPoint(this.x, this.y);
    const field = el === ctl.canvas;
    for (const name of hit) {
      if (name === 'a') {
        if (!field) this.press(el, queue);
        else if (ctl.startWall()) continue; // laid when the button is let go
        else if (ctl.mode) ctl.touch.aim(p, queue);
        else ctl.drag = { x0: p.x, y0: p.y, x1: p.x, y1: p.y, shift: queue, ctrl: false };
      } else if (name === 'x') {
        if (ctl.watching) ctl.watching();
        else if (!field) this.fire(el, 'mousedown', { button: 2, shiftKey: queue });
        else if (ctl.mode) ctl.cancelMode();
        else ctl.rightClick(...this.aim(ctl, p), queue);
      } else if (name === 'y') this.charge(ctl, p, field, queue);
      else if (name === 'b') ctl.stepBack();
      else if (name === 'start') ctl.onMenu();
      else if (name === 'view') {
        if (this.page.talk.busy) this.page.talk.next();
        else if (ctl.selected().length) ctl.centerOnEntities(ctl.selected());
      } else if (name === 'ls' && ctl.hover && (ctl.hover.owner === ctl.me || ctl.watching)) ctl.selectSameType(ctl.hover);
      else if (ARROWS[name]) this.arrow(ctl, name);
    }
    if (was.a && !held.a) this.letGo(ctl);
    this.keepGroup(ctl, dt);
  }

  letGo(ctl) {
    const d = ctl.drag;
    if (ctl.wallFrom) return ctl.tryPlace();
    if (!d) return this.release();
    // A stick is not as exact as a mouse: take what is next to the pointer.
    if (Math.abs(d.x1 - d.x0) <= SLACK && Math.abs(d.y1 - d.y0) <= SLACK) {
      const [x, y] = ctl.touch.near({ x: d.x0, y: d.y0 });
      Object.assign(d, { x0: x, y0: y, x1: x, y1: y });
    }
    ctl.onMouseUp({ button: 0 });
    return undefined;
  }

  /** Where an order goes: to something close by, but not to one of our own on the way. */
  aim(ctl, p) {
    if (ctl.pickAt(p.x, p.y)) return [p.x, p.y];
    const at = ctl.touch.near(p);
    const e = ctl.pickAt(...at);
    return e && !(e.kind === 'unit' && e.owner === ctl.me) ? at : [p.x, p.y];
  }

  /** Attack whatever is there, or whoever is met on the way there. */
  charge(ctl, p, field, queue) {
    const attack = ctl.getCommands().find((c) => c.id === 'attack');
    if (!attack || !field) return;
    ctl.runCommand(attack);
    if (ctl.mode) ctl.touch.aim(p, queue);
    ctl.cancelMode();
  }

  arrow(ctl, name) {
    if (ctl.watching) {
      if (ARROWS[name][0]) this.page.bar.faster(ARROWS[name][0]);
    } else if (this.held.rt) this.group = { key: String(Object.keys(ARROWS).indexOf(name) + 1), name, time: 0 };
    else if (name === 'up') ctl.selectArmy();
    else if (name === 'right') ctl.nextIdle();
    else if (name === 'down') ctl.lookAtAlarm();
    else {
      const hall = ctl.game.buildings.find((b) => b.owner === ctl.me && b.def.depot?.includes('gold') && !b.dead) || ctl.game.buildings.find((b) => b.owner === ctl.me && !b.dead);
      if (!hall) return;
      ctl.setSelection([hall]);
      ctl.centerOnEntities([hall]);
    }
  }

  /** The right trigger with an arrow picks a group; held for a moment, it makes one. */
  keepGroup(ctl, dt) {
    const g = this.group;
    if (!g) return;
    g.time += dt;
    if (!this.held[g.name]) ctl.controlGroup(g.key, false);
    else if (g.time >= KEEP) ctl.controlGroup(g.key, true);
    else return;
    this.group = null;
  }

  // ---- the orders in the panel -------------------------------------------------

  /** @returns whether the orders are open */
  onCard(ctl, hit, left) {
    const cmds = ctl.getCommands();
    if (!cmds.length) return false;
    if (this.place === null) {
      this.place = 4;
      ctl.mouse.inside = false;
      this.release();
      this.dropBox();
    }
    if (left.x * left.x + left.y * left.y > 0.2) {
      const far = Math.sqrt(left.x * left.x + left.y * left.y);
      this.place = placeOf(left.x / far, left.y / far);
    }
    for (const name of hit) {
      if (ARROWS[name]) {
        const [dx, dy] = ARROWS[name];
        const col = Math.max(0, Math.min(2, (this.place % 3) + dx));
        const row = Math.max(0, Math.min(2, Math.floor(this.place / 3) + dy));
        this.place = row * 3 + col;
      } else if (name === 'a') {
        const cmd = cmds.find((c) => c.place === this.place);
        if (cmd) ctl.runCommand(cmd);
        // Now it needs a spot on the map: the stick is the pointer again.
        if (ctl.mode) {
          this.shut = true;
          this.leaveCard();
          return true;
        }
      } else if (name === 'b' && (ctl.mode || ctl.menu !== 'main')) ctl.stepBack();
      else if (name === 'start') ctl.onMenu();
    }
    this.mark();
    return true;
  }

  /** Shows which place the stick points at. The panel may have been drawn anew. */
  mark() {
    const { ui, controller } = this.page.session();
    const el = ui.els.commands.children[this.place];
    if (!el || el.classList.contains('pointed')) return;
    ui.els.commands.querySelector('.pointed')?.classList.remove('pointed');
    el.classList.add('pointed');
    const cmd = controller.getCommands().find((c) => c.place === this.place);
    if (cmd) ui.showTooltip(cmd);
    else ui.hideTooltip();
  }

  leaveCard() {
    if (this.place === null) return;
    this.place = null;
    const ui = this.page.session()?.ui;
    ui?.els.commands.querySelector('.pointed')?.classList.remove('pointed');
    ui?.hideTooltip();
  }

  // ---- on the pages ---------------------------------------------------------------

  onPage(root, dt, hit, left, right) {
    this.move(left, dt);
    let el = document.elementFromPoint(this.x, this.y);
    if (right.x || right.y) {
      let box = el;
      while (box && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
      box?.scrollBy(0, right.y * SCROLL * dt);
    }
    if (left.x || left.y) this.fire(this.down || el, 'pointermove');
    for (const name of hit) {
      if (name === 'a') this.press(el);
      else if (name === 'b' || name === 'start') document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      else if (ARROWS[name]) {
        this.jump(root, el, ...ARROWS[name]);
        el = document.elementFromPoint(this.x, this.y);
      }
    }
    if (this.down && !this.held.a) this.release();
  }

  /** To the next thing in that direction that can be pressed. */
  jump(root, el, dx, dy) {
    const here = el?.closest(PRESSABLE);
    if (dx && here?.matches('select, input[type="range"]')) return this.turn(here, dx);
    let best = null;
    let least = Infinity;
    for (const e of root.querySelectorAll(PRESSABLE)) {
      if (e === here || e.disabled || !(e.checkVisibility ? e.checkVisibility() : e.offsetParent) || e.closest('[inert]') || (e.matches('label') && e.control)) continue;
      const r = e.getBoundingClientRect();
      if (!r.width) continue;
      // The closest point of it counts, so that wide ones are not left out.
      const x = Math.max(r.left + 4, Math.min(r.right - 4, this.x)) - this.x;
      const y = Math.max(r.top + 4, Math.min(r.bottom - 4, this.y)) - this.y;
      const ahead = x * dx + y * dy;
      if (ahead < 6) continue;
      const far = ahead + 2.5 * Math.abs(x * dy + y * dx);
      if (far < least) {
        least = far;
        best = e;
      }
    }
    if (!best) return undefined;
    best.scrollIntoView({ block: 'nearest' });
    this.goTo(best);
    return undefined;
  }

  /** Lists don't open for a controller: each press takes the next choice. */
  turn(el, by) {
    if (el.tagName === 'SELECT') {
      const free = [...el.options].filter((o) => !o.disabled);
      const next = free[(free.indexOf(el.selectedOptions[0]) + by + free.length) % free.length];
      if (!next || next.selected) return;
      el.value = next.value;
    } else if (by > 0) el.stepUp();
    else el.stepDown();
    for (const type of ['input', 'change']) el.dispatchEvent(new Event(type, { bubbles: true }));
  }

  press(el, shiftKey = false) {
    if (!el) return;
    this.down = el;
    this.fire(el, 'pointerdown', { shiftKey });
    this.fire(el, 'mousedown', { shiftKey });
  }

  /** Lets go of what was pressed. With `off`, nothing comes of it. */
  release(off = false) {
    const el = this.down;
    if (!el) return;
    this.down = null;
    this.fire(el, 'pointerup');
    this.fire(el, 'mouseup');
    if (off) return;
    const now = document.elementFromPoint(this.x, this.y);
    const it = el.closest(PRESSABLE);
    if (now !== el && now?.closest(PRESSABLE) !== it) return;
    if (it?.matches('select')) this.turn(it, 1);
    else if (it?.matches('input[type="range"]')) this.slide(it);
    else {
      if (it?.matches('input, textarea')) it.focus();
      // A real click, so that boxes tick, links lead on and lists of links work.
      (now || el).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, view: window, detail: 1, clientX: this.x, clientY: this.y }));
    }
  }

  slide(el) {
    const r = el.getBoundingClientRect();
    const [min, max] = [Number(el.min || 0), Number(el.max || 100)];
    el.value = min + Math.max(0, Math.min(1, (this.x - r.left) / r.width)) * (max - min);
    for (const type of ['input', 'change']) el.dispatchEvent(new Event(type, { bubbles: true }));
  }

  fire(el, type, more = {}) {
    if (!el) return;
    const pointer = type.startsWith('pointer');
    const at = { clientX: this.x, clientY: this.y, view: window, bubbles: type !== 'pointerleave', cancelable: true, composed: true, button: type === 'pointermove' ? -1 : 0, buttons: this.down ? 1 : 0, ...more };
    el.dispatchEvent(pointer ? new PointerEvent(type, { pointerId: 1, pointerType: 'mouse', isPrimary: true, ...at }) : new MouseEvent(type, at));
  }

  /** Lets the page know what the pointer is over now, for explanations and frames. */
  look(el = document.elementFromPoint(this.x, this.y)) {
    if (el === this.over) return;
    for (let e = this.over; e && !e.contains(el); e = e.parentElement) this.fire(e, 'pointerleave');
    this.over = el;
    if (el) this.fire(el, 'pointerover');
    const it = el?.closest(PRESSABLE);
    if (it === this.framed) return;
    this.framed?.classList.remove('pad-over');
    it?.classList.add('pad-over');
    this.framed = it;
  }

  // ---- what is drawn ----------------------------------------------------------------

  show() {
    const { pointer } = this.page;
    pointer.hidden = this.place !== null;
    pointer.style.transform = `translate(${Math.round(this.x)}px, ${Math.round(this.y)}px)`;
    const ctl = this.root ? null : this.page.session()?.controller;
    pointer.classList.toggle('aiming', !!ctl?.mode);
  }

  /** What the buttons do right now, at the edge of the battlefield. */
  hint(root) {
    const { hints, talk } = this.page;
    const l = this.labels;
    let list = [];
    const ctl = root ? null : this.page.session().controller;
    if (root) list = [];
    else if (this.place !== null) list = [[l.a, 'Give it'], [ctl.menu !== 'main' && l.b, 'Back']];
    else if (ctl.watching) list = [[l.x, 'Pause'], ['◄ ►', 'Speed'], [`${l.lb} ${l.rb}`, 'Zoom'], [l.start, 'Menu']];
    else if (ctl.mode) list = [[l.a, 'Here'], [l.b, 'Never mind']];
    else {
      const units = ctl.ownSelectedUnits();
      const some = units.length || ctl.ownBuilding();
      list = [
        [l.a, some ? 'Pick' : 'Pick, or hold to draw a box'],
        [some && l.x, units.length ? 'Send' : 'Gather here'],
        [units.some((u) => u.canAttack() && !u.isBomb) && l.y, 'Attack'],
        [some && l.lt, 'Orders'],
        [!some && '▲', 'Army'],
        [!some && '►', 'Idle worker'],
        [talk.busy && l.view, 'Next line'],
      ];
    }
    list = list.filter(([key]) => key);
    const sig = list.join('|');
    if (sig === this.hinted) return;
    this.hinted = sig;
    hints.hidden = !list.length;
    hints.replaceChildren(
      ...list.map(([key, what]) => {
        const span = document.createElement('span');
        span.append(Object.assign(document.createElement('kbd'), { textContent: key }), ` ${what}`);
        return span;
      }),
    );
  }
}
