// Ground mesh, the sea and the dark skirt around the map.
//
// The ground is one grid mesh with a vertex at every tile corner, painted with
// procedural grass, dirt, forest floor and gravel. Beds of lakes and seas are
// pushed down under one flat sheet of water. The beach and the water get their
// looks from the coast field (see water.js), so when land floods only the
// heights and that small field change, and they ease into place.

import * as THREE from 'three';
import { T, TILE } from '../config.js';
import { makeCanvas } from '../sprites.js';
import { hash } from './geo.js';
import { CoastField, WATER_LEVEL, seaTexture, shoreDistance, shoreGround, waterGeometry, waterMaterial } from './water.js';

const FLOOD_TIME = 1.8; // seconds for drowned land to sink

export class Terrain {
  /** @param {import('./index.js').LayerContext} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    const { map } = ctx.game;
    this.w = map.w;
    this.h = map.h;
    this.heights = this.computeHeights(map);
    this.shore = this.computeShore(this.heights);
    this.wet = Uint8Array.from(map.tiles, (t) => (t === T.WATER ? 1 : 0));
    this.flood = null; // { t, h0, h1, s0, s1 } while land is sinking
    this.group = new THREE.Group();
    ctx.scene.add(this.group);
    this.seaTex = seaTexture();
    this.coast = new CoastField(map.w, map.h);
    this.coast.set(this.heights, this.shore);
    this.uniforms = { uCoast: { value: this.coast.texture }, uSea: { value: this.seaTex }, uTide: { value: 0 } };
    this.buildGround(ctx, map);
    this.water = new THREE.Mesh(waterGeometry(map.w, map.h), waterMaterial(ctx.fog, this.uniforms));
    this.water.receiveShadow = true;
    this.water.renderOrder = 2;
    this.water.visible = this.wet.includes(1);
    this.group.add(this.water);
    this.buildSkirt();
  }

  computeShore(heights) {
    return shoreDistance(Uint8Array.from(heights, (v) => (v < WATER_LEVEL ? 1 : 0)), this.w + 1, this.h + 1);
  }

  computeHeights(map) {
    const W = map.w + 1;
    const H = map.h + 1;
    const hts = new Float32Array(W * H);
    for (let z = 0; z < H; z++) {
      for (let x = 0; x < W; x++) {
        // Gentle rolling ground.
        let v = 0.07 * Math.sin(x * 0.21 + 1.3) * Math.cos(z * 0.17 - 0.4) + 0.05 * Math.sin((x + z) * 0.11 + 2.1);
        // Lake beds: the more water tiles share this corner, the deeper.
        let water = 0;
        let rock = 0;
        for (const [dx, dz] of [
          [-1, -1],
          [0, -1],
          [-1, 0],
          [0, 0],
        ]) {
          const t = map.get(x + dx, z + dz);
          if (t === T.WATER) water++;
          if (t === T.ROCK) rock++;
        }
        if (water) v = Math.min(v, WATER_LEVEL + 0.12) - 0.55 * (water / 4) ** 0.8;
        else v += rock * 0.05 + (hash(x * 977 + z * 131) - 0.5) * 0.03;
        hts[z * W + x] = v;
      }
    }
    return hts;
  }

  /** Height of the ground, or of the water where it covers the ground. */
  surfaceAt(x, z) {
    return Math.max(WATER_LEVEL, this.heightAt(x, z));
  }

  /** Where the ground will be once the current flood has settled. */
  settledAt(x, z) {
    return this.heightAt(x, z, this.flood ? this.flood.h1 : this.heights);
  }

  /** Ground height at world position (x, z); x/z are in tiles. */
  heightAt(x, z, h = this.heights) {
    const W = this.w + 1;
    const cx = Math.max(0, Math.min(this.w - 0.001, x));
    const cz = Math.max(0, Math.min(this.h - 0.001, z));
    const x0 = Math.floor(cx);
    const z0 = Math.floor(cz);
    const fx = cx - x0;
    const fz = cz - z0;
    const a = h[z0 * W + x0];
    const b = h[z0 * W + x0 + 1];
    const c = h[(z0 + 1) * W + x0];
    const d = h[(z0 + 1) * W + x0 + 1];
    return (a * (1 - fx) + b * fx) * (1 - fz) + (c * (1 - fx) + d * fx) * fz;
  }

  // Paints the ground one pixel at a time from smooth fields rather than tile
  // by tile, so there is no checkerboard: grass shade drifts with noise, and
  // dirt, forest floor and gravel blend in with ragged soft edges.
  // Returns paint(x0, y0, x1, y1), which paints those tiles onto `canvas`.
  painter(map, canvas) {
    const S = TILE;
    const g = canvas.getContext('2d');

    // Per-tile indicator fields, sampled bilinearly between tile centres.
    const field = (pred) => {
      const f = new Float32Array(map.w * map.h);
      for (let i = 0; i < f.length; i++) f[i] = pred(map.tiles[i]) ? 1 : 0;
      return f;
    };
    const dirt = field((t) => t === T.DIRT);
    const tree = field((t) => t === T.TREE); // stays as it was: felled woods keep their floor
    const rock = field((t) => t === T.ROCK);
    this.fields = { dirt, rock };
    const sample = (f, fx, fy) => {
      const x = Math.min(map.w - 1.001, Math.max(0, fx - 0.5));
      const y = Math.min(map.h - 1.001, Math.max(0, fy - 0.5));
      const x0 = x | 0;
      const y0 = y | 0;
      const tx = x - x0;
      const ty = y - y0;
      const i = y0 * map.w + x0;
      const a = f[i] + (f[i + 1] - f[i]) * tx;
      const b = f[i + map.w] + (f[i + map.w + 1] - f[i + map.w]) * tx;
      return a + (b - a) * ty;
    };

    // Value noise on a lattice, smoothly interpolated.
    const lattice = (scale, seed) => {
      const lw = Math.ceil(map.w / scale) + 2;
      const lh = Math.ceil(map.h / scale) + 2;
      const v = new Float32Array(lw * lh);
      for (let i = 0; i < v.length; i++) v[i] = hash(i * 7919 + seed);
      return (fx, fy) => {
        const x = fx / scale;
        const y = fy / scale;
        const x0 = x | 0;
        const y0 = y | 0;
        let tx = x - x0;
        let ty = y - y0;
        tx = tx * tx * (3 - 2 * tx);
        ty = ty * ty * (3 - 2 * ty);
        const i = y0 * lw + x0;
        const a = v[i] + (v[i + 1] - v[i]) * tx;
        const b = v[i + lw] + (v[i + lw + 1] - v[i + lw]) * tx;
        return a + (b - a) * ty;
      };
    };
    const broad = lattice(9, 11);
    const mid = lattice(2.5, 23);
    const fine = lattice(0.6, 37);

    const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const smooth = (e0, e1, x) => {
      const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
      return t * t * (3 - 2 * t);
    };
    const GRASS_A = [70, 118, 40];
    const GRASS_B = [104, 148, 56];
    const GRASS_DRY = [128, 140, 62];
    const FOREST = [40, 64, 26];
    const NEEDLES = [86, 66, 38];
    const DIRT_A = [128, 96, 58];
    const DIRT_B = [156, 122, 78];
    const GRAVEL = [132, 126, 114];

    // Nobody sees the bed out at sea, so leave it blank.
    const open = (x, y) => {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (map.inBounds(x + dx, y + dy) && map.get(x + dx, y + dy) !== T.WATER) return false;
      return true;
    };

    const paintTile = (d, stride, ox, oy, tx, ty) => {
      for (let py = ty * S; py < (ty + 1) * S; py++) {
        const fy = (py + 0.5) / S;
        for (let px = tx * S; px < (tx + 1) * S; px++) {
          const fx = (px + 0.5) / S;
          const nb = broad(fx, fy);
          const nm = mid(fx, fy);
          const nf = fine(fx, fy);
          // Grass: broad drifts of lush and drier green.
          let c = mixc(GRASS_A, GRASS_B, smooth(0.25, 0.85, nb * 0.7 + nm * 0.3));
          c = mixc(c, GRASS_DRY, smooth(0.62, 0.95, nm) * 0.45);
          // Forest floor under trees, with fallen needles.
          const tr = smooth(0.25, 0.75, sample(tree, fx, fy) + (nm - 0.5) * 0.4);
          if (tr > 0) c = mixc(c, nf > 0.55 ? NEEDLES : FOREST, tr * 0.8);
          // Dirt patches with ragged edges.
          const dr = smooth(0.4, 0.6, sample(dirt, fx, fy) + (nm - 0.5) * 0.5 + (nf - 0.5) * 0.18);
          if (dr > 0) c = mixc(c, mixc(DIRT_A, DIRT_B, nf), dr);
          // Gravel around rocks.
          const rk = smooth(0.2, 0.7, sample(rock, fx, fy) + (nf - 0.5) * 0.4);
          if (rk > 0) c = mixc(c, GRAVEL, rk * 0.85);
          // Per-pixel grain so close-ups are not smeared.
          const grain = 0.92 + hash(px * 73856093 ^ py * 19349663) * 0.16;
          const i = ((py - oy) * stride + px - ox) * 4;
          d[i] = c[0] * grain;
          d[i + 1] = c[1] * grain;
          d[i + 2] = c[2] * grain;
          d[i + 3] = 255;
        }
      }
    };

    // Hand-drawn detail on top: grass blades, pebbles and the odd flower.
    const detail = (x, y) => {
      const t = map.get(x, y);
      if (t === T.WATER) return;
      const k = y * map.w + x;
      for (let n = 0; n < 7; n++) {
        const r = hash(k * 31 + n * 7);
        const bx = x * S + hash(k * 13 + n * 3) * (S - 2);
        const by = y * S + r * (S - 4);
        if (t === T.DIRT || t === T.ROCK) {
          g.fillStyle = r > 0.5 ? 'rgba(80,60,36,0.45)' : 'rgba(190,165,120,0.4)';
          g.fillRect(bx, by, 2, 2);
        } else {
          g.fillStyle = r > 0.5 ? 'rgba(150,190,80,0.35)' : 'rgba(30,60,20,0.35)';
          g.fillRect(bx, by, 1, 3);
        }
      }
    };

    return (x0, y0, x1, y1) => {
      const img = g.createImageData((x1 - x0) * S, (y1 - y0) * S);
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (!open(x, y)) paintTile(img.data, img.width, x0 * S, y0 * S, x, y);
      g.putImageData(img, x0 * S, y0 * S);
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) detail(x, y);
    };
  }

  buildGround(ctx, map) {
    const W = map.w + 1;
    const H = map.h + 1;
    const pos = new Float32Array(W * H * 3);
    const uv = new Float32Array(W * H * 2);
    for (let z = 0; z < H; z++) {
      for (let x = 0; x < W; x++) {
        const i = z * W + x;
        pos[i * 3] = x;
        pos[i * 3 + 1] = this.heights[i];
        pos[i * 3 + 2] = z;
        uv[i * 2] = x / map.w;
        uv[i * 2 + 1] = z / map.h;
      }
    }
    const index = [];
    for (let z = 0; z < map.h; z++) {
      for (let x = 0; x < map.w; x++) {
        const a = z * W + x;
        const b = a + 1;
        const c = a + W;
        const d = c + 1;
        index.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(index);
    geo.computeVertexNormals();

    const canvas = makeCanvas(map.w * TILE, map.h * TILE);
    this.paint = this.painter(map, canvas);
    this.paint(0, 0, map.w, map.h);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = false;
    tex.anisotropy = ctx.renderer.capabilities.getMaxAnisotropy();
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    this.groundTexture = tex;
    const mat = shoreGround(ctx.fog.patch(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.96, metalness: 0 }), { key: 'ground' }), this.uniforms);
    this.ground = new THREE.Mesh(geo, mat);
    this.ground.receiveShadow = true;
    this.group.add(this.ground);
  }

  /** Paints the ground anew where rocks have gone, and sends only those pixels to the graphics card. */
  clearRocks(indices) {
    const { map } = this.ctx.game;
    const { dirt, rock } = this.fields;
    const areas = [];
    for (const i of indices) {
      const t = map.tiles[i];
      if (!rock[i] || t === T.ROCK) continue;
      rock[i] = 0;
      dirt[i] = t === T.DIRT ? 1 : 0;
      if (t === T.WATER) continue;
      // Gravel spreads one tile, so its neighbours change too. What lies close together is done in one go.
      const x = i % map.w;
      const y = (i / map.w) | 0;
      const a = areas.find((b) => x >= b[0] - 1 && x <= b[2] && y >= b[1] - 1 && y <= b[3]);
      if (!a) areas.push([Math.max(0, x - 1), Math.max(0, y - 1), Math.min(map.w, x + 2), Math.min(map.h, y + 2)]);
      else a.splice(0, 4, Math.max(0, Math.min(a[0], x - 1)), Math.max(0, Math.min(a[1], y - 1)), Math.min(map.w, Math.max(a[2], x + 2)), Math.min(map.h, Math.max(a[3], y + 2)));
    }
    for (const [x0, y0, x1, y1] of areas) {
      this.paint(x0, y0, x1, y1);
      const patch = makeCanvas((x1 - x0) * TILE, (y1 - y0) * TILE);
      patch.getContext('2d').drawImage(this.groundTexture.image, -x0 * TILE, -y0 * TILE);
      this.ctx.renderer.copyTextureToTexture(new THREE.CanvasTexture(patch), this.groundTexture, null, new THREE.Vector2(x0 * TILE, y0 * TILE));
    }
  }

  /**
   * Takes in terrain changes made during the game (tile indices). Land that
   * turned to water sinks out of sight over a second or two; where a rock was
   * blown up there is dirt.
   * @returns {boolean} whether the coast changed
   */
  onTilesChanged(indices) {
    const { map } = this.ctx.game;
    this.clearRocks(indices);
    let changed = false;
    for (const i of indices) {
      const wet = map.tiles[i] === T.WATER ? 1 : 0;
      if (wet !== this.wet[i]) changed = true;
      this.wet[i] = wet;
    }
    if (!changed) return false;
    const h1 = this.computeHeights(map);
    this.flood = { t: 0, h0: this.heights.slice(), h1, s0: this.shore.slice(), s1: this.computeShore(h1) };
    this.water.visible = true;
    return true;
  }

  sink(dt) {
    const f = this.flood;
    f.t = Math.min(1, f.t + dt / FLOOD_TIME);
    const k = f.t * f.t * (3 - 2 * f.t);
    const pos = this.ground.geometry.attributes.position;
    for (let i = 0; i < this.heights.length; i++) {
      this.heights[i] = f.h0[i] + (f.h1[i] - f.h0[i]) * k;
      this.shore[i] = f.s0[i] + (f.s1[i] - f.s0[i]) * k;
      pos.setY(i, this.heights[i]);
    }
    pos.needsUpdate = true;
    this.ground.geometry.computeVertexNormals();
    this.coast.set(this.heights, this.shore);
    if (f.t >= 1) this.flood = null;
  }

  buildSkirt() {
    // Dark woodland floor beyond the map edge, so the camera never sees a void.
    const geo = new THREE.PlaneGeometry(this.w + 120, this.h + 120);
    geo.rotateX(-Math.PI / 2);
    geo.translate(this.w / 2, -0.9, this.h / 2);
    const mat = new THREE.MeshBasicMaterial({ color: 0x0b0d07 });
    this.skirt = new THREE.Mesh(geo, mat);
    this.group.add(this.skirt);
  }

  update(clock) {
    const dt = Math.min(0.1, Math.max(0, clock - this.uniforms.uTide.value));
    this.uniforms.uTide.value = clock;
    if (this.flood) this.sink(dt);
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
    this.groundTexture.dispose();
    this.coast.texture.dispose();
    this.seaTex.dispose();
  }
}

export { WATER_LEVEL };
