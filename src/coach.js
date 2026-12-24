// A few steps that show a newcomer the controls, one card at a time. Each step
// waits until it makes sense, and goes away by itself once it has been done.
//
// The coach only watches: it never gives orders or changes the game.

import { TILE } from './config.js';
import { length2 } from './util.js';

const own = (c, test) => c.game.units.some((u) => u.owner === c.me && !u.dead && test(u));
const has = (c, type) => c.game.buildings.some((b) => b.owner === c.me && !b.dead && b.type === type);
const names = (c) => c.game.defs(c.me);
const keyOf = (c, id) => c.controller.getCommands().find((x) => x.id === id)?.hotkey;
// The names of a game controller's buttons, if one is in use.
const padOf = (c) => c.pad?.();
const pickedWorker = (c) => c.controller.ownSelectedUnits().some((u) => u.isWorker);

// id, `when` it applies (always, if missing), the words, and how it is `done`.
// `start` keeps something to compare with later.
const STEPS = [
  {
    id: 'select',
    when: (c) => own(c, (u) => u.isMilitary),
    title: 'Pick your troops',
    text: (c) => {
      if (padOf(c)) return `Hold ${padOf(c).a} and draw a box around your soldiers. A short press picks just one, and up on the D-pad picks everybody who can fight.`;
      return c.touch?.() ? 'Hold a finger still for a moment, then draw a box around your soldiers. A tap picks just one.' : 'Hold the left mouse button and draw a box around your soldiers. A click picks just one.';
    },
    done: (c) => c.controller.ownSelectedUnits().some((u) => u.isMilitary),
  },
  {
    id: 'move',
    when: (c) => own(c, (u) => u.isMilitary),
    title: 'Send them off',
    text: (c) => {
      if (padOf(c)) return `With soldiers picked, point at the ground and press ${padOf(c).x} to march there. On an enemy, it is an attack.`;
      return c.touch?.() ? 'With soldiers picked, tap the ground to march there. Tap an enemy to attack.' : 'With soldiers picked, right-click the ground to march there. Right-click an enemy to attack.';
    },
    done: (c) => own(c, (u) => u.isMilitary && u.order),
  },
  {
    id: 'camera',
    title: 'Look around',
    text: (c) => {
      if (padOf(c)) return `The right stick scrolls${c.zooms ? `, and ${padOf(c).lb} and ${padOf(c).rb} zoom` : ''}. Pressing ${padOf(c).a} on the small map jumps there.`;
      if (c.touch?.()) return `Drag the ground with a finger. A tap on the small map jumps there${c.zooms ? ', and two fingers zoom' : ''}.`;
      const edge = c.controller.options.edges ? 'Push the pointer against the edge of the screen, or use the arrow keys.' : 'Use the arrow keys, or drag the ground with the middle mouse button.';
      return `${edge} A click on the small map jumps there${c.zooms ? ', and the wheel zooms' : ''}.`;
    },
    start: (c) => c.center(),
    done: (c, from) => {
      const now = c.center();
      return !!from && !!now && length2(now.x - from.x, now.y - from.y) > 5 * TILE;
    },
  },
  {
    id: 'charge',
    when: (c) => own(c, (u) => u.isMilitary),
    title: 'March ready to fight',
    text: (c) => {
      if (padOf(c)) return `With soldiers picked, press ${padOf(c).y} on a spot. They go there and fight whoever they meet on the way.`;
      const key = !c.touch?.() && keyOf(c, 'attack');
      return `${key ? `Press ${key}` : 'Pick some soldiers, choose Attack in the panel'}, then click the ground. Your soldiers go there and fight whoever they meet on the way.`;
    },
    done: (c) => own(c, (u) => u.isMilitary && u.order?.type === 'attackMove'),
  },
  {
    id: 'mine',
    when: (c) => own(c, (u) => u.isWorker) && has(c, 'townhall'),
    title: 'Put people to work',
    text: (c) => {
      if (padOf(c)) return `Pick some ${names(c).units.peasant.name}s, point at a gold mine and press ${padOf(c).x}. On a tree, it means chopping wood.`;
      const click = c.touch?.() ? 'tap' : 'right-click';
      return `Pick some ${names(c).units.peasant.name}s, then ${click} a gold mine. ${click === 'tap' ? 'Tap' : 'Right-click'} a tree to chop wood.`;
    },
    done: (c) => own(c, (u) => u.isWorker && (u.carry || u.order?.type === 'harvest')),
  },
  {
    id: 'build',
    when: (c) => own(c, (u) => u.isWorker) && has(c, 'townhall') && !has(c, 'barracks'),
    title: 'Build something',
    text: (c) => {
      const n = names(c);
      if (pickedWorker(c) && padOf(c)) return `Hold ${padOf(c).lt}, point the left stick at the hammer and press ${padOf(c).a}. Choose the ${n.buildings.barracks.name}, let go, and press ${padOf(c).a} on a clear spot.`;
      if (pickedWorker(c) && c.touch?.()) return `Tap the hammer in the panel and choose the ${n.buildings.barracks.name}. Then tap a clear spot, or drag to find one.`;
      return pickedWorker(c) ? `Press ${keyOf(c, 'build') || 'the hammer'} and choose the ${n.buildings.barracks.name}, or click it in the panel. Then click a clear spot.` : `Pick one ${n.units.peasant.name}: only they can build.`;
    },
    done: (c) => has(c, 'barracks'),
  },
  {
    id: 'train',
    when: (c) => c.game.buildings.some((b) => b.owner === c.me && b.type === 'barracks' && !b.constructing),
    title: 'Raise an army',
    text: (c) => {
      if (padOf(c)) return `Pick your ${names(c).buildings.barracks.name}, hold ${padOf(c).lt} and choose the ${names(c).units.footman.name}. ${padOf(c).x} on the ground sets where new soldiers gather.`;
      return `Click your ${names(c).buildings.barracks.name}, then the ${names(c).units.footman.name} in the panel. ${c.touch?.() ? 'Hold a finger on' : 'Right-click'} the ground to choose where new soldiers gather.`;
    },
    done: (c) => c.game.buildings.some((b) => b.owner === c.me && b.type === 'barracks' && b.queue.length),
  },
  {
    id: 'groups',
    when: (c) => !c.touch?.() && c.game.units.filter((u) => u.owner === c.me && u.isMilitary).length >= 5,
    title: 'Keep a group together',
    text: (c) => {
      if (padOf(c)) return `Pick some soldiers, hold ${padOf(c).rt} and keep an arrow of the D-pad down for a moment. From then on, ${padOf(c).rt} with that arrow picks them again.`;
      return 'Pick some soldiers and press Ctrl+1. From then on, 1 picks them again, and pressing it twice moves the view to them.';
    },
    done: (c) => c.controller.groups.size > 0,
    lasts: 40,
  },
];

const PAUSE = 1.6; // seconds between one card and the next

export class Coach {
  /**
   * @param c what the coach may look at: { game, me, controller, center() }
   * @param el the card
   * @param known ids of the steps this player has already done
   * @param onDone called with a step's id once it is done, or null if the player wants no more
   */
  constructor(c, el, known, onDone) {
    Object.assign(this, { c, el, onDone });
    this.todo = STEPS.filter((s) => !known.includes(s.id));
    this.step = null;
    this.wait = 0;
    this.off = false;
    this.skip = () => {
      this.dispose();
      this.onDone(null);
    };
    el.querySelector('button').addEventListener('click', this.skip);
  }

  /** @param quiet true while somebody is talking: then the card stays away. */
  update(dt, quiet) {
    if (this.off) return;
    if (quiet) {
      this.el.hidden = true;
      this.wait = Math.max(this.wait, 0.5);
      return;
    }
    // Whatever the player finds out alone needs no card any more.
    this.wait -= dt;
    if (!this.step) {
      if (this.wait > 0) return;
      this.todo = this.todo.filter((s) => {
        const known = !s.start && s.done(this.c);
        if (known) this.onDone(s.id);
        return !known;
      });
      const next = this.todo.find((s) => !s.when || s.when(this.c));
      if (!next) return;
      this.step = next;
      this.age = 0;
      this.from = next.start?.(this.c);
    }
    const { step } = this;
    this.age += dt;
    if (step.done(this.c, this.from) || (step.lasts && this.age > step.lasts)) {
      this.onDone(step.id);
      this.todo = this.todo.filter((s) => s !== step);
      this.step = null;
      this.wait = PAUSE;
      this.el.hidden = true;
      return;
    }
    if (step.when && !step.when(this.c)) {
      this.step = null;
      this.el.hidden = true;
      return;
    }
    const text = step.text(this.c);
    if (this.el.hidden || this.shown !== text) {
      this.shown = text;
      this.el.querySelector('b').textContent = step.title;
      this.el.querySelector('p').textContent = text;
      this.el.hidden = false;
    }
  }

  dispose() {
    this.off = true;
    this.el.hidden = true;
    this.el.querySelector('button').removeEventListener('click', this.skip);
  }
}

export const STEP_IDS = STEPS.map((s) => s.id);
