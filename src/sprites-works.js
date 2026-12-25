// Harbour, foundry, roost and oil buildings, and the Tidebell, for the classic
// view. All of them are 3x3 tiles; S is that size in pixels.

import {
  hash, ellipse, poly, rect, shade, stoneWall, plankWall, gableRoof, hipRoof, door, windowAt, flag, shadowBox,
  logWall, tusk, stake, hideRoof, clanBanner, beastSkull, brazier, log, IVORY,
} from './sprite-kit.js';

// Room above the footprint for buildings taller than most.
export const TOPS = { wall: 14, shipyard: 34, foundry: 42, roost: 56, oilplatform: 56, belltower: 66, sanctum: 50, keep: 80, guntower: 48 };

function line(ctx, x0, y0, x1, y1, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.lineWidth = 1;
}

// One pile, standing in water or on the beach.
function pile(ctx, x, y, h, color, w = 5) {
  ellipse(ctx, x + 1, y, w * 1.1, 2.4, 'rgba(8,24,40,0.35)');
  rect(ctx, x - w / 2, y - h, w, h, color);
  rect(ctx, x - w / 2, y - h, 1.5, h, 'rgba(255,235,200,0.2)');
  rect(ctx, x + w / 2 - 1.5, y - h, 1.5, h, 'rgba(0,0,0,0.3)');
  rect(ctx, x - w / 2, y - 3.5, w, 3.5, 'rgba(16,48,40,0.5)');
  ctx.strokeStyle = 'rgba(230,244,248,0.6)';
  ctx.beginPath();
  ctx.ellipse(x, y, w * 0.95, 2, 0, 0, Math.PI);
  ctx.stroke();
}

// Orcs lay fewer and wider planks, and not to a line.
const PIERS = {
  human: { wood: '#8a6238', deck: '#b58a54', rim: '#6b4623', pile: 5, planks: 16, ragged: 1.5 },
  orc: { wood: '#6a4a2c', deck: '#8a6540', rim: '#4f3820', pile: 6.5, planks: 11, ragged: 4 },
  elf: { wood: '#8a6a44', deck: '#cdb283', rim: '#7a5a38', pile: 5, planks: 13, ragged: 2 },
};

/** The piles and planks under a building by the sea. `k` is how much is laid. */
export function drawPier(ctx, S, faction, k = 1) {
  const { wood, deck, rim, pile: thick, planks, ragged } = PIERS[faction] || PIERS.human;
  const y0 = 26;
  const y1 = S - 14;
  rect(ctx, 4, y0 + 8, S - 6, S - y0 - 14, 'rgba(6,20,36,0.45)');
  for (let i = 0; i < 6; i++) pile(ctx, 7 + i * ((S - 14) / 5), S - 2 - (i % 2), 16, wood, thick);
  const width = (S - 4) * k;
  if (k <= 0) return;
  const w = (S - 4) / planks;
  for (let i = 0; i < planks; i++) {
    const x = 2 + i * w;
    if (x + w > 2 + width + 0.5) break;
    const wild = hash(i * 5 + 2) * ragged;
    rect(ctx, x, y0 - wild, w, y1 - y0 + wild * 1.6, shade(deck, (hash(i * 9) - 0.5) * 0.2));
    rect(ctx, x + w - 1, y0 - wild, 1, y1 - y0 + wild * 1.6, 'rgba(0,0,0,0.28)');
  }
  rect(ctx, 2, y1, width, 4, rim);
  rect(ctx, 2, y1, width, 1, 'rgba(255,235,200,0.25)');
}

function barrelAt(ctx, x, y, color = '#7b5128') {
  ellipse(ctx, x + 1, y, 5, 2, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x - 4, y - 10, 8, 10, 2.5);
  ctx.fill();
  rect(ctx, x - 4, y - 8, 8, 1.4, '#3a3d44');
  rect(ctx, x - 4, y - 3.4, 8, 1.4, '#3a3d44');
  ellipse(ctx, x, y - 10, 3.6, 1.5, '#17131a');
}

// Ribs of a ship on the stocks, bow to the right.
function keel(ctx, x, y, w, wood, ribs) {
  line(ctx, x, y, x + w * 0.9, y, 3.5, shade(wood, -0.3));
  ctx.strokeStyle = shade(wood, -0.3);
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.88, y);
  ctx.quadraticCurveTo(x + w, y - 6, x + w * 1.02, y - 24);
  ctx.stroke();
  for (let k = 0; k < ribs; k++) {
    const rx = x + 3 + (k * (w * 0.78)) / (ribs - 1);
    const h = 15 + Math.abs(k - (ribs - 1) / 2) * 1.6;
    for (const [d, c] of [[-1, shade(wood, -0.18)], [1, wood]]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(rx, y);
      ctx.quadraticCurveTo(rx + 2, y + d * 7 - 1, rx + 1, y + d * 8 - h);
      ctx.stroke();
    }
  }
  ctx.lineWidth = 1;
}

function lattice(ctx, x, y0, y1, w0, w1, color, dark, steps) {
  const at = (k) => [y0 + (y1 - y0) * k, w0 + (w1 - w0) * k];
  for (let k = 0; k < steps; k++) {
    const [ya, wa] = at(k / steps);
    const [yb, wb] = at((k + 1) / steps);
    line(ctx, x - wa, ya, x + wb, yb, 1.6, dark);
    line(ctx, x + wa, ya, x - wb, yb, 1.6, dark);
    line(ctx, x - wb, yb, x + wb, yb, 2, color);
  }
  line(ctx, x - w0, y0, x - w1, y1, 3.4, dark);
  line(ctx, x + w0, y0, x + w1, y1, 3.4, dark);
  line(ctx, x - w0 - 0.5, y0, x - w1 - 0.5, y1, 1.8, color);
  line(ctx, x + w0 - 0.5, y0, x + w1 - 0.5, y1, 1.8, color);
}

function gunBarrel(ctx, x, y, len) {
  ctx.lineCap = 'round';
  line(ctx, x, y, x + len, y - 2, 8, '#23262c');
  line(ctx, x, y - 1, x + len, y - 3, 5.5, '#4a4f59');
  line(ctx, x + 1, y - 3, x + len - 1, y - 5, 1.4, '#98a1ad');
  ctx.lineCap = 'butt';
  rect(ctx, x + len * 0.3, y - 5, 2.4, 9, '#c89a3a');
  ellipse(ctx, x + len + 1, y - 2, 2.6, 4, '#0f1013');
}

function egg(ctx, x, y, r, color, spot) {
  ellipse(ctx, x, y, r, r * 1.3, shade(color, -0.25));
  ellipse(ctx, x - r * 0.12, y - r * 0.12, r * 0.85, r * 1.12, color);
  for (let k = 0; k < 3; k++) ellipse(ctx, x + (k - 1) * r * 0.45, y + ((k * 5) % 3 - 1) * r * 0.45, r * 0.18, r * 0.2, spot);
  ellipse(ctx, x - r * 0.35, y - r * 0.55, r * 0.2, r * 0.28, 'rgba(255,255,255,0.7)');
}

function nest(ctx, x, y, w, h) {
  ellipse(ctx, x, y + 2, w, h, '#4a3219');
  for (let k = 0; k < 26; k++) {
    const a = (k / 26) * Math.PI * 2;
    const r = 0.86 + hash(k * 5) * 0.28;
    const px = x + Math.cos(a) * w * r;
    const py = y + Math.sin(a) * h * r;
    const t = a + 1.3 + (hash(k * 3) - 0.5);
    line(ctx, px - Math.cos(t) * 6, py - Math.sin(t) * 2.6, px + Math.cos(t) * 6, py + Math.sin(t) * 2.6, 1.7, k % 2 ? '#7b5a34' : '#a07c4c');
  }
  ellipse(ctx, x, y, w * 0.72, h * 0.62, '#2f1f10');
}

// Head of an eagle on the look-out, facing `d`.
function eagleHead(ctx, x, y, d) {
  poly(ctx, [x - d * 7, y + 13, x - d * 5, y - 1, x + d * 4, y + 3, x + d * 6, y + 13], '#80592f');
  ellipse(ctx, x, y, 6, 5.6, '#fbf7ec');
  poly(ctx, [x - d * 5, y - 3, x - d * 10, y - 1, x - d * 6, y + 5], '#e4dcc8');
  poly(ctx, [x + d * 4, y - 2.4, x + d * 12, y + 1.4, x + d * 10, y + 4, x + d * 4, y + 2.6], '#f0b429', '#9a6a10');
  ellipse(ctx, x + d * 1.8, y - 1, 1.3, 1.3, '#241a10');
  line(ctx, x - d * 0.5, y - 3, x + d * 4, y - 1.8, 1, '#b9ad94');
}

// A young drake peering out, facing `d`.
function drakeHead(ctx, x, y, d) {
  poly(ctx, [x - d * 10, y + 16, x - d * 7, y - 1, x + d * 2, y + 3, x + d * 1, y + 16], '#4a7a5e', '#2b4a3a');
  poly(ctx, [x - d * 5, y - 3, x - d * 14, y - 11, x - d * 3, y - 6], IVORY, '#8a7a50');
  poly(ctx, [x - d * 1, y + 4, x + d * 13, y + 5, x + d * 11, y + 8, x, y + 8], '#2b4a3a');
  poly(ctx, [x - d * 7, y - 2, x - d * 3, y - 7, x + d * 5, y - 5, x + d * 15, y + 1, x + d * 14, y + 5, x, y + 5.4], '#4a7a5e', '#2b4a3a');
  ellipse(ctx, x + d * 2, y - 2, 1.9, 1.7, '#ffd23a');
  rect(ctx, x + d * 2 - 0.5, y - 3.4, 1, 3, '#241a10');
  for (const k of [6, 10]) poly(ctx, [x + d * k - 1.2, y + 4.6, x + d * k + 1.2, y + 4.6, x + d * k, y + 8], IVORY);
}

export const WORKS = {
  shipyard(ctx, S, tc) {
    drawPier(ctx, S, 'human');
    // Shed.
    plankWall(ctx, 6, 24, 46, 28, '#c9a873');
    rect(ctx, 6, 49, 46, 3, 'rgba(0,0,0,0.3)');
    hipRoof(ctx, 6, -8, 46, 34, 22, tc.main, tc.dark);
    rect(ctx, 14, 32, 20, 20, '#2a1c12');
    rect(ctx, 14, 32, 20, 2.5, '#6b4623');
    ellipse(ctx, 24, 44, 5, 4, '#7b5128');
    ellipse(ctx, 24, 44, 2.4, 2, '#d3bd8a');
    windowAt(ctx, 40, 34);
    flag(ctx, 28, -24, tc);
    // Crane over the slip.
    line(ctx, 60, 58, 60, -18, 5, '#4a3018');
    line(ctx, 59, 58, 59, -18, 3, '#8a6238');
    line(ctx, 60, -12, 88, -24, 4, '#4a3018');
    line(ctx, 60, -13, 88, -25, 2.4, '#a87c48');
    line(ctx, 60, 6, 76, -18, 2.6, '#6b4623');
    line(ctx, 86, -23, 86, 18, 1, '#d8caa4');
    rect(ctx, 76, 18, 20, 4, '#a87c48');
    rect(ctx, 76, 21, 20, 1.5, '#6b4623');
    line(ctx, 86, 10, 78, 18, 0.8, '#d8caa4');
    line(ctx, 86, 10, 94, 18, 0.8, '#d8caa4');
    // The ship on the stocks.
    rect(ctx, 46, 70, 46, 4, 'rgba(0,0,0,0.25)');
    for (const x of [52, 66, 80]) poly(ctx, [x - 4, 74, x, 64, x + 4, 74], '#6b4623');
    poly(ctx, [47, 45, 90, 41, 87, 62, 82, 71, 52, 71, 48, 64], '#4a2f18');
    keel(ctx, 48, 66, 42, '#e6bf84', 7);
    // Planked up to the waterline, with the first coat of paint.
    poly(ctx, [47, 57, 88, 55, 86, 63, 81, 71, 52, 71, 48, 65], '#8a5a30');
    poly(ctx, [47, 57, 88, 55, 87.4, 58, 47.2, 60], tc.main);
    line(ctx, 48, 63, 86, 61.4, 1, '#5e3a1b');
    line(ctx, 49.4, 66.6, 84.4, 65.6, 1, '#5e3a1b');
    barrelAt(ctx, 10, 72);
    barrelAt(ctx, 20, 76);
    // Anchor.
    ctx.strokeStyle = '#3a3d44';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(34, 60);
    ctx.lineTo(34, 76);
    ctx.moveTo(28, 70);
    ctx.quadraticCurveTo(34, 80, 40, 70);
    ctx.moveTo(30, 63);
    ctx.lineTo(38, 63);
    ctx.stroke();
    ctx.lineWidth = 1;
  },

  foundry(ctx, S, tc) {
    shadowBox(ctx, S);
    // The great chimney.
    poly(ctx, [58, 40, 62, -34, 80, -34, 86, 40], '#8a4a34');
    poly(ctx, [72, 40, 72, -34, 80, -34, 86, 40], '#6a3524');
    for (let k = 0; k < 9; k++) rect(ctx, 61 - k * 0.3, -28 + k * 7.6, 20 + k * 0.6, 1, 'rgba(0,0,0,0.25)');
    rect(ctx, 58, -39, 26, 6, '#4a3a34');
    rect(ctx, 60, -39, 22, 2, '#ff9a3a');
    rect(ctx, 60, -22, 24, 6, tc.main);
    rect(ctx, 73, -22, 11, 6, tc.dark);
    // Hall.
    stoneWall(ctx, 6, 38, S - 12, S - 44, '#7f796f');
    hipRoof(ctx, 6, 10, S - 34, 30, 28, '#596070', '#434956');
    rect(ctx, 2, 38, S - 30, 3.5, tc.main);
    // Furnace mouth.
    ellipse(ctx, 27, 62, 17, 17, '#4d473f');
    rect(ctx, 10, 62, 34, 28, '#4d473f');
    ellipse(ctx, 27, 63, 13, 13, '#2a120a');
    rect(ctx, 14, 63, 26, 25, '#2a120a');
    ellipse(ctx, 27, 70, 11, 11, '#e8551a');
    rect(ctx, 16, 70, 22, 18, '#e8551a');
    ellipse(ctx, 27, 78, 8, 8, '#ffc23a');
    rect(ctx, 19, 78, 16, 10, '#ffc23a');
    ellipse(ctx, 27, 84, 5, 4, '#fff4c0');
    for (const x of [20, 27, 34]) rect(ctx, x - 0.8, 58, 1.6, 14, 'rgba(30,14,8,0.8)');
    // Molten metal runs into the mould.
    poly(ctx, [36, 86, 48, 88, 48, 91, 35, 90], '#ff9a2a');
    // Crucible on a chain.
    line(ctx, 54, 26, 54, 50, 1.2, '#23262c');
    poly(ctx, [47, 50, 61, 50, 58, 62, 50, 62], '#3a3d44', '#1d2025');
    ellipse(ctx, 54, 50, 7, 2.4, '#ffb52e');
    // Finished guns.
    gunBarrel(ctx, 52, S - 8, 28);
    gunBarrel(ctx, 56, S - 17, 26);
    windowAt(ctx, 70, 50);
    windowAt(ctx, 80, 50);
    ellipse(ctx, 48, 90, 3, 3, '#26282c');
  },

  roost(ctx, S, tc) {
    const c = S / 2;
    shadowBox(ctx, S);
    // Rocky foot and stair.
    poly(ctx, [6, S - 6, 12, S - 28, 30, S - 38, 66, S - 38, 84, S - 28, 90, S - 6], '#7d7a73');
    poly(ctx, [62, S - 38, 84, S - 28, 90, S - 6, 66, S - 6], '#605d56');
    poly(ctx, [12, S - 28, 30, S - 38, 66, S - 38, 50, S - 30], '#9e9a91');
    // Tower.
    poly(ctx, [c - 21, S - 24, c - 16, 4, c + 16, 4, c + 21, S - 24], '#968f83');
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(c - 21, S - 24);
    ctx.lineTo(c - 16, 4);
    ctx.lineTo(c + 16, 4);
    ctx.lineTo(c + 21, S - 24);
    ctx.clip();
    stoneWall(ctx, c - 22, 4, 44, S - 28, '#968f83');
    rect(ctx, c + 7, 0, 18, S, 'rgba(0,0,0,0.16)');
    ctx.restore();
    ellipse(ctx, c, S - 23, 21, 5, '#7d776c');
    door(ctx, c - 8, S - 46, 16, 24);
    rect(ctx, c - 2.5, 26, 5, 9, '#20160d');
    clanCloth(ctx, c - 17, 10, 9, 26, tc);
    clanCloth(ctx, c + 8, 10, 9, 26, tc);
    // Landing beams all round.
    for (const [x0, x1, y] of [[c - 16, 4, 8], [c + 16, S - 4, 8]]) {
      line(ctx, x0, y + 14, x1, y - 2, 3.5, '#4a3018');
    }
    poly(ctx, [0, 6, 14, 0, S - 14, 0, S, 6, S - 10, 13, 10, 13], '#4a3018');
    poly(ctx, [0, 4, 14, -3, S - 14, -3, S, 4, S - 10, 10, 10, 10], '#a87c48');
    for (let k = 1; k < 8; k++) line(ctx, k * 12, -3, k * 12 - 1, 10, 1, 'rgba(0,0,0,0.25)');
    // Roof on posts, then the nest beneath it.
    for (const x of [18, S - 18]) {
      line(ctx, x, 0, x, -32, 4, '#4a3018');
      line(ctx, x - 0.7, 0, x - 0.7, -32, 2, '#8a6238');
    }
    nest(ctx, c, -5, 27, 9);
    egg(ctx, c + 15, -8, 4, '#efe3c4', '#a08050');
    egg(ctx, c + 7, -6.5, 4, '#e6ecdf', '#7f9a78');
    eagleHead(ctx, c - 9, -17, -1);
    poly(ctx, [8, -30, c, -53, S - 8, -30], tc.main);
    poly(ctx, [c, -53, S - 8, -30, c + 6, -30], tc.dark);
    line(ctx, 8, -30, S - 8, -30, 2.5, '#5a3d22');
    for (let k = 1; k < 4; k++) line(ctx, c - k * 10, -53 + k * 6, c + k * 10, -53 + k * 6, 1, 'rgba(0,0,0,0.16)');
  },

  oilplatform(ctx, S, tc) {
    drawPier(ctx, S, 'human');
    // Handrail at the back.
    line(ctx, 4, 20, S - 4, 20, 1.6, '#6b4623');
    for (let k = 0; k < 8; k++) line(ctx, 5 + k * 12.3, 20, 5 + k * 12.3, 27, 1.6, '#6b4623');
    // Well head and derrick.
    ellipse(ctx, 60, 62, 19, 8, 'rgba(0,0,0,0.3)');
    lattice(ctx, 60, 64, -40, 18, 5, '#b9bfc8', '#5b616b', 5);
    rect(ctx, 53, -46, 14, 7, '#4a4f59');
    rect(ctx, 53, -46, 14, 2, '#98a1ad');
    line(ctx, 60, -40, 60, 58, 2.2, '#2f3238');
    rect(ctx, 57, 28, 6, 12, '#3a3d44');
    rect(ctx, 54, 54, 12, 8, '#33363d');
    rect(ctx, 54, 54, 12, 2, '#7d8590');
    poly(ctx, [67, -44, 82, -39, 67, -34], tc.main);
    poly(ctx, [67, -39, 82, -39, 67, -34], tc.dark);
    // Pump house.
    plankWall(ctx, 6, 32, 30, 24, '#c9a873');
    gableRoof(ctx, 6, 12, 30, 21, tc.main, tc.dark);
    door(ctx, 11, 40, 10, 16);
    windowAt(ctx, 25, 38);
    // Tank, pipe and barrels.
    ctx.fillStyle = '#6f7681';
    ctx.beginPath();
    ctx.roundRect(8, 60, 30, 16, 7);
    ctx.fill();
    rect(ctx, 12, 62, 22, 3, '#aab2bd');
    rect(ctx, 17, 60, 3, 16, tc.main);
    rect(ctx, 28, 60, 3, 16, tc.main);
    line(ctx, 38, 68, 55, 60, 3, '#33363d');
    barrelAt(ctx, 74, 78);
    barrelAt(ctx, 84, 78);
    barrelAt(ctx, 79, 72);
    // Flare stack.
    line(ctx, 88, 60, 88, 0, 3, '#4a4f59');
    rect(ctx, 85.5, -4, 5, 5, '#2f3238');
  },

  belltower(ctx, S, tc) {
    const c = S / 2;
    const stone = '#7f867f';
    shadowBox(ctx, S);
    // Broken steps, green with weed.
    poly(ctx, [4, S - 4, 10, S - 20, S - 10, S - 20, S - 4, S - 4], '#5f665f');
    rect(ctx, 10, S - 22, S - 20, 5, '#8f968d');
    rect(ctx, 16, S - 28, S - 32, 7, '#747b73');
    // Shaft.
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(20, S - 24);
    ctx.lineTo(25, 0);
    ctx.lineTo(S - 25, 0);
    ctx.lineTo(S - 20, S - 24);
    ctx.clip();
    stoneWall(ctx, 18, 0, 60, S - 22, stone);
    rect(ctx, c + 12, 0, 30, S, 'rgba(0,0,0,0.2)');
    for (let k = 0; k < 14; k++) ellipse(ctx, 22 + hash(k * 3) * 54, 8 + hash(k * 7) * 60, 3 + hash(k) * 4, 2 + hash(k * 2) * 2, k % 2 ? 'rgba(60,90,70,0.3)' : 'rgba(230,240,230,0.08)');
    ctx.restore();
    // Runes round the door.
    door(ctx, c - 8, S - 50, 16, 26);
    const rune = (x, y, k) => {
      ctx.strokeStyle = 'rgba(80,230,214,0.35)';
      ctx.lineWidth = 4;
      const trace = () => {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 7);
        ctx.moveTo(x, y + (k % 3) * 2);
        ctx.lineTo(x + (k % 2 ? 4 : -4), y + 3);
        if (k % 3) ctx.lineTo(x, y + 7);
        ctx.stroke();
      };
      trace();
      ctx.strokeStyle = '#9ffff0';
      ctx.lineWidth = 1.3;
      trace();
      ctx.lineWidth = 1;
    };
    [[29, 58], [28, 44], [30, 30], [c, 32], [S - 31, 30], [S - 29, 44], [S - 28, 58]].forEach(([x, y], k) => rune(x, y, k + 1));
    // Bell loft: a dark opening between four posts.
    rect(ctx, 20, -6, S - 40, 8, '#8f968d');
    rect(ctx, 20, 0, S - 40, 3, 'rgba(0,0,0,0.3)');
    rect(ctx, 24, -46, S - 48, 41, '#182022');
    // The bell.
    ctx.beginPath();
    ctx.moveTo(c - 5, -42);
    ctx.quadraticCurveTo(c - 13, -38, c - 13, -24);
    ctx.quadraticCurveTo(c - 13.5, -14, c - 19, -9);
    ctx.lineTo(c + 19, -9);
    ctx.quadraticCurveTo(c + 13.5, -14, c + 13, -24);
    ctx.quadraticCurveTo(c + 13, -38, c + 5, -42);
    ctx.closePath();
    ctx.fillStyle = '#5f9c82';
    ctx.fill();
    ctx.save();
    ctx.clip();
    rect(ctx, c + 5, -44, 20, 40, '#3f7361');
    rect(ctx, c - 10, -40, 4, 30, '#a5d8bb');
    rect(ctx, c - 20, -14, 42, 2.4, '#b98a42');
    rect(ctx, c - 20, -31, 42, 1.8, '#b98a42');
    ellipse(ctx, c - 1, -22, 4, 4, '#b98a42');
    ellipse(ctx, c - 1, -22, 2, 2, '#7dfbea');
    ctx.restore();
    ellipse(ctx, c, -9, 19, 3, '#2b4f43');
    ellipse(ctx, c, -7, 3.6, 3.6, '#3a3d44');
    rect(ctx, c - 9, -46, 18, 5, '#5a4028');
    for (const x of [21, S - 28]) {
      stoneWall(ctx, x, -46, 7, 42, '#8f968d');
      rect(ctx, x + 5, -46, 2, 42, 'rgba(0,0,0,0.25)');
    }
    // Cap, with a corner missing.
    poly(ctx, [15, -44, 24, -58, 50, -64, 70, -58, 74, -50, 81, -44], '#6d756d');
    poly(ctx, [15, -44, 24, -58, 50, -64, 46, -44], '#8a928a');
    rect(ctx, 14, -46, S - 28, 5, '#9aa198');
    poly(ctx, [62, -61, 74, -50, 70, -62], '#3d453e');
    // Weed hanging from the ledges, barnacles at the foot.
    for (let k = 0; k < 11; k++) {
      const x = 17 + k * 6.2;
      const l = 6 + hash(k * 7) * 12;
      line(ctx, x, -42, x + (hash(k) - 0.5) * 4, -42 + l * 0.6, 2, k % 2 ? '#3f6b3a' : '#5a8a45');
      if (k % 2 === 0) line(ctx, x + 2, 2, x + 2 + (hash(k * 3) - 0.5) * 5, 2 + l, 2.4, '#4a7a3e');
    }
    for (let k = 0; k < 16; k++) {
      const x = 14 + hash(k * 11 + 1) * (S - 28);
      const y = S - 8 - hash(k * 5) * 20;
      ellipse(ctx, x, y, 2.4, 2, '#d5d9cc');
      ellipse(ctx, x, y - 0.3, 1, 0.8, '#5a5f55');
    }
    clanCloth(ctx, 8, 6, 12, 34, tc);
    clanCloth(ctx, S - 20, 6, 12, 34, tc);
  },
};

function clanCloth(ctx, x, y, w, h, tc) {
  rect(ctx, x - 2, y - 2, w + 4, 2.4, '#4a3520');
  poly(ctx, [x, y, x + w, y, x + w, y + h, x + w / 2, y + h - 5, x, y + h], tc.main);
  poly(ctx, [x + w * 0.6, y, x + w, y, x + w, y + h, x + w * 0.6, y + h - 4], tc.dark);
  rect(ctx, x, y + 3, w, 2, tc.light);
}

export const ORC_WORKS = {
  shipyard(ctx, S, tc) {
    drawPier(ctx, S, 'orc');
    // Longhouse.
    logWall(ctx, 5, 26, 46, 28, '#75522f');
    poly(ctx, [18, 54, 20, 36, 28, 31, 36, 36, 38, 54], '#1d120a');
    hideRoof(ctx, 4, -10, 48, 40, 18, tc, 24);
    rect(ctx, 17, -12, 22, 4, '#4f3820');
    tusk(ctx, 11, 14, 22, -7, 6);
    tusk(ctx, 45, 14, 22, 7, 6);
    beastSkull(ctx, 28, 31, 0.9);
    // Log crane with a hook.
    stake(ctx, 58, 60, 72, -22, 6, '#6b4a2a');
    stake(ctx, 88, 62, 72, -22, 6, '#6b4a2a');
    line(ctx, 62, 30, 82, 30, 3, '#4f3820');
    line(ctx, 72, -16, 72, 26, 1.4, '#d3bd8a');
    ctx.strokeStyle = '#3a3d44';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(72, 30, 4, -1.4, 2.4);
    ctx.stroke();
    ctx.lineWidth = 1;
    clanBanner(ctx, 64, -8, 15, 20, tc);
    // A keel ribbed like a carcass, skull and all.
    rect(ctx, 44, 72, 48, 4, 'rgba(0,0,0,0.3)');
    for (const x of [50, 64, 78]) stake(ctx, x - 4, 78, x + 1, 64, 4, '#6b4a2a');
    keel(ctx, 45, 68, 42, '#e4d8b6', 6);
    beastSkull(ctx, 87, 45, 0.8);
    // Tar pot.
    ellipse(ctx, 14, 74, 9, 7.5, '#26282d');
    ellipse(ctx, 11, 73, 3, 4, '#4a4f59');
    ellipse(ctx, 14, 68, 8, 3, '#3a3d44');
    ellipse(ctx, 14, 68, 6.4, 2.2, '#0d0a10');
    log(ctx, 32, 76, 4.4);
    log(ctx, 40, 76, 4.4);
    log(ctx, 36, 69, 4.4);
  },

  foundry(ctx, S, tc) {
    shadowBox(ctx, S);
    // Clay stack like a small volcano.
    ctx.beginPath();
    ctx.moveTo(4, S - 6);
    ctx.quadraticCurveTo(26, 40, 32, -30);
    ctx.lineTo(62, -30);
    ctx.quadraticCurveTo(70, 40, S - 4, S - 6);
    ctx.closePath();
    ctx.fillStyle = '#6a5a4b';
    ctx.fill();
    ctx.save();
    ctx.clip();
    poly(ctx, [52, -32, 70, -32, S, S, 62, S], 'rgba(0,0,0,0.25)');
    for (let k = 0; k < 22; k++) ellipse(ctx, 10 + hash(k * 5) * 76, -20 + hash(k * 11) * 110, 4 + hash(k) * 4, 3 + hash(k * 3) * 2, k % 2 ? 'rgba(255,240,220,0.09)' : 'rgba(0,0,0,0.14)');
    // Cracks with fire behind them.
    ctx.strokeStyle = '#ff8a2a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const p of [[40, -10, 44, 4, 39, 14], [58, 0, 55, 12, 61, 24], [22, 60, 28, 52, 26, 44], [76, 74, 70, 64, 74, 54]]) {
      ctx.moveTo(p[0], p[1]);
      ctx.lineTo(p[2], p[3]);
      ctx.lineTo(p[4], p[5]);
    }
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.restore();
    ellipse(ctx, 47, -30, 16, 5, '#3f3a34');
    ellipse(ctx, 47, -30, 12, 3.4, '#ff8a2a');
    ellipse(ctx, 47, -30, 7, 2, '#ffe07a');
    for (const [x, d] of [[30, -1], [64, 1]]) tusk(ctx, x, -14, 26, d * 8, 7);
    // Iron hoops hung with clan cloth.
    ctx.strokeStyle = '#3a3d44';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(29, 12);
    ctx.quadraticCurveTo(47, 18, 66, 12);
    ctx.stroke();
    ctx.lineWidth = 1;
    clanBanner(ctx, 40, 14, 14, 20, tc);
    // Mouth with teeth.
    ellipse(ctx, 47, 62, 21, 18, '#2a120a');
    rect(ctx, 26, 62, 42, 28, '#2a120a');
    ellipse(ctx, 47, 68, 17, 14, '#e8551a');
    rect(ctx, 30, 68, 34, 22, '#e8551a');
    ellipse(ctx, 47, 78, 12, 10, '#ffc23a');
    rect(ctx, 35, 78, 24, 12, '#ffc23a');
    ellipse(ctx, 47, 86, 7, 5, '#fff4c0');
    for (let k = 0; k < 5; k++) {
      const x = 31 + k * 8;
      const y = 47 + Math.abs(k - 2) * 2.6;
      poly(ctx, [x - 4, y, x + 4, y, x, y + 11], IVORY, 'rgba(70,50,20,0.5)');
    }
    for (const x of [30, 64]) poly(ctx, [x - 4, 90, x + 4, 90, x, 78], IVORY, 'rgba(70,50,20,0.5)');
    // Bellows, ingots and shot.
    poly(ctx, [2, 84, 20, 74, 24, 80, 24, 88, 4, 90], '#a87a49', '#4a3018');
    for (let k = 0; k < 3; k++) line(ctx, 7 + k * 5, 81 - k * 2.6, 8 + k * 5, 90 - k * 0.6, 1.4, '#6b4623');
    rect(ctx, 0, 84, 5, 3, '#4f3820');
    for (const [x, y] of [[74, 90], [82, 90], [90, 90], [78, 83], [86, 83], [82, 76]]) {
      ellipse(ctx, x, y, 4.4, 4.4, '#26282c');
      ellipse(ctx, x - 1.4, y - 1.6, 1.3, 1.3, '#98a1ad');
    }
  },

  roost(ctx, S, tc) {
    shadowBox(ctx, S);
    // A crag of dark rock.
    poly(ctx, [2, S - 6, 8, 48, 18, 40, 22, 6, 34, -4, 40, -28, 54, -36, 64, -22, 74, -14, 78, 14, 88, 32, S - 2, S - 6], '#6b655c');
    poly(ctx, [54, -36, 64, -22, 74, -14, 78, 14, 88, 32, S - 2, S - 6, 66, S - 6, 62, 30, 56, 4], '#4d483f');
    poly(ctx, [40, -28, 54, -36, 56, 4, 46, 10, 34, -4], '#8a847a');
    poly(ctx, [18, 40, 22, 6, 34, -4, 46, 10, 40, 30, 26, 44], '#7a746a');
    poly(ctx, [8, 48, 18, 40, 26, 44, 20, 66, 6, 74], '#7a746a');
    poly(ctx, [66, 30, 88, 32, 90, 50, 76, 44], '#5d574e');
    // Ledge half way up, with a look-out on it.
    poly(ctx, [58, 6, 76, -8, 94, -2, 88, 8, 70, 14], '#8a847a', '#3d382f');
    drakeHead(ctx, 78, -22, 1);
    nest(ctx, 74, 0, 15, 5);
    // The cave.
    ctx.beginPath();
    ctx.moveTo(24, S - 8);
    ctx.quadraticCurveTo(20, 46, 44, 38);
    ctx.quadraticCurveTo(70, 42, 70, S - 8);
    ctx.closePath();
    ctx.fillStyle = '#17100b';
    ctx.fill();
    ctx.strokeStyle = '#3d382f';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.lineWidth = 1;
    // Eyes in the dark.
    for (const x of [38, 48]) {
      ellipse(ctx, x, 58, 2.6, 1.8, '#ffd23a');
      rect(ctx, x - 0.5, 56.4, 1.1, 3.4, '#241a10');
    }
    tusk(ctx, 21, S - 8, 52, 10, 9);
    tusk(ctx, 73, S - 8, 52, -10, 9);
    beastSkull(ctx, 46, 36, 1.5);
    clanBanner(ctx, 4, 34, 13, 26, tc);
    clanBanner(ctx, 80, 40, 13, 26, tc);
    clanBanner(ctx, 40, -20, 14, 26, tc);
    // Eggs in a nest, and what the last ones ate.
    nest(ctx, 44, S - 14, 22, 8);
    egg(ctx, 35, S - 19, 5, '#c9d68e', '#6d8a3e');
    egg(ctx, 53, S - 19, 5, '#d8a08a', '#9a4a34');
    egg(ctx, 44, S - 17, 5.8, '#a9cdb8', '#4a7a5e');
    ctx.lineCap = 'round';
    for (const [x, y, a] of [[78, S - 8, 0.3], [86, S - 14, -0.5], [10, S - 9, 0.2]]) {
      const dx = Math.cos(a) * 6;
      const dy = Math.sin(a) * 6;
      line(ctx, x - dx, y - dy, x + dx, y + dy, 2.4, IVORY);
      for (const d of [-1, 1]) {
        ellipse(ctx, x + dx * d, y + dy * d - 1.2, 1.7, 1.7, IVORY);
        ellipse(ctx, x + dx * d, y + dy * d + 1.2, 1.7, 1.7, IVORY);
      }
    }
    ctx.lineCap = 'butt';
  },

  oilplatform(ctx, S, tc) {
    drawPier(ctx, S, 'orc');
    // Tripod derrick of whole trunks.
    ellipse(ctx, 58, 64, 22, 9, 'rgba(0,0,0,0.3)');
    stake(ctx, 58, 36, 60, -46, 7, '#4f3820');
    stake(ctx, 34, 70, 63, -48, 8, '#7d5a38');
    stake(ctx, 84, 70, 55, -48, 8, '#6a4a2c');
    line(ctx, 47, 24, 72, 24, 3.5, '#4f3820');
    line(ctx, 41, 48, 78, 48, 3.5, '#4f3820');
    line(ctx, 54, -26, 64, -26, 6, '#d3bd8a');
    line(ctx, 59, -24, 59, 30, 1.6, '#d3bd8a');
    // An iron-shod trunk for a drill.
    rect(ctx, 54, 28, 10, 24, '#8a6540');
    rect(ctx, 54, 30, 10, 3, '#3a3d44');
    rect(ctx, 54, 42, 10, 3, '#3a3d44');
    poly(ctx, [54, 52, 64, 52, 59, 64], '#4a4f59');
    ellipse(ctx, 59, 65, 13, 5, '#0d0a10');
    ellipse(ctx, 56, 64, 5, 1.4, '#4a3d62');
    beastSkull(ctx, 59, -12, 1.2);
    clanBanner(ctx, 50, 2, 18, 22, tc);
    // Hide shelter.
    logWall(ctx, 5, 34, 26, 22, '#75522f', 6.5);
    poly(ctx, [12, 56, 14, 42, 18, 39, 22, 42, 24, 56], '#1d120a');
    hideRoof(ctx, 4, 8, 28, 29, 8, tc, 20);
    tusk(ctx, 8, 24, 16, -5, 4.5);
    tusk(ctx, 28, 24, 16, 5, 4.5);
    // Tar pots, one alight.
    for (const [x, y] of [[14, 76], [82, 78]]) {
      ellipse(ctx, x, y, 8.5, 7, '#26282d');
      ellipse(ctx, x - 3, y - 1, 2.6, 3.6, '#4a4f59');
      ellipse(ctx, x, y - 5.6, 7.6, 2.8, '#3a3d44');
      ellipse(ctx, x, y - 5.6, 6, 2, '#0d0a10');
    }
    barrelAt(ctx, 30, 78, '#6b4528');
    barrelAt(ctx, 39, 80, '#6b4528');
    brazier(ctx, 90, 56);
  },
};

// The outline of an oil slick: `k` shrinks it towards the middle.
function slick(ctx, S, k, seed) {
  const pts = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const r = (0.8 + 0.3 * hash(i * 7 + seed)) * k;
    pts.push([S / 2 + Math.cos(a) * r * S * 0.47, S / 2 + Math.sin(a) * r * S * 0.42]);
  }
  ctx.beginPath();
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length];
    const mx = (p[0] + q[0]) / 2;
    const my = (p[1] + q[1]) / 2;
    if (i === 0) ctx.moveTo((pts[13][0] + p[0]) / 2, (pts[13][1] + p[1]) / 2);
    ctx.quadraticCurveTo(p[0], p[1], mx, my);
  });
  ctx.closePath();
}

export function oilPatch(ctx, S) {
  ctx.fillStyle = 'rgba(16,14,28,0.35)';
  slick(ctx, S, 1.06, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(18,14,26,0.86)';
  slick(ctx, S, 0.96, 3);
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Thin film at the rim breaks the light into colours.
  const rings = [['rgba(74,190,196,0.75)', 0.9, 2.6], ['rgba(170,110,210,0.75)', 0.83, 3], ['rgba(224,150,110,0.55)', 0.765, 2.2], ['rgba(90,120,220,0.5)', 0.7, 2.6]];
  for (const [color, k, w] of rings) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    slick(ctx, S, k, 3);
    ctx.stroke();
  }
  ctx.lineCap = 'round';
  for (let k = 0; k < 7; k++) {
    const x = S * (0.24 + hash(k * 5 + 1) * 0.5);
    const y = S * (0.3 + hash(k * 9 + 4) * 0.42);
    const w = 7 + hash(k * 3) * 12;
    ctx.strokeStyle = ['rgba(150,120,220,0.5)', 'rgba(90,190,200,0.45)', 'rgba(230,170,130,0.4)'][k % 3];
    ctx.lineWidth = 1.6 + hash(k) * 1.6;
    ctx.beginPath();
    ctx.moveTo(x - w, y + 2);
    ctx.quadraticCurveTo(x - w * 0.2, y - 6, x + w * 0.3, y);
    ctx.quadraticCurveTo(x + w * 0.7, y + 4, x + w, y - 1);
    ctx.stroke();
  }
  ellipse(ctx, S * 0.36, S * 0.34, 9, 2.6, 'rgba(255,255,255,0.22)');
  ellipse(ctx, S * 0.6, S * 0.62, 5, 1.6, 'rgba(255,255,255,0.16)');
  ctx.restore();
  // A few loose drops.
  for (const [x, y, r] of [[8, 20, 3], [86, 78, 4], [84, 14, 2.5], [14, 84, 2.6]]) ellipse(ctx, x, y, r * 1.3, r, 'rgba(18,14,26,0.8)');
}

/** Slow bubbles that swell and burst on an oil patch at (x, y). */
export function drawBubbles(ctx, x, y, S, time, seed) {
  for (let k = 0; k < 5; k++) {
    const t = time * 0.32 + k / 5 + hash(seed + k) * 0.4;
    const turn = Math.floor(t);
    const f = t - turn;
    const bx = x + S * (0.22 + 0.56 * hash(seed + k * 11 + turn * 5));
    const by = y + S * (0.28 + 0.44 * hash(seed + k * 17 + turn * 3));
    if (f < 0.8) {
      const r = 1.4 + f * 4.4;
      ellipse(ctx, bx, by - r * 0.4, r, r * 0.9, '#2a2338');
      ctx.strokeStyle = 'rgba(150,130,210,0.7)';
      ctx.beginPath();
      ctx.arc(bx, by - r * 0.4, r, 0, Math.PI * 2);
      ctx.stroke();
      ellipse(ctx, bx - r * 0.35, by - r * 0.8, r * 0.28, r * 0.22, 'rgba(255,255,255,0.8)');
    } else {
      ctx.strokeStyle = `rgba(170,150,220,${(1 - f) * 4})`;
      ctx.beginPath();
      ctx.ellipse(bx, by, 5 + (f - 0.8) * 26, 3 + (f - 0.8) * 15, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}
