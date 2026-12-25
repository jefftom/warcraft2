// Fingers instead of a mouse. A tap does what is most likely meant: it picks
// one of the player's own, or gives an order to whoever is picked. Dragging
// moves the map, two fingers zoom, and holding a finger still for a moment is
// the other mouse button, or the start of a box when the finger then moves.
//
// Everything ends in the controller's own methods, as clicks do.

import { TILE } from './config.js';

const SLACK = 10; // pixels a finger may tremble
const HOLD = 420; // milliseconds until a still finger counts as held
const TWIST = 0.22; // radians that two fingers turn before the map turns with them
const ZOOM = 830; // turns the logarithm of a pinch into what a mouse wheel sends
const AROUND = [[0, 0], [0, -12], [12, 0], [0, 12], [-12, 0], [0, 22], [16, 16], [-16, 16]];

// What an order given beside something may be meant for. Everybody else in the way is only in the way.
const MEANT = {
  move: () => false,
  patrol: () => false,
  unload: () => false,
  cast: () => false,
  attack: (e, ctl) => ctl.game.isHostile({ owner: ctl.me }, e),
  blast: (e, ctl) => ctl.game.isHostile({ owner: ctl.me }, e),
  harvest: (e, ctl) => e.type === 'goldmine' || (e.type === 'oilplatform' && e.owner === ctl.me),
  repair: (e, ctl) => ctl.game.canRepair(ctl.me, e),
};

export class TouchInput {
  /** @param onFirst called once, when it turns out that there are fingers at work */
  constructor(controller, onFirst = () => {}) {
    this.ctl = controller;
    this.onFirst = onFirst;
    this.seen = false;
    this.one = null; // the finger down: { id, x0, y0, x, y, how } with how = 'tap', 'pan', 'held', 'box' or 'aim'
    this.two = null; // the pinch: { x, y, spread, angle }, and `twist` once the map turns too
    const opt = { signal: controller.abort.signal, passive: false };
    const on = (el, type, f) =>
      el.addEventListener(
        type,
        (e) => {
          // Without this the browser would also send mouse clicks.
          e.preventDefault();
          if (controller.enabled) f.call(this, e);
          else this.forget();
        },
        opt,
      );
    on(controller.canvas, 'touchstart', this.start);
    on(controller.canvas, 'touchmove', this.move);
    on(controller.canvas, 'touchend', this.end);
    on(controller.canvas, 'touchcancel', this.forget);
    on(controller.minimapCanvas, 'touchstart', this.map);
    on(controller.minimapCanvas, 'touchmove', this.map);
    on(controller.minimapCanvas, 'touchend', this.first);
  }

  first() {
    if (this.seen) return;
    this.seen = true;
    this.onFirst();
  }

  /** Lets the controller know where the finger is, as if it were the pointer. */
  point(t, inside) {
    const { mouse } = this.ctl;
    const p = this.ctl.canvasPoint(t);
    // Never "in the window": that would scroll the map at the edges.
    Object.assign(mouse, { x: p.x, y: p.y, cx: t.clientX, cy: t.clientY, inside, inWindow: false });
    return p;
  }

  // Only the fingers on the map count (`targetTouches`): others may rest on the panel.
  start(e) {
    this.ctl.audio.unlock();
    if (e.targetTouches.length === 1) {
      const t = e.targetTouches[0];
      const p = this.point(t, true);
      this.one = { id: t.identifier, x0: p.x, y0: p.y, x: p.x, y: p.y, how: this.ctl.mode ? 'aim' : 'tap' };
      clearTimeout(this.timer);
      this.ctl.startWall();
      if (!this.ctl.mode) this.timer = setTimeout(() => this.hold(), HOLD);
    } else if (e.targetTouches.length === 2) {
      this.forget();
      this.two = this.pinch(e);
    }
  }

  hold() {
    if (this.one?.how !== 'tap' || !this.ctl.enabled) return;
    this.one.how = 'held';
    navigator.vibrate?.(12);
    const { x0: x, y0: y } = this.one;
    this.ctl.drag = { x0: x, y0: y, x1: x, y1: y, shift: false, ctrl: false };
  }

  pinch(e) {
    const [a, b] = [...e.targetTouches].map((t) => this.ctl.canvasPoint(t));
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, spread: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), angle: Math.atan2(b.y - a.y, b.x - a.x) };
  }

  move(e) {
    const { ctl, one, two } = this;
    if (two && e.targetTouches.length >= 2) {
      const now = this.pinch(e);
      ctl.view.panBy(two.x - now.x, two.y - now.y);
      ctl.view.zoomBy(Math.log(two.spread / now.spread) * ZOOM);
      const turn = Math.atan2(Math.sin(now.angle - two.angle), Math.cos(now.angle - two.angle));
      if (two.twist) ctl.view.turnBy(turn);
      else if (Math.abs(turn) < TWIST) now.angle = two.angle; // most pinches are a little crooked
      this.two = { ...now, twist: two.twist || Math.abs(turn) >= TWIST };
      return;
    }
    const t = one && [...e.targetTouches].find((x) => x.identifier === one.id);
    if (!t) return;
    const p = this.point(t, true);
    const far = Math.abs(p.x - one.x0) > SLACK || Math.abs(p.y - one.y0) > SLACK;
    if (one.how === 'tap' && far) {
      one.how = 'pan';
      clearTimeout(this.timer);
    } else if (one.how === 'held' && far) one.how = 'box';
    if (one.how === 'pan') ctl.view.panBy(one.x - p.x, one.y - p.y);
    if (one.how === 'box') Object.assign(ctl.drag, { x1: p.x, y1: p.y });
    one.x = p.x;
    one.y = p.y;
  }

  end(e) {
    clearTimeout(this.timer);
    if (e.targetTouches.length) {
      // One finger of a pinch is still down: it does nothing more.
      this.two = null;
      return;
    }
    const { ctl, one } = this;
    this.one = this.two = null;
    if (one) {
      if (one.how === 'aim') this.aim(one);
      else if (one.how === 'box') ctl.onMouseUp({ button: 0 });
      else if (one.how === 'held') {
        ctl.drag = null;
        if (ctl.ownSelectedUnits().length || ctl.ownBuilding()) ctl.rightClick(...this.near(one));
        else this.pick(one);
      } else if (one.how === 'tap') this.tap(one);
    }
    ctl.mouse.inside = false;
    // Only now: the page makes its buttons bigger, and the map moves a little.
    this.first();
  }

  forget() {
    clearTimeout(this.timer);
    this.one = this.two = null;
    this.ctl.drag = null;
    this.ctl.wallFrom = null;
    this.ctl.mouse.inside = false;
  }

  /** A finger is wide: the closest place around it with something on it. */
  near({ x, y }, meant = () => true) {
    for (const [dx, dy] of AROUND) {
      const e = this.ctl.pickAt(x + dx, y + dy);
      if (e && meant(e, this.ctl)) return [x + dx, y + dy];
    }
    return [x, y];
  }

  aim(one, keep = false) {
    const { ctl } = this;
    if (ctl.mode?.type === 'place') ctl.tryPlace(keep);
    else if (ctl.mode) {
      const { cmd } = ctl.mode;
      const [x, y] = this.near(one, MEANT[cmd]);
      let target = ctl.pickAt(x, y);
      // Behind a worker there may be a tree.
      if (target && cmd === 'harvest' && !MEANT.harvest(target, ctl)) target = null;
      const w = ctl.view.screenToWorld(target ? x : one.x, target ? y : one.y);
      if (w) ctl.executeTarget(w.x, w.y, target, keep);
    }
  }

  pick(one) {
    const [x, y] = this.near(one);
    this.ctl.drag = { x0: x, y0: y, x1: x, y1: y, shift: false, ctrl: false };
    this.ctl.onMouseUp({ button: 0 });
  }

  tap(one) {
    const { ctl } = this;
    const at = this.near(one);
    if (ctl.ownSelectedUnits().length && !ctl.watching && !this.wantsToPick(ctl.pickAt(...at), at)) ctl.rightClick(...at);
    else this.pick(one);
  }

  /** With units picked: is a tap on this meant to pick it, or as an order? */
  wantsToPick(target, [x, y]) {
    const { ctl } = this;
    if (!target || target.owner !== ctl.me) return false;
    const units = ctl.ownSelectedUnits();
    if (target.constructing && units.some((u) => u.isWorker)) return false;
    const w = ctl.view.screenToWorld(x, y);
    const what = w && ctl.game.smartKind(units, Math.floor(w.x / TILE), Math.floor(w.y / TILE), target);
    return what === 'move';
  }

  map(e) {
    const { ctl } = this;
    const p = ctl.minimapPoint(e.targetTouches[0]);
    const down = e.type === 'touchstart';
    // A finger that gave an order does not drag the view along as well.
    if (down) this.ordered = ctl.mode?.type === 'target';
    if (!this.ordered) ctl.centerOn(p.x, p.y);
    else if (down) ctl.executeTarget(p.x, p.y, null, false);
  }
}
