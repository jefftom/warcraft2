// Draws the world from the player's point of view, plus the minimap.

import { TILE, T, NEUTRAL, TEAM_COLORS, BUILDINGS, PROJECTILES, PATCH_OIL, LORE_MANA } from './config.js';
import {
  getBuildingSprite,
  drawConstruction,
  drawUnit,
  drawCorpse,
  drawRubble,
  drawFire,
  drawCannon,
  drawThrownAxe,
  drawShell,
  drawShellTarget,
  drawBlast,
  CANNON_REST,
  makeCanvas,
  formOf,
  topOf,
  turns,
  airborne,
} from './sprites.js';
import { drawTileBase, drawTileProp, drawTree, lookOf } from './sprites-land.js';
import { LIFT, drawFlyerShadow } from './sprites-special.js';
import { drawBubbles } from './sprites-works.js';
import { drawPump } from './sprites-elf-works.js';
import { drawCritter } from './sprites-critters.js';
import { herdOf } from './critters.js';
import { drawAim, drawBuff, drawBuffMotes, drawEffect, drawFalling, drawGroundEffect, drawProjectile, drawStar } from './sprites-effects.js';
import { BEACONS, drawShine } from './sprites-magic.js';
import { REACH, Sea } from './water2d.js';
import { isEntityVisible } from './visibility.js';
import { SIGNAL, healthColor } from './colors.js';
import { clamp } from './util.js';

export { isEntityVisible };

const isFlyer = (e) => e.kind === 'unit' && e.def.moves === 'air';
const isShip = (e) => e.kind === 'unit' && e.def.moves === 'sea';

// Where smoke rises from working buildings, in pixels from their corner, and
// how thick it is.
const SMOKE = {
  human: { blacksmith: [[72, -36, 4]], foundry: [[71, -42, 6]], oilplatform: [[88, -14, 3]] },
  orc: { blacksmith: [[72, -36, 4]], foundry: [[47, -36, 7]], oilplatform: [[82, 62, 3.5]] },
  elf: { blacksmith: [[69, -15, 3.4]], foundry: [[79, -27, 3]] },
};
// Fires that flicker: where, how big, and in which color if it isn't that of fire.
const GLOW = {
  human: { foundry: [27, 80, 13], oilplatform: [88, -6, 7] },
  orc: { foundry: [47, 80, 17], oilplatform: [82, 70, 7] },
  elf: { blacksmith: [38, 80, 13, '150,220,255'], foundry: [48, 46, 30], oilplatform: [82, 6, 8] },
};

export class Renderer {
  /** `animals: false` leaves out the sheep, for the map editor. */
  constructor(canvas, game, { animals = true } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.game = game;
    this.dpr = 1;
    this.width = 0;
    this.height = 0;
    const { w, h } = game.map;
    this.terrain = makeCanvas(w * TILE, h * TILE);
    this.tctx = this.terrain.getContext('2d');
    this.fogCanvas = makeCanvas(w, h);
    this.fctx = this.fogCanvas.getContext('2d');
    this.fogImage = this.fctx.createImageData(w, h);
    this.fogVersion = -1;
    this.camX = 0;
    this.camY = 0;
    this.aims = new WeakMap(); // which way each cannon points, in radians
    this.headings = new WeakMap(); // likewise for ships, flyers and catapults
    this.heights = new WeakMap(); // projectile -> the heights it flies from and to
    this.sea = new Sea(game.map);
    this.herd = animals ? herdOf(game) : null;
    this.pose = null; // only kept, for a 3D view that takes over again
    this.buildTerrain();
  }

  resize(width, height) {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.width = width;
    this.height = height;
    this.canvas.width = Math.round(width * this.dpr);
    this.canvas.height = Math.round(height * this.dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.clampCamera();
  }

  dispose() {}

  // ---- view interface (shared with the 3D renderer) ----------------------
  // All world coordinates are game pixels: tile * TILE.

  centerOn(px, py) {
    this.camX = px - this.width / 2;
    this.camY = py - this.height / 2;
    this.clampCamera();
  }

  clampCamera() {
    const maxX = this.game.map.w * TILE - this.width;
    const maxY = this.game.map.h * TILE - this.height;
    this.camX = maxX < 0 ? maxX / 2 : clamp(this.camX, 0, maxX);
    this.camY = maxY < 0 ? maxY / 2 : clamp(this.camY, 0, maxY);
  }

  panBy(dx, dy) {
    this.camX += dx;
    this.camY += dy;
    this.clampCamera();
  }

  wheel(dx, dy) {
    this.panBy(dx, dy);
  }

  zoomBy() {}

  // Drawn from one side only.
  turnBy() {}

  turnStep() {}

  screenToWorld(sx, sy) {
    return { x: sx + this.camX, y: sy + this.camY };
  }

  worldToScreen(px, py) {
    return { x: px - this.camX, y: py - this.camY };
  }

  isOnScreen(px, py, margin = 0) {
    return px > this.camX - margin && px < this.camX + this.width + margin && py > this.camY - margin && py < this.camY + this.height + margin;
  }

  footprint() {
    const x0 = this.camX;
    const y0 = this.camY;
    const x1 = x0 + this.width;
    const y1 = y0 + this.height;
    return [
      { x: x0, y: y0 },
      { x: x1, y: y0 },
      { x: x1, y: y1 },
      { x: x0, y: y1 },
    ];
  }

  // Flyers are picked where they are drawn, high above the ground, and before
  // anything below them.
  pick(sx, sy) {
    const g = this.game;
    const px = sx + this.camX;
    const py = sy + this.camY;
    let best = null;
    let bestScore = -Infinity;
    for (const u of g.units) {
      if (!isEntityVisible(g, u)) continue;
      const { half, up, down, lift = 0 } = formOf(u.type);
      const y = u.y - lift;
      if (px < u.x - half || px > u.x + half || py < y - up || py > y + down) continue;
      // The one in front wins; among big overlapping shapes, the nearest.
      const near = -Math.hypot(px - u.x, (py - y + (up - down) / 2) * 1.4);
      const score = lift ? 2e6 + near : isShip(u) ? near : 1e6 + u.y;
      if (score > bestScore) {
        best = u;
        bestScore = score;
      }
    }
    if (best) return best;
    let patch = null;
    for (const b of g.buildings) {
      if (!isEntityVisible(g, b)) continue;
      const x0 = b.x * TILE;
      const above = b.def.flat ? 0 : Math.max(16, topOf(b.type, b.tier) - 20);
      const y0 = b.y * TILE - above;
      const s = b.size * TILE;
      if (px < x0 || px >= x0 + s || py < y0 || py >= y0 + s + above) continue;
      if (!b.def.flat) return b;
      patch = b;
    }
    return patch;
  }

  unitsInRect(x0, y0, x1, y1) {
    const minX = Math.min(x0, x1) + this.camX;
    const maxX = Math.max(x0, x1) + this.camX;
    const minY = Math.min(y0, y1) + this.camY;
    const maxY = Math.max(y0, y1) + this.camY;
    return this.game.units.filter((u) => {
      if (!isEntityVisible(this.game, u)) return false;
      const y = u.y - (formOf(u.type).lift || 0);
      return u.x >= minX - 8 && u.x <= maxX + 8 && y >= minY - 12 && y <= maxY + 10;
    });
  }

  buildTerrain() {
    const { map } = this.game;
    this.redrawRegion(0, 0, map.w - 1, map.h - 1);
    map.dirty.length = 0;
  }

  redrawRegion(x0, y0, x1, y1) {
    const { map } = this.game;
    const ctx = this.tctx;
    x0 = Math.max(0, x0);
    y0 = Math.max(0, y0);
    x1 = Math.min(map.w - 1, x1);
    y1 = Math.min(map.h - 1, y1);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0 * TILE, y0 * TILE, (x1 - x0 + 1) * TILE, (y1 - y0 + 1) * TILE);
    ctx.clip();
    this.sea.paintWater(ctx, x0, y0, x1, y1);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) drawTileBase(ctx, map, x, y);
      this.sea.paintCoast(ctx, x0, x1, y);
      for (let x = x0; x <= x1; x++) drawTileProp(ctx, map, x, y);
    }
    for (let y = y0 - 1; y <= y1 + 1; y++) {
      for (let x = x0 - 1; x <= x1 + 1; x++) if (map.isTree(x, y)) drawTree(ctx, map, x, y);
    }
    ctx.restore();
  }

  // Applies terrain changes (felled trees, floods, map editing) to the cached
  // terrain image. Dirt edges and canopies also change the tiles around them,
  // and a new shore changes the depth of the sea further out.
  syncTerrain(minimap) {
    const { map } = this.game;
    if (!map.dirty.length) return;
    const { w, h } = map;
    const stale = new Uint8Array(w * h);
    let count = 0;
    const spread = (i, r) => {
      const x = i % w;
      const y = (i / w) | 0;
      for (let ny = Math.max(0, y - r); ny <= Math.min(h - 1, y + r); ny++) {
        for (let nx = Math.max(0, x - r); nx <= Math.min(w - 1, x + r); nx++) {
          if (!stale[ny * w + nx]) count++;
          stale[ny * w + nx] = 1;
        }
      }
    };
    for (const i of map.dirty) {
      if (minimap) minimap.updateTile(i % w, (i / w) | 0);
      spread(i, 1);
    }
    for (const i of this.sea.update(map.dirty)) spread(i, REACH + 1);
    map.dirty.length = 0;
    if (count > stale.length / 2) {
      this.redrawRegion(0, 0, w - 1, h - 1);
      return;
    }
    // Repaint in runs along each row, so that big edits touch a tile only once.
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!stale[y * w + x]) continue;
        const from = x;
        while (x + 1 < w && stale[y * w + x + 1]) x++;
        this.redrawRegion(from, y, x, y);
      }
    }
  }

  updateFog() {
    const fog = this.game.fog;
    if (fog.version === this.fogVersion) return;
    this.fogVersion = fog.version;
    const data = this.fogImage.data;
    for (let i = 0, n = fog.visible.length; i < n; i++) {
      data[i * 4 + 3] = fog.visible[i] ? 0 : fog.explored[i] ? 135 : 255;
    }
    this.fctx.putImageData(this.fogImage, 0, 0);
  }

  render(view) {
    const { ctx, game } = this;
    const { camX, camY } = this;
    const W = this.width;
    const H = this.height;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);

    const cx = Math.round(camX);
    const cy = Math.round(camY);
    const sw = Math.min(W, this.terrain.width - cx);
    const sh = Math.min(H, this.terrain.height - cy);
    ctx.drawImage(this.terrain, cx, cy, sw, sh, 0, 0, sw, sh);

    ctx.save();
    ctx.translate(-cx, -cy);
    const tx0 = Math.max(0, Math.floor(cx / TILE) - 1);
    const ty0 = Math.max(0, Math.floor(cy / TILE) - 1);
    const tx1 = Math.min(game.map.w - 1, Math.ceil((cx + W) / TILE) + 1);
    const ty1 = Math.min(game.map.h - 1, Math.ceil((cy + H) / TILE) + 1);
    this.sea.animate(ctx, tx0, ty0, tx1, ty1, view.time);

    const inView = (x, y, m = 64) => x > cx - m && x < cx + W + m && y > cy - m && y < cy + H + m;
    const isWet = (x, y) => game.map.get(Math.floor(x / TILE), Math.floor(y / TILE)) === T.WATER;
    const sel = view.selection;

    // Oil lies flat on the water, under everything else.
    for (const b of game.buildings) {
      if (!b.def.flat || !inView(b.px, b.py, b.size * TILE) || !isEntityVisible(game, b)) continue;
      ctx.globalAlpha = 0.5 + 0.5 * clamp((b.oil ?? PATCH_OIL) / PATCH_OIL, 0, 1);
      ctx.drawImage(getBuildingSprite(b.type, b.owner, b.faction), b.x * TILE, b.y * TILE - topOf(b.type));
      ctx.globalAlpha = 1;
      drawBubbles(ctx, b.x * TILE, b.y * TILE, b.size * TILE, view.time, b.id * 7);
      if (sel.has(b.id) || view.hover === b) this.drawSelection(b, sel.has(b.id));
    }

    // Ground effects.
    for (const e of game.effects) {
      if (!inView(e.x, e.y, Math.max(80, (e.size || 0) * TILE + 20))) continue;
      const tx = Math.floor(e.x / TILE);
      const ty = Math.floor(e.y / TILE);
      if (!game.fog.isExplored(tx, ty)) continue;
      if (e.type === 'rubble') drawRubble(ctx, e, isWet);
      else if (!game.fog.isVisible(tx, ty)) continue;
      else if (e.type === 'corpse') drawCorpse(ctx, e, game.players[e.owner]?.faction, isWet(e.x, e.y));
      else drawGroundEffect(ctx, e);
    }

    for (const p of game.projectiles) {
      const { splash } = PROJECTILES[p.kind];
      if (!splash || !inView(p.tx, p.ty, splash * TILE)) continue;
      if (game.fog.isVisible(Math.floor(p.tx / TILE), Math.floor(p.ty / TILE))) drawShellTarget(ctx, p, splash * TILE);
    }

    if (view.aim) drawAim(ctx, view.aim);

    // Collect visible entities and draw them back to front, flyers last.
    const list = [];
    const flyers = [];
    for (const b of game.buildings) {
      if (b.def.flat || !inView(b.px, b.py, b.size * TILE) || !isEntityVisible(game, b)) continue;
      list.push(b);
    }
    for (const u of game.units) {
      if (!inView(u.x, u.y, 96) || !isEntityVisible(game, u)) continue;
      (isFlyer(u) ? flyers : list).push(u);
    }
    this.herd?.update();
    for (const c of this.herd?.seen() || []) if (inView(c.x, c.y)) list.push(c);
    list.sort((a, b) => sortY(a) - sortY(b));
    flyers.sort((a, b) => a.y - b.y);

    const marked = (e) => sel.has(e.id) || view.hover === e;
    for (const e of list) if (marked(e)) this.drawSelection(e, sel.has(e.id));

    for (const e of list) {
      if (e.kind === 'building') this.drawBuilding(e, view);
      else if (e.kind === 'unit') this.drawUnit(e, view);
      else drawCritter(ctx, e, this.herd.kind, view.time);
    }
    for (const u of flyers) drawFlyerShadow(ctx, u, u.x, u.y, this.headingOf(u, view.dt), view.time);
    for (const u of flyers) if (marked(u)) this.drawSelection(u, sel.has(u.id));
    for (const u of flyers) this.drawUnit(u, view);

    // Projectiles.
    for (const p of game.projectiles) {
      if (!inView(p.x, p.y, PROJECTILES[p.kind].splash ? 160 : 64 + LIFT)) continue;
      if (!game.fog.isVisible(Math.floor(p.x / TILE), Math.floor(p.y / TILE))) continue;
      if (p.kind === 'axe' && !this.heightsOf(p).some(Boolean)) drawThrownAxe(ctx, p);
      else if (p.kind === 'axe') {
        const [from, to] = this.heightsOf(p);
        const k = Math.hypot(p.x - p.sx, p.y - p.sy) / (Math.hypot(p.tx - p.sx, p.ty - p.sy) || 1);
        ctx.save();
        ctx.translate(0, -(from + (to - from) * clamp(k, 0, 1)));
        drawThrownAxe(ctx, p);
        ctx.restore();
      } else if (p.kind === 'shell') drawShell(ctx, p);
      else drawProjectile(ctx, p, ...this.heightsOf(p), game.players[p.owner]?.faction);
    }

    // Air effects.
    for (const e of game.effects) {
      if (!inView(e.x, e.y, Math.max(130, (e.size || 0) * TILE + 20))) continue;
      if (!game.fog.isVisible(Math.floor(e.x / TILE), Math.floor(e.y / TILE))) continue;
      const k = e.t / e.life;
      if (e.type === 'hit') {
        ctx.fillStyle = `rgba(255,240,180,${1 - k})`;
        for (let i = 0; i < 4; i++) {
          const a = i * 1.57 + e.x;
          ctx.fillRect(e.x + Math.cos(a) * k * 8 - 1, e.y + Math.sin(a) * k * 8 - 1, 2, 2);
        }
      } else if (e.kind === 'keg' && game.players[e.owner]?.faction === 'elf') {
        // Their carts hold a puffball, which bursts without a flame.
        if (e.type === 'blast') drawBlast(ctx, { ...e, kind: 'puffball' });
      } else if (e.type === 'explosion') {
        const r = e.size * TILE * 0.5 * (0.4 + k);
        ctx.fillStyle = `rgba(255,140,40,${0.7 * (1 - k)})`;
        ctx.beginPath();
        ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(70,60,50,${0.6 * (1 - k)})`;
        ctx.beginPath();
        ctx.arc(e.x, e.y - k * 20, r * 0.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'blast') {
        drawBlast(ctx, e);
      } else if (e.type === 'corpse') {
        if (airborne(e.unitType)) drawFalling(ctx, e, game.players[e.owner]?.faction, view.time);
      } else if (drawEffect(ctx, e)) {
        // Abilities, splashes and floods.
      } else if (e.type === 'dust') {
        ctx.fillStyle = `rgba(180,150,110,${0.5 * (1 - k)})`;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const d = e.size * 14 * (0.5 + k);
          ctx.beginPath();
          ctx.arc(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d * 0.6 + 8, 6 + k * 8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Health bars.
    for (const e of [...list, ...flyers]) {
      if (!e.kind) continue; // an animal
      const show = marked(e) || (e.hp < e.maxHp && e.owner >= 0);
      if (show) this.drawHealthBar(e, marked(e), sel.has(e.id));
      if (e.def.hero) {
        const [w, above] = formOf(e.type).bar;
        drawStar(ctx, show ? e.x - w / 2 - 6 : e.x, e.y - above + 1.5, 5);
      }
    }

    // Rally point of a selected building.
    if (sel.size === 1) {
      const b = game.get([...sel][0]);
      if (b && b.kind === 'building' && b.owner === this.game.localPlayer && b.rally) {
        const rx = (b.rally.x + 0.5) * TILE;
        const ry = (b.rally.y + 0.5) * TILE;
        ctx.strokeStyle = 'rgba(120,255,140,0.6)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(b.px, b.py);
        ctx.lineTo(rx, ry);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#5a4630';
        ctx.fillRect(rx - 1, ry - 14, 2, 16);
        ctx.fillStyle = TEAM_COLORS[this.game.localPlayer].main;
        ctx.fillRect(rx + 1, ry - 14, 9, 6);
      }
    }

    // Fog of war (a tiny per-tile canvas scaled up with smoothing).
    this.updateFog();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.fogCanvas, cx / TILE, cy / TILE, W / TILE, H / TILE, cx, cy, W, H);
    ctx.imageSmoothingEnabled = false;

    // Where the fog hides the ground, the aim still shows a little.
    if (view.aim) drawAim(ctx, view.aim, 0.35);

    // Building placement preview.
    if (view.placement) this.drawPlacement(view.placement);

    // Click markers.
    for (const m of view.markers) {
      if (m.t < 0) continue;
      const k = m.t / m.life;
      const size = (m.size || 1) * (1 - k * 0.6);
      ctx.strokeStyle = m.color;
      ctx.globalAlpha = 1 - k;
      ctx.lineWidth = m.size ? 3 : 2;
      ctx.beginPath();
      ctx.ellipse(m.x, m.y, 10 * size, 6 * size, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // Drag-select box (screen space).
    if (view.dragRect) {
      const r = view.dragRect;
      ctx.strokeStyle = '#7dff8a';
      ctx.fillStyle = 'rgba(125,255,138,0.08)';
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w, r.h);
    }
  }

  drawSelection(e, selected) {
    const ctx = this.ctx;
    const color = e.owner === this.game.localPlayer ? SIGNAL.own : e.owner === NEUTRAL ? SIGNAL.neutral : this.game.isAlly(e.owner, this.game.localPlayer) ? SIGNAL.ally : SIGNAL.foe;
    ctx.strokeStyle = color;
    ctx.globalAlpha = selected ? 1 : 0.5;
    ctx.lineWidth = 1.5;
    if (e.kind === 'unit') {
      const { ring: [rx, ry, dy], lift = 0 } = formOf(e.type);
      ctx.beginPath();
      if (isShip(e)) {
        // Lies along the keel.
        const a = this.headingOf(e, 0);
        ctx.ellipse(e.x, e.y + dy, rx * (0.72 + 0.28 * Math.abs(Math.cos(a))), ry + (rx * 0.72 - ry) * Math.abs(Math.sin(a)), 0, 0, Math.PI * 2);
      } else ctx.ellipse(e.x, e.y + dy - lift, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      if (lift) {
        // A thread down to the spot it is over.
        ctx.globalAlpha *= 0.55;
        ctx.setLineDash([2, 4]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y + dy + ry - lift);
        ctx.lineTo(e.x, e.y + 4);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + 6, 5, 2.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      const x = e.x * TILE + 1;
      const y = e.y * TILE + 1;
      const s = e.size * TILE - 2;
      const c = 10;
      ctx.beginPath();
      for (const [px, py, dx, dy] of [
        [x, y, 1, 1],
        [x + s, y, -1, 1],
        [x, y + s, 1, -1],
        [x + s, y + s, -1, -1],
      ]) {
        ctx.moveTo(px + dx * c, py);
        ctx.lineTo(px, py);
        ctx.lineTo(px, py + dy * c);
      }
      ctx.stroke();
    }
    ctx.lineWidth = 1;
    ctx.globalAlpha = 1;
  }

  drawHealthBar(e, full, selected) {
    const ctx = this.ctx;
    const pct = Math.max(0, e.hp / e.maxHp);
    let x;
    let y;
    let w;
    if (e.kind === 'unit') {
      const { bar, lift = 0 } = formOf(e.type);
      w = bar[0];
      x = e.x - w / 2;
      y = e.y - bar[1] - lift;
    } else {
      w = e.size * TILE - 12;
      x = e.x * TILE + 6;
      y = e.y * TILE - 6 - topOf(e.type, e.tier);
      if (e.def.neutral) return;
    }
    if (!full && pct >= 1) return;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(x - 1, y - 1, w + 2, 5);
    ctx.fillStyle = healthColor(pct);
    ctx.fillRect(x, y, w * pct, 3);
    if (!selected || !e.def.mana || e.owner !== this.game.localPlayer) return;
    // Mana, for the player's own casters.
    const most = e.def.mana * (this.game.players[e.owner].upgrades.lore >= 2 ? LORE_MANA : 1);
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(x - 1, y + 4, w + 2, 3);
    ctx.fillStyle = '#b06cff';
    ctx.fillRect(x, y + 4, w * clamp(e.mana / most, 0, 1), 2);
  }

  /** Which way a ship, flyer or catapult points: it swings round to its heading. */
  headingOf(u, dt = 0) {
    const goal = u.dirX || u.dirY ? Math.atan2(u.dirY, u.dirX) : 0;
    let angle = this.headings.get(u) ?? goal;
    const turn = Math.atan2(Math.sin(goal - angle), Math.cos(goal - angle));
    const most = (isFlyer(u) ? 7 : 4.5) * dt;
    angle += clamp(turn, -most, most);
    this.headings.set(u, angle);
    return angle;
  }

  // The heights a projectile leaves from and flies to: flyers are up high.
  heightsOf(p) {
    let h = this.heights.get(p);
    const high = (id) => {
      const e = id ? this.game.get(id) : null;
      return e && isFlyer(e) ? LIFT : 0;
    };
    if (!h) this.heights.set(p, (h = [high(p.src), high(p.target)]));
    return h;
  }

  drawUnit(u, { time, dt = 0, selection, hover }) {
    const { ctx } = this;
    const { ring, lift = 0 } = formOf(u.type);
    const y = u.y - lift;
    if (u.buff) drawBuff(ctx, u, u.x, y + ring[2], ring[0], time);
    // The mud would hide the ring of somebody selected.
    if (u.buff?.kind === 'mire' && (selection.has(u.id) || hover === u)) this.drawSelection(u, selection.has(u.id));
    // A flyer has already turned, for its shadow.
    drawUnit(ctx, u, u.x, u.y, time, turns(u.type) ? this.headingOf(u, lift ? 0 : dt) : undefined);
    if (u.buff) drawBuffMotes(ctx, u, u.x, y + ring[2] - 6, ring[0], time);
  }

  drawBuilding(b, { time, dt = 0 }) {
    const ctx = this.ctx;
    const x = b.x * TILE;
    const y = b.y * TILE;
    if (b.constructing) {
      drawConstruction(ctx, b, x, y);
      return;
    }
    if (b.type === 'cannon' || (b.type === 'tower' && b.tier === 2)) this.drawAimedCannon(b, x, y, dt);
    else ctx.drawImage(getBuildingSprite(b.type, b.owner, b.faction, b.tier), x, y - topOf(b.type, b.tier));
    if (b.flash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.35, b.flash * 3);
      ctx.fillStyle = '#fff';
      ctx.fillRect(x + 4, y + 4, b.size * TILE - 8, b.size * TILE - 8);
      ctx.restore();
    }
    const own = GLOW[b.faction] ? b.faction : 'human';
    const glow = GLOW[own][b.type];
    if (glow) {
      const f = 0.75 + 0.25 * Math.sin(time * 9 + b.id) * Math.sin(time * 5.3);
      ctx.fillStyle = `rgba(${glow[3] || '255,190,80'},${0.22 * f})`;
      ctx.beginPath();
      ctx.arc(x + glow[0], y + glow[1], glow[2] * (1 + 0.25 * f), 0, Math.PI * 2);
      ctx.fill();
      if (b.type === 'oilplatform' && own !== 'elf') drawFire(ctx, x + glow[0], y + glow[1] + 3, time + b.id, 0.55);
    }
    if (b.type === 'oilplatform' && own === 'elf') drawPump(ctx, x, y, TEAM_COLORS[b.owner], time + b.id);
    for (const [sx, sy, r] of SMOKE[own][b.type] || []) {
      for (let k = 0; k < 4; k++) {
        const ph = (time * 0.4 + k / 4) % 1;
        ctx.fillStyle = `rgba(78,74,72,${0.5 * (1 - ph)})`;
        ctx.beginPath();
        ctx.arc(x + sx + ph * 10 + Math.sin(k * 3 + ph * 5) * 1.5, y + sy - ph * 32, r * (1 + ph * 1.6), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (b.type === 'sanctum') drawShine(ctx, b, x, y, time);
    if (b.type === 'townhall' && b.tier === 2 && own === 'orc') for (const [fx, fy] of BEACONS) drawFire(ctx, x + fx, y + fy, time + b.id + fx, 0.9);
    if (b.type === 'belltower') {
      // The runes and the gem on the bell breathe.
      const f = 0.5 + 0.5 * Math.sin(time * 1.6 + b.id);
      for (const [gx, gy, r] of [[47, -22, 8], [48, 38, 26]]) {
        ctx.fillStyle = `rgba(90,240,220,${(r < 10 ? 0.35 : 0.1) * f})`;
        ctx.beginPath();
        ctx.arc(x + gx, y + gy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (b.owner >= 0 && b.hp < b.maxHp * 0.5) {
      const S = b.size * TILE;
      drawFire(ctx, x + S * 0.3, y + S * 0.45, time, b.size / 3 + 0.4);
      // A keep burns upstairs as well.
      if (b.type === 'townhall' && b.tier === 2) drawFire(ctx, x + S * 0.56, y - S * 0.12, time + 0.7, b.size / 3 + 0.2);
      if (b.hp < b.maxHp * 0.25) drawFire(ctx, x + S * 0.7, y + S * 0.6, time + 1.3, b.size / 3 + 0.3);
    }
  }

  drawAimedCannon(b, x, y, dt) {
    const target = b.target && this.game.get(b.target);
    const sinceShot = b.cooldown > 0 ? b.def.attack.cooldown - b.cooldown : Infinity;
    let angle = this.aims.get(b) ?? CANNON_REST;
    if (target) {
      const goal = target.kind === 'building' ? Math.atan2(target.py - b.py, target.px - b.px) : Math.atan2(target.y - b.py, target.x - b.px);
      const turn = Math.atan2(Math.sin(goal - angle), Math.cos(goal - angle));
      angle += sinceShot < 0.05 ? turn : clamp(turn, -5 * dt, 5 * dt);
      this.aims.set(b, angle);
    }
    drawCannon(this.ctx, b, x, y, angle, sinceShot);
  }

  drawPlacement(pl) {
    const ctx = this.ctx;
    const def = BUILDINGS[pl.type];
    const s = def.size;
    const me = this.game.localPlayer;
    const sprite = getBuildingSprite(pl.type, me, this.game.players[me].faction);
    const spots = pl.cells || [pl];
    ctx.globalAlpha = 0.55;
    for (const { x, y } of [...spots].sort((a, b) => a.y - b.y)) ctx.drawImage(sprite, x * TILE, y * TILE - topOf(pl.type));
    ctx.globalAlpha = 1;
    for (const { x, y } of spots) {
      for (let i = 0; i < s * s; i++) {
        const tx = x + (i % s);
        const ty = y + Math.floor(i / s);
        const ok = pl.tileOk(tx, ty);
        ctx.fillStyle = ok ? `rgba(${SIGNAL.good},0.28)` : `rgba(${SIGNAL.bad},0.45)`;
        ctx.fillRect(tx * TILE + 1, ty * TILE + 1, TILE - 2, TILE - 2);
      }
    }
  }
}

function sortY(e) {
  return e.kind === 'building' ? (e.y + e.size) * TILE - 6 : e.y + 10;
}

export class Minimap {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.game = game;
    const { w, h } = game.map;
    this.base = makeCanvas(w, h);
    this.bctx = this.base.getContext('2d');
    this.image = this.bctx.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) this.setPixel(x, y);
    this.bctx.putImageData(this.image, 0, 0);
    this.dirty = false;
    this.fogCanvas = makeCanvas(w, h);
    this.fctx = this.fogCanvas.getContext('2d');
    this.fogImage = this.fctx.createImageData(w, h);
    this.fogVersion = -1;
  }

  updateFog() {
    const fog = this.game.fog;
    if (fog.version === this.fogVersion) return;
    this.fogVersion = fog.version;
    const data = this.fogImage.data;
    for (let i = 0, n = fog.visible.length; i < n; i++) {
      data[i * 4 + 3] = fog.visible[i] ? 0 : fog.explored[i] ? 135 : 255;
    }
    this.fctx.putImageData(this.fogImage, 0, 0);
  }

  setPixel(x, y) {
    const { map } = this.game;
    const i = y * map.w + x;
    const { mini } = lookOf(map);
    let c = mini[map.tiles[i]];
    if (map.tiles[i] === T.WATER) {
      // Shallows show where the coast is.
      const land = (dx, dy) => map.inBounds(x + dx, y + dy) && map.tiles[i + dy * map.w + dx] !== T.WATER;
      if (land(-1, 0) || land(1, 0) || land(0, -1) || land(0, 1)) c = mini.shallow;
    }
    const d = this.image.data;
    d[i * 4] = c[0];
    d[i * 4 + 1] = c[1];
    d[i * 4 + 2] = c[2];
    d[i * 4 + 3] = 255;
  }

  updateTile(x, y) {
    const { map } = this.game;
    this.setPixel(x, y);
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (map.inBounds(x + dx, y + dy)) this.setPixel(x + dx, y + dy);
    this.dirty = true;
  }

  render(view, footprint) {
    const { ctx, game } = this;
    this.updateFog();
    if (this.dirty) {
      this.bctx.putImageData(this.image, 0, 0);
      this.dirty = false;
    }
    const W = this.canvas.width;
    const H = this.canvas.height;
    const sx = W / game.map.w;
    const sy = H / game.map.h;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.base, 0, 0, W, H);
    for (const b of game.buildings) {
      if (!isEntityVisible(game, b)) continue;
      if (b.def.flat) {
        // Oil: a dark blot with a violet sheen.
        ctx.fillStyle = '#15101f';
        ctx.fillRect(b.x * sx, b.y * sy, b.size * sx, b.size * sy);
        ctx.fillStyle = '#8f6fd0';
        ctx.fillRect((b.x + 1) * sx, (b.y + 1) * sy, Math.max(1.5, sx), Math.max(1.5, sy));
        continue;
      }
      ctx.fillStyle = b.owner === NEUTRAL ? '#f5d142' : TEAM_COLORS[b.owner].light;
      ctx.fillRect(b.x * sx, b.y * sy, b.size * sx, b.size * sy);
      if (b.owner >= 0) {
        ctx.fillStyle = TEAM_COLORS[b.owner].main;
        ctx.fillRect(b.x * sx + 1, b.y * sy + 1, b.size * sx - 2, b.size * sy - 2);
      }
    }
    for (const u of game.units) {
      if (!isEntityVisible(game, u)) continue;
      const x = (u.x / TILE) * sx;
      const y = (u.y / TILE) * sy;
      // Ships and heroes get a bigger dot, with an edge that shows on the sea.
      const large = isShip(u) || u.def.hero;
      if (large) {
        ctx.fillStyle = u.def.hero ? '#ffd24a' : '#0d1c2e';
        ctx.fillRect(x - 2.5, y - 2.5, 5, 5);
      }
      ctx.fillStyle = view.selection.has(u.id) ? '#ffffff' : TEAM_COLORS[u.owner].light;
      if (large) ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
      else ctx.fillRect(x - 1, y - 1, Math.max(2, sx), Math.max(2, sy));
    }
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.fogCanvas, 0, 0, W, H);
    for (const a of view.alerts) {
      const k = (a.t % 1);
      ctx.strokeStyle = a.color || SIGNAL.foe;
      ctx.globalAlpha = 1 - k;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc((a.x / TILE) * sx, (a.y / TILE) * sy, 4 + k * 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 1;
    }
    // What the camera can see, as a polygon (a trapezoid in 3D).
    if (footprint && footprint.length) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      footprint.forEach((p, i) => {
        const x = clamp((p.x / TILE) * sx, 0, W - 0.5) + 0.5;
        const y = clamp((p.y / TILE) * sy, 0, H - 0.5) + 0.5;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.stroke();
    }
  }
}
