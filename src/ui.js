// DOM side panel: resources, selection info, command card, tooltips and
// on-screen messages.

import { healthColor } from './colors.js';
import { LORE_MANA, TEAM_COLORS } from './config.js';
import { RESEARCH_GLYPHS } from './controller.js';
import { drawUnitIcon, drawBuildingIcon, makeCanvas } from './sprites.js';
import { formatTime } from './util.js';

const GOODS = { gold: 'gold', wood: 'lumber', oil: 'oil' };

// What the panel says about a unit under a spell.
const BUFFS = {
  guard: 'Standing fast: half damage',
  warcry: 'Fired up: faster attacks',
  duck: 'A rubber duck: harmless and slow',
  mire: 'Bogged down: half as fast',
  sleep: 'Fast asleep, until hurt',
  hush: 'Unseen, until striking or spotted',
  bloom: 'Blooming: recovers health',
};

const iconCache = new Map();

function iconURL(icon, owner, size, faction = 'human') {
  const key = `${icon.kind}:${icon.type}:${icon.tier || 1}:${owner}:${size}:${faction}`;
  if (iconCache.has(key)) return iconCache.get(key);
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  if (icon.kind === 'unit') drawUnitIcon(ctx, icon.type, owner, size, faction);
  else if (icon.kind === 'building') drawBuildingIcon(ctx, icon.type, owner, size, faction, icon.tier);
  else drawGlyph(ctx, icon.type, size, owner);
  const url = c.toDataURL();
  iconCache.set(key, url);
  return url;
}

function drawGlyph(ctx, type, S, owner) {
  ctx.save();
  ctx.scale(S / 48, S / 48);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const steel = '#d9dde2';
  const wood = '#8a5f37';
  const gold = '#e8c33a';
  const team = TEAM_COLORS[owner].main;
  const line = (pts, color, w) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.stroke();
  };
  const shield = (x, y, s, color) => {
    ctx.fillStyle = '#bfc4ca';
    ctx.beginPath();
    ctx.moveTo(x - 11 * s, y - 12 * s);
    ctx.lineTo(x + 11 * s, y - 12 * s);
    ctx.lineTo(x + 11 * s, y);
    ctx.quadraticCurveTo(x + 10 * s, y + 10 * s, x, y + 15 * s);
    ctx.quadraticCurveTo(x - 10 * s, y + 10 * s, x - 11 * s, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x - 8 * s, y - 9 * s);
    ctx.lineTo(x + 8 * s, y - 9 * s);
    ctx.lineTo(x + 8 * s, y);
    ctx.quadraticCurveTo(x + 7 * s, y + 8 * s, x, y + 11 * s);
    ctx.quadraticCurveTo(x - 7 * s, y + 8 * s, x - 8 * s, y);
    ctx.closePath();
    ctx.fill();
  };
  const sword = (x0, y0, x1, y1) => {
    line([x0, y0, x1, y1], steel, 4);
    const a = Math.atan2(y1 - y0, x1 - x0);
    const gx = x0 + Math.cos(a) * 8;
    const gy = y0 + Math.sin(a) * 8;
    line([gx - Math.sin(a) * 7, gy + Math.cos(a) * 7, gx + Math.sin(a) * 7, gy - Math.cos(a) * 7], '#a07a2a', 4);
    line([x0, y0, x0 + Math.cos(a) * 6, y0 + Math.sin(a) * 6], '#5a3d22', 4);
  };
  const plus = () => {
    ctx.fillStyle = '#5aff6a';
    ctx.fillRect(34, 6, 4, 12);
    ctx.fillRect(30, 10, 12, 4);
  };
  const dot = (x, y, rx, color, ry = rx) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  const path = (d, color) => {
    ctx.fillStyle = color;
    ctx.fill(new Path2D(d));
  };
  const glint = (x, y, r, color) => path(`M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`, color);
  const boot = () => {
    ctx.fillStyle = '#7a5230';
    ctx.beginPath();
    ctx.moveTo(16, 8);
    ctx.lineTo(28, 8);
    ctx.lineTo(28, 30);
    ctx.lineTo(40, 34);
    ctx.quadraticCurveTo(42, 40, 38, 40);
    ctx.lineTo(14, 40);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5a3d22';
    ctx.fillRect(14, 36, 26, 4);
    ctx.fillStyle = team;
    ctx.fillRect(16, 8, 12, 5);
  };
  switch (type) {
    case 'move':
      boot();
      break;
    case 'stop':
      shield(24, 22, 1.2, team);
      break;
    case 'attack':
      sword(10, 40, 38, 10);
      break;
    case 'hold':
      shield(20, 24, 1, team);
      sword(16, 42, 40, 14);
      break;
    case 'harvest':
      line([12, 40, 34, 14], wood, 4);
      ctx.strokeStyle = steel;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(30, 22, 14, -2.4, -0.6);
      ctx.stroke();
      ctx.fillStyle = gold;
      ctx.beginPath();
      ctx.arc(38, 38, 5, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'return':
      ctx.fillStyle = '#c9a227';
      ctx.beginPath();
      ctx.arc(20, 30, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8c6f14';
      ctx.fillRect(15, 16, 10, 5);
      line([30, 14, 42, 14, 42, 30], '#5aff6a', 4);
      line([37, 25, 42, 30, 47, 25], '#5aff6a', 4);
      break;
    case 'build':
      line([12, 40, 30, 20], wood, 5);
      ctx.fillStyle = '#9aa0a6';
      ctx.save();
      ctx.translate(32, 16);
      ctx.rotate(-0.8);
      ctx.fillRect(-11, -5, 22, 10);
      ctx.restore();
      break;
    case 'sell-wood':
    case 'sell-oil':
      if (type === 'sell-wood') {
        line([6, 14, 26, 14], wood, 7);
        line([10, 22, 30, 22], '#a9743c', 7);
      } else {
        ctx.fillStyle = '#2b2f38';
        ctx.fillRect(9, 7, 18, 20);
        line([9, 12, 27, 12], steel, 2);
        line([9, 22, 27, 22], steel, 2);
      }
      for (const [x, y] of [[24, 39], [35, 39], [30, 33]]) {
        ctx.fillStyle = '#8a5e14';
        ctx.beginPath();
        ctx.ellipse(x, y + 2, 7, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = gold;
        ctx.beginPath();
        ctx.ellipse(x, y, 7, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'buy-wood':
      for (const [x, y] of [[8, 11], [18, 11]]) {
        ctx.fillStyle = '#8a5e14';
        ctx.beginPath();
        ctx.ellipse(x, y + 2, 7, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = gold;
        ctx.beginPath();
        ctx.ellipse(x, y, 7, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      line([16, 24, 40, 24], wood, 7);
      line([12, 32, 36, 32], '#a9743c', 7);
      line([18, 40, 42, 40], wood, 7);
      break;
    case 'repair':
      // A wrench over a cracked plank.
      line([8, 38, 40, 38], wood, 7);
      line([22, 34, 25, 38, 22, 42], '#3a2616', 2);
      line([14, 30, 32, 12], steel, 6);
      ctx.strokeStyle = steel;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(35, 9, 6, 0.1, 4.6);
      ctx.stroke();
      break;
    case 'blast':
      // A keg with a lit fuse.
      ctx.fillStyle = '#8f5f35';
      ctx.beginPath();
      ctx.moveTo(12, 42);
      ctx.quadraticCurveTo(6, 30, 12, 18);
      ctx.lineTo(32, 18);
      ctx.quadraticCurveTo(38, 30, 32, 42);
      ctx.fill();
      line([10, 23, 34, 23], '#3a3d44', 3);
      line([10, 37, 34, 37], '#3a3d44', 3);
      line([9, 30, 35, 30], '#c23a2a', 6);
      line([22, 18, 26, 10, 34, 9], '#e8dcc0', 2.5);
      for (let i = 0; i < 8; i++) line([37, 8, 37 + Math.cos(i * 0.785) * 8, 8 + Math.sin(i * 0.785) * 8], i % 2 ? '#ff9a2e' : gold, 2);
      ctx.fillStyle = '#fffbe0';
      ctx.beginPath();
      ctx.arc(37, 8, 3.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'explore':
      // A spyglass, and a star far away.
      line([8, 40, 20, 30], '#7a5228', 11);
      line([17, 32.5, 29, 22.5], gold, 9);
      line([26, 25, 36, 16.7], '#a9772a', 7);
      line([6, 41.7, 9, 39.2], '#3a2a1c', 12);
      line([34.5, 18, 37, 16], '#dff1ff', 7);
      line([41, 3, 41, 13], '#fffbe0', 2);
      line([36, 8, 46, 8], '#fffbe0', 2);
      break;
    case 'patrol':
      // A boot, and arrows there and back.
      ctx.save();
      ctx.translate(9, 1);
      ctx.scale(0.62, 0.62);
      boot();
      ctx.restore();
      line([8, 34, 40, 34], steel, 3);
      line([34, 30, 40, 34, 34, 38], steel, 3);
      line([40, 43, 8, 43], gold, 3);
      line([14, 39, 8, 43, 14, 47], gold, 3);
      break;
    case 'build2':
      // An anchor.
      line([24, 14, 24, 40], steel, 4);
      line([16, 20, 32, 20], steel, 4);
      ctx.strokeStyle = steel;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(24, 27, 13, 0.25, Math.PI - 0.25);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(24, 10, 4, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'unload':
      ctx.fillStyle = '#2f6f9f';
      ctx.fillRect(4, 36, 22, 6);
      ctx.fillStyle = '#cdb06a';
      ctx.beginPath();
      ctx.moveTo(24, 42);
      ctx.lineTo(32, 30);
      ctx.lineTo(45, 30);
      ctx.lineTo(45, 42);
      ctx.fill();
      line([8, 26, 14, 14, 28, 12, 35, 20], '#5aff6a', 4);
      line([27, 21, 36, 22, 37, 13], '#5aff6a', 4);
      break;
    case 'guard':
      shield(24, 22, 1.25, team);
      line([24, 14, 24, 30], '#fff2b0', 4);
      line([17, 21, 31, 21], '#fff2b0', 4);
      break;
    case 'warcry':
      // A war horn, blown.
      ctx.fillStyle = '#e2d3ae';
      ctx.beginPath();
      ctx.moveTo(8, 32);
      ctx.quadraticCurveTo(22, 34, 30, 14);
      ctx.lineTo(39, 24);
      ctx.quadraticCurveTo(26, 42, 10, 37);
      ctx.fill();
      line([20, 28, 26, 35], team, 4);
      for (const [r, w] of [[8, 3], [14, 3]]) {
        ctx.strokeStyle = '#ffb14a';
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.arc(34, 18, r, -1.3, 0.2);
        ctx.stroke();
      }
      break;
    case 'powder':
      ctx.fillStyle = wood;
      ctx.fillRect(13, 18, 22, 22);
      ctx.fillStyle = steel;
      ctx.fillRect(12, 21, 24, 3);
      ctx.fillRect(12, 33, 24, 3);
      line([24, 18, 27, 11, 33, 10], '#e8e2d0', 2.5);
      ctx.fillStyle = '#ffcf4a';
      ctx.beginPath();
      ctx.arc(35, 9, 5, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'storm':
      ctx.fillStyle = '#8fa0b4';
      for (const [x, y, r] of [[15, 17, 8], [25, 13, 10], [34, 18, 7]]) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillRect(12, 16, 25, 9);
      ctx.fillStyle = '#ffe14a';
      ctx.beginPath();
      ctx.moveTo(26, 22);
      ctx.lineTo(16, 35);
      ctx.lineTo(23, 35);
      ctx.lineTo(19, 46);
      ctx.lineTo(33, 31);
      ctx.lineTo(26, 31);
      ctx.lineTo(31, 22);
      ctx.fill();
      break;
    case 'mend':
      // A heart, stitched up, with the light still on it.
      dot(23, 25, 20, 'rgba(255,196,80,0.22)');
      path('M23 42C7 30 5 22 7 16C10 8 20 8 23 16C26 8 36 8 39 16C41 22 39 30 23 42Z', '#d8433c');
      path('M23 42C39 30 41 22 39 16C37 10 31 9 27 11C34 16 33 30 23 42Z', '#a32a28');
      dot(14, 17, 3.4, '#ff9a8a', 2.6);
      line([15, 33, 29, 19], '#fff0c8', 2.6);
      for (const k of [0, 1, 2]) line([15.5 + k * 4.6, 25.8 - k * 4.6 + 1, 20.5 + k * 4.6, 30.8 - k * 4.6 + 1], '#fff0c8', 2.4);
      glint(39, 10, 9, '#ffe48a');
      glint(8, 36, 6, '#ffe48a');
      break;
    case 'duck':
      dot(24, 41, 20, '#3f9bd0', 5);
      dot(24, 40, 14, '#8fd0ee', 2.6);
      path('M4 20Q7 26 8 30Q9 41 23 41Q38 41 38 30Q37 23 26 24Q14 28 4 20Z', '#ffd21f');
      path('M9 35Q12 41 23 41Q34 41 37 35Q24 39 9 35Z', '#eda414');
      path('M28 30Q23 38 13 33Q17 33 12 29Q21 27 28 30Z', '#f3b016');
      dot(28, 15, 10.5, '#ffd21f');
      dot(24.4, 10, 3.6, '#fff3b0', 2.4);
      path('M36 12Q41 12 46 15Q46 18 42 18.5Q37 20 35 18Z', '#f0761a');
      dot(31.6, 12.6, 2.3, '#2a1a10', 2.8);
      dot(32.4, 11.6, 0.9, '#ffffff');
      path('M18 22Q27 28 37 23L36 28Q27 32 17 27Z', team);
      break;
    case 'lightfall':
      dot(24, 38, 21, 'rgba(255,186,60,0.4)', 7);
      dot(24, 38, 13, 'rgba(255,226,130,0.7)', 4);
      for (const [x, y, w] of [[11, 33, 3], [38, 34, 3], [24, 39, 5]]) {
        const beam = ctx.createLinearGradient(0, 2, 0, y);
        beam.addColorStop(0, 'rgba(255,190,70,0.15)');
        beam.addColorStop(1, '#ffc93c');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(x + 5 - w * 0.5, 2);
        ctx.lineTo(x + 5 + w * 0.5, 2);
        ctx.lineTo(x + w, y);
        ctx.lineTo(x - w, y);
        ctx.fill();
        line([x + 4.4, 7, x, y - 1], '#fff6cf', w * 0.5);
        glint(x, y - 1, w * 2.6, '#fff6cf');
      }
      glint(37, 9, 5, '#ffd75a');
      glint(9, 11, 5, '#ffd75a');
      break;
    case 'frenzy':
      // An axe in a whirl of red.
      for (const [from, color, w] of [[0.5, '#c8281a', 6], [3.64, '#ff7a2a', 6]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.ellipse(24, 25, 18, 15, -0.4, from, from + 2.3);
        ctx.stroke();
        const a = from + 2.3;
        const x = 24 + Math.cos(a) * 18 * Math.cos(-0.4) - Math.sin(a) * 15 * Math.sin(-0.4);
        const y = 25 + Math.cos(a) * 18 * Math.sin(-0.4) + Math.sin(a) * 15 * Math.cos(-0.4);
        const s = from < 1 ? 1 : -1;
        path(`M${x - 8 * s} ${y + 7 * s}L${x - 5 * s} ${y - 11 * s}L${x + 8 * s} ${y - 1 * s}Z`, color);
      }
      line([15, 39, 29, 13], wood, 4);
      path('M25 9Q34 4 41 11Q43 18 40 24Q34 18 25 20Z', steel);
      path('M35 6Q43 10 40 24Q38 13 33 7Z', '#ffffff');
      break;
    case 'bones':
      for (const [x0, y0, x1, y1] of [[9, 41, 39, 27], [39, 41, 9, 27]]) {
        line([x0, y0, x1, y1], '#cdbf9a', 5);
        for (const [x, y] of [[x0, y0], [x1, y1]]) for (const d of [-3, 3]) dot(x + (x > 24 ? 1 : -1) * Math.abs(d) * 0.4, y + d, 3.6, '#cdbf9a');
      }
      path('M17 26H31V36Q24 40 17 36Z', '#e2d6b4');
      dot(24, 18, 14, '#f3ecd6', 13);
      path('M10 19Q10 30 20 31Q14 26 13 12Q10 14 10 19Z', '#cdbf9a');
      dot(19, 19, 4.6, '#2a1f18', 5);
      dot(30, 19, 4, '#2a1f18', 4.4);
      dot(20, 19.4, 1.6, '#fff6c8');
      dot(30.6, 19.4, 1.4, '#fff6c8');
      path('M25 23L27 27H23Z', '#2a1f18');
      for (const x of [20, 24, 28]) line([x, 30, x, 35], '#6e5c3f', 1.6);
      path('M10.4 14Q14 3 25 3Q36 4 37.6 13Q24 7 10.4 14Z', team);
      break;
    case 'mire':
      // A boot that won't come out again.
      dot(24, 38, 21, '#5f7a30', 8);
      dot(24, 38, 17, '#3a4d1e', 6);
      ctx.save();
      ctx.translate(2, -2);
      ctx.rotate(0.12);
      ctx.beginPath();
      ctx.rect(0, 0, 48, 33);
      ctx.clip();
      boot();
      ctx.restore();
      dot(21, 37, 14, '#5f7a30', 5);
      dot(18, 36, 6, '#8aa84a', 1.6);
      for (const [x, y, d] of [[9, 31, 4], [38, 29, 5], [40, 18, 2.6], [32, 40, 3]]) {
        dot(x, y, d, '#a9cc5c');
        dot(x, y, d * 0.7, '#7f9f3e');
        dot(x - d * 0.35, y - d * 0.35, d * 0.28, '#f0ffd0');
      }
      break;
    case 'bark':
      // A shield that grew by itself, and hasn't stopped.
      path('M24 46Q6 38 6 19L7 9L14 12L24 8L34 12L41 9L42 19Q42 38 24 46Z', '#4a3420');
      path('M24 42.6Q9.4 36 9.4 19L10 13.4L14.6 15.4L24 11.6L33.4 15.4L38 13.4L38.6 19Q38.6 36 24 42.6Z', '#9a7347');
      path('M27 12.8L33.4 15.4L38 13.4L38.6 19Q38.6 36 24 42.6Q31 30 27 12.8Z', '#76542f');
      for (const pts of [[14, 19, 13.4, 26, 16, 33], [19.6, 17, 18.8, 23], [19.4, 35, 21.6, 39], [29.4, 18, 30, 26, 28.4, 33], [34.6, 19, 34, 26]]) line(pts, '#4a3420', 1.7);
      for (const [r, color] of [[5, '#4a3420'], [3.4, '#c79a63'], [1.5, '#4a3420']]) dot(23, 28.5, r, color, r * 1.25);
      line([24, 13, 25, 6], '#4a6d33', 2.4);
      path('M25 7Q28 -2 42 1Q38 11 25 7Z', '#9cd05a');
      path('M25 7Q18 -2 8 2Q12 11 25 7Z', '#6f9a45');
      line([26, 6.4, 36, 3.4], '#4a6d33', 1.2);
      break;
    case 'lullaby':
      // Two notes, and what comes of them.
      dot(22, 28, 20, 'rgba(150,130,240,0.28)');
      for (const [d, color] of [[1.4, '#463a94'], [0, '#e6dfff']]) {
        line([15 + d, 36 + d, 15 + d, 16 + d, 30 + d, 12 + d, 30 + d, 32 + d], color, 2.8);
        path(`M${13.8 + d} ${13.6 + d}L${31.2 + d} ${9 + d}V${16.4 + d}L${13.8 + d} ${21 + d}Z`, color);
        dot(10.8 + d, 37 + d, 5.6, color, 4.4);
        dot(25.8 + d, 33 + d, 5.6, color, 4.4);
      }
      for (const [x, y, r] of [[37, 25, 3], [42, 14.6, 4]]) {
        line([x - r, y - r, x + r, y - r, x - r, y + r, x + r, y + r], '#463a94', r * 0.6 + 2.4);
        line([x - r, y - r, x + r, y - r, x - r, y + r, x + r, y + r], '#ffe7a0', r * 0.6);
      }
      glint(7, 14, 5, '#ffe7a0');
      glint(38, 41, 4, '#ffe7a0');
      break;
    case 'hush': {
      // A finger on her lips, and half of her gone already.
      const head = () => {
        path('M13 20L1 9Q3 24 13 29ZM35 20L47 9Q45 24 35 29Z', '#dba67c');
        path('M11 20Q11 5 24 5Q37 5 37 20Q37 31 30 37Q24 41 18 37Q11 31 11 20Z', '#f3cfae');
        path('M10 24Q6 3 24 3Q42 3 38 24Q36 14 24 13Q12 14 10 24Z', '#6fa35a');
        for (const x of [18, 30]) dot(x, 22, 2.2, '#2a1f14', 3);
      };
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, 24, 48);
      ctx.clip();
      head();
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = 0.36;
      ctx.beginPath();
      ctx.rect(24, 0, 24, 48);
      ctx.clip();
      head();
      ctx.restore();
      ctx.setLineDash([2.6, 4]);
      line([25, 3.4, 33, 5.4, 37.6, 12, 38, 17, 46.6, 9.4, 45, 20, 37, 28, 34, 34, 28, 38.6], '#eafbe2', 1.9);
      ctx.setLineDash([]);
      line([24, 43, 24, 30], '#7a4c2c', 8);
      line([24, 43, 24, 30], '#ffe3c8', 5.4);
      line([22.6, 30, 25.4, 30], '#ffffff', 1.6);
      for (const [x, y, d] of [[8, 41, 1], [40, 40, -1], [42, 30, 1]]) path(`M${x - 7} ${y + 4 * d}Q${x - 2} ${y - 6} ${x + 7} ${y - 4 * d}Q${x + 2} ${y + 6} ${x - 7} ${y + 4 * d}Z`, d > 0 ? '#9cc45a' : '#6f9a45');
      break;
    }
    case 'bloom': {
      dot(24, 40, 21, 'rgba(130,200,90,0.5)', 6);
      path('M24 44Q10 44 5 33Q18 30 24 44Z', '#6fae45');
      path('M24 44Q38 44 43 33Q30 30 24 44Z', '#4f8a34');
      line([24, 44, 24, 26], '#3f7030', 3);
      const petals = (x, y, r, light, dark) => {
        for (let k = 0; k < 5; k++) {
          const a = -Math.PI / 2 + (k / 5) * Math.PI * 2;
          dot(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.54, k > 0 && k < 3 ? dark : light);
        }
        dot(x, y, r * 0.36, '#ffd75a');
        dot(x - r * 0.1, y - r * 0.12, r * 0.16, '#fff6cf');
      };
      petals(24, 18, 16, '#ffb3c4', '#ea839b');
      petals(8, 38, 6, '#fff3dc', '#e8d5ae');
      petals(41, 39, 6, '#cfb6f4', '#a888dc');
      glint(42, 9, 6, '#d6ff9a');
      glint(6, 14, 5, '#d6ff9a');
      break;
    }
    case 'volley':
      dot(24, 40, 21, 'rgba(255,214,120,0.32)', 6);
      ctx.strokeStyle = '#ffd97a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(24, 40, 20, 5.6, 0, 0, Math.PI * 2);
      ctx.stroke();
      // It only ever rains needles on other people.
      for (const [x, y] of [[36, 31], [16, 30], [43, 41], [26, 40], [9, 41]]) {
        line([x - 8.4, y - 23, x, y], '#a97a45', 2.4);
        path(`M${x + 1.6} ${y + 4}L${x - 4.4} ${y - 4.4}L${x + 1.6} ${y - 6.6}Z`, '#eef3f6');
        for (const k of [0, 1]) line([x - 11 + k * 1.4, y - 21.4 + k * 4, x - 8.4 + k * 1.4, y - 23 + k * 4, x - 5.2 + k * 1.4, y - 23.6 + k * 4], k ? '#f4efe2' : team, 2.8);
      }
      break;
    case 'cancel':
      line([14, 14, 34, 34], '#ff5040', 6);
      line([34, 14, 14, 34], '#ff5040', 6);
      break;
    case 'back':
      line([34, 24, 14, 24], '#e8e2d0', 5);
      line([22, 15, 13, 24, 22, 33], '#e8e2d0', 5);
      break;
    case 'more':
      line([14, 24, 34, 24], '#e8e2d0', 5);
      line([26, 15, 35, 24, 26, 33], '#e8e2d0', 5);
      break;
    case 'rally':
      line([16, 42, 16, 8], wood, 4);
      ctx.fillStyle = team;
      ctx.beginPath();
      ctx.moveTo(18, 9);
      ctx.lineTo(38, 15);
      ctx.lineTo(18, 22);
      ctx.fill();
      break;
    case 'upWeapons':
      sword(10, 40, 34, 16);
      plus();
      break;
    case 'upArmor':
      shield(20, 26, 1, team);
      plus();
      break;
    case 'upLore':
      // A flask of something that glows.
      dot(20, 30, 17, 'rgba(255,190,70,0.28)');
      path('M15 8H25V20Q34 24 34 32Q33 43 20 43Q7 43 6 32Q6 24 15 20Z', '#dfeef2');
      path('M9 29Q14 26 20 29Q26 32 31 28Q33 41 20 41Q7 41 9 29Z', '#ffb52e');
      dot(20, 35, 6.5, '#ffe9a0', 4.5);
      dot(14, 24, 1.6, '#ffd75a');
      dot(22, 22, 2, '#ffd75a');
      line([10, 28, 14, 23.4], '#ffffff', 2);
      ctx.fillStyle = wood;
      ctx.fillRect(14, 4, 12, 6);
      plus();
      break;
    default:
      break;
  }
  ctx.restore();
}

function costHTML(cost) {
  if (!cost) return '';
  const parts = [];
  if (cost.gold) parts.push(`<span class="c-gold">${cost.gold}</span>`);
  if (cost.wood) parts.push(`<span class="c-wood">${cost.wood}</span>`);
  if (cost.oil) parts.push(`<span class="c-oil">${cost.oil}</span>`);
  if (cost.mana) parts.push(`<span class="c-mana">${cost.mana}</span>`);
  if (cost.food) parts.push(`<span class="c-food">${cost.food}</span>`);
  return parts.join(' ');
}

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}

export class UI {
  constructor(game, controller, els) {
    this.game = game;
    this.ctl = controller;
    this.seeAs(game.localPlayer);
    this.els = els;
    this.infoSig = null;
    this.cmdSig = null;
    this.cmdList = [];
    this.cooling = [];
    this.lastTop = '';
    this.messageTimer = 0;
    this.dyn = [];

    this.abort = new AbortController();
    const opt = { signal: this.abort.signal };
    els.commands.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-i]');
      if (!btn) return;
      if (this.reading) {
        this.reading = false;
        return;
      }
      this.ctl.audio.unlock();
      const cmd = this.cmdList[+btn.dataset.i];
      if (cmd) this.ctl.runCommand(cmd);
    }, opt);
    const explain = (e) => {
      const btn = e.target.closest('button[data-i]');
      if (btn) this.showTooltip(this.cmdList[+btn.dataset.i]);
      return !!btn;
    };
    els.commands.addEventListener('pointerover', (e) => e.pointerType !== 'touch' && explain(e), opt);
    // A finger can't hover: hold it on a button to read, tap to give the order.
    els.commands.addEventListener('pointerdown', (e) => {
      this.reading = false;
      if (e.pointerType === 'touch') this.readTimer = setTimeout(() => (this.reading = explain(e)), 350);
    }, opt);
    const done = () => {
      clearTimeout(this.readTimer);
      this.hideTooltip();
    };
    els.commands.addEventListener('pointerleave', done, opt);
    els.commands.addEventListener('pointercancel', done, opt);
    els.info.addEventListener('click', (e) => this.onInfoClick(e), opt);
  }

  /** Whose stores and troops these are. It changes only in replays. */
  seeAs(player) {
    this.me = player;
    this.faction = this.game.players[player].faction;
    this.lastTop = '';
    this.infoSig = null;
    this.cmdSig = null;
  }

  // Whether the player may know what goes on inside.
  knows(e) {
    return e.owner === this.me || !!this.ctl.watching;
  }

  dispose() {
    this.abort.abort();
    this.hideTooltip();
  }

  // ---- messages ---------------------------------------------------------------

  message(text) {
    const box = this.els.messages;
    const div = document.createElement('div');
    div.className = 'msg';
    div.textContent = text;
    box.appendChild(div);
    while (box.children.length > 4) box.removeChild(box.firstChild);
    setTimeout(() => div.classList.add('fade'), 3500);
    setTimeout(() => div.remove(), 4200);
  }

  // ---- tooltip ---------------------------------------------------------------------

  showTooltip(cmd) {
    if (!cmd) return;
    const t = this.els.tooltip;
    let html = `<div class="tt-title">${esc(cmd.label)} <kbd>${esc(cmd.hotkey)}</kbd></div>`;
    if (cmd.cost) html += `<div class="tt-cost">${costHTML(cmd.cost)}</div>`;
    if (cmd.desc) html += `<div class="tt-desc">${esc(cmd.desc)}</div>`;
    if (!cmd.enabled && cmd.reason) html += `<div class="tt-req">${esc(cmd.reason)}</div>`;
    t.innerHTML = html;
    t.hidden = false;
  }

  hideTooltip() {
    this.els.tooltip.hidden = true;
  }

  // ---- per-frame update -------------------------------------------------------------

  update() {
    const g = this.game;
    const p = g.players[this.me];
    const top = `${p.gold}|${p.wood}|${p.oil}|${p.food}|${p.foodCap}|${Math.floor(g.time)}`;
    if (top !== this.lastTop) {
      this.lastTop = top;
      this.els.gold.textContent = p.gold;
      this.els.wood.textContent = p.wood;
      // Oil only matters where there is some.
      this.els.oil.textContent = p.oil;
      this.els.oil.parentElement.hidden = !p.oil && !g.buildings.some((b) => b.oil > 0);
      this.els.food.textContent = `${p.food}/${p.foodCap}`;
      this.els.food.parentElement.hidden = !p.foodCap && !g.buildings.some((b) => b.owner === this.me);
      this.els.food.classList.toggle('warn', p.food >= p.foodCap && p.food > 0);
      this.els.clock.textContent = formatTime(g.time);
    }
    // Nobody likes to find out later that half the workers were resting.
    const idle = this.ctl.watching ? 0 : this.ctl.idleWorkers().length;
    if (idle !== this.idle) {
      this.idle = idle;
      this.els.idle.hidden = !idle;
      this.els.idle.textContent = `${idle} idle`;
    }
    // Nor to hear too late that their hero is in trouble.
    const hurt = this.ctl.watching ? [] : this.ctl.heroes().map((u) => Math.ceil((100 * u.hp) / u.maxHp));
    const worst = hurt.length ? Math.min(...hurt) : 0;
    if (worst !== this.worst) {
      this.worst = worst;
      this.els.hero.hidden = !worst;
      this.els.hero.lastChild.textContent = `${worst}%`;
      this.els.hero.ariaLabel = `Hero: ${worst}% health`;
      this.els.hero.classList.toggle('low', worst <= 40);
    }
    const friends = this.ctl.friends().length > 0;
    if (friends !== this.friends) {
      this.friends = friends;
      this.els.point.hidden = !friends;
    }
    this.els.stepBack.hidden = !this.ctl.mode && this.ctl.menu === 'main' && !this.ctl.selection.length;
    this.updateInfo();
    this.updateCommands();
    for (const d of this.dyn) d();
    for (const c of this.cooling) c();
  }

  updateCommands() {
    const cmds = this.ctl.getCommands();
    const mode = this.ctl.mode ? `${this.ctl.mode.type}:${this.ctl.mode.cmd || this.ctl.mode.btype}` : '';
    const sig = cmds.map((c) => `${c.id}${c.enabled ? 1 : 0}${c.label}${c.hotkey}${c.place}`).join('|') + mode;
    this.cmdList = cmds;
    if (sig === this.cmdSig) return;
    this.cmdSig = sig;
    const slots = new Array(9).fill(null);
    cmds.forEach((c, i) => {
      if (c.place !== undefined) slots[c.place] = i;
    });
    let html = '';
    for (let s = 0; s < 9; s++) {
      const i = slots[s];
      if (i === null) {
        html += '<div class="cmd empty"></div>';
        continue;
      }
      const c = cmds[i];
      const active = this.ctl.mode && ((this.ctl.mode.cmd && (c.mode || c.id) === this.ctl.mode.cmd) || (this.ctl.mode.btype && c.id === `build-${this.ctl.mode.btype}`));
      html += `<button class="cmd${c.enabled ? '' : ' disabled'}${active ? ' active' : ''}" data-i="${i}" aria-label="${esc(c.label)} (${esc(c.hotkey)})">
        <img src="${iconURL(c.icon, this.me, 48, this.faction)}" alt="" draggable="false"><kbd>${esc(c.hotkey)}</kbd>${c.cooling ? '<i class="cooling"></i>' : ''}</button>`;
    }
    this.els.commands.innerHTML = html;
    this.cooling = [...this.els.commands.querySelectorAll('.cooling')].map((el) => () => {
      const { cooling } = this.cmdList[+el.parentElement.dataset.i] || {};
      if (cooling) el.style.height = `${cooling() * 100}%`;
    });
    if (!this.els.tooltip.hidden) this.hideTooltip();
  }

  updateInfo() {
    const g = this.game;
    const sel = this.ctl.selected();
    let sig = sel.map((e) => `${e.id}:${Math.ceil((e.hp / e.maxHp) * 20)}`).join(',');
    if (!sel.length) sig = `none|${this.ctl.buttons?.a}|${this.ctl.touch.seen}`;
    if (sel.length === 1) {
      const e = sel[0];
      if (e.kind === 'unit') sig += `|${e.carry ? e.carry.type : ''}|${e.order ? e.order.type : ''}|${e.cargo.map((id) => `${id}:${Math.ceil(g.get(id)?.hp)}`)}|${e.buff?.kind}`;
      else {
        sig += `|${e.constructing}|${e.queue.map((q) => q.type).join(',')}|${e.gold}|${e.oil}|${Math.ceil(e.hp)}`;
        if (e.def.research) sig += `|${JSON.stringify(g.players[e.owner].upgrades)}`;
      }
    }
    if (sig === this.infoSig) return;
    this.infoSig = sig;
    this.dyn = [];
    const el = this.els.info;
    if (!sel.length) {
      const { watching, touch, buttons } = this.ctl;
      let how = 'Drag to select a group. Right-click to command.';
      if (watching) how = 'While you watch, you can look at everyone but give no orders.';
      else if (buttons) how = `Hold ${buttons.a} and draw a box to select a group. ${buttons.x} to command.`;
      else if (touch.seen) how = 'Hold a finger still, then draw a box around a group. Tap to command.';
      el.innerHTML = `<div class="info-empty">Select a unit or building.<br><span>${how}</span></div>`;
      return;
    }
    if (sel.length > 1) {
      let html = '<div class="multi">';
      sel.slice(0, 18).forEach((e) => {
        const pct = Math.max(0, e.hp / e.maxHp);
        html += `<button class="mini" data-id="${e.id}" title="${esc(e.def.name)}"><img src="${iconURL({ kind: e.kind === 'unit' ? 'unit' : 'building', type: e.type, tier: e.tier }, e.owner, 40, e.faction)}" alt="">
          <span class="bar"><i style="width:${pct * 100}%;background:${healthColor(pct)}"></i></span></button>`;
      });
      html += '</div>';
      if (sel.length > 18) html += `<div class="more">+${sel.length - 18} more</div>`;
      el.innerHTML = html;
      return;
    }
    const e = sel[0];
    const pct = Math.max(0, e.hp / e.maxHp);
    const iconKind = e.kind === 'unit' ? 'unit' : 'building';
    const whose = e.owner === this.me && !this.ctl.watching ? 'Yours' : e.owner < 0 ? 'Neutral' : this.ownerName(e.owner);
    const owner = e.def.hero ? `Hero · ${whose}` : whose;
    let html = `<div class="single">
      <div class="portrait ${g.isAlly(e.owner, this.me) ? 'own' : e.owner < 0 ? 'neutral' : 'foe'}"><img src="${iconURL({ kind: iconKind, type: e.type, tier: e.tier }, e.owner, 56, e.faction)}" alt=""></div>
      <div class="ident"><div class="name">${esc(e.def.name)}</div><div class="owner">${esc(owner)}</div>`;
    if (!e.def.neutral) {
      html += `<div class="hp"><span class="bar"><i style="width:${pct * 100}%;background:${healthColor(pct)}"></i></span><span class="hpt">${Math.max(0, Math.ceil(e.hp))} / ${e.maxHp}</span></div>`;
    }
    html += '</div></div>';

    if (e.kind === 'unit') {
      const stats = g.attackStats(e);
      const fights = e.canAttack()
        ? `<dt>Damage</dt><dd>${Math.ceil((stats.damage + stats.pierce) / 2)}–${stats.damage + stats.pierce}</dd>
        <dt>Range</dt><dd>${e.def.range}</dd>`
        : '';
      html += `<dl class="stats">
        <dt>Armor</dt><dd>${g.armorOf(e)}</dd>
        ${fights}
        <dt>Sight</dt><dd>${e.def.sight}</dd>
        <dt>Speed</dt><dd>${e.def.speed}</dd>
      </dl>`;
      if (e.carry) html += `<div class="carry">Carrying ${e.carry.amount} ${GOODS[e.carry.type]}</div>`;
      if (e.def.mana) html += '<div class="mana"><span class="bar"><i data-dyn="mana"></i></span><span></span></div>';
      if (e.buff) html += `<div class="carry">${BUFFS[e.buff.kind]}</div>`;
      if (e.isTransport && this.knows(e)) {
        html += `<div class="progress-label">On board: ${e.cargo.length} of ${e.def.cargo}</div><div class="cargo">`;
        for (const id of e.cargo) {
          const u = g.get(id);
          if (!u) continue;
          const left = Math.max(0, u.hp / u.maxHp);
          html += `<button class="mini" data-off="${id}" title="Put ${esc(u.def.name)} ashore" aria-label="Put ${esc(u.def.name)} ashore"><img src="${iconURL({ kind: 'unit', type: u.type }, u.owner, 40, u.faction)}" alt="">
            <span class="bar"><i style="width:${left * 100}%;background:${healthColor(left)}"></i></span></button>`;
        }
        html += '</div>';
      }
      el.innerHTML = html;
      const pool = el.querySelector('[data-dyn="mana"]');
      if (pool) {
        this.dyn.push(() => {
          const most = e.def.mana * (g.players[e.owner].upgrades.lore >= 2 ? LORE_MANA : 1);
          pool.style.width = `${(e.mana / most) * 100}%`;
          pool.parentElement.nextElementSibling.textContent = `${Math.floor(e.mana)} / ${most} mana`;
        });
        this.dyn.at(-1)();
      }
      return;
    }

    if (e.def.neutral) {
      const { desc } = g.defs(this.me).buildings[e.type];
      const left = e.type === 'goldmine' ? `Gold remaining: <b class="c-gold">${e.gold}</b>` : e.oil > 0 ? `Oil remaining: <b class="c-oil">${e.oil}</b>` : '';
      html += `<div class="note">${esc(desc)}</div><div class="note">${left}</div>`;
      el.innerHTML = html;
      return;
    }
    if (e.constructing) {
      html += `<div class="progress-label">Under construction</div><div class="progress"><i data-dyn="build"></i></div>`;
      el.innerHTML = html;
      const bar = el.querySelector('[data-dyn="build"]');
      this.dyn.push(() => {
        bar.style.width = `${e.progress * 100}%`;
      });
      this.dyn[0]();
      return;
    }
    if (e.def.food) html += `<div class="note">Provides ${e.def.food} food.</div>`;
    if (e.def.depot && this.knows(e)) html += `<div class="note">Accepts ${e.def.depot.map((d) => GOODS[d]).join(' and ')}.</div>`;
    if (e.oil > 0) html += `<div class="note">Oil remaining: <b class="c-oil">${e.oil}</b></div>`;
    if (e.def.attack) html += `<div class="note">Damage ${e.def.attack.damage + e.def.attack.pierce} · Range ${e.def.attack.range}</div>`;
    if (e.def.research && this.knows(e)) {
      const up = g.players[e.owner].upgrades;
      const { research } = g.defs(e.owner);
      html += `<div class="note">${e.def.research.map((r) => `${esc(research[r].name)}: ${esc(up[r])}/${research[r].levels.length}`).join(' · ')}</div>`;
    }
    if (e.queue.length && this.knows(e)) {
      const first = e.queue[0];
      const made = first.kind === 'unit' && g.defs(e.owner).units[first.type];
      const label = made ? `${made.moves === 'sea' ? 'Building' : 'Training'} ${made.name}` : first.kind === 'keep' ? `Building the ${e.def.keep.name}` : `Researching ${g.defs(e.owner).research[first.type].name}`;
      html += `<div class="progress-label">${esc(label)}</div><div class="progress"><i data-dyn="queue"></i></div><div class="queue">`;
      e.queue.forEach((q, i) => {
        const icon = q.kind === 'unit' ? { kind: 'unit', type: q.type } : q.kind === 'keep' ? { kind: 'building', type: e.type, tier: 2 } : { kind: 'glyph', type: RESEARCH_GLYPHS[q.type] };
        html += `<button class="qitem" data-q="${i}" title="Click to cancel"><img src="${iconURL(icon, e.owner, 32, e.faction)}" alt=""></button>`;
      });
      html += '</div>';
      el.innerHTML = html;
      const bar = el.querySelector('[data-dyn="queue"]');
      this.dyn.push(() => {
        const q = e.queue[0];
        if (q) bar.style.width = `${(q.elapsed / q.time) * 100}%`;
      });
      this.dyn[0]();
      return;
    }
    el.innerHTML = html;
  }

  // "Enemy" in a duel, names once there are more players.
  ownerName(owner) {
    const { players } = this.game;
    if (this.ctl.watching) return players[owner].name;
    if (players.length <= 2) return this.game.isAlly(owner, this.me) ? 'Ally' : 'Enemy';
    return `${players[owner].name}${this.game.isAlly(owner, this.me) ? ' (ally)' : ''}`;
  }

  onInfoClick(e) {
    const g = this.game;
    const off = e.target.closest('button[data-off]');
    if (off) {
      const [ship] = this.ctl.selected();
      if (ship?.isTransport) this.ctl.order({ t: 'unload', ids: [ship.id], x: ship.tx, y: ship.ty, only: +off.dataset.off });
      return;
    }
    const mini = e.target.closest('button.mini');
    if (mini) {
      const ent = g.get(+mini.dataset.id);
      if (!ent) return;
      if (e.shiftKey) this.ctl.selection = this.ctl.selection.filter((id) => id !== ent.id);
      else this.ctl.setSelection([ent]);
      return;
    }
    const q = e.target.closest('button.qitem');
    if (q) {
      const b = this.ctl.selected()[0];
      if (b && b.kind === 'building' && b.owner === this.me) this.ctl.order({ t: 'cancel', id: b.id, index: +q.dataset.q });
    }
  }
}
