// Units move tile-to-tile (one unit per tile, like the classics) and run a
// small state machine driven by their current order.

import { T, TILE, defsOf, MINE_TIME, PUMP_TIME, CHOP_TIME, KNOCK_TIME, DEPOSIT_TIME, CARRY_AMOUNT, MANA_REGEN, LORE_MANA, BLOOM_HEAL, SPELLS } from './config.js';
import { length2, rectDist, rectRectDist, sq } from './util.js';

export const NAV = {
  ARRIVED: 'arrived',
  MOVING: 'moving',
  BLOCKED: 'blocked',
  WAITING: 'waiting',
  UNREACHABLE: 'unreachable',
};

const PACE = { warcry: 1.25, duck: 0.6, mire: 0.5 };
const FIGHTING = ['attack', 'attackMove', 'patrol', 'hold', 'blast'];
export const MAX_PLANS = 12;
const BREACH = 6; // tiles to a wall that is taken for the one in the way
// Work that never ends by itself: nothing can come "after" it.
const ENDLESS = ['harvest', 'patrol', 'hold'];
const endless = (o) => !!o && (ENDLESS.includes(o.type) || !!o.leash || endless(o.next));

const DETOUR = 6; // tiles somebody walks out of the way to get past others, without a second thought
export const SIDESTEP = 5; // tiles; those further away will have moved on by the time one gets there
const REJOIN = 24; // tiles; a way around the others leads back to the old one this far on. If nearer, they all squeeze back in at one place
const PATIENCE = 2.5; // seconds until they do go a longer way

export class Unit {
  constructor(id, type, owner, tx, ty, faction = 'human') {
    this.id = id;
    this.kind = 'unit';
    this.type = type;
    this.faction = faction;
    this.def = defsOf(faction).units[type];
    this.peaceful = false; // set on hand-made maps: never fights
    this.owner = owner;
    this.hp = this.def.hp;
    this.maxHp = this.def.hp;
    this.dead = false;

    this.tx = tx;
    this.ty = ty;
    this.x = (tx + 0.5) * TILE;
    this.y = (ty + 0.5) * TILE;
    this.moving = false;
    this.fromX = tx;
    this.fromY = ty;
    this.toX = tx;
    this.toY = ty;
    this.stepProgress = 0;
    this.stepLen = 1;
    this.leftover = 0;

    this.order = null;
    this.plans = []; // orders to carry out after this one
    this.path = null;
    this.pathIndex = 0;
    this.pathFinal = false;
    this.navKey = '';
    this.repathTimer = 0;
    this.blockedTime = 0;
    this.navFails = 0;
    this.walkTick = 0; // when it last tried to get anywhere
    this.avoidUnits = false;

    this.cooldown = 0;
    this.scanTimer = 0;
    this.nudgeCooldown = 0;
    this.timer = 0;
    this.carry = null;
    this.lastHarvest = null;
    this.hidden = false;
    this.inside = 0;
    this.cargo = []; // ids of the units on board a transport
    this.buff = null; // { kind: 'guard' | 'warcry' | 'duck' | 'mire' | 'sleep' | 'hush' | 'bloom', t: seconds left }
    this.recharge = 0; // seconds until a hero's ability, or a caster, is ready
    this.mana = this.def.mana ? this.def.mana / 2 : 0;
    this.castTimer = 0;
    this.surfaced = 0; // seconds that a boat from under the water stays up
    this.spotted = 0; // bits: the players who can see it while it is down
    this.life = this.def.lifetime || 0; // seconds until a summoned unit falls apart

    // Presentation state.
    this.facing = 1;
    this.dirX = 0;
    this.dirY = 1;
    this.walkAnim = 0;
    this.attackAnim = 0;
    this.workAnim = 0;
    this.flash = 0;
  }

  rect() {
    return { x: this.tx, y: this.ty, w: 1, h: 1 };
  }

  get isWorker() {
    return !!this.def.worker;
  }

  get isTanker() {
    return !!this.def.tanker;
  }

  get isTransport() {
    return !!this.def.cargo;
  }

  get isMilitary() {
    return this.def.damage > 0 && !this.def.worker;
  }

  /** Carries powder: it can only attack once, and waits to be told where. */
  get isBomb() {
    return !!this.def.bomb;
  }

  /** 'land', 'sea' or 'air'. */
  get moves() {
    return this.def.moves || 'land';
  }

  get antiAir() {
    return !!this.def.antiAir;
  }

  /** Swinging a tool, at a tree or at something broken. */
  get isHammering() {
    return !!this.order && !this.moving && (this.order.phase === 'chopping' || this.order.phase === 'mending');
  }

  get isDuck() {
    return !!this.buff && this.buff.kind === 'duck';
  }

  /** Sung to sleep: does nothing at all until it is hurt, or has slept enough. */
  get isAsleep() {
    return !!this.buff && this.buff.kind === 'sleep';
  }

  /** Enemies don't see it, unless something that spots is near (see `game.makesOut`). */
  get isHushed() {
    return !!this.buff && this.buff.kind === 'hush';
  }

  /** Whoever strikes is seen again. */
  showItself() {
    if (this.def.submerged) this.surfaced = this.def.surface;
    if (this.isHushed) this.buff = null;
  }

  canAttack() {
    return this.def.damage > 0 && !this.peaceful && !this.isDuck && !this.isAsleep;
  }

  isIdle() {
    return !this.order && !this.moving && !this.hidden;
  }

  // ---- order management -------------------------------------------------

  setOrder(game, order) {
    if (game.queueing && order) return this.plan(game, order);
    this.dropPlans(game);
    const old = this.order;
    if (old && old !== order) this.cancelOrder(game, old);
    this.begin(order);
  }

  begin(order) {
    this.order = order;
    this.resetNav();
    if (order && order.type === 'harvest' && order.res) {
      this.lastHarvest = { res: order.res, mine: order.mine, tx: order.tx, ty: order.ty };
    }
  }

  /** Puts an order behind the others. It takes the place of work without end. */
  plan(game, order) {
    if (endless(this.plans.at(-1))) this.plans.pop();
    if (!this.plans.length && (!this.order || endless(this.order))) this.begin(order);
    else if (this.plans.length < MAX_PLANS) this.plans.push(order);
    else this.cancelOrder(game, order);
  }

  dropPlans(game) {
    for (const o of this.plans) this.cancelOrder(game, o);
    this.plans = [];
  }

  finishOrder() {
    this.begin((this.order && this.order.next) || this.plans.shift() || null);
  }

  cancelOrder(game, order) {
    if (order.type === 'build' && order.paid) {
      order.paid = false;
      game.refund(this.owner, game.defs(this.owner).buildings[order.btype].cost, 1);
    }
  }

  resetNav() {
    this.path = null;
    this.pathIndex = 0;
    this.blockedTime = 0;
    this.navFails = 0;
    this.repathTimer = 0;
    this.avoidUnits = false;
  }

  // ---- per-tick update ---------------------------------------------------

  update(game, dt) {
    if (this.cooldown > 0) this.cooldown -= dt;
    if (this.attackAnim > 0) this.attackAnim -= dt;
    if (this.nudgeCooldown > 0) this.nudgeCooldown -= dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.surfaced > 0) this.surfaced = Math.max(0, this.surfaced - dt);
    if (this.recharge > 0) this.recharge = Math.max(0, this.recharge - dt);
    if (this.def.regen && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + this.def.regen * dt);
    if (this.buff) {
      this.buff.t -= dt;
      if (this.buff.t <= 0) this.buff = null;
      else if (this.buff.kind === 'warcry' && this.cooldown > 0) this.cooldown -= dt * 0.5;
      else if (this.buff.kind === 'mire' && this.cooldown > 0) this.cooldown += dt * 0.5;
      else if (this.buff.kind === 'bloom') this.hp = Math.min(this.maxHp, this.hp + BLOOM_HEAL * dt);
    }
    if (this.def.mana) {
      const more = game.players[this.owner].upgrades.lore >= 2 ? LORE_MANA : 1;
      this.mana = Math.min(this.def.mana * more, this.mana + MANA_REGEN * more * dt);
    }
    if (this.life > 0) {
      this.life -= dt;
      if (this.life <= 0) {
        game.kill(this);
        return;
      }
    }

    if (this.hidden) {
      this.updateHidden(game, dt);
      return;
    }
    if (this.moving) {
      this.advanceStep(game, dt);
      if (this.moving) return;
    }

    if (this.isAsleep) {
      this.leftover = 0;
      return;
    }
    const o = this.order;
    // A duck can waddle off, but it can't fight. It remembers that it wanted to.
    if (this.isDuck && o && FIGHTING.includes(o.type)) {
      this.leftover = 0;
      return;
    }
    if (this.def.spells && (!o || FIGHTING.includes(o.type))) this.updateSpells(game, dt);
    if (!o) this.updateIdle(game, dt);
    else {
      switch (o.type) {
        case 'move':
          this.updateMove(game, dt, o);
          break;
        case 'attackMove':
          this.updateAttackMove(game, dt, o);
          break;
        case 'patrol':
          this.updatePatrol(game, dt, o);
          break;
        case 'explore':
          this.updateExplore(game, dt, o);
          break;
        case 'attack':
          this.updateAttack(game, dt, o);
          break;
        case 'blast':
          this.updateBlast(game, dt, o);
          break;
        case 'hold':
          this.updateHold(game, dt, o);
          break;
        case 'harvest':
          this.updateHarvest(game, dt, o);
          break;
        case 'repair':
          this.updateRepair(game, dt, o);
          break;
        case 'build':
          this.updateBuild(game, dt, o);
          break;
        case 'board':
          this.updateBoard(game, dt, o);
          break;
        case 'pickup':
          this.updatePickup(game, dt, o);
          break;
        case 'unload':
          this.updateUnload(game, dt, o);
          break;
        case 'cast':
          this.updateCast(game, dt, o);
          break;
        default:
          this.finishOrder();
          break;
      }
    }
    this.leftover = 0;
  }

  updateIdle(game, dt) {
    if (!this.canAttack() || this.isWorker || this.isBomb) return;
    this.scanTimer -= dt;
    if (this.scanTimer > 0) return;
    this.scanTimer = 0.3 + game.rng() * 0.15;
    const t = game.findTarget(this, this.def.sight + 1);
    if (t) {
      this.setOrder(game, { type: 'attack', target: t.id, leash: { x: this.tx, y: this.ty, d: 10 } });
    }
  }

  updateMove(game, dt, o) {
    let rect = o.rect;
    if (o.target) {
      const t = game.get(o.target);
      if (!t || t.dead || t.hidden) return this.finishOrder();
      rect = t.rect();
    }
    if (!rect) rect = { x: o.x, y: o.y, w: 1, h: 1 };
    const r = this.navigate(game, dt, rect, o.range || 0);
    if (r === NAV.ARRIVED || r === NAV.UNREACHABLE) return this.finishOrder();
    if (r === NAV.BLOCKED) {
      // Close enough counts from the goal itself: in a crowd the path often leads
      // only around the next few units.
      if ((rectDist(this.tx, this.ty, rect) <= 2 && this.blockedTime > 0.4) || this.blockedTime > 5) this.finishOrder();
    }
  }

  /** On the way with order `o`: turns on whoever comes into sight, and returns true. */
  spotEnemy(game, dt, o) {
    if (!this.canAttack() || this.isBomb) return false;
    this.scanTimer -= dt;
    if (this.scanTimer > 0) return false;
    this.scanTimer = 0.25;
    const t = game.findTarget(this, this.def.sight + 1);
    if (!t) return false;
    this.order = { type: 'attack', target: t.id, next: o };
    this.resetNav();
    return true;
  }

  updateAttackMove(game, dt, o) {
    if (this.spotEnemy(game, dt, o)) return;
    const rect = { x: o.x, y: o.y, w: 1, h: 1 };
    const r = this.navigate(game, dt, rect, o.range || 0);
    // Those behind the first ones at a wall find another piece of it.
    if ((r === NAV.UNREACHABLE || (r === NAV.BLOCKED && this.pathFinal && this.blockedTime > 1)) && this.breach(game, rect, o)) return;
    if (r === NAV.ARRIVED || r === NAV.UNREACHABLE) return this.finishOrder();
    if (r === NAV.BLOCKED) {
      if ((rectDist(this.tx, this.ty, rect) <= 3 && this.blockedTime > 0.6) || this.blockedTime > 6) this.finishOrder();
    }
  }

  /** No way through to `rect`, for order `o`: turns on the enemy's wall in between, if there is one. */
  breach(game, rect, o) {
    if (this.moves !== 'land' || this.isBomb || !this.canAttack()) return false;
    const far = rectDist(this.tx, this.ty, rect);
    let best = null;
    let bestD = Infinity;
    for (const b of game.buildings) {
      if (b.dead || b.invincible || !b.def.wall || !game.isHostile(this, b)) continue;
      const near = rectDist(this.tx, this.ty, b.rect());
      if (near > BREACH || near < (this.def.minRange || 0)) continue;
      const rest = rectRectDist(b.rect(), rect);
      if (rest >= far) continue; // not in between
      const d = near + rest;
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    if (!best) return false;
    this.order = { type: 'attack', target: best.id, next: o };
    this.resetNav();
    return true;
  }

  // Back and forth between two places, until told otherwise.
  updatePatrol(game, dt, o) {
    if (o.backX === undefined) Object.assign(o, { backX: this.tx, backY: this.ty });
    if (this.spotEnemy(game, dt, o)) return;
    const rect = { x: o.x, y: o.y, w: 1, h: 1 };
    const r = this.navigate(game, dt, rect, 0);
    const near = r === NAV.BLOCKED && ((rectDist(this.tx, this.ty, rect) <= 2 && this.blockedTime > 0.6) || this.blockedTime > 5);
    if (r === NAV.UNREACHABLE) {
      // Neither end can be reached any more.
      if (o.lost) return this.finishOrder();
      o.lost = true;
    } else if (r === NAV.ARRIVED || near) o.lost = false;
    else return;
    Object.assign(o, { x: o.backX, y: o.backY, backX: o.x, backY: o.y });
    this.resetNav();
  }

  /** Flies from one unseen corner of the map to the next until there are no more. */
  updateExplore(game, dt, o) {
    const { w } = game.map;
    const seen = () => game.fogs[this.owner]?.explored[o.y * w + o.x];
    if (o.x === undefined || seen()) {
      const next = game.unseen(this);
      if (!next) {
        game.message(this.owner, 'There is nothing left to explore.');
        return this.finishOrder();
      }
      Object.assign(o, next);
    }
    const r = this.navigate(game, dt, { x: o.x, y: o.y, w: 1, h: 1 }, 1);
    if (r === NAV.UNREACHABLE || (r === NAV.BLOCKED && this.blockedTime > 5)) this.finishOrder();
  }

  updateAttack(game, dt, o) {
    const t = game.get(o.target);
    if (!t || t.dead || t.hidden || !game.isHostile(this, t) || !game.canHit(this, t) || !game.makesOut(this.owner, t)) return this.finishOrder();
    const range = this.def.range;
    const tr = t.rect();
    const dist = rectDist(this.tx, this.ty, tr);
    if (dist < (this.def.minRange || 0)) return this.finishOrder();
    if (dist <= range) {
      this.path = null;
      this.blockedTime = 0;
      this.faceTowards(t);
      if (this.cooldown <= 0) this.performAttack(game, t);
      return;
    }
    if (o.leash) {
      const d = Math.max(Math.abs(this.tx - o.leash.x), Math.abs(this.ty - o.leash.y));
      if (d > o.leash.d) {
        this.setOrder(game, { type: 'move', x: o.leash.x, y: o.leash.y });
        return;
      }
    }
    const r = this.navigate(game, dt, tr, range);
    if ((r === NAV.UNREACHABLE || (r === NAV.BLOCKED && this.pathFinal && this.blockedTime > 1)) && !t.def.wall && this.breach(game, tr, o)) return;
    // A wall out of reach as well: what lies beyond it is given up, or they would come back to it for ever.
    if (r === NAV.UNREACHABLE && t.def.wall && o.next) this.order = o.next;
    if (r === NAV.UNREACHABLE || (r === NAV.BLOCKED && this.blockedTime > 4)) this.finishOrder();
  }

  // To a spot, a tree or a rock, and then it goes off.
  updateBlast(game, dt, o) {
    const r = this.navigate(game, dt, { x: o.x, y: o.y, w: 1, h: 1 }, 1);
    if (r === NAV.ARRIVED) game.detonate(this, { x: o.x, y: o.y });
    else if (r === NAV.UNREACHABLE) {
      // Aimed at the middle of a wood or a wall: the edge on the way there will do.
      const edge = rectDist(this.tx, this.ty, { x: o.x, y: o.y, w: 1, h: 1 }) <= 8 && this.edgeTowards(game, o);
      if (edge) return game.detonate(this, edge);
      game.message(this.owner, 'The powder cannot get near enough.');
      this.finishOrder();
    } else if (r === NAV.BLOCKED && this.blockedTime > 5) this.finishOrder();
  }

  // The tree or rock next to it that is closest to a spot, if it leads there at all.
  edgeTowards(game, spot) {
    let best = null;
    let bestD = sq(spot.x - this.tx) + sq(spot.y - this.ty);
    for (let y = this.ty - 1; y <= this.ty + 1; y++) {
      for (let x = this.tx - 1; x <= this.tx + 1; x++) {
        const d = sq(spot.x - x) + sq(spot.y - y);
        const t = game.map.inBounds(x, y) && game.map.get(x, y);
        if (d >= bestD || (t !== T.TREE && t !== T.ROCK)) continue;
        bestD = d;
        best = { x, y };
      }
    }
    return best;
  }

  updateHold(game, dt, o) {
    if (!this.canAttack() || this.isBomb) return;
    let t = o.target ? game.get(o.target) : null;
    const inRange = (d) => d <= this.def.range && d >= (this.def.minRange || 0);
    if (!t || t.dead || t.hidden || !game.isHostile(this, t) || !game.makesOut(this.owner, t) || !inRange(rectDist(this.tx, this.ty, t.rect()))) {
      o.target = 0;
      this.scanTimer -= dt;
      if (this.scanTimer > 0) return;
      this.scanTimer = 0.25;
      t = game.findTarget(this, this.def.range);
      if (!t) return;
      o.target = t.id;
    }
    this.faceTowards(t);
    if (this.cooldown <= 0) this.performAttack(game, t);
  }

  performAttack(game, t) {
    if (this.isBomb) return game.detonate(this);
    if (this.def.ability && this.recharge <= 0 && game.players[this.owner].controller !== 'human') {
      const c = game.centerTile(t);
      if (game.cast(this, c.x, c.y)) return;
    }
    this.cooldown = this.def.cooldown;
    this.attackAnim = 0.3;
    if (this.def.projectile) {
      game.spawnProjectile(this, t, this.def.projectile);
    } else {
      game.dealDamage(this, t);
    }
    this.showItself();
  }

  // ---- harvesting --------------------------------------------------------

  updateHarvest(game, dt, o) {
    if (o.phase === 'toDepot') {
      if (!this.carry) {
        if (!o.res) return this.finishOrder();
        o.phase = 'toResource';
        return;
      }
      const depot = game.nearestDepot(this.owner, this.carry.type, this.tx, this.ty, this);
      if (!depot) return; // wait until a depot exists
      const r = this.navigate(game, dt, depot.rect(), 1);
      if (r === NAV.ARRIVED) {
        game.enterBuilding(this, depot);
        o.phase = 'depositing';
        this.timer = DEPOSIT_TIME;
      } else if (r === NAV.UNREACHABLE) {
        this.finishOrder();
      }
      return;
    }

    if (o.phase === 'toResource') {
      if (this.carry) {
        o.phase = 'toDepot';
        return;
      }
      if (o.res === 'gold') {
        let mine = game.get(o.mine);
        if (!mine || mine.dead) {
          mine = game.nearestMine(this.tx, this.ty, 30, this);
          if (!mine) return this.finishOrder();
          o.mine = mine.id;
          this.lastHarvest = { res: 'gold', mine: mine.id };
        }
        const r = this.navigate(game, dt, mine.rect(), 1);
        if (r === NAV.ARRIVED) {
          game.enterBuilding(this, mine);
          o.phase = 'mining';
          this.timer = MINE_TIME / game.gatherBonus(this.owner);
        } else if (r === NAV.UNREACHABLE) {
          this.finishOrder();
        }
        return;
      }
      if (o.res === 'oil') {
        const rig = game.get(o.mine);
        if (!rig || rig.dead || rig.owner !== this.owner) {
          const other = game.nearestRig(this);
          if (!other) return this.finishOrder();
          o.mine = other.id;
          this.lastHarvest = { res: 'oil', mine: other.id };
          return;
        }
        if (rig.constructing) return;
        const r = this.navigate(game, dt, rig.rect(), 1);
        if (r === NAV.ARRIVED) {
          game.enterBuilding(this, rig);
          o.phase = 'mining';
          this.timer = PUMP_TIME / game.gatherBonus(this.owner);
        } else if (r === NAV.UNREACHABLE) {
          this.finishOrder();
        }
        return;
      }
      // Lumber.
      if (o.tx === undefined || !game.map.isTree(o.tx, o.ty)) {
        const tree = game.findTreeNear(o.tx ?? this.tx, o.ty ?? this.ty, this, o.bad);
        if (!tree) return this.finishOrder();
        o.tx = tree.x;
        o.ty = tree.y;
        this.lastHarvest = { res: 'wood', tx: tree.x, ty: tree.y };
        this.resetNav();
      }
      const r = this.navigate(game, dt, { x: o.tx, y: o.ty, w: 1, h: 1 }, 1);
      if (r === NAV.ARRIVED) {
        o.phase = 'chopping';
        this.timer = CHOP_TIME;
        this.workAnim = 0;
        this.faceTile(o.tx, o.ty);
      } else if (r === NAV.UNREACHABLE) {
        o.bad = o.bad || [];
        o.bad.push(o.ty * game.map.w + o.tx);
        o.tx = undefined;
        if (o.bad.length > 6) this.finishOrder();
      }
      return;
    }

    if (o.phase === 'chopping') {
      if (!game.map.isTree(o.tx, o.ty)) {
        o.phase = 'toResource';
        return;
      }
      const before = this.workAnim;
      this.workAnim += dt;
      if (Math.floor(before / 0.55) !== Math.floor(this.workAnim / 0.55)) {
        game.emit({ type: 'sound', name: 'chop', x: this.x, y: this.y, owner: this.owner });
      }
      this.timer -= dt * game.gatherBonus(this.owner);
      if (this.timer <= 0) {
        const got = game.harvestTree(o.tx, o.ty, CARRY_AMOUNT);
        if (got > 0) {
          this.carry = { type: 'wood', amount: got };
          o.phase = 'toDepot';
        } else {
          o.phase = 'toResource';
        }
      }
    }
  }

  updateHidden(game, dt) {
    const o = this.order;
    const host = game.get(this.inside);
    if (host && host.kind === 'unit') {
      // On board a ship: it carries us along until it sets us ashore.
      this.tx = host.tx;
      this.ty = host.ty;
      this.x = host.x;
      this.y = host.y;
      return;
    }
    if (!host || host.dead) {
      // Our mine ran dry or the building was destroyed around us.
      if (game.ejectUnit(this, this.tx, this.ty)) {
        if (o && o.type === 'harvest' && o.res) o.phase = this.carry ? 'toDepot' : 'toResource';
        else this.finishOrder();
      }
      return;
    }
    if (o && o.type === 'construct') {
      if (!host.constructing && game.leaveSite(this, host)) this.finishOrder();
      return;
    }
    if (!o || o.type !== 'harvest') {
      if (game.ejectUnit(this, this.tx, this.ty)) this.finishOrder();
      return;
    }
    if (o.phase === 'mining') {
      this.timer -= dt;
      if (this.timer > 0) return;
      const mine = game.get(this.inside);
      const what = o.res === 'oil' ? 'oil' : 'gold';
      if (mine && !mine.dead && !this.carry) {
        const got = what === 'oil' ? game.pumpOil(mine, this.def.load) : game.mineGold(mine, CARRY_AMOUNT);
        if (got > 0) this.carry = { type: what, amount: got };
      }
      const depot = game.nearestDepot(this.owner, what, this.tx, this.ty, this);
      const target = depot ? game.centerTile(depot) : { x: this.tx, y: this.ty };
      if (game.ejectUnit(this, target.x, target.y)) o.phase = 'toDepot';
      return;
    }
    if (o.phase === 'depositing') {
      this.timer -= dt;
      if (this.timer > 0) return;
      if (this.carry) {
        const bonus = this.carry.type === 'gold' ? game.get(this.inside)?.def.bonus || 0 : 0;
        game.addResource(this.owner, this.carry.type, Math.round(this.carry.amount * (1 + bonus)));
        this.carry = null;
      }
      let target = { x: this.tx, y: this.ty };
      if (o.res === 'gold' || o.res === 'oil') {
        const mine = game.get(o.mine);
        if (mine && !mine.dead) target = game.centerTile(mine);
      } else if (o.res === 'wood' && o.tx !== undefined) {
        target = { x: o.tx, y: o.ty };
      }
      if (game.ejectUnit(this, target.x, target.y)) {
        if (o.res) o.phase = 'toResource';
        else this.finishOrder();
      }
    }
  }

  // ---- construction ------------------------------------------------------

  updateBuild(game, dt, o) {
    const def = game.defs(this.owner).buildings[o.btype];
    const rect = { x: o.x, y: o.y, w: def.size, h: def.size };
    const r = this.navigate(game, dt, rect, 1);
    if (r === NAV.UNREACHABLE) return this.failBuild(game, o, 'The building site cannot be reached.');
    if (r !== NAV.ARRIVED) {
      if (r === NAV.BLOCKED && this.blockedTime > 6) this.failBuild(game, o, 'The building site cannot be reached.');
      return;
    }
    const check = game.canPlace(o.btype, this.owner, o.x, o.y, this);
    if (!check.ok) {
      if (check.reason === 'units') {
        o.wait = (o.wait || 0) + dt;
        for (const u of check.units) if (u.owner === this.owner) u.nudge(game, this, rect);
        if (o.wait < 3) return;
        return this.failBuild(game, o, 'Something is in the way.');
      }
      return this.failBuild(game, o, check.message);
    }
    o.paid = false;
    game.startConstruction(this, o.btype, o.x, o.y);
  }

  // ---- ships and passengers ------------------------------------------------

  // Walking up to a transport and climbing in.
  updateBoard(game, dt, o) {
    const ship = game.get(o.target);
    if (!ship || ship.dead || ship.hidden || ship.owner !== this.owner) return this.finishOrder();
    // Full, or nobody lets us through: try the next ship.
    const full = ship.cargo.length >= ship.def.cargo;
    if (full || o.stuck > 2) {
      const other = game.otherFerry(this, ship);
      o.stuck = 0;
      if (other) o.target = other.id;
      else if (full) this.finishOrder();
      return;
    }
    const r = this.navigate(game, dt, ship.rect(), 1);
    if (r === NAV.BLOCKED) o.stuck = (o.stuck || 0) + dt;
    if (r === NAV.ARRIVED) {
      if (ship.moving) return;
      game.board(this, ship);
    } else if (r === NAV.UNREACHABLE) {
      // The ship may still be on its way to the shore.
      if (ship.order && ship.order.type === 'pickup') this.resetNav();
      else this.finishOrder();
    }
  }

  // A transport comes to the shore and waits for the units boarding it.
  updatePickup(game, dt, o) {
    const waiting = game.units.some((u) => u.order && u.order.type === 'board' && u.order.target === this.id && !u.dead);
    if (!waiting || this.cargo.length >= this.def.cargo) return this.finishOrder();
    this.navigate(game, dt, { x: o.x, y: o.y, w: 1, h: 1 }, 0);
  }

  updateUnload(game, dt, o) {
    if (!this.cargo.length) return this.finishOrder();
    if (o.look) {
      o.look = false;
      const berth = game.berth(this, o.x, o.y);
      if (!berth) {
        game.message(this.owner, 'No ship can land there.');
        return this.finishOrder();
      }
      o.sail = berth.sail;
    }
    if (o.sail) {
      const r = this.navigate(game, dt, { x: o.sail.x, y: o.sail.y, w: 1, h: 1 }, 0);
      if (r === NAV.UNREACHABLE) return this.finishOrder();
      if (r === NAV.BLOCKED && this.blockedTime > 3 && game.hasShore(this.tx, this.ty)) o.sail = null;
      if (r !== NAV.ARRIVED && o.sail) return;
      o.sail = null;
    }
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = 0.25;
    const id = o.only && this.cargo.includes(o.only) ? o.only : this.cargo[0];
    if (!game.disembark(this, game.get(id), o)) {
      o.wait = (o.wait || 0) + 1;
      if (o.wait < 32) return;
      game.message(this.owner, 'There is no room to land here.');
      return this.finishOrder();
    }
    o.wait = 0;
    if (o.only) this.finishOrder();
  }

  // A hero walks into range, then uses the ability on the spot.
  // Casters look around now and then for something worth a spell.
  updateSpells(game, dt) {
    this.castTimer -= dt;
    if (this.castTimer > 0) return;
    this.castTimer = 0.5;
    if (this.recharge <= 0) game.autoCast(this);
  }

  updateSpell(game, dt, o) {
    const s = SPELLS[o.spell];
    if (game.refuseSpell(this, o.spell)) return this.finishOrder();
    if (this.recharge > 0) return; // just done with the last one
    const t = o.target ? game.get(o.target) : null;
    if (s.target !== 'ground' && !game.spellFits(this, s, t)) return this.finishOrder();
    const r = this.navigate(game, dt, t && s.target !== 'ground' ? t.rect() : { x: o.x, y: o.y, w: 1, h: 1 }, s.range);
    if (r === NAV.ARRIVED) {
      if (t) this.faceTowards(t);
      else this.faceTile(o.x, o.y);
      game.castSpell(this, o.spell, o.x, o.y, t);
      this.finishOrder();
    } else if (r === NAV.UNREACHABLE) this.finishOrder();
  }

  updateCast(game, dt, o) {
    if (o.spell) return this.updateSpell(game, dt, o);
    const { ability } = this.def;
    if (!ability || this.recharge > 0) return this.finishOrder();
    const r = this.navigate(game, dt, { x: o.x, y: o.y, w: 1, h: 1 }, ability.range);
    if (r === NAV.ARRIVED) {
      this.faceTile(o.x, o.y);
      game.cast(this, o.x, o.y);
      this.finishOrder();
    } else if (r === NAV.UNREACHABLE) this.finishOrder();
  }

  updateRepair(game, dt, o) {
    const t = game.get(o.target);
    if (!game.canRepair(this.owner, t)) {
      // Done, or too late. There may be more to mend close by.
      const other = this.plans.length ? null : game.nearestDamage(this, 8);
      if (!other) return this.finishOrder();
      this.begin({ type: 'repair', target: other.id });
      return;
    }
    const r = this.navigate(game, dt, t.rect(), 1);
    if (r !== NAV.ARRIVED) {
      o.phase = 'walking';
      if (r === NAV.UNREACHABLE || (r === NAV.BLOCKED && this.blockedTime > 6)) this.finishOrder();
      return;
    }
    if (o.phase !== 'mending') {
      o.phase = 'mending';
      o.wait = KNOCK_TIME;
      this.workAnim = 0;
    }
    this.faceTowards(t);
    this.workAnim += dt;
    o.wait -= dt;
    if (o.wait > 0) return;
    o.wait += KNOCK_TIME;
    if (!game.repair(this, t)) this.finishOrder();
  }

  failBuild(game, o, message) {
    if (o.paid) {
      o.paid = false;
      game.refund(this.owner, game.defs(this.owner).buildings[o.btype].cost, 1);
    }
    game.message(this.owner, message);
    this.finishOrder();
  }

  // ---- movement ----------------------------------------------------------

  navigate(game, dt, rect, range) {
    this.walkTick = game.tick;
    if (rectDist(this.tx, this.ty, rect) <= range) {
      this.path = null;
      this.blockedTime = 0;
      return NAV.ARRIVED;
    }
    const key = `${rect.x},${rect.y},${rect.w},${rect.h},${range}`;
    if (this.repathTimer > 0) this.repathTimer -= dt;
    const exhausted = !this.path || this.pathIndex >= this.path.length;

    if (exhausted && this.path && this.pathFinal && key === this.navKey) {
      // We walked as close as possible and the goal is still out of reach.
      this.path = null;
      return NAV.UNREACHABLE;
    }

    if (exhausted || (key !== this.navKey && this.repathTimer <= 0)) {
      if (this.repathTimer > 0) {
        if (exhausted) return NAV.WAITING;
      } else {
        const avoid = this.avoidUnits;
        this.avoidUnits = false;
        const res = game.findPath(this, rect, range, avoid);
        this.repathTimer = 0.35;
        this.navKey = key;
        this.path = res.path;
        this.pathIndex = 0;
        this.pathFinal = !res.reached && !avoid;
        if (res.path.length === 0) {
          this.path = null;
          if (!avoid) {
            this.navFails++;
            if (this.navFails >= 2) {
              this.navFails = 0;
              return NAV.UNREACHABLE;
            }
          }
          this.repathTimer = 0.5 + game.rng() * 0.3;
          return NAV.WAITING;
        }
        this.navFails = 0;
      }
    }

    const next = this.nextTile(game);
    if (!next) {
      this.path = null;
      this.repathTimer = 0;
      return NAV.WAITING;
    }

    const occ = game.unitAt(next.x, next.y, this.moves);
    if (occ && occ !== this) {
      // Somebody walking past is no reason to give up, even if others follow.
      if (!occ.moving || this.blockedTime < 1) this.blockedTime += dt;
      if (occ.owner === this.owner && occ.isIdle()) occ.nudge(game, this, null);
      if (this.blockedTime > 0.35 && !occ.moving && this.repathTimer <= 0) {
        // A few steps around those in front are worth it. The long way around the
        // woods, or through somebody's camp, is not as long as they may move on.
        const jam = this.jam(game);
        if (Array.isArray(jam)) {
          // Nobody can move before the others do: so all move at once.
          for (const u of jam) {
            u.blockedTime = 0;
            u.startStep(game, u.path[u.pathIndex].x, u.path[u.pathIndex].y);
          }
          this.advanceStep(game, 0);
          return NAV.MOVING;
        }
        const around = (jam || this.blockedTime < PATIENCE) && this.wayAround(game, rect, range);
        if (around === null) {
          this.repathTimer = 0.4;
          if (jam) this.blockedTime = 0.36;
        } else if (around) {
          this.path = around;
          this.pathIndex = 0;
          this.pathFinal = false;
          this.repathTimer = 0.35;
        } else {
          this.avoidUnits = true;
          this.path = null;
        }
      }
      return NAV.BLOCKED;
    }

    this.blockedTime = 0;
    this.startStep(game, next.x, next.y);
    this.advanceStep(game, 0);
    return NAV.MOVING;
  }

  /**
   * A way past those in front and back to the old path further on, or null if that would
   * take too many steps. A crowd does this many times a second, so the search must be short.
   */
  wayAround(game, rect, range) {
    const { path } = this;
    let i = this.pathIndex;
    while (i < path.length && Math.max(Math.abs(path[i].x - this.tx), Math.abs(path[i].y - this.ty)) <= REJOIN) i++;
    const back = i < path.length ? { x: path[i].x, y: path[i].y, w: 1, h: 1 } : null;
    const steps = (back ? i + 1 : i) - this.pathIndex + DETOUR;
    const { path: way, reached } = game.findPath(this, back || rect, back ? 0 : range, true, steps);
    if (!reached || way.length > steps) return null;
    return back ? way.concat(path.slice(i + 1)) : way;
  }

  /** The next tile on the way, unless something has been built there since. */
  nextTile(game) {
    const next = this.path?.[this.pathIndex];
    if (!next || Math.abs(next.x - this.tx) > 1 || Math.abs(next.y - this.ty) > 1 || !game.isPassable(next.x, next.y, this.moves)) return null;
    const straight = next.x === this.tx || next.y === this.ty;
    return straight || (game.isPassable(next.x, this.ty, this.moves) && game.isPassable(this.tx, next.y, this.moves)) ? next : null;
  }

  /**
   * Who is in front: 'queue' if they are on the way too and will move on, a list of units
   * if each waits for the next one and the last for the first, null for anybody else.
   */
  jam(game) {
    const row = [this];
    for (let i = 0; i < 40; i++) {
      const u = row[i];
      const next = u.path?.[u.pathIndex];
      const front = next && game.unitAt(next.x, next.y, u.moves);
      if (!front) return next && i > 0 ? 'queue' : null;
      if (front.moving) return 'queue';
      if (front === this) return row.every((v) => v.blockedTime > 0.2 && v.nextTile(game)) ? row : 'queue';
      // Somebody may stand there with an old path in hand, for want of a town hall.
      if (!game.isAlly(front.owner, this.owner) || front.walkTick < game.tick - 1) return null;
      row.push(front);
    }
    return 'queue'; // behind a ring of others
  }

  startStep(game, nx, ny) {
    this.fromX = this.tx;
    this.fromY = this.ty;
    this.toX = nx;
    this.toY = ny;
    game.occupy(this, nx, ny);
    this.moving = true;
    this.dirX = nx - this.tx;
    this.dirY = ny - this.ty;
    if (this.dirX !== 0) this.facing = this.dirX > 0 ? 1 : -1;
    this.stepLen = this.dirX !== 0 && this.dirY !== 0 ? Math.SQRT2 : 1;
    this.stepProgress = this.leftover / this.stepLen;
    this.leftover = 0;
    this.pathIndex++;
  }

  advanceStep(game, dt) {
    const speed = this.def.speed * ((this.buff && PACE[this.buff.kind]) || 1);
    this.stepProgress += (speed * dt) / this.stepLen;
    this.walkAnim += dt * speed;
    if (this.stepProgress >= 1) {
      this.leftover = Math.min(0.5, (this.stepProgress - 1) * this.stepLen);
      game.release(this, this.fromX, this.fromY);
      this.tx = this.toX;
      this.ty = this.toY;
      this.x = (this.tx + 0.5) * TILE;
      this.y = (this.ty + 0.5) * TILE;
      this.moving = false;
    } else {
      const p = this.stepProgress;
      this.x = (this.fromX + (this.toX - this.fromX) * p + 0.5) * TILE;
      this.y = (this.fromY + (this.toY - this.fromY) * p + 0.5) * TILE;
    }
  }

  // An idle friendly unit is asked to step aside so another can pass.
  nudge(game, requester, avoidRect) {
    if (!this.isIdle() || this.nudgeCooldown > 0) return;
    this.nudgeCooldown = 0.8;
    const blocked = new Set();
    if (requester && requester.path) {
      for (let i = requester.pathIndex; i < Math.min(requester.path.length, requester.pathIndex + 4); i++) {
        blocked.add(requester.path[i].y * game.map.w + requester.path[i].x);
      }
    }
    let best = null;
    let bestScore = -Infinity;
    for (let r = 1; r <= 3 && !best; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const nx = this.tx + dx;
          const ny = this.ty + dy;
          if (!game.isPassable(nx, ny, this.moves) || game.unitAt(nx, ny, this.moves)) continue;
          if (blocked.has(ny * game.map.w + nx)) continue;
          if (avoidRect && rectDist(nx, ny, avoidRect) === 0) continue;
          let score = game.rng();
          if (requester) score += length2(nx - requester.tx, ny - requester.ty);
          if (score > bestScore) {
            bestScore = score;
            best = { x: nx, y: ny };
          }
        }
      }
    }
    if (best) this.setOrder(game, { type: 'move', x: best.x, y: best.y });
  }

  faceTowards(t) {
    const c = t.kind === 'building' ? { x: t.x + t.size / 2 - 0.5, y: t.y + t.size / 2 - 0.5 } : { x: t.tx, y: t.ty };
    this.faceTile(c.x, c.y);
  }

  faceTile(x, y) {
    const dx = x - this.tx;
    const dy = y - this.ty;
    if (dx !== 0) this.facing = dx > 0 ? 1 : -1;
    this.dirX = Math.sign(dx);
    this.dirY = Math.sign(dy);
  }
}
