// DOM side panel: resources, selection info, command card, tooltips and
// on-screen messages.

import { TEAM_COLORS } from './config.js';
import { drawUnitIcon, drawBuildingIcon, makeCanvas } from './sprites.js';
import { formatTime } from './util.js';

const GOODS = { gold: 'gold', wood: 'lumber', oil: 'oil' };

const iconCache = new Map();

function iconURL(icon, owner, size, faction = 'human') {
  const key = `${icon.kind}:${icon.type}:${owner}:${size}:${faction}`;
  if (iconCache.has(key)) return iconCache.get(key);
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  if (icon.kind === 'unit') drawUnitIcon(ctx, icon.type, owner, size, faction);
  else if (icon.kind === 'building') drawBuildingIcon(ctx, icon.type, owner, size, faction);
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
  switch (type) {
    case 'move':
      // A boot.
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
    case 'cancel':
      line([14, 14, 34, 34], '#ff5040', 6);
      line([34, 14, 14, 34], '#ff5040', 6);
      break;
    case 'back':
      line([34, 24, 14, 24], '#e8e2d0', 5);
      line([22, 15, 13, 24, 22, 33], '#e8e2d0', 5);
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
    this.me = game.localPlayer;
    this.faction = game.players[this.me].faction;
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
      this.ctl.audio.unlock();
      const cmd = this.cmdList[+btn.dataset.i];
      if (cmd) this.ctl.runCommand(cmd);
    }, opt);
    els.commands.addEventListener('mouseover', (e) => {
      const btn = e.target.closest('button[data-i]');
      if (!btn) return;
      this.showTooltip(this.cmdList[+btn.dataset.i]);
    }, opt);
    els.commands.addEventListener('mouseleave', () => this.hideTooltip(), opt);
    els.info.addEventListener('click', (e) => this.onInfoClick(e), opt);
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
    this.updateInfo();
    this.updateCommands();
    for (const d of this.dyn) d();
    for (const c of this.cooling) c();
  }

  updateCommands() {
    const cmds = this.ctl.getCommands();
    const mode = this.ctl.mode ? `${this.ctl.mode.type}:${this.ctl.mode.cmd || this.ctl.mode.btype}` : '';
    const sig = cmds.map((c) => `${c.id}${c.enabled ? 1 : 0}${c.label}`).join('|') + mode;
    this.cmdList = cmds;
    if (sig === this.cmdSig) return;
    this.cmdSig = sig;
    const slots = new Array(9).fill(null);
    let next = 0;
    cmds.forEach((c, i) => {
      if (c.slot !== undefined && !slots[c.slot]) slots[c.slot] = i;
      else {
        while (next < 9 && slots[next] !== null) next++;
        if (next < 9) slots[next] = i;
      }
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
    if (sel.length === 1) {
      const e = sel[0];
      if (e.kind === 'unit') sig += `|${e.carry ? e.carry.type : ''}|${e.order ? e.order.type : ''}|${e.cargo.map((id) => `${id}:${Math.ceil(g.get(id)?.hp)}`)}|${e.buff?.kind}`;
      else {
        sig += `|${e.constructing}|${e.queue.map((q) => q.type).join(',')}|${e.gold}|${e.oil}|${e.hp}`;
        if (e.def.research) sig += `|${JSON.stringify(g.players[e.owner].upgrades)}`;
      }
    }
    if (sig === this.infoSig) return;
    this.infoSig = sig;
    this.dyn = [];
    const el = this.els.info;
    if (!sel.length) {
      el.innerHTML = '<div class="info-empty">Select a unit or building.<br><span>Drag to select a group. Right-click to command.</span></div>';
      return;
    }
    if (sel.length > 1) {
      let html = '<div class="multi">';
      sel.slice(0, 18).forEach((e) => {
        const pct = Math.max(0, e.hp / e.maxHp);
        html += `<button class="mini" data-id="${e.id}" title="${esc(e.def.name)}"><img src="${iconURL({ kind: e.kind === 'unit' ? 'unit' : 'building', type: e.type }, e.owner, 40, e.faction)}" alt="">
          <span class="bar"><i style="width:${pct * 100}%;background:${hpColor(pct)}"></i></span></button>`;
      });
      html += '</div>';
      if (sel.length > 18) html += `<div class="more">+${sel.length - 18} more</div>`;
      el.innerHTML = html;
      return;
    }
    const e = sel[0];
    const pct = Math.max(0, e.hp / e.maxHp);
    const iconKind = e.kind === 'unit' ? 'unit' : 'building';
    const whose = e.owner === this.me ? 'Yours' : e.owner < 0 ? 'Neutral' : this.ownerName(e.owner);
    const owner = e.def.hero ? `Hero · ${whose}` : whose;
    let html = `<div class="single">
      <div class="portrait ${g.isAlly(e.owner, this.me) ? 'own' : e.owner < 0 ? 'neutral' : 'foe'}"><img src="${iconURL({ kind: iconKind, type: e.type }, e.owner, 56, e.faction)}" alt=""></div>
      <div class="ident"><div class="name">${esc(e.def.name)}</div><div class="owner">${esc(owner)}</div>`;
    if (!e.def.neutral) {
      html += `<div class="hp"><span class="bar"><i style="width:${pct * 100}%;background:${hpColor(pct)}"></i></span><span class="hpt">${Math.max(0, Math.ceil(e.hp))} / ${e.maxHp}</span></div>`;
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
      if (e.buff) html += `<div class="carry">${e.buff.kind === 'guard' ? 'Standing fast: half damage' : 'Fired up: faster attacks'}</div>`;
      if (e.isTransport && e.owner === this.me) {
        html += `<div class="progress-label">On board: ${e.cargo.length} of ${e.def.cargo}</div><div class="cargo">`;
        for (const id of e.cargo) {
          const u = g.get(id);
          if (!u) continue;
          const left = Math.max(0, u.hp / u.maxHp);
          html += `<button class="mini" data-off="${id}" title="Put ${esc(u.def.name)} ashore" aria-label="Put ${esc(u.def.name)} ashore"><img src="${iconURL({ kind: 'unit', type: u.type }, u.owner, 40, u.faction)}" alt="">
            <span class="bar"><i style="width:${left * 100}%;background:${hpColor(left)}"></i></span></button>`;
        }
        html += '</div>';
      }
      el.innerHTML = html;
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
    if (e.def.depot && e.owner === this.me) html += `<div class="note">Accepts ${e.def.depot.map((d) => GOODS[d]).join(' and ')}.</div>`;
    if (e.oil > 0) html += `<div class="note">Oil remaining: <b class="c-oil">${e.oil}</b></div>`;
    if (e.def.attack) html += `<div class="note">Damage ${e.def.attack.damage + e.def.attack.pierce} · Range ${e.def.attack.range}</div>`;
    if (e.def.research && e.owner === this.me) {
      const up = g.players[this.me].upgrades;
      const { weapons, armor } = g.defs(this.me).research;
      html += `<div class="note">${esc(weapons.name)}: ${up.weapons}/2 · ${esc(armor.name)}: ${up.armor}/2</div>`;
    }
    if (e.queue.length && e.owner === this.me) {
      const first = e.queue[0];
      const made = first.kind === 'unit' && g.defs(this.me).units[first.type];
      const label = made ? `${made.moves === 'sea' ? 'Building' : 'Training'} ${made.name}` : `Researching ${g.defs(this.me).research[first.type].name}`;
      html += `<div class="progress-label">${esc(label)}</div><div class="progress"><i data-dyn="queue"></i></div><div class="queue">`;
      e.queue.forEach((q, i) => {
        const icon = q.kind === 'unit' ? { kind: 'unit', type: q.type } : { kind: 'glyph', type: q.type === 'weapons' ? 'upWeapons' : 'upArmor' };
        html += `<button class="qitem" data-q="${i}" title="Click to cancel"><img src="${iconURL(icon, this.me, 32, this.faction)}" alt=""></button>`;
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

function hpColor(pct) {
  return pct > 0.6 ? '#3bd14a' : pct > 0.3 ? '#e8c33a' : '#e5412f';
}
