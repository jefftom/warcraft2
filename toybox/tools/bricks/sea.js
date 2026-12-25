// The sea for the brick style: a patchwork of flat blue plates that ride a
// gentle swell, glassy and pale over sand along the coast and deeper further
// out, with bobbing strips of white for surf. Plates are instanced in blocks
// of 16 x 16 tiles, so a map that is mostly water stays cheap to draw, and
// when land floods only the blocks it touches are laid again.

import * as THREE from 'three';
import { T } from '../../../src/config.js';
import { hash } from '../../../src/three/geo.js';
import { PITCH } from './kit.js';

/** The water's surface: a plate and a half below the land. */
export const SEA = -0.12;
const BED = -0.36;
const BLOCK = 16;
const FAR = 7; // tiles from the coast at which the sea is as deep as it gets
const SEAM = 0.012;

/** Shader changes shared by both kinds of plate; runs on top of the fog patch. */
function ride(material, stud) {
  const patched = material.onBeforeCompile;
  material.onBeforeCompile = (shader) => {
    patched(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
float glint = sin( vFogXZ.x * 1.9 + uTime * 0.9 ) * sin( vFogXZ.y * 2.3 - uTime * 0.7 + vFogXZ.x * 0.6 );
diffuseColor.rgb *= 1.0 + 0.09 * glint;
vec2 cell = fract( vFogXZ * 5.0 ) - 0.5;
float rim = length( cell );
diffuseColor.rgb *= 1.0 - ${stud} * smoothstep( 0.42, 0.33, length( cell - 0.07 ) ) * step( 0.3, rim );
diffuseColor.rgb *= 1.0 + 0.12 * step( rim, 0.3 );`,
      );
  };
  return material;
}

// Each plate heaves and tilts with two crossing waves. Instances are scaled in
// x and z only, so heights here are world units.
const SWELL = `
vec2 at = instanceMatrix[3].xz;
float wa = uTime * 1.15 + at.x * 0.62 + at.y * 0.84;
float wb = uTime * 0.8 - at.x * 0.41 + at.y * 0.5;
vec2 lean = 0.016 * ( cos( wa ) * vec2( 0.62, 0.84 ) + cos( wb ) * vec2( -0.41, 0.5 ) );
vec2 off = transformed.xz * vec2( instanceMatrix[0][0], instanceMatrix[2][2] );
transformed.y += 0.016 * ( sin( wa ) + sin( wb ) ) + dot( off, lean );
transformed.y += instanceMatrix[1][1] > 1.0 ? 0.022 * sin( uTime * 1.6 + at.x * 1.7 + at.y * 2.9 ) : 0.0;
vNormal = normalize( vNormal - ( viewMatrix * vec4( lean.x * 3.0, 0.0, lean.y * 3.0, 0.0 ) ).xyz );
vNormalMapUv = ( at + off ) * 5.0;`;

export class Sea {
  /** `studs` is the normal map of one stud, tiling; `look` the season's (seasons.js). */
  constructor(ctx, map, studs, look) {
    this.map = map;
    this.look = look;
    this.depths = look.depths.map((c) => new THREE.Color(c));
    this.surf = look.surf.map((c) => new THREE.Color(c));
    this.floats = look.floats?.colors.map((c) => new THREE.Color(c));
    this.group = new THREE.Group();
    // A slab without its underside, a tile wide, its top at y = 0.
    const g = new THREE.BoxGeometry(1, 0.2, 1).translate(0, -0.1, 0);
    g.setIndex([...g.index.array].filter((_, i) => Math.floor(i / 6) !== 3));
    this.geo = g;
    const plate = { normalMap: studs, normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.46, specularIntensity: 0.6, envMapIntensity: 0.7 };
    this.deep = ride(ctx.fog.patch(new THREE.MeshPhysicalMaterial(plate), { key: 'brick-sea', beginVertex: SWELL }), '0.22');
    this.glass = ride(ctx.fog.patch(new THREE.MeshPhysicalMaterial({ ...plate, transparent: true, opacity: 0.7, roughness: 0.34 }), { key: 'brick-shallows', beginVertex: SWELL }), '0.14');
    this.blocks = [];
    for (let y = 0; y < map.h; y += BLOCK) for (let x = 0; x < map.w; x += BLOCK) this.blocks.push({ x, y, deep: null, glass: null, print: '' });
    this.sand = look.shore[2];
    this.buildBed(ctx);
    this.far = this.distances();
    for (const b of this.blocks) this.lay(b);
  }

  // Sand under the shallows, fading into the dark.
  buildBed(ctx) {
    const { w, h } = this.map;
    this.bedTex = new THREE.DataTexture(new Uint8Array(w * h * 4), w, h, THREE.RGBAFormat);
    this.bedTex.colorSpace = THREE.SRGBColorSpace;
    this.bedTex.magFilter = THREE.LinearFilter;
    this.bedTex.minFilter = THREE.LinearFilter;
    const geo = new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2).translate(w / 2, BED, h / 2);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    this.bed = new THREE.Mesh(geo, ctx.fog.patch(new THREE.MeshStandardMaterial({ map: this.bedTex, roughness: 0.9 }), { key: 'brick-bed' }));
    this.group.add(this.bed);
  }

  wet(x, y) {
    return this.map.inBounds(x, y) && this.map.tiles[y * this.map.w + x] === T.WATER;
  }

  /** Steps from every tile to the nearest land, 0 on land, up to FAR. */
  distances() {
    const { w, h, tiles } = this.map;
    const far = new Uint8Array(w * h).fill(FAR);
    let ring = [];
    for (let i = 0; i < far.length; i++) {
      if (tiles[i] === T.WATER) continue;
      far[i] = 0;
      ring.push(i);
    }
    for (let d = 1; d < FAR && ring.length; d++) {
      const next = [];
      for (const i of ring) {
        const x = i % w;
        const y = (i / w) | 0;
        // Diagonals count on odd rings only, which rounds the bands off.
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if ((dx && dy && d % 2 === 0) || x + dx < 0 || y + dy < 0 || x + dx >= w || y + dy >= h) continue;
            const k = (y + dy) * w + x + dx;
            if (far[k] <= d) continue;
            far[k] = d;
            next.push(k);
          }
        }
      }
      ring = next;
    }
    const bed = this.bedTex.image.data;
    const sand = this.sand;
    const { mud } = this.look;
    for (let i = 0; i < far.length; i++) {
      const k = Math.min(1, Math.max(0, (far[i] - 1) / 2));
      for (let c = 0; c < 3; c++) bed[i * 4 + c] = sand[c] + (mud[c] - sand[c]) * k;
      bed[i * 4 + 3] = 255;
    }
    this.bedTex.needsUpdate = true;
    return far;
  }

  /** Lays new plates wherever the coast has moved. */
  refresh() {
    this.far = this.distances();
    for (const b of this.blocks) this.lay(b);
  }

  lay(b) {
    const { map, far } = this;
    const x1 = Math.min(map.w, b.x + BLOCK);
    const y1 = Math.min(map.h, b.y + BLOCK);
    let print = '';
    for (let y = b.y; y < y1; y++) for (let x = b.x; x < x1; x++) print += far[y * map.w + x];
    if (print === b.print) return;
    b.print = print;
    const out = { deep: [], glass: [] };
    const put = (kind, x, z, w, d, color, shade, lift = 0) => out[kind].push([x + w / 2, SEA + lift, z + d / 2, w - SEAM, lift ? 1.001 : 1, d - SEAM, color, shade]);
    const depth = (x, y) => (this.wet(x, y) ? far[y * map.w + x] : -1);
    for (let y = b.y; y < y1; y += 2) {
      for (let x = b.x; x < x1; x += 2) {
        // Out at sea many plates are two tiles across, or two by one.
        const same = depth(x, y) > 1 && [[1, 0], [0, 1], [1, 1]].every(([dx, dy]) => depth(x + dx, y + dy) === depth(x, y));
        const h = hash(x * 311 + y * 1777);
        const tone = (k) => 0.9 + hash(x * 71 + y * 913 + k * 37) * 0.17 + (hash(x * 13 + y * 57 + k) < 0.05 ? 0.12 : 0);
        if (same && h < 0.55) {
          const c = this.depths[depth(x, y)];
          if (h < 0.2) put('deep', x, y, 2, 2, c, tone(0));
          else for (const k of [0, 1]) put('deep', x + (h < 0.38 ? k : 0), y + (h < 0.38 ? 0 : k), h < 0.38 ? 1 : 2, h < 0.38 ? 2 : 1, c, tone(k));
          if (this.floats) for (const k of [0, 1, 2, 3]) this.float(put, x + (k & 1), y + (k >> 1), depth(x, y));
          continue;
        }
        for (let ty = y; ty < Math.min(y + 2, y1); ty++) for (let tx = x; tx < Math.min(x + 2, x1); tx++) if (depth(tx, ty) > 0) this.tile(put, tx, ty, depth(tx, ty));
      }
    }
    for (const kind of ['deep', 'glass']) this.fillMesh(b, kind, out[kind]);
  }

  /** One tile of water: a whole plate, or two cut at a stud line; surf beside land. */
  tile(put, x, y, d) {
    const h = hash(x * 733 + y * 191);
    const kind = d === 1 ? 'glass' : 'deep';
    const shade = 0.92 + hash(x * 17 + y * 409) * 0.15;
    if (h < 0.45) put(kind, x, y, 1, 1, this.depths[d], shade);
    else {
      const cut = (h < 0.7 ? 2 : 3) * PITCH;
      const other = 0.92 + hash(x * 5 + y * 1009) * 0.15;
      if (hash(x + y * 61) < 0.5) {
        put(kind, x, y, cut, 1, this.depths[d], shade);
        put(kind, x + cut, y, 1 - cut, 1, this.depths[d], other);
      } else {
        put(kind, x, y, 1, cut, this.depths[d], shade);
        put(kind, x, y + cut, 1, 1 - cut, this.depths[d], other);
      }
    }
    if (this.floats) this.float(put, x, y, d);
    if (d !== 1) return;
    for (const [dx, dy, i] of [[0, -1, 0], [0, 1, 1], [-1, 0, 2], [1, 0, 3]]) {
      if (!this.map.inBounds(x + dx, y + dy) || this.wet(x + dx, y + dy)) continue;
      // A strip of surf one stud wide, up to a tile long, a stud or so off the beach.
      const r = hash(x * 97 + y * 389 + i * 53);
      const long = (2 + Math.floor(r * 4)) * PITCH;
      const from = Math.floor(hash(x * 3 + y * 7 + i) * (6 - Math.round(long / PITCH))) * PITCH;
      const gap = r < 0.3 ? PITCH : 0;
      const c = this.surf[r < 0.6 ? 0 : 1];
      if (dx) put('deep', dx < 0 ? x + gap : x + 1 - PITCH - gap, y + from, PITCH, long, c, 1, 0.012);
      else put('deep', x + from, dy < 0 ? y + gap : y + 1 - PITCH - gap, long, PITCH, c, 1, 0.012);
    }
  }

  /** Now and then something flat lies on the water: ice in winter, scum in the wastes. */
  float(put, x, y, d) {
    const { chance, size } = this.look.floats;
    const r = hash(x * 881 + y * 353 + 7);
    if (r >= (chance[d] || 0)) return;
    const studs = (n) => Math.min(5, size[0] + Math.floor(hash(x * 41 + y * 1031 + n) * (size[1] - size[0] + 1)));
    const [w, h] = [studs(1), studs(2)];
    const at = (n, room) => Math.floor(hash(x * 19 + y * 67 + n) * (room + 1)) * PITCH;
    const c = this.floats[Math.floor(hash(x * 7 + y * 229) * this.floats.length)];
    put('deep', x + at(3, 5 - w), y + at(4, 5 - h), w * PITCH, h * PITCH, c, 0.95 + r * 0.08, 0.03);
  }

  fillMesh(b, kind, plates) {
    let mesh = b[kind];
    if (mesh && mesh.instanceMatrix.count < plates.length) {
      mesh.removeFromParent();
      mesh.dispose();
      mesh = b[kind] = null;
    }
    if (!plates.length) {
      if (mesh) mesh.visible = false;
      return;
    }
    if (!mesh) {
      mesh = b[kind] = new THREE.InstancedMesh(this.geo, this[kind], plates.length);
      mesh.receiveShadow = true;
      if (kind === 'glass') mesh.renderOrder = 1;
      this.group.add(mesh);
    }
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    plates.forEach(([x, y, z, sx, sy, sz, color, shade], i) => {
      mesh.setMatrixAt(i, m.makeScale(sx, sy, sz).setPosition(x, y, z));
      mesh.setColorAt(i, c.copy(color).multiplyScalar(shade));
    });
    mesh.count = plates.length;
    mesh.visible = true;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }

  dispose() {
    for (const b of this.blocks) for (const kind of ['deep', 'glass']) b[kind]?.dispose();
    this.geo.dispose();
    this.deep.dispose();
    this.glass.dispose();
    this.bedTex.dispose();
    this.bed.geometry.dispose();
    this.bed.material.dispose();
  }
}
