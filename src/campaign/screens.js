// The campaign's pages (the list of missions, the briefing, the ending) and
// the box in which people talk during a mission.

import { T } from '../config.js';
import { drawPortrait } from '../portraits.js';
import { unpackBytes } from '../pack.js';
import { SPEAKERS } from '../triggers.js';
import { CAMPAIGNS, findMission } from './story.js';
import { humanMissions } from './humans.js';
import { orcMissions } from './orcs.js';
import { looseMissions } from './loose.js';

const $ = (id) => document.getElementById(id);
const STORE = 'ironvale.campaign';
const FACES = { human: 'thorne', orc: 'gorra', loose: 'wren' };
const MAPS = { ...humanMissions, ...orcMissions, ...looseMissions };

const el = (tag, props = {}, ...children) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children);
  return e;
};

/** The map of a mission, ready for checkScenario. */
export const missionMap = (id) => MAPS[id]();

export const missionLabel = (id) => {
  const { campaign, index, mission } = findMission(id);
  return `${CAMPAIGNS[campaign].name}, ${index + 1}: ${mission.title}`;
};

/** The mission after this one, or null if the campaign ends here. */
export const nextMission = (id) => {
  const { campaign, index } = findMission(id);
  return CAMPAIGNS[campaign].missions[index + 1]?.id || null;
};

function missionsDone() {
  try {
    const done = JSON.parse(localStorage.getItem(STORE) || '[]');
    return Array.isArray(done) ? done.filter((id) => MAPS[id]) : [];
  } catch {
    return [];
  }
}

/** Whether every mission of a side has been won. */
export const campaignDone = (side) => CAMPAIGNS[side].missions.every((m) => missionsDone().includes(m.id));

export function markDone(id) {
  try {
    localStorage.setItem(STORE, JSON.stringify([...new Set([...missionsDone(), id])]));
  } catch {
    // The next mission can still be played now, but not after a reload.
  }
}

function face(canvas, who) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawPortrait(ctx, who, canvas.width);
}

export class CampaignPages {
  /** @param hooks show(screen), begin(missionId), audio */
  constructor({ show, begin, audio }) {
    Object.assign(this, { show, begin, audio });
    this.mission = null;
    $('btn-brief-back').addEventListener('click', () => this.list());
    $('btn-brief-start').addEventListener('click', () => {
      this.audio.stopTelling();
      if (this.mission) this.begin(this.mission);
      else this.list();
    });
  }

  list() {
    this.audio.stopTelling();
    this.audio.music('story');
    const done = missionsDone();
    $('campaign-sides').replaceChildren(
      ...Object.entries(CAMPAIGNS).map(([side, c]) => {
        const portrait = el('canvas', { width: 144, height: 144 });
        portrait.setAttribute('aria-hidden', 'true');
        face(portrait, FACES[side]);
        const missions = c.missions.map((m, i) => {
          const won = done.includes(m.id);
          const open = won || i === 0 || done.includes(c.missions[i - 1].id);
          const b = el('button', { type: 'button', disabled: !open, className: open && !won ? 'next' : '' }, el('b', { textContent: i + 1 }), open ? m.title : 'Not yet reached', el('small', { textContent: won ? 'Won' : '' }));
          b.addEventListener('click', () => this.brief(m.id));
          return el('li', {}, b);
        });
        if (done.includes(c.missions.at(-1).id)) {
          const b = el('button', { type: 'button' }, el('b', { textContent: '★' }), 'How it ended');
          b.addEventListener('click', () => this.finale(side));
          missions.push(el('li', {}, b));
        }
        return el('section', { className: 'side' }, el('header', {}, portrait, el('div', {}, el('h3', { textContent: c.name }), el('p', { textContent: c.about }))), el('ol', {}, ...missions));
      }),
    );
    this.show('campaign');
    $('campaign-sides').querySelector('button.next')?.focus({ preventScroll: true });
  }

  brief(id) {
    const { campaign, index, mission } = findMission(id);
    this.mission = id;
    this.page(`${CAMPAIGNS[campaign].name} · Mission ${index + 1} of ${CAMPAIGNS[campaign].missions.length}`, mission.title, mission.brief, 'Begin', `${id}_brief`);
    $('brief-goals').replaceChildren(...mission.goals.map((g) => el('li', { textContent: g })));
    drawChart($('brief-map'), missionMap(id));
  }

  finale(side) {
    this.mission = null;
    this.page(CAMPAIGNS[side].name, 'The end', CAMPAIGNS[side].end, 'All missions', `${side}_end`);
    face($('brief-map'), FACES[side]);
  }

  page(eyebrow, title, text, button, recording) {
    const story = !!this.mission;
    $('brief-eyebrow').textContent = eyebrow;
    $('brief-title').textContent = title;
    $('brief-text').textContent = text;
    $('btn-brief-start').textContent = button;
    for (const e of [$('btn-brief-back'), $('brief-goals'), $('brief-orders')]) e.hidden = !story;
    this.show('brief');
    this.audio.music('story');
    this.audio.tell(recording);
  }
}

// An old sea chart of the map: coasts and woods, but nobody's camps.
const INK = { [T.GRASS]: '#d9c391', [T.DIRT]: '#cdb481', [T.STUMP]: '#cdb481', [T.TREE]: '#9aa066', [T.ROCK]: '#a08d6c', [T.WATER]: '#6f97a3' };

function drawChart(canvas, { size, tiles }) {
  const t = typeof tiles === 'string' ? unpackBytes(tiles, size * size) : tiles;
  const ctx = canvas.getContext('2d');
  const k = canvas.width / size;
  const at = (x, y) => t[Math.min(size - 1, Math.max(0, y)) * size + Math.min(size - 1, Math.max(0, x))];
  const box = (x, y) => [Math.floor(x * k), Math.floor(y * k), Math.ceil(k), Math.ceil(k)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      ctx.fillStyle = INK[at(x, y)];
      ctx.fillRect(...box(x, y));
    }
  }
  // Ink along the coast and a lighter line in the shallows.
  const wet = (x, y) => at(x, y) === T.WATER;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!wet(x, y)) continue;
      const near = (r) => [[r, 0], [-r, 0], [0, r], [0, -r]].some(([dx, dy]) => !wet(x + dx, y + dy));
      if (!near(1) && !near(2)) continue;
      ctx.fillStyle = near(1) ? '#4d6c74' : '#86acb5';
      ctx.fillRect(...box(x, y));
    }
  }
  const { width: w } = canvas;
  const shade = ctx.createRadialGradient(w / 2, w / 2, w * 0.35, w / 2, w / 2, w * 0.75);
  shade.addColorStop(0, 'rgba(60, 36, 12, 0)');
  shade.addColorStop(1, 'rgba(60, 36, 12, 0.5)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, w);
}

/** The box at the bottom of the battlefield in which people talk. */
export class Conversation {
  constructor(audio) {
    this.audio = audio;
    this.box = $('talk');
    this.queue = [];
    this.now = null;
    this.box.addEventListener('click', () => this.next());
  }

  get busy() {
    return !!this.now;
  }

  /** Queues a line: { who, text, clip }. */
  add(line) {
    this.queue.push(line);
    if (!this.now) this.next();
  }

  next() {
    this.audio.stopTelling();
    this.now = this.queue.shift() || null;
    this.box.hidden = !this.now;
    if (!this.now) return;
    const { who, text, clip } = this.now;
    face($('talk-face'), who);
    $('talk-name').textContent = SPEAKERS[who] || '';
    $('talk-text').textContent = text;
    // Long enough to read it, or to hear it to the end.
    this.left = Math.max(2.5 + text.length * 0.05, this.audio.storyLength(clip) + 0.5);
    if (clip) this.audio.tell(clip);
  }

  update(dt) {
    if (!this.now) return;
    this.left -= dt;
    if (this.left <= 0) this.next();
  }

  clear() {
    this.queue.length = 0;
    if (this.now) this.next();
  }
}
