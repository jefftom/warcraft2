// The animals on the map: sheep in summer, penguins in winter, boars in the
// wastes. They wander about in small groups, make way for soldiers and don't
// like to be poked.
//
// They are for the eye only. Nothing in the rules knows about them: they block
// nobody, are in no save and in no network message, and two players see
// different ones. All views of a game share one herd: herdOf(game).

import { T, TILE } from './config.js';
import { clamp, mulberry32 } from './util.js';

const KINDS = { summer: 'sheep', winter: 'penguin', wastes: 'boar' };
const STROLL = { sheep: 0.55, penguin: 0.5, boar: 0.7 }; // tiles per second
const BOLT = 2.6; // how much faster when frightened
const SHY = 1.7; // tiles; whoever comes closer is run away from
const ROAM = 5; // tiles from home
const PATIENCE = 6; // pokes in a row until it has had enough
const STEPS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

export class Herd {
  constructor(game, seed = 1) {
    this.game = game;
    this.kind = KINDS[game.map.season] || KINDS.summer;
    this.rng = mulberry32(seed * 7919 + game.map.w);
    this.time = game.time;
    /** @type {{id: number, x: number, y: number, tx: number, ty: number, dir: number, moving: boolean, steps: number, hop: number, spin: number}[]} */
    this.list = [];
    this.settle();
  }

  // ---- finding a place ------------------------------------------------------

  /** Open ground: nothing built there, no water, no woods. */
  open(x, y) {
    const { game } = this;
    const t = game.map.get(x, y);
    return (t === T.GRASS || t === T.DIRT) && game.isPassable(x, y);
  }

  free(x, y, but = null) {
    return this.open(x, y) && !this.game.unitAt(x, y) && !this.list.some((c) => c !== but && c.tx === x && c.ty === y);
  }

  settle() {
    const { game, rng } = this;
    const { w, h } = game.map;
    const groups = clamp(Math.round((w * h) / 800), 2, 12);
    for (let tries = 0, made = 0; tries < 300 && made < groups; tries++) {
      const x = rng.int(2, w - 3);
      const y = rng.int(2, h - 3);
      let room = 0;
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (this.free(x + i, y + j)) room++;
      const near = (ex, ey, d) => Math.max(Math.abs(ex - x), Math.abs(ey - y)) < d;
      if (room < 20 || game.buildings.some((b) => near(b.x, b.y, 7)) || [...game.units, ...this.list].some((u) => near(u.tx, u.ty, 6))) continue;
      made++;
      for (let n = rng.int(2, 4), i = 0; i < 12 && n > 0; i++) {
        const [cx, cy] = [x + rng.int(-1, 1), y + rng.int(-1, 1)];
        if (!this.free(cx, cy)) continue;
        n--;
        this.list.push({
          id: this.list.length + 1,
          home: { x, y },
          x: (cx + 0.5) * TILE,
          y: (cy + 0.5) * TILE,
          tx: cx,
          ty: cy,
          dir: rng() * Math.PI * 2, // where it looks: atan2(dx, dy), like the units in the 3D view
          moving: false,
          wait: rng() * 6,
          fear: 0,
          look: rng() * 0.3,
          steps: rng(), // walked so far, for its gait
          hop: 0, // 1..0 after a poke
          spin: 0, // 1..0 when it has had enough
          pokes: 0,
        });
      }
    }
  }

  // ---- living ----------------------------------------------------------------

  /** Brings the animals up to the game's time. Nothing happens while the game is paused. */
  update() {
    const dt = Math.min(0.25, this.game.time - this.time);
    this.time = this.game.time;
    if (dt <= 0) return;
    for (const c of this.list) this.live(c, dt);
    // Flooded, or walled in for good.
    if (this.list.some((c) => c.gone)) this.list = this.list.filter((c) => !c.gone);
  }

  live(c, dt) {
    c.hop = Math.max(0, c.hop - dt * 2.4);
    c.spin = Math.max(0, c.spin - dt * 1.1);
    c.pokes = Math.max(0, c.pokes - dt * 0.8);
    c.fear = Math.max(0, c.fear - dt);
    c.look -= dt;
    if (c.look <= 0) {
      c.look = 0.2 + this.rng() * 0.1;
      const foe = this.whoIsNear(c);
      if (foe) this.frighten(c, foe);
      if (!this.open(c.tx, c.ty) && !this.escape(c)) return;
    }
    if (!c.moving) {
      c.wait -= dt;
      if (c.fear > 0 || c.wait <= 0) this.step(c);
      if (!c.moving) return;
    }
    const gx = (c.tx + 0.5) * TILE;
    const gy = (c.ty + 0.5) * TILE;
    const dx = gx - c.x;
    const dy = gy - c.y;
    const left = Math.hypot(dx, dy);
    const go = STROLL[this.kind] * (c.fear > 0 ? BOLT : 1) * TILE * dt;
    c.steps += go / TILE;
    if (left > 1) {
      const turn = Math.atan2(dx, dy) - c.dir;
      c.dir += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * (c.fear > 0 ? 14 : 6));
    }
    if (go < left) {
      c.x += (dx / left) * go;
      c.y += (dy / left) * go;
      return;
    }
    c.x = gx;
    c.y = gy;
    c.moving = false;
    c.wait = this.rng() < 0.55 ? 0 : 1.5 + this.rng() * 7;
  }

  whoIsNear(c) {
    let best = null;
    let near = SHY * TILE;
    for (const u of this.game.units) {
      if (u.dead || u.hidden || u.moves !== 'land') continue;
      const dx = u.x - c.x;
      const dy = u.y - c.y;
      if (Math.abs(dx) > near || Math.abs(dy) > near) continue;
      const d = Math.hypot(dx, dy);
      if (d < near) {
        near = d;
        best = u;
      }
    }
    return best;
  }

  frighten(c, from) {
    c.fear = 1.2 + this.rng() * 0.8;
    c.from = { x: from.x, y: from.y };
  }

  /** Chooses the next tile: away from what frightens it, or anywhere not too far from home. */
  step(c) {
    const { rng } = this;
    let best = null;
    let most = -Infinity;
    for (const [i, j] of STEPS) {
      const x = c.tx + i;
      const y = c.ty + j;
      if (!this.free(x, y, c) || (i && j && !(this.open(c.tx + i, c.ty) && this.open(c.tx, c.ty + j)))) continue;
      let score = rng() * 1.5;
      if (c.fear > 0) score += Math.hypot((x + 0.5) * TILE - c.from.x, (y + 0.5) * TILE - c.from.y) / TILE;
      else {
        score -= Math.max(0, Math.hypot(x - c.home.x, y - c.home.y) - ROAM);
        score += Math.cos(Math.atan2(i, j) - c.dir) * 0.6; // mostly straight on
      }
      if (score > most) {
        most = score;
        best = [x, y];
      }
    }
    if (!best) {
      c.wait = 0.5 + rng();
      return;
    }
    [c.tx, c.ty] = best;
    c.moving = true;
  }

  /** Something was built where it stood, or the water came. */
  escape(c) {
    for (let r = 1; r <= 4; r++) {
      for (let j = -r; j <= r; j++) {
        for (let i = -r; i <= r; i++) {
          if (Math.max(Math.abs(i), Math.abs(j)) !== r || !this.free(c.tx + i, c.ty + j, c)) continue;
          c.tx += i;
          c.ty += j;
          c.home = { x: c.tx, y: c.ty };
          c.fear = 1.5;
          c.from = { x: c.x, y: c.y };
          c.moving = true;
          return true;
        }
      }
    }
    c.gone = true;
    return false;
  }

  // ---- for the views and the mouse ---------------------------------------------

  /** Those the player at this screen can see now. */
  seen() {
    const { game } = this;
    if (game.seeAll || game.revealMap) return this.list;
    return this.list.filter((c) => game.fog.isVisible(Math.floor(c.x / TILE), Math.floor(c.y / TILE)));
  }

  /** Pokes the animal at this place, in game pixels. Returns it, or null if there is none. */
  poke(x, y) {
    let best = null;
    let near = 0.7 * TILE;
    for (const c of this.seen()) {
      const d = Math.hypot(c.x - x, c.y - y);
      if (d < near) {
        near = d;
        best = c;
      }
    }
    if (!best) return null;
    best.hop = 1;
    best.pokes++;
    if (best.pokes > PATIENCE) {
      best.pokes = 0;
      best.spin = 1;
      this.frighten(best, { x, y });
      best.fear = 4;
    }
    return best;
  }
}

const herds = new WeakMap();

/** The herd of this game; every view of it shows the same one. */
export function herdOf(game) {
  let herd = herds.get(game);
  if (!herd) herds.set(game, (herd = new Herd(game, 1 + Math.floor(Math.random() * 1e6))));
  return herd;
}
