// Computer opponent: runs an economy, follows a loose build order, trains an
// army, defends its base and sends growing attack waves at the enemy. When the
// enemy lives across the water it takes up seafaring: oil, warships and
// landings (the second half of this file).

import { DIFFICULTY, MAX_FOOD, RESEARCH, TRADE } from './config.js';
import { length2, rectDist, rectRectDist } from './util.js';

const PATIENCE = 480; // seconds a side with nothing left to live on fights on

export class AIController {
  constructor(game, owner, difficulty) {
    this.game = game;
    this.owner = owner;
    this.difficulty = DIFFICULTY[difficulty] ? difficulty : 'normal';
    this.cfg = DIFFICULTY[this.difficulty];
    this.timer = 1;
    this.wave = 0;
    this.attacking = false;
    this.waveIds = new Set();
    this.waveSince = 0;
    this.nextAttackTime = this.cfg.firstWave;
    this.saving = false;
    this.overseas = false; // nobody to fight can be reached on foot
    this.noRoom = {}; // building type -> no use looking for a site before this time
    this.needShips = false;
    this.landing = null; // { phase: 'board' | 'sail', ids, ships, since }
    this.nextRaid = 0;
    this.colony = null; // { phase: 'board' | 'sail' | 'found', mine, ship, ids, since }
    this.nextColony = 0;
    this.call = null; // an ally's call for help: { ids, until }
    this.stuckSince = 0; // since when there has been nothing left to live on
    this.home = game.homeTile(owner);
    const c = { x: game.map.w / 2, y: game.map.h / 2 };
    const dx = c.x - this.home.x;
    const dy = c.y - this.home.y;
    const len = length2(dx, dy) || 1;
    this.rally = this.dryLand({ x: Math.round(this.home.x + (dx / len) * 8), y: Math.round(this.home.y + (dy / len) * 8) });
  }

  /** Someone standing at home, for asking what can be reached on foot. */
  get walker() {
    return { moves: 'land', tx: this.home.x, ty: this.home.y };
  }

  /** Whether one can walk from home to a tile next to `rect` as things stand: woods count as walls. */
  onFoot(ctx, rect) {
    const g = this.game;
    if (ctx.ground === undefined) {
      const from = g.footing(this.home.x, this.home.y);
      ctx.ground = from && g.onFoot(from.x, from.y);
    }
    if (!ctx.ground) return true;
    for (let y = rect.y - 1; y <= rect.y + rect.h; y++) {
      for (let x = rect.x - 1; x <= rect.x + rect.w; x++) if (g.map.inBounds(x, y) && ctx.ground[y * g.map.w + x]) return true;
    }
    return false;
  }

  // The nearest spot on the home island.
  dryLand(p) {
    const { map } = this.game;
    const region = map.region(this.home.x, this.home.y);
    for (let r = 0; r < 12; r++) {
      for (let y = p.y - r; y <= p.y + r; y++) {
        for (let x = p.x - r; x <= p.x + r; x++) if (map.isWalkable(x, y) && map.region(x, y) === region) return { x, y };
      }
    }
    return this.home;
  }

  /** Everything a saved game needs to rebuild this controller. */
  save() {
    const { owner, difficulty, timer, wave, attacking, waveSince, nextAttackTime, saving, underThreat, home, rally, overseas, noRoom, needShips, landing, nextRaid, stuckSince, colony, nextColony, call } = this;
    return { owner, difficulty, timer, wave, attacking, waveSince, nextAttackTime, saving, underThreat: !!underThreat, home, rally, overseas, noRoom: { ...noRoom }, needShips, landing, nextRaid, stuckSince, colony, nextColony, call, waveIds: [...this.waveIds] };
  }

  static load(game, data) {
    const { waveIds, ...rest } = data;
    const ai = new AIController(game, data.owner, data.difficulty);
    Object.assign(ai, rest);
    ai.waveIds = new Set(waveIds);
    return ai;
  }

  update(dt) {
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = this.cfg.think;
    if (this.game.winner !== null) return;
    this.think();
  }

  think() {
    const g = this.game;
    const owner = this.owner;
    const units = g.units.filter((u) => !u.dead && u.owner === owner);
    const workers = units.filter((u) => u.isWorker);
    const army = units.filter((u) => u.isMilitary && u.moves !== 'sea');
    const buildings = g.buildings.filter((b) => !b.dead && b.owner === owner);
    const halls = buildings.filter((b) => b.type === 'townhall' && !b.constructing);
    if (halls.length) this.home = g.centerTile(halls[0]);
    // A hall is an even number of tiles wide: its middle lies between them. Rounding
    // that would favour whoever has the woods to the south-east.
    const [main] = halls;
    const middle = main ? { x: main.x + (main.size - 1) / 2, y: main.y + (main.size - 1) / 2 } : this.home;
    const ctx = { units, workers, army, buildings, halls, middle, mines: [] };
    ctx.mines = this.activeMines(ctx);
    this.overseas = !this.canWalkToEnemy();
    // A mine is of no use without anybody to dig.
    const idle = !ctx.mines.length || !workers.length;
    ctx.spent = idle && g.time > 600 && workers.every((u) => u.isIdle() && !u.carry);
    // Whoever is in training and whatever is being built has been paid for already.
    ctx.coming = buildings.some((b) => b.constructing || b.queue.some((q) => q.kind === 'unit'));
    // Nothing left to earn, to sell or to wait for: the last wave is everybody.
    ctx.hire = g.defs(owner).units[ctx.mines.length ? 'peasant' : 'footman'].cost;
    ctx.broke = ctx.spent && !ctx.coming && !g.canAfford(owner, ctx.hire) && !this.goods(ctx) && !units.some((u) => u.isTanker && !u.isIdle());
    if (ctx.broke) army.push(...workers);
    if (this.givesUp(ctx)) return void g.defeat(owner);

    this.manageConstruction(ctx);
    this.manageWorkers(ctx);
    this.manageTowers(ctx);
    this.manageProduction(ctx);
    this.manageResearch(ctx);
    this.manageArmy(ctx);
    this.manageWalls(ctx);
    this.manageBombs(ctx);
    this.manageRepairs(ctx);
    this.manageTrade(ctx);
    this.manageSea(ctx);
  }

  /**
   * With nobody left to send, or after a long time with nothing to live on, the war is
   * lost, even if a town still stands. Friends who are people may have other plans, and
   * on a map with rules of its own only those decide.
   */
  givesUp(ctx) {
    const g = this.game;
    const { team } = g.players[this.owner];
    const friends = g.players.some((p) => p.id !== this.owner && p.team === team && p.controller === 'human' && !p.defeated);
    if (!g.elimination || friends) return false;
    const busy = (u) => u.carry || u.order?.type === 'harvest' || u.order?.type === 'build';
    const stuck = !ctx.coming && (!ctx.mines.length || !ctx.workers.length) && g.time > 600 && !g.canAfford(this.owner, ctx.hire) && !this.goods(ctx) && !ctx.units.some((u) => (u.isWorker || u.isTanker) && busy(u));
    if (!stuck) this.stuckSince = 0;
    else this.stuckSince ||= g.time;
    const fighters = ctx.army.length || ctx.units.some((u) => u.isMilitary);
    return stuck && (!fighters || g.time - this.stuckSince > PATIENCE);
  }

  canWalkToEnemy() {
    const g = this.game;
    const near = (e) => !e.dead && !e.hidden && !e.def.wall && e.moves !== 'air' && e.moves !== 'sea' && g.isHostile(this, e) && g.canReach(this.walker, e.rect());
    return g.buildings.some(near) || g.units.some(near);
  }

  count(ctx, type, completeOnly = false) {
    return ctx.buildings.filter((b) => b.type === type && (!completeOnly || !b.constructing)).length;
  }

  pendingBuilds(ctx, type) {
    return ctx.workers.filter((u) => u.order && u.order.type === 'build' && (!type || u.order.btype === type)).length;
  }

  // ---- economy ----------------------------------------------------------

  /** Sells what is left over. With no gold to be mined, that has to pay for everything. And buys lumber when the trees are gone. */
  manageTrade(ctx) {
    const g = this.game;
    const p = g.players[this.owner];
    const [hall] = ctx.halls;
    const bare = p.wood < 200 && !ctx.workers.some((u) => u.order?.type === 'harvest' && u.order.res === 'wood');
    const rich = p.gold > TRADE.price.wood * 2.5;
    if (hall && bare && rich) return void g.trade(hall, 'wood', true);
    if (hall && ctx.spent && !ctx.mines.length) {
      // Not while there is gold enough to buy it back at four times the price.
      const res = !rich && this.goods(ctx);
      if (res) g.trade(hall, res);
      return;
    }
    const dry = !ctx.mines.length && !ctx.workers.some((u) => u.order?.type === 'harvest' && u.order.res === 'gold');
    // The last worker is worth any price.
    const alone = !ctx.workers.length && p.gold < g.defs(this.owner).units.peasant.cost.gold;
    if (!hall || p.gold > 600 || (!dry && !alone && this.cfg.label === 'Easy')) return;
    const keep = alone ? { wood: 0, oil: 0 } : dry ? { wood: 400, oil: this.overseas ? 400 : 0 } : !ctx.mines.length ? { wood: 1000, oil: 600 } : { wood: 1500, oil: 1000 };
    for (const res of ['oil', 'wood']) {
      if (p[res] >= keep[res] + TRADE.lot) return void g.trade(hall, res);
    }
  }

  /** What could still be turned into gold when there is nothing left to gather. The price of a ferry stays. */
  goods(ctx) {
    const g = this.game;
    const { cost } = g.defs(this.owner).units.transport;
    const ferry = this.overseas && ctx.buildings.some((b) => b.type === 'shipyard');
    return ctx.halls.length ? ['oil', 'wood'].find((res) => g.players[this.owner][res] >= TRADE.lot + (ferry ? cost[res] || 0 : 0)) : undefined;
  }

  /** Once the fighting is over, a few workers mend what is left. */
  manageRepairs(ctx) {
    const g = this.game;
    const { menders } = this.cfg;
    if (!menders || this.underThreat || g.players[this.owner].gold < 200) return;
    let busy = ctx.workers.filter((u) => u.order?.type === 'repair').length;
    for (const b of ctx.buildings) {
      if (busy >= menders) return;
      if (b.def.wall) continue;
      if (b.hp > b.maxHp * 0.8 || !g.canRepair(this.owner, b) || ctx.workers.some((u) => u.order?.type === 'repair' && u.order.target === b.id)) continue;
      const free = ctx.workers.filter((u) => !u.hidden && !u.carry && (!u.order || u.order.type === 'harvest') && g.canReach(u, b.rect()));
      free.sort((u, v) => rectDist(u.tx, u.ty, b.rect()) - rectDist(v.tx, v.ty, b.rect()) || u.id - v.id);
      const team = free.slice(0, Math.min(2, menders - busy));
      g.commandRepair(team, b);
      busy += team.length;
    }
  }

  manageWorkers(ctx) {
    const g = this.game;
    let gold = 0;
    let wood = 0;
    for (const u of ctx.workers) {
      const res = u.order && u.order.type === 'harvest' ? u.order.res : null;
      if (res === 'gold') gold++;
      else if (res === 'wood') wood++;
    }
    const p = g.players[this.owner];
    let woodShare = 0.35;
    if (p.wood > 500 && p.wood > p.gold * 2) woodShare = 0.15;
    else if (p.wood < 150) woodShare = 0.5;
    // Shift a lumberjack to the mine when lumber is piling up.
    if (woodShare < 0.2 && (wood > 2 || (wood && !gold))) {
      const jack = ctx.workers.find((u) => !u.hidden && !u.carry && u.order && u.order.type === 'harvest' && u.order.res === 'wood');
      const mine = jack && this.pickMine(ctx, jack);
      if (mine && jack) {
        g.commandHarvestGold([jack], mine);
        wood--;
        gold++;
      }
    }
    // And the other way round when there is gold but nothing to build with.
    if (p.wood < 200 && p.gold > 1000 && gold > 3) {
      const miner = ctx.workers.find((u) => !u.hidden && !u.carry && u.order && u.order.type === 'harvest' && u.order.res === 'gold');
      const tree = miner && g.findTreeNear(ctx.middle.x, ctx.middle.y, miner, null, null, 18);
      if (tree) {
        g.commandHarvestWood([miner], tree.x, tree.y);
        gold--;
        wood++;
      }
    }
    this.shareMines(ctx);
    const far = ctx.mines.some((m) => g.canReach(this.walker, m.rect())) ? null : this.farMine(ctx);
    const pioneers = this.colony?.ids || [];
    let bare = false; // no tree left on the whole island
    for (const u of ctx.workers) {
      if (!u.isIdle() || pioneers.includes(u.id)) continue;
      if (u.carry) {
        g.commandReturn([u]);
        continue;
      }
      const wantWood = wood < Math.ceil((gold + wood + 1) * woodShare);
      const mine = this.pickMine(ctx, u) || (far && g.canReach(u, far.rect()) ? far : null);
      if (!wantWood && mine) {
        g.commandHarvestGold([u], mine);
        gold++;
      } else {
        const { x, y } = ctx.middle;
        let tree = g.findTreeNear(x, y, u, null, null, 18);
        // With no gold to be had, lumber is worth any walk: it can be sold.
        if (!tree && !mine && !bare) tree = g.findTreeNear(x, y, u, null, null, 60);
        if (tree) {
          g.commandHarvestWood([u], tree.x, tree.y);
          wood++;
        } else if (mine) {
          g.commandHarvestGold([u], mine);
          gold++;
        } else bare = true;
      }
    }
  }

  /** The mines our town halls stand next to, the one with the shortest way first. */
  activeMines(ctx) {
    const g = this.game;
    const found = new Map();
    for (const hall of ctx.halls) {
      const c = g.centerTile(hall);
      const m = g.nearestMine(c.x, c.y, 14, { moves: 'land', tx: c.x, ty: c.y });
      const d = m && rectRectDist(hall.rect(), m.rect());
      if (m && !(found.get(m) <= d)) found.set(m, d);
    }
    return [...found].sort((a, b) => a[1] - b[1] || a[0].id - b[0].id).map(([m]) => m);
  }

  /** How many dig next to a town hall. */
  crewOf(ctx, hall) {
    const mine = ctx.mines.find((m) => rectRectDist(hall.rect(), m.rect()) < 14);
    return mine ? this.minersAt(ctx, mine).length : Infinity;
  }

  minersAt(ctx, mine) {
    return ctx.workers.filter((u) => u.order?.type === 'harvest' && u.order.mine === mine.id);
  }

  /** The mine with the fewest hands, among those that `worker` can walk to. */
  pickMine(ctx, worker = null) {
    let best = null;
    let fewest = Infinity;
    for (const m of ctx.mines) {
      if (worker && !this.game.canReach(worker, m.rect())) continue;
      const n = this.minersAt(ctx, m).length;
      if (n < fewest) {
        fewest = n;
        best = m;
      }
    }
    return best;
  }

  // A second mine needs miners too: they move over one at a time.
  shareMines(ctx) {
    if (ctx.mines.length < 2) return;
    const crews = ctx.mines.map((m) => ({ m, crew: this.minersAt(ctx, m) })).sort((a, b) => a.crew.length - b.crew.length || a.m.id - b.m.id);
    const many = crews.at(-1);
    const mover = many.crew.find((u) => !u.hidden && !u.carry);
    const few = mover && crews.find((c) => this.game.canReach(mover, c.m.rect()));
    if (few && many.crew.length - few.crew.length >= 3) this.game.commandHarvestGold([mover], few.m);
  }

  /** With no mine next door, a long way to one beats having no gold at all. */
  farMine(ctx) {
    const g = this.game;
    let best = null;
    let bestD = Infinity;
    if (!ctx.halls.length) return null;
    for (const b of g.buildings) {
      if (b.dead || b.type !== 'goldmine' || b.gold <= 0 || !this.onFoot(ctx, b.rect()) || this.isTaken(b)) continue;
      const d = rectDist(this.home.x, this.home.y, b.rect());
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    return best;
  }

  /** Whether an enemy has settled there, or a friend lives off it. */
  isTaken(place) {
    const g = this.game;
    const settler = (b) => g.isHostile(this, b) || (b.type === 'townhall' && b.owner !== this.owner);
    return g.buildings.some((b) => !b.dead && settler(b) && rectRectDist(b.rect(), place.rect()) < 10);
  }

  manageProduction(ctx) {
    const g = this.game;
    const p = g.players[this.owner];
    const queuedWorkers = ctx.halls.reduce((n, h) => n + h.queue.filter((q) => q.type === 'peasant').length, 0);
    const settlers = ctx.mines.length > 1 ? this.cfg.settlers : 0;
    const free = ctx.halls.filter((h) => !h.queue.length);
    // Nobody can walk to the colonies, so they raise their own.
    const thin = free.find((h) => !g.canReach(this.walker, h.rect()) && this.crewOf(ctx, h) < 6);
    if (thin) g.train(thin, 'peasant');
    else if (free.length && ctx.workers.length + queuedWorkers < this.cfg.workers + settlers) g.train(free[0], 'peasant');
    if (this.saving && !this.underThreat) return;
    // Heroes lead the army, but somebody has to pay for them first.
    if (g.heroes && ctx.workers.length >= 6) {
      const home = free.find((h) => !h.queue.length && g.canReach(this.walker, h.rect()));
      const type = home && ['champion', 'captain'].find((t) => !g.refuseTrain(home, t));
      if (type) g.train(home, type);
    }
    // An army that can't get off its island is no use: ships come first then.
    if (this.overseas && !this.underThreat && this.needShips && ctx.army.length >= this.waveSize(ctx)) return;
    for (const b of ctx.buildings) {
      if (b.type === 'roost' && !b.constructing && !b.queue.length) {
        const flyers = ctx.army.filter((u) => u.type === 'flyer').length;
        if (flyers < 2 + ctx.army.length * 0.2) g.train(b, 'flyer');
      }
      if (b.type === 'sanctum' && !b.constructing && !b.queue.length) {
        const casters = ctx.army.filter((u) => u.type === 'caster').length;
        if (casters < 1 + Math.min(3, ctx.army.length / 7)) g.train(b, 'caster');
      }
      if (b.type !== 'barracks' || b.constructing || b.queue.length > 0) continue;
      const type = this.pickUnitType(ctx);
      if (!g.train(b, type) && type !== 'footman') g.train(b, 'footman');
      if (p.food >= p.foodCap) break;
    }
  }

  pickUnitType(ctx) {
    const g = this.game;
    const counts = { footman: 0, archer: 0, knight: 0 };
    for (const u of ctx.army) counts[u.type] = (counts[u.type] || 0) + 1;
    const total = ctx.army.length + 1;
    const canArcher = g.requirementsMet(this.owner, ['lumbermill']);
    const canKnight = g.requirementsMet(this.owner, ['blacksmith']);
    if (g.requirementsMet(this.owner, ['foundry']) && (counts.catapult || 0) < Math.min(3, total / 6)) return 'catapult';
    if (g.requirementsMet(this.owner, ['foundry']) && (counts.barrow || 0) < Math.min(2, total / 8)) return 'barrow';
    if (canKnight && counts.knight / total < 0.25) return 'knight';
    if (canArcher && counts.archer / total < 0.35) return 'archer';
    return 'footman';
  }

  manageResearch(ctx) {
    const g = this.game;
    const p = g.players[this.owner];
    if (this.saving || p.gold < 600 || p.wood < 250) return;
    const den = ctx.buildings.find((b) => b.type === 'sanctum' && !b.constructing && b.queue.length === 0);
    if (den && p.gold > 900 && p.upgrades.lore < RESEARCH.lore.levels.length && !p.researching.lore && ctx.army.some((u) => u.type === 'caster') && g.research(den, 'lore')) return;
    const smith = ctx.buildings.find((b) => b.type === 'blacksmith' && !b.constructing && b.queue.length === 0);
    if (!smith) return;
    for (const r of ['weapons', 'armor']) {
      if (p.upgrades[r] < RESEARCH[r].levels.length && !p.researching[r]) {
        if (g.research(smith, r)) return;
      }
    }
  }

  // ---- construction -----------------------------------------------------

  manageConstruction(ctx) {
    const g = this.game;
    // The price of the town hall sails with those who are to build it.
    this.saving = !!this.colony && !this.founded(this.colony);
    if (this.saving) return;
    const constructing = ctx.buildings.filter((b) => b.constructing).length + this.pendingBuilds(ctx);
    const want = constructing < 2 ? this.nextBuilding(ctx) : null;
    // Farms come before a keep: without them there is nobody to pay for it.
    if (want?.type !== 'farm' && this.manageKeep(ctx)) return;
    // The last few workers only build what gets more of them.
    if (!want || (ctx.workers.length < 3 && want.type !== 'farm' && want.type !== 'townhall')) return;
    const def = g.defs(this.owner).buildings[want.type];
    if (!g.canAfford(this.owner, def.cost)) {
      this.saving = want.priority && this.canGather(ctx, def.cost);
      return;
    }
    if (want.overseas) return this.startColony(ctx, want.mine);
    const spot = want.type === 'shipyard' ? this.findShoreSpot(ctx) : want.mine ? this.findHallSpot(ctx, want.mine) : this.findBuildSpot(ctx, want.type, want.near || this.home);
    if (!spot) {
      // Something else can be built in the meantime, and the woods get thinner.
      this.noRoom[want.type] = g.time + 60;
      return;
    }
    const builder = this.pickBuilder(ctx, { ...spot, w: def.size, h: def.size });
    if (!builder) return;
    g.commandBuild(builder, want.type, spot.x, spot.y);
  }

  // A keep pays for itself in time, and casters need one, so it is worth
  // saving for while nobody attacks. Returns true while the money is short.
  manageKeep(ctx) {
    const g = this.game;
    if (this.cfg.label === 'Easy' || g.time < 480 || ctx.army.length < 8) return false;
    if (ctx.halls.some((h) => h.tier === 2 || h.queue.some((q) => q.kind === 'keep'))) return false;
    const hall = ctx.halls.find((h) => !h.constructing && !h.queue.length);
    if (!hall || g.keepLocked(hall) || !g.requirementsMet(this.owner, hall.def.keep.requires) || this.findThreat(ctx)) return false;
    if (g.canAfford(this.owner, hall.def.keep.cost)) return g.startKeep(hall);
    this.saving = this.canGather(ctx, hall.def.keep.cost);
    return this.saving;
  }

  /**
   * Guns for the towers, as long as one is left that can shoot at flyers. Bought
   * from what is left over: whoever stops training soldiers to save up for one loses.
   */
  manageTowers(ctx) {
    const g = this.game;
    const p = g.players[this.owner];
    if (this.saving || this.cfg.label === 'Easy' || ctx.army.length < 10 || this.underThreat) return;
    const plain = ctx.buildings.filter((b) => b.type === 'tower' && !b.constructing && b.tier === 1);
    if (plain.length < 2 || plain.some((b) => b.queue.length) || g.keepLocked(plain[0])) return;
    const { cost } = plain[0].def.keep;
    if (p.gold >= cost.gold + 150 && p.wood >= cost.wood + 100 && !g.refuseKeep(plain[0])) g.startKeep(plain[0]);
  }

  /** Whether what is missing for `cost` can still be had. If not, waiting for it is pointless. */
  canGather(ctx, cost) {
    const g = this.game;
    const p = g.players[this.owner];
    if ((cost.gold || 0) > p.gold && !this.pickMine(ctx)) return false;
    return (cost.wood || 0) <= p.wood || (ctx.workers.length > 0 && !!g.findTreeNear(ctx.middle.x, ctx.middle.y, ctx.workers[0], null, null, 18));
  }

  nextBuilding(ctx) {
    const g = this.game;
    const p = g.players[this.owner];
    const t = g.time;
    const n = (type) => this.count(ctx, type) + this.pendingBuilds(ctx, type);
    const room = (type) => !(this.noRoom[type] > t);
    const farmsInProgress = ctx.buildings.filter((b) => b.type === 'farm' && b.constructing).length + this.pendingBuilds(ctx, 'farm');
    const barracksCount = n('barracks');

    // Without a town hall there is neither gold nor lumber, nor anybody new to dig for it.
    if (n('townhall') === 0 && room('townhall')) {
      const mine = this.findExpansionMine(ctx);
      if (mine) return { type: 'townhall', priority: true, mine };
    }
    if (p.foodCap < MAX_FOOD && p.foodCap - p.food <= 2 + barracksCount && farmsInProgress === 0 && room('farm')) {
      return { type: 'farm', priority: true };
    }
    if (barracksCount === 0 && ctx.workers.length >= 5 && room('barracks')) return { type: 'barracks', priority: true };
    if (n('lumbermill') === 0 && this.count(ctx, 'barracks') > 0 && room('lumbermill')) return { type: 'lumbermill', priority: true };
    // By a lake with oil in it, a fleet is worth having once there is an army.
    const sails = this.overseas || (this.cfg.label !== 'Easy' && t > 240 && ctx.army.length >= 6 && this.oilNearby());
    if (sails && room('shipyard') && n('shipyard') === 0 && g.requirementsMet(this.owner, ['lumbermill'])) {
      return { type: 'shipyard', priority: true };
    }
    const left = ctx.mines.reduce((sum, m) => sum + m.gold, 0);
    const halls = n('townhall');
    const settling = halls - ctx.halls.length;
    const across = () => {
      const mine = !settling && halls < 6 && t > 300 && this.findColonyMine(ctx);
      return mine ? { type: 'townhall', priority: true, mine, overseas: true } : null;
    };
    if (left < 5000 && !(left < 3500 && this.findExpansionMine(ctx))) {
      const colony = across();
      if (colony) return colony;
    }
    if (n('blacksmith') === 0 && room('blacksmith') && g.requirementsMet(this.owner, ['barracks']) && ctx.army.length >= 4) {
      return { type: 'blacksmith', priority: false };
    }
    const armed = g.requirementsMet(this.owner, ['foundry']) ? 1 : 0; // one more, when they can have guns
    const towers = this.cfg.label === 'Hard' ? 2 + armed : this.cfg.label === 'Normal' ? 1 + armed : 0;
    if (n('tower') < towers && room('tower') && t > 200 && g.requirementsMet(this.owner, ['lumbermill'])) {
      return { type: 'tower', priority: false, near: this.rally };
    }
    if (barracksCount < (ctx.mines.length > 1 ? 3 : 2) && room('barracks') && this.cfg.label !== 'Easy' && t > 280 && p.gold > 350) {
      return { type: 'barracks', priority: false };
    }
    if (n('sanctum') === 0 && room('sanctum') && ctx.army.length >= 6 && g.requirementsMet(this.owner, ['keep'])) return { type: 'sanctum', priority: true };
    if (this.cfg.label !== 'Easy' && t > 420 && g.requirementsMet(this.owner, ['blacksmith'])) {
      // Oil is good for nothing but ships, and the better ones need a foundry.
      if (n('foundry') === 0 && room('foundry') && this.overseas && p.oil >= 500) return { type: 'foundry', priority: true };
    }
    if (this.cfg.label !== 'Easy' && t > 420 && ctx.army.length >= 6 && g.requirementsMet(this.owner, ['blacksmith'])) {
      if (n('foundry') === 0 && room('foundry') && p.gold > 350) return { type: 'foundry', priority: false };
      if (n('roost') === 0 && room('roost') && t > 600 && p.gold > 450 && g.requirementsMet(this.owner, ['foundry'])) return { type: 'roost', priority: false };
    }
    // Another mine, before the gold runs out; the ambitious don't wait for that.
    const eager = t > this.cfg.expand && ctx.mines.length < 2 && ctx.army.length >= 6;
    if ((left < 3500 || eager) && room('townhall') && !settling && halls < 6 && t > 300) {
      const next = this.findExpansionMine(ctx);
      if (next) return { type: 'townhall', priority: true, mine: next };
    }
    return t > this.cfg.expand + 240 && ctx.mines.length < 3 && ctx.army.length >= 8 ? across() : null;
  }

  findExpansionMine(ctx) {
    const g = this.game;
    let best = null;
    let bestD = Infinity;
    for (const b of g.buildings) {
      if (b.dead || b.type !== 'goldmine' || b.gold < 3000 || !this.onFoot(ctx, b.rect())) continue;
      if (ctx.halls.some((h) => rectRectDist(h.rect(), b.rect()) < 10) || this.isTaken(b)) continue;
      const d = rectDist(this.home.x, this.home.y, b.rect());
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    return best;
  }

  /**
   * Where a town hall has the shortest way to `mine`, on foot: there may be woods in between.
   * On another island, `from` is a tile there.
   */
  findHallSpot(ctx, mine, from = null) {
    const g = this.game;
    const walk = from ? { ground: g.onFoot(from.x, from.y) } : ctx;
    const { w } = g.map;
    const { size } = g.defs(this.owner).buildings.townhall;
    const REACH = 12;
    const ring = (r) => {
      const tiles = [];
      for (let y = r.y - 1; y <= r.y + r.h; y++) {
        for (let x = r.x - 1; x <= r.x + r.w; x++) {
          if ((x < r.x || y < r.y || x >= r.x + r.w || y >= r.y + r.h) && g.isPassable(x, y)) tiles.push([x, y]);
        }
      }
      return tiles;
    };
    // Steps from the mine, going outward.
    const steps = new Map();
    let edge = ring(mine.rect());
    for (const [x, y] of edge) steps.set(y * w + x, 0);
    for (let n = 1; n <= REACH && edge.length; n++) {
      const next = [];
      for (const [x, y] of edge) {
        for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
          const key = (y + dy) * w + x + dx;
          if (steps.has(key) || !g.isPassable(x + dx, y + dy)) continue;
          steps.set(key, n);
          next.push([x + dx, y + dy]);
        }
      }
      edge = next;
    }
    let best = null;
    let fewest = Infinity;
    for (let y = mine.y - REACH - size; y <= mine.y + mine.size + REACH; y++) {
      for (let x = mine.x - REACH - size; x <= mine.x + mine.size + REACH; x++) {
        const rect = { x, y, w: size, h: size };
        const n = ring(rect).reduce((min, [i, j]) => Math.min(min, steps.get(j * w + i) ?? Infinity), Infinity);
        if (n >= fewest) continue;
        const check = g.canPlace('townhall', this.owner, x, y);
        if ((!check.ok && check.reason !== 'units') || !this.onFoot(walk, rect)) continue;
        // On a small island there may be less room than one would like.
        if (!this.hasMargin(rect) && !(from && this.staysOpen(rect))) continue;
        fewest = n;
        best = { x, y };
      }
    }
    return best;
  }

  findBuildSpot(ctx, type, near) {
    const g = this.game;
    const { size } = g.defs(this.owner).buildings[type];
    const mines = g.buildings.filter((b) => !b.dead && b.type === 'goldmine');
    const halls = g.buildings.filter((b) => !b.dead && b.owner === this.owner && b.type === 'townhall');
    // Keep the lanes between halls and their mines clear.
    const lanes = [];
    for (const h of halls) {
      for (const m of mines) {
        if (rectRectDist(h.rect(), m.rect()) > 8) continue;
        const x0 = Math.min(h.x, m.x) - 1;
        const y0 = Math.min(h.y, m.y) - 1;
        const x1 = Math.max(h.x + h.size, m.x + m.size);
        const y1 = Math.max(h.y + h.size, m.y + m.size);
        lanes.push({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 });
      }
    }
    let tight = null;
    for (let r = 2; r <= 16; r++) {
      const candidates = [];
      for (let y = near.y - r; y <= near.y + r; y++) {
        for (let x = near.x - r; x <= near.x + r; x++) {
          if (Math.max(Math.abs(x - near.x), Math.abs(y - near.y)) !== r) continue;
          candidates.push({ x: x - Math.floor(size / 2), y: y - Math.floor(size / 2) });
        }
      }
      for (let i = candidates.length - 1; i > 0; i--) {
        const j = Math.floor(g.rng() * (i + 1));
        [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
      }
      for (const c of candidates) {
        const rect = { x: c.x, y: c.y, w: size, h: size };
        const check = g.canPlace(type, this.owner, c.x, c.y);
        if (!check.ok && check.reason !== 'units') continue;
        if (lanes.some((l) => rectRectDist(l, rect) === 0)) continue;
        if (mines.some((m) => rectRectDist(m.rect(), rect) < 3)) continue;
        const roomy = this.hasMargin(rect);
        if ((!roomy && (tight || !this.staysOpen(rect))) || !this.onFoot(ctx, rect)) continue;
        if (roomy) return c;
        tight = c;
      }
    }
    return tight;
  }

  /** Whether a building against the woods or another one closes no path: what is free around it hangs together. */
  staysOpen({ x, y, w, h }) {
    const ring = [];
    for (let i = 0; i <= w; i++) ring.push([x - 1 + i, y - 1]);
    for (let i = 0; i <= h; i++) ring.push([x + w, y - 1 + i]);
    for (let i = 0; i <= w; i++) ring.push([x + w - i, y + h]);
    for (let i = 0; i <= h; i++) ring.push([x - 1, y + h - i]);
    const free = ring.map(([i, j]) => this.game.isPassable(i, j));
    let gaps = 0;
    for (let i = 0; i < free.length; i++) if (free[i] && !free[(i + 1) % free.length]) gaps++;
    return gaps === 1 && free.filter(Boolean).length > w;
  }

  // A one-tile ring of open ground around a building keeps paths from sealing.
  hasMargin(rect) {
    const g = this.game;
    for (let y = rect.y - 1; y <= rect.y + rect.h; y++) {
      for (let x = rect.x - 1; x <= rect.x + rect.w; x++) {
        if (rectDist(x, y, rect) !== 1) continue;
        if (!g.isPassable(x, y)) return false;
      }
    }
    return true;
  }

  pickBuilder(ctx, spot) {
    let best = null;
    let bestD = Infinity;
    for (const u of ctx.workers) {
      if (u.hidden || u.dead) continue;
      if (u.order && (u.order.type === 'build' || u.order.type === 'construct')) continue;
      if (!this.game.canReach(u, spot) || this.colony?.ids.includes(u.id)) continue;
      const d = length2(u.tx - spot.x, u.ty - spot.y) + (u.carry ? 6 : 0);
      if (d < bestD) {
        bestD = d;
        best = u;
      }
    }
    return best;
  }

  // ---- military ---------------------------------------------------------

  findThreat(ctx) {
    const g = this.game;
    let best = null;
    let bestD = Infinity;
    for (const e of g.units) {
      if (e.dead || e.hidden || !g.isHostile(this, e) || e.moves === 'sea') continue;
      if (e.moves === 'land' && !g.canReach(this.walker, e.rect())) continue;
      for (const b of ctx.buildings) {
        const d = rectDist(e.tx, e.ty, b.rect());
        if (d <= 10 && d < bestD) {
          bestD = d;
          best = e;
        }
      }
    }
    return best;
  }

  /** The middle of our building nearest to `e`. */
  nearestOwn(ctx, e) {
    let best = null;
    let bestD = Infinity;
    for (const b of ctx.buildings) {
      const d = rectDist(e.tx, e.ty, b.rect());
      if (d < bestD && !b.def.site) {
        bestD = d;
        best = b;
      }
    }
    return best ? this.game.centerTile(best) : this.home;
  }

  /** The nearest enemy to a spot; with `unit`, the nearest one it can get at. */
  pickAttackTarget(from, unit = null) {
    const g = this.game;
    const range = unit ? unit.def.range : 1;
    let best = null;
    let bestD = Infinity;
    for (const b of g.buildings) {
      // Walls are no goal, unless somebody shuts us in with them.
      if (b.def.wall && rectDist(this.home.x, this.home.y, b.rect()) > 14) continue;
      if (b.dead || b.invincible || !g.isHostile(this, b) || (unit && !g.canReach(unit, b.rect(), range))) continue;
      const d = rectDist(from.x, from.y, b.rect());
      if (d < bestD) {
        bestD = d;
        best = g.centerTile(b);
      }
    }
    if (best) return best;
    for (const u of g.units) {
      if (u.dead || u.hidden || !g.isHostile(this, u) || !g.makesOut(this.owner, u) || (unit && (!g.canHit(unit, u) || !g.canReach(unit, u.rect(), range)))) continue;
      const d = length2(u.tx - from.x, u.ty - from.y);
      if (d < bestD) {
        bestD = d;
        best = { x: u.tx, y: u.ty };
      }
    }
    return best;
  }

  manageArmy(ctx) {
    const g = this.game;
    const visible = ctx.army.filter((u) => !u.hidden);
    const threat = this.findThreat(ctx);
    this.underThreat = !!threat;

    if (threat) {
      // Everyone not already on a wave rushes home to defend.
      const defenders = visible.filter((u) => (!this.waveIds.has(u.id) || rectDist(u.tx, u.ty, threat.rect()) < 16) && (u.moves === 'air' || g.map.region(u.tx, u.ty) === g.map.region(this.home.x, this.home.y)));
      const idle = defenders.filter((u) => !u.order || u.order.type === 'move');
      // A flyer may hover where nobody can walk to: then they gather below what it is after.
      const at = g.canReach(this.walker, threat.rect(), 0) ? { x: threat.tx, y: threat.ty } : this.nearestOwn(ctx, threat);
      g.commandMove(idle, at.x, at.y, true);
      // Desperate times: peasants fight back when there is no army.
      if (defenders.length === 0) {
        const near = ctx.workers.filter((u) => !u.hidden && !u.carry && length2(u.tx - threat.tx, u.ty - threat.ty) < 6);
        for (const u of near) if (!u.order || u.order.type !== 'attack') g.commandAttack([u], threat);
      }
    }

    // Tidy up the active wave.
    for (const id of [...this.waveIds]) {
      const u = g.get(id);
      if (!u || u.dead) this.waveIds.delete(id);
    }
    // A few stragglers don't hold up the next wave for ever.
    if (this.attacking && g.time - this.waveSince > (this.waveIds.size < 4 ? 240 : 600)) this.waveIds.clear();
    if (this.attacking && this.waveIds.size === 0) {
      this.attacking = false;
      this.wave++;
      this.nextAttackTime = g.time + 45;
    }
    const helping = this.helping();
    if (this.attacking) {
      for (const id of this.waveIds) {
        const u = g.get(id);
        if (!u || u.hidden || !u.isIdle() || helping.has(id)) continue;
        const target = this.pickAttackTarget({ x: u.tx, y: u.ty }, u);
        if (target) g.commandMove([u], target.x, target.y, true);
        else this.waveIds.delete(id); // done here
      }
    }

    if (threat) return;
    const island = g.map.region(this.home.x, this.home.y);
    const boarding = new Set(this.landing ? [...this.landing.ids, ...this.landing.flyers] : []);
    const home = visible.filter((u) => !this.waveIds.has(u.id) && !boarding.has(u.id) && !helping.has(u.id) && (u.moves === 'air' || g.map.region(u.tx, u.ty) === island));
    for (const u of home) {
      if (u.isIdle() && length2(u.tx - this.rally.x, u.ty - this.rally.y) > 5) {
        g.commandMove([u], this.rally.x, this.rally.y);
      }
    }
    if (!ctx.halls.length && !ctx.workers.length) {
      // The town is gone and won't come back: everyone goes down fighting.
      for (const u of visible) {
        if (!u.isIdle() || boarding.has(u.id) || helping.has(u.id)) continue;
        const target = this.pickAttackTarget({ x: u.tx, y: u.ty }, u);
        if (target) g.commandMove([u], target.x, target.y, true);
      }
    }
    const waveSize = this.waveSize(ctx);
    if (!this.attacking && !this.landing && g.time >= this.nextAttackTime && home.length >= waveSize) {
      if (this.overseas) return this.startLanding(ctx, home);
      const target = this.pickAttackTarget(this.home);
      if (!target) return;
      this.launch(home);
      g.commandMove(home, target.x, target.y, true);
    }
  }

  /** Somebody else's walls in our town: whoever is at home takes them down, one after the other, and a few workers help if the mine is walled in. */
  manageWalls(ctx) {
    const g = this.game;
    if (this.underThreat || !ctx.halls.length) return;
    const walls = g.buildings.filter((b) => b.def.wall && !b.dead && g.isHostile(this, b) && rectDist(this.home.x, this.home.y, b.rect()) <= 14);
    if (!walls.length) return;
    const free = (u) => !u.hidden && u.moves === 'land' && !u.isBomb && u.canAttack() && !this.waveIds.has(u.id) && u.order?.type !== 'attack';
    const crew = ctx.army.filter((u) => free(u) && (u.isIdle() || u.order?.type === 'move')).slice(0, 8);
    const mine = g.nearestMine(this.home.x, this.home.y, 14);
    const fence = mine ? walls.filter((b) => rectRectDist(b.rect(), mine.rect()) <= 3) : [];
    if (crew.length < 3 && fence.length > 3) {
      const busy = ctx.workers.filter((u) => u.order?.type === 'attack').length;
      crew.push(...ctx.workers.filter((u) => free(u) && !u.carry && u.order?.type !== 'build' && u.order?.type !== 'construct').slice(0, Math.max(0, 5 - busy)));
    }
    const near = (b) => rectDist(this.home.x, this.home.y, b.rect());
    const first = (fence.length ? fence : walls).reduce((a, b) => (near(b) < near(a) ? b : a));
    if (crew.length) g.commandAttack(crew, first);
  }

  /** Powder barrows go for a crowd close by, or for the nearest building: towers rather than farms. */
  manageBombs(ctx) {
    const g = this.game;
    for (const u of ctx.army) {
      if (!u.isBomb || u.hidden || !u.canAttack() || u.order?.type === 'attack' || u.order?.type === 'board') continue;
      let best = null;
      let bestScore = Infinity;
      for (const b of g.buildings) {
        if (b.dead || b.invincible || b.def.wall || !g.isHostile(this, b)) continue;
        const d = rectDist(u.tx, u.ty, b.rect());
        const score = d + (b.canAttack() ? 0 : b.type === 'farm' ? 6 : 3);
        if (d > 11 || score >= bestScore || !g.canReach(u, b.rect())) continue;
        // Two are enough for one building.
        if (ctx.army.filter((o) => o !== u && o.isBomb && o.order?.target === b.id).length > 1) continue;
        bestScore = score;
        best = b;
      }
      for (const e of g.units) {
        if (e.dead || e.hidden || e.moves !== 'land' || !g.isHostile(this, e)) continue;
        const d = rectDist(u.tx, u.ty, e.rect());
        if (d > 6 || d >= bestScore) continue;
        const crowd = g.units.filter((o) => !o.dead && !o.hidden && o.moves === 'land' && o.isMilitary && g.isHostile(this, o) && rectDist(o.tx, o.ty, e.rect()) <= 1).length;
        if (crowd < 3 || !g.canReach(u, e.rect())) continue;
        bestScore = d;
        best = e;
      }
      if (best) g.commandAttack([u], best);
    }
  }

  // Waves grow. Without a mine, gold is slow to come and they stay smaller; when
  // there is nothing left to earn any with, whoever is left goes.
  waveSize(ctx) {
    const size = this.cfg.wave + this.wave * this.cfg.waveGrowth;
    const spent = this.game.players[this.owner].gold < 400 && !this.pickMine(ctx);
    return ctx.broke ? 1 : Math.min(size, !spent ? 40 : ctx.workers.length > 3 ? 14 : 3);
  }

  // ---- at sea -------------------------------------------------------------

  oilNearby() {
    const { x, y } = this.home;
    return this.game.buildings.some((b) => !b.dead && b.type === 'oilpatch' && length2(b.x - x, b.y - y) < 45);
  }

  // A spot on the home coast with room for ships to leave.
  findShoreSpot(ctx) {
    const g = this.game;
    for (let r = 4; r <= 26; r++) {
      const fits = [];
      for (let y = this.home.y - r; y <= this.home.y + r; y++) {
        const edge = Math.abs(y - this.home.y) === r;
        for (let x = this.home.x - r; x <= this.home.x + r; x += edge ? 1 : 2 * r) {
          if (g.canPlace('shipyard', this.owner, x, y).ok && this.onFoot(ctx, { x, y, w: 3, h: 3 })) fits.push({ x, y });
        }
      }
      if (fits.length) return g.rng.pick(fits);
    }
    return null;
  }

  // ---- helping an ally --------------------------------------------------------

  /** An ally points at a spot: whoever can get there goes, and stays for a while. */
  answer(from, x, y) {
    const g = this.game;
    this.call = null;
    const helpers = this.helpers(x, y);
    const { name } = g.players[this.owner];
    if (this.underThreat) return g.message(from, `${name}: We are under attack ourselves!`);
    if (!helpers.length) return g.message(from, `${name}: We have nobody who could get there.`);
    this.call = { ids: helpers.map((u) => u.id), until: g.time + 90 };
    g.commandMove(helpers, x, y, true);
    return g.message(from, `${name}: On our way!`);
  }

  /** Soldiers and ships that aren't busy with a landing and can get close to a spot. */
  helpers(x, y) {
    const g = this.game;
    const away = new Set(this.landing ? [...this.landing.ids, ...this.landing.flyers] : []);
    const spot = { x, y, w: 1, h: 1 };
    return g.units.filter((u) => u.owner === this.owner && !u.dead && !u.hidden && u.canAttack() && u.isMilitary && !u.isBomb && u.order?.type !== 'hold' && !away.has(u.id) && g.canReach(u, spot, u.moves === 'sea' ? 6 : 3));
  }

  /** Whoever went to help. They are free again when the time is up or the town at home needs them. */
  helping() {
    if (this.call && (this.game.time > this.call.until || this.underThreat)) this.call = null;
    return new Set(this.call?.ids);
  }

  manageSea(ctx) {
    const yards = ctx.buildings.filter((b) => b.type === 'shipyard' && !b.constructing);
    this.needShips = false;
    const afloat = ctx.units.filter((u) => u.moves === 'sea' && !u.hidden);
    if (!yards.length && !afloat.length) {
      // With the ferry gone, so is the colony.
      if (this.colony) this.runColony(ctx);
      return;
    }
    const tankers = ctx.units.filter((u) => u.isTanker);
    const transports = ctx.units.filter((u) => u.isTransport);
    const warships = afloat.filter((u) => u.isMilitary);
    if (yards.length) {
      this.manageOil(ctx, yards[0], tankers);
      this.manageShipyard(ctx, yards[0], tankers, transports, warships);
    }
    this.manageScouts(ctx, afloat, yards);
    this.manageNavy(ctx, yards[0], warships);
    if (this.colony) this.runColony(ctx);
    if (this.landing) this.runLanding(ctx, yards[0], warships);
    else this.fetchStrays(ctx);
  }

  // ---- colonies -------------------------------------------------------------

  /** A ferry with nothing to do. */
  freeFerry(ctx) {
    return ctx.units.find((u) => u.isTransport && u.isIdle() && !u.hidden && !u.cargo.length && u.id !== this.colony?.ship && !this.landing?.ships.includes(u.id));
  }

  /** The nearest mine on another island that nobody lives off, if somebody could be sent there now. */
  findColonyMine(ctx) {
    const g = this.game;
    if (this.cfg.label === 'Easy' || this.colony || this.underThreat || g.time < this.nextColony || ctx.workers.length < 7) return null;
    const ferry = this.freeFerry(ctx);
    if (!ferry) return null;
    let best = null;
    let bestD = Infinity;
    for (const b of g.buildings) {
      if (b.dead || b.type !== 'goldmine' || b.gold < 5000 || this.noRoom[b.id] > g.time || g.canReach(this.walker, b.rect()) || this.isTaken(b) || this.isUnsafe(b)) continue;
      const d = rectDist(this.home.x, this.home.y, b.rect());
      const c = g.centerTile(b);
      if (d >= bestD || !g.berth(ferry, c.x, c.y)) continue;
      bestD = d;
      best = b;
    }
    return best;
  }

  /** Whether enemy soldiers stand near a place. */
  isUnsafe(place) {
    const g = this.game;
    return g.units.some((u) => !u.dead && !u.hidden && u.isMilitary && g.isHostile(this, u) && g.makesOut(this.owner, u) && rectDist(u.tx, u.ty, place.rect()) < 9);
  }

  startColony(ctx, mine) {
    const g = this.game;
    const ship = this.freeFerry(ctx);
    const hands = ctx.workers.filter((u) => !u.hidden && !u.carry && (!u.order || u.order.type === 'harvest') && g.canReach(this.walker, u.rect()));
    hands.sort((u, v) => length2(u.tx - ship.tx, u.ty - ship.ty) - length2(v.tx - ship.tx, v.ty - ship.ty) || u.id - v.id);
    const crew = hands.slice(0, Math.min(4, ship.def.cargo));
    if (crew.length < 2) return;
    const c = g.centerTile(mine);
    if (!this.findHallSpot(ctx, mine, g.footing(c.x, c.y))) {
      this.noRoom[mine.id] = g.time + 300;
      return;
    }
    this.colony = { phase: 'board', mine: mine.id, ship: ship.id, ids: crew.map((u) => u.id), since: g.time };
    this.saving = true;
    g.commandBoard(crew, ship);
  }

  /** The town hall of a colony, even if it is still being built. */
  founded({ mine }) {
    const g = this.game;
    const at = g.get(mine);
    return at && g.buildings.find((b) => !b.dead && b.type === 'townhall' && b.owner === this.owner && rectRectDist(b.rect(), at.rect()) < 14);
  }

  runColony(ctx) {
    const g = this.game;
    const { colony } = this;
    const alive = (id) => {
      const u = g.get(id);
      return u && !u.dead ? u : null;
    };
    const ship = alive(colony.ship);
    const mine = alive(colony.mine);
    const crew = colony.ids.map(alive).filter(Boolean);
    const waited = g.time - colony.since;
    const next = (phase) => Object.assign(colony, { phase, since: g.time });
    // Whoever is still aboard is brought home by fetchStrays, and so is whoever got stuck out there.
    const giveUp = () => {
      this.colony = null;
      this.nextColony = g.time + 120;
    };
    if (!crew.length || !mine || mine.gold <= 0 || this.isTaken(mine)) return giveUp();
    const hall = this.founded(colony);
    if (hall && !hall.constructing) {
      this.colony = null;
      return;
    }
    const aboard = crew.filter((u) => ship?.cargo.includes(u.id));
    const at = g.centerTile(mine);
    if (colony.phase === 'board') {
      if (!ship) return giveUp();
      const late = crew.filter((u) => !aboard.includes(u));
      if (late.length && waited < 60) {
        const stray = late.filter((u) => u.order?.type !== 'board' && !u.hidden);
        if (stray.length) g.commandBoard(stray, ship);
        return;
      }
      if (aboard.length < 2) return giveUp();
      colony.ids = aboard.map((u) => u.id);
      next('sail');
      g.commandUnload([ship], at.x, at.y);
      return;
    }
    const ashore = crew.filter((u) => !u.hidden && g.canReach(u, mine.rect()));
    if (colony.phase === 'sail') {
      if (ashore.length && !aboard.length) {
        next('found');
        if (ship) g.commandMove([ship], this.shipHome(ctx).x, this.shipHome(ctx).y);
      } else if (!ship || waited > 180) return giveUp();
      else if (ship.isIdle()) g.commandUnload([ship], at.x, at.y);
      return;
    }
    if (hall || crew.some((u) => u.order?.type === 'build')) return;
    if (waited > 240 || !ashore.length || this.isUnsafe(mine)) return giveUp();
    if (!g.canAfford(this.owner, g.defs(this.owner).buildings.townhall.cost)) return;
    const spot = this.findHallSpot(ctx, mine, { x: ashore[0].tx, y: ashore[0].ty });
    if (!spot) return giveUp();
    g.commandBuild(ashore[0], 'townhall', spot.x, spot.y);
  }

  /** Where ships wait. */
  shipHome(ctx) {
    const yard = ctx.buildings.find((b) => b.type === 'shipyard' && !b.constructing);
    return yard ? this.game.centerTile(yard) : this.home;
  }

  manageOil(ctx, yard, tankers) {
    const g = this.game;
    const rigs = ctx.buildings.filter((b) => b.type === 'oilplatform');
    const building = tankers.some((u) => u.order && u.order.type === 'build') || rigs.some((b) => b.constructing);
    const want = g.time > 600 && this.cfg.label !== 'Easy' ? 2 : 1;
    for (const u of tankers) {
      if (!u.isIdle()) continue;
      if (!building && rigs.length < want && g.canAfford(this.owner, g.defs(this.owner).buildings.oilplatform.cost)) {
        const patch = this.nearestPatch(yard, u);
        if (patch) {
          g.commandBuild(u, 'oilplatform', patch.x, patch.y);
          return;
        }
      }
      if (u.carry) g.commandReturn([u]);
      else {
        const rig = g.nearestRig(u);
        if (rig) g.commandHarvestOil([u], rig);
      }
    }
  }

  nearestPatch(yard, tanker) {
    const g = this.game;
    let best = null;
    let bestD = 45;
    for (const b of g.buildings) {
      if (b.dead || b.type !== 'oilpatch' || !g.canReach(tanker, b.rect())) continue;
      if (g.buildings.some((e) => !e.dead && e.canAttack() && g.isHostile(this, e) && rectRectDist(e.rect(), b.rect()) <= e.def.attack.range)) continue;
      const d = rectRectDist(yard.rect(), b.rect());
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    return best;
  }

  fleetWanted() {
    if (!this.overseas) return 2;
    return this.cfg.label === 'Easy' ? 2 : this.cfg.label === 'Normal' ? 4 : 6;
  }

  manageShipyard(ctx, yard, tankers, transports, warships) {
    const g = this.game;
    const settling = this.colony && !this.founded(this.colony);
    const wants = (type) => {
      if (settling) return;
      this.needShips = !g.canAfford(this.owner, g.defs(this.owner).units[type].cost);
      if (!yard.queue.length && !this.needShips) g.train(yard, type);
    };
    const rigs = ctx.buildings.filter((b) => b.type === 'oilplatform');
    if (tankers.length < (rigs.length ? 1 + rigs.length : 1)) {
      return wants('tanker');
    }
    const waveSize = this.waveSize(ctx);
    // A big army waiting at home calls for more ferries.
    const crowd = ctx.army.filter((u) => u.moves === 'land' && !u.hidden).length;
    // Against what is left at sea, ferries are of no use.
    const wantTransports = this.overseas && this.pickBeachhead() ? Math.min(5, Math.max(Math.min(3, Math.ceil(waveSize / 6)), Math.floor(crowd / 8))) : 0;
    if (transports.length < wantTransports && ctx.army.length >= waveSize * 0.5) {
      return wants('transport');
    }
    if (this.saving || g.players[this.owner].oil < 120) return;
    const big = warships.filter((u) => u.type === 'battleship').length;
    const divers = warships.filter((u) => u.def.submerged).length;
    if (big * 3 < warships.length && g.requirementsMet(this.owner, ['foundry']) && g.players[this.owner].oil >= 350) wants('battleship');
    else if (this.cfg.label !== 'Easy' && divers * 3 < warships.length && g.requirementsMet(this.owner, ['foundry']) && g.players[this.owner].oil >= 220) wants('diver');
    else if (warships.length < this.fleetWanted() + this.wave) wants('destroyer');
  }

  /** Boats under water can only be fought by those who see them: somebody looks out for the ships and yards. */
  manageScouts(ctx, afloat, yards) {
    const g = this.game;
    const scouts = ctx.units.filter((u) => u.def.scout);
    const works = ctx.buildings.find((b) => b.type === 'foundry' && !b.constructing);
    const hunted = () => g.units.some((u) => !u.dead && u.def.submerged && g.isHostile(this, u));
    if (!scouts.length && works && !works.queue.length && !this.saving && this.cfg.label !== 'Easy' && hunted()) g.train(works, 'scout');
    if (!scouts.length) return;
    // With the warships when there are any, else with the tankers and ferries, else over the yard.
    const leader = afloat.find((u) => u.isMilitary && !u.def.submerged) || afloat.find((u) => !u.def.submerged) || yards[0];
    if (!leader) return;
    for (const u of scouts) if (u.isIdle() && rectRectDist(u.rect(), leader.rect()) > 3) u.setOrder(g, { type: 'move', target: leader.id, range: 2 });
  }

  manageNavy(ctx, yard, warships) {
    const g = this.game;
    if (!warships.length) return;
    // Enemy ships near our coast, platforms or tankers come first.
    const ours = [...ctx.buildings, ...ctx.units.filter((u) => u.moves === 'sea' && !u.isMilitary)];
    let threat = null;
    let bestD = 13;
    for (const e of g.units) {
      if (e.dead || e.hidden || e.moves !== 'sea' || !g.isHostile(this, e) || !g.makesOut(this.owner, e)) continue;
      for (const o of ours) {
        const d = rectRectDist(o.rect(), e.rect());
        if (d < bestD) {
          bestD = d;
          threat = e;
        }
      }
    }
    if (threat) {
      const free = warships.filter((u) => !u.order || u.order.type === 'move');
      g.commandMove(free, threat.tx, threat.ty, true);
      return;
    }
    const helping = this.helping();
    const idle = warships.filter((u) => u.isIdle() && !helping.has(u.id));
    if (idle.length >= (ctx.halls.length ? Math.max(2, this.fleetWanted() - 1) : 1) && g.time >= this.nextRaid) {
      const target = this.pickSeaTarget(idle.find((u) => !u.def.afloat) || idle[0]);
      this.nextRaid = g.time + 60;
      if (target) g.commandAttack(idle, target);
      return;
    }
    if (!yard) return;
    const c = g.centerTile(yard);
    for (const u of idle) if (length2(u.tx - c.x, u.ty - c.y) > 14 && g.time < this.nextRaid - 20) g.commandMove([u], c.x, c.y);
  }

  // Something of the enemy's within reach of a ship's guns: rigs and ships first.
  pickSeaTarget(ship) {
    const g = this.game;
    let best = null;
    let bestD = Infinity;
    for (const e of [...g.buildings, ...g.units]) {
      if (e.dead || e.hidden || e.invincible || e.def.wall || !g.isHostile(this, e) || (e.kind === 'unit' && e.moves !== 'sea')) continue;
      if (!g.canHit(ship, e) || !g.makesOut(this.owner, e)) continue;
      if (!g.canReach(ship, e.rect(), ship.def.range)) continue;
      const d = rectDist(ship.tx, ship.ty, e.rect()) + (e.kind === 'unit' || e.def.site ? 0 : 15) + (e.canAttack() ? 10 : 0);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  // The nearest enemy building on dry land, or whoever is left standing there.
  pickBeachhead() {
    const g = this.game;
    let best = null;
    let bestD = Infinity;
    for (const e of [...g.buildings, ...g.units]) {
      if (e.dead || e.hidden || e.def.wall || !g.isHostile(this, e) || e.def.site || (e.kind === 'unit' && e.moves !== 'land')) continue;
      const d = rectDist(this.home.x, this.home.y, e.rect()) + (e.kind === 'unit' ? 1000 : 0);
      if (d < bestD) {
        bestD = d;
        best = g.centerTile(e);
      }
    }
    return best;
  }

  // Fetches soldiers left behind on some other island.
  fetchStrays(ctx) {
    const g = this.game;
    const ships = ctx.units.filter((u) => u.isTransport && u.isIdle() && u.id !== this.colony?.ship);
    const full = ships.filter((s) => s.cargo.length);
    if (full.length) g.commandUnload(full, this.home.x, this.home.y);
    const ship = ships.find((s) => !s.cargo.length);
    if (!ship) return;
    const island = g.map.region(this.home.x, this.home.y);
    // Workers who have a town hall where they are belong there.
    const lives = new Set(ctx.buildings.filter((b) => b.type === 'townhall').map((b) => g.map.region(b.x, b.y)));
    const lost = ctx.workers.filter((u) => !u.hidden && !this.colony?.ids.includes(u.id) && !lives.has(g.map.region(u.tx, u.ty)));
    const away = [...ctx.army, ...lost];
    const stray = away.find((u) => u.moves === 'land' && u.isIdle() && !this.waveIds.has(u.id) && g.map.region(u.tx, u.ty) !== island);
    if (!stray) return;
    const near = away.filter((u) => u.moves === 'land' && u.isIdle() && length2(u.tx - stray.tx, u.ty - stray.ty) < 12 && g.map.region(u.tx, u.ty) === g.map.region(stray.tx, stray.ty));
    g.commandBoard(near, ship);
  }

  startLanding(ctx, home) {
    const g = this.game;
    if (!this.pickBeachhead()) return;
    const ships = ctx.units.filter((u) => u.isTransport && !u.hidden && !u.cargo.length && u.id !== this.colony?.ship);
    const flyers = home.filter((u) => u.moves === 'air');
    if (!ships.length) {
      // No transport yet, but whoever has wings needs none.
      if (flyers.length >= 4) this.launch(flyers);
      return;
    }
    const seats = ships.reduce((n, s) => n + s.def.cargo, 0);
    const walkers = home.filter((u) => u.moves === 'land').slice(0, seats);
    if (walkers.length < Math.min(4, seats, this.waveSize(ctx))) return;
    this.landing = { phase: 'board', ids: walkers.map((u) => u.id), flyers: flyers.map((u) => u.id), ships: ships.map((s) => s.id), since: g.time };
  }

  launch(units) {
    if (units.length && !this.attacking) {
      this.attacking = true;
      this.waveSince = this.game.time;
    }
    for (const u of units) this.waveIds.add(u.id);
  }

  runLanding(ctx, yard, warships) {
    const g = this.game;
    const { landing } = this;
    const alive = (id) => {
      const u = g.get(id);
      return u && !u.dead ? u : null;
    };
    const ships = landing.ships.map(alive).filter(Boolean);
    const troops = landing.ids.map(alive).filter(Boolean);
    if (!ships.length || !troops.length) {
      return this.endLanding(troops.filter((u) => !u.hidden));
    }
    const aboard = troops.filter((u) => u.hidden);
    const waited = g.time - landing.since;
    if (landing.phase === 'board') {
      const ashore = troops.filter((u) => !u.hidden);
      if (ashore.length && waited < 50) {
        let queue = ashore.filter((u) => u.isIdle() || u.order?.type === 'move');
        for (const s of ships) {
          const coming = ashore.filter((u) => u.order?.type === 'board' && u.order.target === s.id).length;
          const room = s.def.cargo - s.cargo.length - coming;
          if (room > 0 && queue.length) {
            g.commandBoard(queue.slice(0, room), s);
            queue = queue.slice(room);
          }
        }
        return;
      }
      if (!aboard.length) return this.endLanding([]);
      const target = this.pickBeachhead();
      if (!target) return this.endLanding([]);
      landing.phase = 'sail';
      landing.since = g.time;
      landing.ids = aboard.map((u) => u.id);
      landing.target = target;
      g.commandUnload(ships, target.x, target.y);
      this.launch(landing.flyers.map(alive).filter(Boolean));
      const escort = warships.filter((u) => u.isIdle());
      if (escort.length) {
        const at = g.findLanding(escort[0], target.x, target.y);
        if (at) g.commandMove(escort, at.x, at.y, true);
      }
      return;
    }
    // Under way: whoever is ashore joins the attack.
    this.launch(troops.filter((u) => !u.hidden));
    if (!aboard.length || waited > 150) {
      if (aboard.length) g.commandUnload(ships, this.home.x, this.home.y);
      this.endLanding([]);
      const c = yard ? g.centerTile(yard) : this.home;
      g.commandMove(ships.filter((s) => !s.cargo.length), c.x, c.y);
      return;
    }
    const lost = ships.filter((s) => s.cargo.length && s.isIdle());
    if (lost.length) g.commandUnload(lost, landing.target.x, landing.target.y);
  }

  endLanding(troops) {
    this.landing = null;
    this.nextAttackTime = this.game.time + 45;
    this.launch(troops);
  }
}
