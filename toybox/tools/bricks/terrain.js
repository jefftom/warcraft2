// Brick-style ground: one big baseplate. Studs come from a tiling normal map
// (real stud geometry across the whole map would be millions of triangles);
// colours are laid out as plates, with tan paths, darker green patches and sand
// along the shore; seasons.js has the colours of each season. The ground is cut away wherever there is water (see sea.js),
// so land that floods during a game only has to change a small mask.

import * as THREE from 'three';
import { T } from '../../../src/config.js';
import { makeCanvas } from '../../../src/sprites.js';
import { hash } from '../../../src/three/geo.js';
import { PLATE } from './kit.js';
import { SEA, Sea } from './sea.js';
import { BRICK_LOOKS, landColor } from './seasons.js';

const STUDS_PER_TILE = 5;

function studNormalMap() {
  const S = 64;
  const c = makeCanvas(S, S);
  const g = c.getContext('2d');
  const img = g.createImageData(S, S);
  const R = S * 0.3;
  const height = (x, y) => {
    const d = Math.hypot(x - S / 2, y - S / 2);
    // A flat-topped cylinder with a slightly rounded rim.
    return d < R - 2 ? 1 : d < R + 1 ? Math.max(0, (R + 1 - d) / 3) : 0;
  };
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = height(x + 1, y) - height(x - 1, y);
      const dy = height(x, y + 1) - height(x, y - 1);
      const n = new THREE.Vector3(-dx * 3.2, -dy * 3.2, 1).normalize();
      const i = (y * S + x) * 4;
      img.data[i] = (n.x * 0.5 + 0.5) * 255;
      img.data[i + 1] = (n.y * 0.5 + 0.5) * 255;
      img.data[i + 2] = (n.z * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

const S = 20; // pixels per tile of the painted ground: four to a stud
const SHORE = [
  [0, -1],
  [0, 1],
  [-1, 0],
  [1, 0],
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
];

export class BrickTerrain {
  constructor(ctx) {
    this.ctx = ctx;
    const { map } = ctx.game;
    this.look = this.lookOf(ctx.season);
    this.map = map;
    this.w = map.w;
    this.h = map.h;
    this.group = new THREE.Group();
    ctx.scene.add(this.group);

    // One texel per tile: is there ground here?
    this.land = new THREE.DataTexture(new Uint8Array(map.w * map.h), map.w, map.h, THREE.RedFormat);
    this.land.unpackAlignment = 1;
    this.tiles = map.tiles.slice();
    this.maskLand();
    this.ground = this.makeGround();
    this.ground.receiveShadow = true;
    this.group.add(this.ground);

    this.studTex = studNormalMap();
    this.studTex.anisotropy = Math.min(4, ctx.renderer.capabilities.getMaxAnisotropy());
    this.sea = new Sea(ctx, map, this.studTex, this.look);
    this.group.add(this.sea.group);
    this.edges = new THREE.Mesh(new THREE.BufferGeometry(), ctx.fog.patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), { key: 'brick-edges' }));
    this.edges.receiveShadow = true;
    this.group.add(this.edges);
    this.buildEdges();

    this.makeTable();
  }

  /** Colours of the ground and the sea in a season. */
  lookOf(season) {
    return BRICK_LOOKS[season];
  }

  /** The painted baseplate. */
  makeGround() {
    const { ctx, map } = this;
    this.canvas = makeCanvas(map.w * S, map.h * S);
    this.g2d = this.canvas.getContext('2d');
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) this.paintTile(x, y);
    const colorTex = new THREE.CanvasTexture(this.canvas);
    colorTex.colorSpace = THREE.SRGBColorSpace;
    colorTex.anisotropy = ctx.renderer.capabilities.getMaxAnisotropy();
    this.colorTex = colorTex;
    this.normalTex = studNormalMap();
    this.normalTex.repeat.set(map.w * STUDS_PER_TILE, map.h * STUDS_PER_TILE);
    this.normalTex.anisotropy = colorTex.anisotropy;

    const geo = this.plane();
    colorTex.flipY = false;
    const mat = ctx.fog.patch(
      new THREE.MeshPhysicalMaterial({
        map: colorTex,
        normalMap: this.normalTex,
        normalScale: new THREE.Vector2(0.9, 0.9),
        roughness: 0.62,
        clearcoat: 0.12,
        clearcoatRoughness: 0.4,
      }),
      { key: 'baseplate' },
    );
    this.cutWater(mat);
    return new THREE.Mesh(geo, mat);
  }

  /** A quad as big as the map, its texture coordinates running along the rows of tiles. */
  plane() {
    const { map } = this;
    const geo = new THREE.PlaneGeometry(map.w, map.h);
    geo.rotateX(-Math.PI / 2);
    geo.translate(map.w / 2, 0, map.h / 2);
    // PlaneGeometry's v runs bottom-up after the rotation; flip to match rows.
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    return geo;
  }

  /** Leaves out the ground wherever there is water; for materials with the fog patch. */
  cutWater(mat) {
    const patched = mat.onBeforeCompile;
    mat.onBeforeCompile = (shader) => {
      patched(shader);
      shader.uniforms.uLand = { value: this.land };
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D uLand;')
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif ( texture2D( uLand, vFogXZ / uFogSize ).r < 0.5 ) discard;');
    };
  }

  // What lies around the baseplate: the bare table.
  makeTable() {
    const { map } = this;
    const skirt = new THREE.Mesh(new THREE.PlaneGeometry(map.w + 160, map.h + 160).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: this.ctx.look.brickLight.table }));
    skirt.position.set(map.w / 2, -0.4, map.h / 2);
    this.group.add(skirt);
  }

  tileColor(x, y) {
    const t = this.map.get(x, y);
    const { look } = this;
    if (t === T.WATER) return look.shore[0];
    if (t === T.DIRT) return look.dirt;
    if (t === T.ROCK) return look.rock;
    if (t === T.TREE) return look.wood;
    return landColor(look, x, y);
  }

  /** Paints one tile at a few pixels per stud, with seams between plates. */
  paintTile(x, y) {
    const g = this.g2d;
    const px = x * S;
    const py = y * S;
    const c = this.tileColor(x, y);
    g.fillStyle = c;
    g.fillRect(px, py, S, S);
    const t = this.map.get(x, y);
    if (this.look.studs && t !== T.WATER && t !== T.ROCK) {
      const kind = t === T.DIRT ? 'dirt' : t === T.TREE ? 'wood' : 'open';
      for (let j = 0; j < STUDS_PER_TILE; j++) {
        for (let i = 0; i < STUDS_PER_TILE; i++) {
          const other = this.look.studs(x + i / STUDS_PER_TILE, y + j / STUDS_PER_TILE, kind);
          if (!other) continue;
          g.fillStyle = other;
          g.fillRect(px + i * 4, py + j * 4, 4, 4);
        }
      }
    }
    if (t !== T.WATER) {
      const [plate, odd] = this.look.shore;
      // Beaches: sand plates one to three studs deep, stepped along the coast.
      const sea = ([dx, dy]) => this.map.inBounds(x + dx, y + dy) && this.map.get(x + dx, y + dy) === T.WATER;
      const deep = (k) => (1 + Math.floor(hash(x * 57 + y * 131 + k * 17) * 3)) * 4;
      SHORE.forEach((side, k) => {
        if (!sea(side)) return;
        const [dx, dy] = side;
        for (const half of [0, 1]) {
          const d = deep(k * 2 + half);
          const at = half * 8;
          const len = half ? 12 : 8;
          g.fillStyle = hash(x * 7 + y * 3 + k + half) < 0.3 ? odd : plate;
          if (dx && dy) {
            if (!half) g.fillRect(px + (dx < 0 ? 0 : S - d), py + (dy < 0 ? 0 : S - d), d, d);
          } else if (dx) g.fillRect(px + (dx < 0 ? 0 : S - d), py + at, d, len);
          else g.fillRect(px + at, py + (dy < 0 ? 0 : S - d), len, d);
        }
      });
    }
    // A dark seam where the colour changes, like neighbouring plates.
    g.fillStyle = 'rgba(0,0,0,0.28)';
    if (this.tileColor(x - 1, y) !== c) g.fillRect(px, py, 2, S);
    if (this.tileColor(x, y - 1) !== c) g.fillRect(px, py, S, 2);
  }

  maskLand() {
    const { data } = this.land.image;
    for (let i = 0; i < data.length; i++) data[i] = this.map.tiles[i] === T.WATER ? 0 : 255;
    this.land.needsUpdate = true;
  }

  /** What the cut through the ground shows at (x, z), facing (nx, nz): [top, bottom, colour] from the top down. */
  sides() {
    return (this.strata ??= [
      [0, -PLATE, new THREE.Color(this.look.cut[0])],
      [-PLATE, -2 * PLATE, new THREE.Color(this.look.cut[1])],
      [-2 * PLATE, -0.4, new THREE.Color(this.look.cut[2])],
    ]);
  }

  /** The cut sides of the baseplate, where it meets the water and the table. */
  buildEdges() {
    const { map } = this;
    const pos = [];
    const nor = [];
    const col = [];
    const wall = (x0, z0, x1, z1, nx, nz) => {
      const layers = this.sides(x0, z0, nx, nz);
      for (const [top, low, c] of layers) {
        pos.push(x0, top, z0, x0, low, z0, x1, low, z1, x0, top, z0, x1, low, z1, x1, top, z1);
        for (let i = 0; i < 6; i++) {
          nor.push(nx, 0, nz);
          col.push(c.r, c.g, c.b);
        }
      }
    };
    const dry = (x, y) => map.inBounds(x, y) && map.get(x, y) !== T.WATER;
    // The camera looks north, so sides that face north are never seen.
    for (let y = 0; y < map.h; y++) {
      for (let x = 0; x < map.w; x++) {
        if (!dry(x, y)) continue;
        if (!dry(x, y + 1)) wall(x, y + 1, x + 1, y + 1, 0, 1);
        if (!dry(x + 1, y)) wall(x + 1, y + 1, x + 1, y, 1, 0);
        if (!dry(x - 1, y)) wall(x, y, x, y + 1, -1, 0);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    this.edges.geometry.dispose();
    this.edges.geometry = g;
    this.edges.visible = pos.length > 0;
  }

  /**
   * Takes in tiles (as indices) that changed during the game: felled trees need
   * nothing, blown-up rocks leave dirt and flooded land becomes sea. Returns
   * whether the coast moved.
   */
  onTilesChanged(indices) {
    const { map } = this;
    const repaint = new Set();
    let flooded = false;
    for (const i of indices) {
      const wet = map.tiles[i] === T.WATER;
      const moved = wet !== (this.tiles[i] === T.WATER);
      const cleared = this.tiles[i] === T.ROCK && map.tiles[i] !== T.ROCK;
      flooded ||= moved;
      if (!moved && !cleared) continue;
      const x = i % map.w;
      const y = (i / map.w) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (map.inBounds(x + dx, y + dy)) repaint.add(i + dy * map.w + dx);
    }
    for (const i of indices) this.tiles[i] = map.tiles[i];
    if (!repaint.size) return false;
    this.repaint(repaint);
    if (!flooded) return false;
    this.maskLand();
    this.buildEdges();
    this.sea.refresh();
    return true;
  }

  repaint(indices) {
    for (const i of indices) this.paintTile(i % this.w, (i / this.w) | 0);
    this.colorTex.needsUpdate = true;
  }

  heightAt(x, z) {
    return this.map.get(Math.floor(x), Math.floor(z)) === T.WATER ? SEA : 0;
  }

  update() {}

  dispose() {
    this.sea.dispose();
    this.group.removeFromParent();
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
    for (const t of [this.colorTex, this.normalTex, this.studTex, this.land]) t?.dispose();
  }
}
