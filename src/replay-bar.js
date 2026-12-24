// The bar under a replay: play and pause, the timeline, the speed, through
// whose eyes to watch, and a way into the game itself.

import { STEP, TEAM_COLORS } from './config.js';
import { formatTime } from './util.js';

const SPEEDS = [0.5, 1, 2, 4, 8];

const el = (tag, props = {}, ...children) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children);
  return e;
};

export class ReplayBar {
  /** @param hooks seek(tick), see(player | 'all'), takeOver(), leave() */
  constructor(root, hooks) {
    this.root = root;
    this.playing = true;
    this.speed = 1;
    this.eyes = 'all';
    this.dragging = false;
    this.play = el('button', { type: 'button', className: 'play', onclick: () => this.toggle() });
    this.time = el('span', { className: 'time' });
    this.line = el('input', { type: 'range', min: 0, ariaLabel: 'Moment in the game' });
    this.line.addEventListener('input', () => {
      this.dragging = true;
      this.showTime(Number(this.line.value));
    });
    this.line.addEventListener('change', () => {
      this.dragging = false;
      hooks.seek(Number(this.line.value));
      this.line.blur(); // so that the space bar and the arrows go to the game again
    });
    // Let go where it was picked up, the handle sends no `change`.
    const letGo = () =>
      setTimeout(() => {
        if (!this.dragging) return;
        this.dragging = false;
        this.sig = null;
      });
    for (const type of ['pointerup', 'pointercancel', 'blur']) this.line.addEventListener(type, letGo);
    this.speeds = el('div', { className: 'seg' }, ...SPEEDS.map((s) => el('button', { type: 'button', textContent: s === 0.5 ? '½×' : `${s}×`, onclick: () => this.setSpeed(s) })));
    this.speeds.setAttribute('role', 'radiogroup');
    this.speeds.setAttribute('aria-label', 'Speed');
    for (const b of this.speeds.children) b.setAttribute('role', 'radio');
    this.who = el('select', { ariaLabel: 'Watch through the eyes of' });
    this.who.addEventListener('change', () => {
      this.eyes = this.who.value === 'all' ? 'all' : Number(this.who.value);
      hooks.see(this.eyes);
      this.who.blur();
    });
    this.over = el('button', { type: 'button', textContent: 'Play on from here', onclick: () => hooks.takeOver() });
    root.replaceChildren(el('div', { className: 'track' }, this.play, this.line, this.time), el('div', { className: 'track' }, this.speeds, this.who, this.over, el('button', { type: 'button', textContent: 'Leave', onclick: () => hooks.leave() })));
    this.setSpeed(1);
  }

  open(replay) {
    this.replay = replay;
    this.playing = true;
    this.eyes = 'all';
    this.setSpeed(1);
    Object.assign(this.line, { min: replay.first, max: replay.ticks });
    this.root.setAttribute('aria-label', replay.live ? 'Battle' : 'Replay');
    const people = replay.game.players.filter((p) => p.controller === 'human' || p.controller === 'ai');
    this.who.replaceChildren(el('option', { value: 'all', textContent: 'See everything' }), ...people.map((p) => el('option', { value: p.id, textContent: `As ${p.name} (${TEAM_COLORS[p.id].name.toLowerCase()})` })));
    this.root.hidden = false;
    this.update();
  }

  close() {
    this.root.hidden = true;
    this.replay = null;
  }

  setSpeed(s) {
    this.speed = s;
    SPEEDS.forEach((v, i) => this.speeds.children[i].setAttribute('aria-checked', String(v === s)));
  }

  /** The next speed up or down. */
  faster(by) {
    const i = SPEEDS.indexOf(this.speed) + by;
    if (SPEEDS[i]) this.setSpeed(SPEEDS[i]);
  }

  toggle() {
    if (this.replay.done) return;
    this.playing = !this.playing;
    this.update();
  }

  showTime(tick) {
    const { ticks, live } = this.replay;
    this.time.textContent = live && tick >= ticks ? formatTime(tick * STEP) : `${formatTime(tick * STEP)} / ${formatTime(ticks * STEP)}`;
  }

  /** Once per frame. */
  update() {
    const { replay } = this;
    const { done, game } = replay;
    const sig = `${done}|${this.playing}|${Math.floor(game.tick / 30)}|${this.eyes}`;
    if (sig === this.sig || this.dragging) return;
    this.sig = sig;
    this.line.max = replay.ticks; // still growing, if the battle is being fought right now
    this.line.value = game.tick;
    this.showTime(game.tick);
    const goes = this.playing && !done;
    this.play.textContent = done ? '■' : goes ? '❚❚' : '▶';
    this.play.title = done ? 'This is the end' : goes ? 'Pause (Space)' : 'Play (Space)';
    this.play.setAttribute('aria-label', this.play.title);
    this.play.disabled = done;
    const me = this.eyes === 'all' ? game.localPlayer : this.eyes;
    this.over.disabled = game.winner !== null || game.players[me].defeated;
    this.over.title = `Take over for ${game.players[me].name}`;
  }
}
