// The screens for setting up a network game: connecting, the room with its
// seats, and the chat.

import { DIFFICULTY, FACTIONS, SEASONS, TEAM_COLORS } from './config.js';
import { LANDS } from './lands.js';
import { addressOf, AWAY_MS, MEETING, sizesOf } from './protocol.js';
import { Link } from './net.js';
import { allMaps } from './maps.js';
import { checkScenario } from './scenario.js';

const $ = (id) => document.getElementById(id);
const STORE = 'ironvale.online';
const LOOKING_MS = 120_000; // for the way back into a game
const ANSWER_MS = AWAY_MS + 10_000; // the others may be away for a moment themselves
const SEAT = 'ironvale.seat'; // in the session's storage: the place in the game this page is playing

const el = (tag, props = {}, ...children) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children);
  return e;
};

function select(label, value, options, onchange, disabled = false) {
  const s = el('select', { ariaLabel: label, disabled }, ...options.map(([v, text]) => el('option', { value: String(v), textContent: text, selected: String(v) === String(value) })));
  s.addEventListener('change', () => onchange(s.value));
  return s;
}

// The page's own server, unless it was opened from disk.
function homeServer() {
  const { protocol, host } = location;
  if (!protocol.startsWith('http') || !host) return 'ws://localhost:8080/play';
  return `${protocol === 'https:' ? 'wss' : 'ws'}://${host}/play`;
}

/** Remembers the place in a running game, in case this page is loaded anew. Without one, forgets it. */
export function keepSeat(seat = null) {
  try {
    if (seat) sessionStorage.setItem(SEAT, JSON.stringify(seat));
    else sessionStorage.removeItem(SEAT);
  } catch {
    // Then there is no way back.
  }
}

export function seatKept() {
  try {
    return JSON.parse(sessionStorage.getItem(SEAT));
  } catch {
    return null;
  }
}

/** Forgets the place in one game, but not in a newer one. */
export function dropSeat(key) {
  if (seatKept()?.key === key) keepSeat();
}

/**
 * Takes the page back to the game it was in the middle of, as long as it is `wanted`.
 * Gives [link, message], or null. If the server can't be reached, it tries again.
 */
export async function findSeat(wanted = () => true) {
  const seat = seatKept();
  if (!seat) return null;
  const end = Date.now() + LOOKING_MS;
  while (wanted() && Date.now() < end) {
    let link = null;
    try {
      link = await Link.connect(seat.url);
      let timer = 0;
      const msg = await new Promise((resolve) => {
        link.on({ start: resolve, closed: () => resolve(null) });
        link.send(Link.back(seat));
        timer = setTimeout(() => resolve(null), ANSWER_MS);
      });
      clearTimeout(timer);
      if (msg) return [link, msg];
    } catch {
      // Out of reach, perhaps only for a moment.
    }
    link?.close();
    if (link?.gone) {
      dropSeat(seat.key);
      return null;
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  return null;
}

export class Lobby {
  /** @param hooks show(screen), leave(), start(link, message) */
  constructor(hooks) {
    this.hooks = hooks;
    this.link = null;
    this.room = null;
    $('btn-host').addEventListener('click', () => this.enter((name) => this.link.host(name)));
    $('btn-join').addEventListener('click', () => this.joinByCode());
    $('net-where').addEventListener('change', () => this.showWhere());
    $('net-code').addEventListener('keydown', (e) => e.key === 'Enter' && this.joinByCode());
    $('btn-room-start').addEventListener('click', () => this.link?.send({ t: 'start' }));
    $('btn-room-leave').addEventListener('click', () => this.quit());
    $('room-say').addEventListener('submit', (e) => {
      e.preventDefault();
      const text = $('room-text').value.trim();
      if (text) this.link?.send({ t: 'chat', text });
      $('room-text').value = '';
    });
  }

  open() {
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(STORE) || '{}');
    } catch {
      // Start with empty fields.
    }
    $('net-name').value = $('net-name').value || saved.name || '';
    $('net-server').value = $('net-server').value || saved.server || homeServer();
    // A page that somebody on this network handed out leads back to them.
    $('net-where').value = saved.where || (/^(localhost|127\.0\.0\.1|\[::1\]|)$/.test(location.hostname) ? 'far' : 'near');
    this.showWhere();
    this.note('net-note', '');
    this.hooks.show('online');
  }

  note(id, text, bad = false) {
    $(id).textContent = text;
    $(id).classList.toggle('bad', bad);
  }

  showWhere() {
    $('net-server-row').hidden = $('net-where').value === 'far';
    this.note('net-note', '');
  }

  joinByCode() {
    const code = $('net-code').value.trim().toUpperCase();
    if (code.length !== 4) {
      this.note('net-note', 'Enter the four-letter code from the host.', true);
      return;
    }
    this.enter((name) => this.link.join(name, code));
  }

  async enter(then) {
    const name = $('net-name').value.trim() || 'Player';
    const server = $('net-server').value.trim();
    const where = $('net-where').value;
    this.note('net-note', 'Connecting…');
    this.link?.close();
    this.link = null;
    this.room = null;
    // A second click, or leaving this screen, calls off the first try.
    const attempt = {};
    this.attempt = attempt;
    const stale = () => this.attempt !== attempt || $('screen-online').hidden;
    let link;
    try {
      const url = where === 'far' ? MEETING : addressOf(server);
      if (!url) throw new Error('That is not a valid server address.');
      link = await Link.connect(url);
    } catch (err) {
      const why = where === 'far' ? 'The meeting point on the internet doesn\'t answer. Are you online?' : `${err.message} Somebody has to host: in the desktop game, or see "Playing together" in the README.`;
      if (!stale()) this.note('net-note', why, true);
      return;
    }
    try {
      localStorage.setItem(STORE, JSON.stringify({ name, where, server: server === homeServer() ? '' : server }));
    } catch {
      // The fields simply won't be remembered.
    }
    if (stale()) return link.close();
    this.link = link;
    $('room-chat').textContent = '';
    link.on({
      room: (m) => {
        if (!this.room && stale()) link.close();
        else this.showRoom(m);
      },
      error: (m) => {
        this.note('net-note', m.text, true);
        this.note('room-note', m.text, true);
        if (!this.room) link.close();
      },
      chat: (m) => this.say(m.from, m.text),
      closed: () => {
        this.room = null;
        this.hooks.show('online');
        this.note('net-note', 'The connection to the server was lost.', true);
      },
      start: (m) => {
        this.room = null;
        this.link = null;
        this.hooks.start(link, m);
      },
    });
    then(name);
  }

  quit() {
    this.link?.close();
    this.link = null;
    this.room = null;
    this.hooks.leave();
    this.note('net-note', '');
  }

  say(from, text) {
    const log = $('room-chat');
    log.append(el('div', {}, el('b', { textContent: `${from}: ` }), text));
    log.scrollTop = log.scrollHeight;
  }

  showRoom(m) {
    const first = !this.room;
    this.room = m;
    const { setup, seats, you } = m;
    const host = seats[you].host;
    const send = (msg) => this.link.send(msg);
    $('room-code').textContent = m.code;
    this.note('room-note', '');

    const maps = allMaps();
    const current = setup.map ? maps.find((x) => x.name === setup.map.name)?.id || 'other' : setup.land;
    const mapOptions = [...Object.entries(LANDS).map(([k, l]) => [k, `Random: ${l.label}`]), ...maps.map((x) => [x.id, x.name])];
    if (current === 'other') mapOptions.push(['other', setup.map.name]);
    const field = (label, control) => el('label', {}, label, control);
    $('room-setup').replaceChildren(
      field('Map', select('Map', current, mapOptions, (v) => this.pickMap(v, maps), !host)),
      ...(setup.map ? [] : [field('Season', select('Season', setup.season, Object.entries(SEASONS), (v) => send({ t: 'setup', season: v }), !host)), field('Size', select('Map size', setup.size, sizesOf(setup.land).map((s) => [s, `${s} × ${s}`]), (v) => send({ t: 'setup', size: Number(v) }), !host)), field('Heroes', select('Heroes', setup.heroes ? 'yes' : 'no', [['no', 'Without'], ['yes', 'With heroes']], (v) => send({ t: 'setup', heroes: v === 'yes' }), !host))]),
      ...(maps.find((x) => x.id === current)?.levels ? [field('Level', select('Level', setup.level, Object.entries(DIFFICULTY).map(([k, d]) => [k, d.label]), (v) => send({ t: 'setup', level: v }), !host))] : []),
      field('Speed', select('Speed', setup.speed, [[0.75, 'Slow'], [1, 'Normal'], [1.5, 'Fast']], (v) => send({ t: 'setup', speed: Number(v) }), !host)),
    );
    $('room-map').textContent = setup.map ? setup.map.description : `${LANDS[setup.land].about} Everyone starts with a town hall and three workers${setup.heroes ? ', and a hero to lead them' : ''}.`;

    const factions = [...Object.entries(FACTIONS).map(([k, f]) => [k, f.name]), ['random', 'Surprise me']];
    $('room-seats').replaceChildren(
      ...seats.map((s, i) => {
        const fixed = setup.map && setup.map.players[i]?.controller !== 'human';
        if (setup.map && (fixed || !setup.map.players[i])) return '';
        const mine = i === you;
        const change = (key, num) => (v) => send(mine ? { t: 'me', [key]: num ? Number(v) : v } : { t: 'seat', i, [key]: num ? Number(v) : v });
        const li = el('li', {}, el('span', { className: 'swatch', ariaHidden: 'true' }));
        li.firstChild.style.background = TEAM_COLORS[i].main;
        const who = el('div', { className: 'grow' });
        if (s.kind === 'human') who.append(el('b', { textContent: s.name + (mine ? ' (you)' : '') }), el('small', { textContent: s.host ? 'Host' : 'Joined' }));
        else if (host && !setup.map) {
          who.append(select(`Seat ${i + 1}`, s.kind, [['open', 'Open for a friend'], ['ai', 'Computer'], ['closed', 'Closed']], change('kind')));
          if (s.kind === 'ai') who.append(' ', select('Difficulty', s.difficulty, Object.entries(DIFFICULTY).map(([k, d]) => [k, d.label]), change('difficulty')));
        } else who.append(el('b', { textContent: { open: 'Waiting for a friend', ai: `Computer (${DIFFICULTY[s.difficulty].label.toLowerCase()})`, closed: 'Closed' }[s.kind] }));
        li.append(who);
        if ((s.kind === 'human' || s.kind === 'ai') && !setup.map) {
          const may = mine || (host && s.kind === 'ai');
          li.append(select('Faction', s.faction, factions, change('faction'), !may), select('Team', s.team, [0, 1, 2, 3].map((t) => [t, `Team ${t + 1}`]), change('team', true), !may));
        }
        return li;
      }),
    );
    $('btn-room-start').disabled = !host;
    $('btn-room-start').textContent = host ? 'Start the game' : 'Waiting for the host';
    if (first) this.hooks.show('room');
  }

  pickMap(id, maps) {
    if (id === 'other') return;
    let scenario = null;
    if (!Object.hasOwn(LANDS, id)) {
      try {
        ({ scenario } = checkScenario(maps.find((m) => m.id === id).make()));
      } catch (err) {
        this.note('room-note', err.message, true);
        return;
      }
    }
    this.link.send({ t: 'setup', scenario, ...(scenario ? {} : { land: id, size: id === 'islands' ? 96 : 80 }) });
  }
}
