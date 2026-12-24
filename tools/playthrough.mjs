// Plays the campaign from the player's seat, with real fights and no cheats, to see
// whether the missions can be won and how long they take.
//
//   node tools/playthrough.mjs                         every mission, on normal
//   node tools/playthrough.mjs h2,l3 easy,hard 1,2,3   some missions, levels and random seeds
//   VERBOSE=1 node tools/playthrough.mjs o1            what happens and when
//   DAWDLE=20 node tools/playthrough.mjs o1            a player who takes 20 s to look around at every stop
//
// The town is run by the game's own computer player; the heroes, the landings and
// whatever else a mission asks for follow the scripts below. They give the same orders
// as a person, once a second at most. This is a middling player: on easy it should win
// always, on normal most of the time, on hard now and then.

import { DIFFICULTY, STEP, TALE_LEVELS } from '../src/config.js';
import { Game } from '../src/game.js';
import { checkScenario } from '../src/scenario.js';
import { humanMissions } from '../src/campaign/humans.js';
import { looseMissions } from '../src/campaign/loose.js';
import { orcMissions } from '../src/campaign/orcs.js';

const MISSIONS = { ...humanMissions, ...orcMissions, ...looseMissions };
const YOU = 0;
const { VERBOSE, DAWDLE } = process.env;

const isHero = (u) => u.def.hero;
const isSoldier = (u) => u.isMilitary && u.moves === 'land' && !u.def.hero && !u.hidden && !u.isBomb;
const near = (e, c, tiles) => Math.max(Math.abs((e.tx ?? e.x) - c.x), Math.abs((e.ty ?? e.y) - c.y)) <= tiles;
const alive = (list) => list.filter((e) => !e.dead);

class Play {
  constructor(id, difficulty, seed) {
    const { scenario } = checkScenario(MISSIONS[id]());
    // The same as startMission in main.js.
    const levels = Object.keys(DIFFICULTY);
    const tale = TALE_LEVELS[difficulty];
    const players = scenario.players.map((p) => ({
      difficulty: levels[Math.max(0, Math.min(levels.length - 1, levels.indexOf(p.difficulty) + tale.shift))],
      might: p.team === scenario.players[YOU].team ? 100 : tale.might,
    }));
    this.game = new Game({ scenario, players, seed, localPlayer: YOU, difficulty });
    this.difficulty = difficulty;
    this.heard = [];
    this.close = 1; // how near a hero came to falling
    this.taken = new Set(); // units that follow the script and not the town
  }

  get time() {
    return this.game.time;
  }
  get over() {
    return this.game.winner !== null;
  }
  get purse() {
    return this.game.players[YOU];
  }

  note(...words) {
    if (VERBOSE) console.log(`  ${String(Math.round(this.time)).padStart(5)} s`, ...words);
  }

  // ---- looking around

  mine(which = () => true) {
    return this.game.units.filter((u) => !u.dead && u.owner === YOU && (typeof which === 'string' ? u.type === which : which(u)));
  }
  foes() {
    return this.game.units.filter((u) => !u.dead && !u.hidden && !u.peaceful && u.owner > 0 && !this.game.isAlly(YOU, u.owner));
  }
  built(type, owner = YOU) {
    return this.game.buildings.filter((b) => !b.dead && b.complete && b.owner === owner && (!type || b.type === type));
  }
  spot(place) {
    return typeof place === 'string' ? this.game.triggers.center(place) : place;
  }

  // ---- giving orders

  order(units, command) {
    const ids = alive(units).map((u) => u.id);
    return ids.length > 0 && this.game.issue(YOU, { ids, ...command });
  }
  walk(units, place, attack = false) {
    const { x, y } = this.spot(place);
    return this.order(units, { t: 'move', x, y, attack });
  }
  attack(units, place) {
    return this.walk(units, place, true);
  }
  /** Trains one more unless there are `most` already. */
  train(at, type, most) {
    const b = this.built(at).find((x) => !x.queue.length);
    if (b && this.mine(type).length < most) this.game.issue(YOU, { t: 'train', id: b.id, type });
  }

  // ---- letting time pass

  /** Runs until wanted() is true; each() has its say once a second. */
  until(wanted, seconds, each = null) {
    const end = this.time + seconds;
    for (let tick = 0; !this.over && this.time < end; tick++) {
      if (tick % 60 === 0) {
        each?.();
        if (wanted()) return true;
      }
      this.game.update(STEP);
      for (const e of this.game.events) {
        if (e.owner !== YOU) continue;
        if (e.type === 'talk') {
          this.heard.push(e.clip);
          this.note('talk', e.clip);
        }
      }
      this.game.events.length = 0;
      for (const h of this.mine(isHero)) this.close = Math.min(this.close, h.hp / h.maxHp);
    }
    return wanted();
  }
  wait(seconds) {
    this.until(() => false, seconds);
  }

  /** Marches somewhere, fighting whoever is in the way, and waits until everybody has arrived. */
  march(who, place, seconds, tiles = 5) {
    const c = this.spot(place);
    const go = () => this.attack(who().filter((u) => u.isIdle() && !near(u, c, tiles)), c);
    this.attack(who(), c);
    return this.until(() => who().every((u) => near(u, c, tiles)), seconds, go);
  }

  /** Lets the computer player run the town and its defense. */
  town({ waves = true } = {}) {
    const { gatherBonus } = this.purse;
    this.game.addAI(YOU, this.difficulty === 'easy' ? 'easy' : 'normal');
    Object.assign(this.purse, { controller: 'human', gatherBonus });
    const ai = this.game.ai.find((a) => a.owner === YOU);
    const { launch } = ai;
    // Heroes are for the script. And whoever has been called up no longer answers to the town.
    ai.launch = (units) => launch.call(ai, units.filter((u) => !isHero(u)));
    const free = (u) => !this.taken.has(u.id);
    for (const job of ['manageWorkers', 'manageArmy', 'manageRepairs', 'manageSea']) {
      const own = ai[job];
      ai[job] = (ctx) => own.call(ai, Object.assign(ctx, { units: ctx.units.filter(free), army: ctx.army.filter(free), workers: ctx.workers.filter(free) }));
    }
    const { startLanding } = ai;
    ai.startLanding = waves ? (ctx, home) => startLanding.call(ai, ctx, home.filter((u) => !isHero(u))) : () => {};
    if (!waves) ai.nextAttackTime = Infinity;
    return ai;
  }

  take(units) {
    for (const u of units) this.taken.add(u.id);
    return units;
  }
  army() {
    return this.mine(isSoldier).filter((u) => !this.taken.has(u.id));
  }
  /** Hurt heroes go home. */
  careful(home) {
    const c = this.spot(home);
    this.walk(this.mine((u) => isHero(u) && !u.hidden && u.hp < u.maxHp / 2 && !near(u, c, 4)), c);
  }

  /** Takes people across the water, in as many trips as it needs. */
  ferry(people, place, { seconds = 600, each = null } = {}) {
    const c = this.spot(place);
    const end = this.time + seconds;
    const sail = (ships) => this.order(ships, { t: 'unload', x: c.x, y: c.y });
    while (!this.over && this.time < end) {
      const waiting = alive(people).filter((u) => !u.hidden && !near(u, c, 14));
      if (!waiting.length) return;
      const going = [];
      for (const s of this.mine((u) => u.isTransport && !u.cargo.length)) {
        const some = waiting.splice(0, s.def.cargo);
        this.order(some, { t: 'board', target: s.id });
        going.push(...some);
      }
      if (!going.length) {
        this.until(() => this.mine((u) => u.isTransport && !u.cargo.length).length > 0, 60, each);
        continue;
      }
      this.until(() => going.every((u) => u.dead || u.hidden), 60, each);
      const full = this.mine((u) => u.isTransport && u.cargo.length);
      sail(full);
      this.until(
        () => alive(full).every((s) => !s.cargo.length),
        90,
        () => {
          each?.();
          sail(alive(full).filter((s) => s.cargo.length && s.isIdle()));
        },
      );
      const [yard] = this.built('shipyard');
      if (yard) this.walk(this.mine((u) => u.isTransport && !u.cargo.length), yard);
      this.wait(6);
    }
  }

  /** Attacks a building with everybody in `group`, until it falls or hardly anybody is left. */
  siege(target, group, seconds, each = null) {
    const go = () => {
      each?.();
      const b = target();
      if (!b) return;
      const c = { x: b.x + 1, y: b.y + 1 };
      const idle = alive(group).filter((u) => u.isIdle() && !u.hidden);
      this.order(idle.filter((u) => near(u, c, 6)), { t: 'attack', target: b.id });
      this.attack(idle.filter((u) => !near(u, c, 6)), { x: c.x, y: c.y + 3 });
    };
    this.until(() => !target() || alive(group).length < 4, seconds, go);
    this.note(target() ? 'beaten off,' : 'destroyed,', alive(group).length, 'left');
    return !target();
  }

  /** One big landing after another: gathers `size` soldiers and three ferries first. */
  invade(home, beach, size, assault) {
    const watch = () => this.careful(home);
    while (!this.over && this.time < 3000) {
      this.until(
        () => this.army().length >= size && this.mine('transport').length >= 3,
        900,
        () => {
          watch();
          this.train('shipyard', 'transport', 4);
        },
      );
      this.take(this.mine('transport'));
      const party = this.take(this.army());
      this.note('landing with', party.length, 'soldiers and', this.mine('transport').length, 'ferries');
      this.attack(this.mine((u) => u.isMilitary && u.moves === 'sea'), beach);
      this.wait(15);
      this.ferry(party, beach, { each: watch });
      this.note(alive(party).length, 'are ashore');
      if (assault(party, watch)) return;
    }
  }

  result() {
    const { game } = this;
    const end = !this.over ? 'open' : game.winner === this.purse.team ? 'won' : 'LOST';
    const { unitsLost, kills } = this.purse.stats;
    return `${end.padEnd(5)} ${(this.time / 60).toFixed(1).padStart(5)} min   lost ${String(unitsLost).padStart(3)}, killed ${String(kills).padStart(3)}   heroes never below ${String(Math.round(this.close * 100)).padStart(3)}%   ${game.triggers.objectives[YOU].split('\n')[0]}`;
  }
}

// ---- how to play each mission ----------------------------------------------------------

const SCRIPTS = {
  h1(p) {
    const men = () => p.mine((u) => u.isMilitary);
    p.wait(8);
    p.march(men, 'gate', 60, 8);
    p.march(men, 'village', 60, 8);
    p.until(() => p.heard.includes('h1_3'), 60, () => p.attack(men().filter((u) => u.isIdle()), 'village'));
    p.town();
    p.until(() => p.over, 1800);
  },

  // A single ferry with the Marshal and five others, around the south.
  h2(p) {
    p.town();
    p.until(() => p.built('shipyard').length > 0, 600, () => p.careful('town'));
    p.until(() => p.mine('transport').length > 0, 300, () => p.train('shipyard', 'transport', 1));
    p.until(() => p.army().length >= 5, 300);
    const party = p.take([...p.mine('champion'), ...p.army().slice(0, 5), ...p.mine('transport')]).filter((u) => !u.isTransport);
    p.ferry(party, { x: 19, y: 41 });
    p.march(() => alive(party), 'wren', 150);
    p.until(() => p.heard.includes('h2_4'), 60, () => p.walk(p.mine('champion'), 'wren'));
    p.wait(12);
    p.until(() => !p.foes().some((f) => near(f, p.spot('wren'), 8)), 60);
    p.ferry([...p.mine('captain'), ...alive(party)], { x: 57, y: 43 });
    p.until(() => p.over, 200);
  },

  h5(p) {
    p.town({ waves: false });
    p.invade('town', { x: 62, y: 57 }, 24, (party, watch) => p.siege(() => p.built('belltower', 4)[0], party, 400, watch));
  },

  // Along the road from hamlet to hamlet, soldiers first.
  o1(p) {
    const men = () => p.mine((u) => u.isMilitary);
    const peons = () => p.mine('peasant');
    p.wait(6);
    for (const place of ['Hogwallow', 'causeway', 'causeway end', 'Low Mill', 'thicket', 'Stony Nook', { x: 72, y: 43 }, 'Oak End', { x: 83, y: 38 }, 'beach']) {
      const c = p.spot(place);
      const go = () => {
        p.attack(men().filter((u) => u.isIdle() && !near(u, c, 5)), c);
        p.walk(peons().filter((u) => u.isIdle() && !near(u, c, 5)), c);
      };
      p.attack(men(), c);
      p.walk(peons(), c);
      p.until(() => men().filter((u) => near(u, c, 6)).length >= men().length * 0.7 && !p.foes().some((f) => near(f, c, 8)), 75, go);
      if (DAWDLE) p.wait(Number(DAWDLE));
      p.note('at', typeof place === 'string' ? place : 'the road', `with ${men().length} soldiers and ${peons().length} peons`);
    }
    p.until(
      () => p.over,
      200,
      () => {
        const ashore = [...p.mine('champion'), ...peons()].filter((u) => !u.hidden);
        for (const s of p.mine('transport')) {
          const some = ashore.splice(0, s.def.cargo - s.cargo.length).filter((u) => u.order?.type !== 'board');
          p.order(some, { t: 'board', target: s.id });
        }
      },
    );
  },

  // Nine minutes of building, then only what it takes to hold on.
  o2(p) {
    const ai = p.town();
    const camp = { x: 27, y: 44 };
    p.until(() => p.over, 540, () => p.careful(camp));
    p.note('saving up');
    const { manageProduction } = ai;
    ai.manageConstruction = ai.manageResearch = ai.manageKeep = ai.manageTrade = () => {};
    ai.manageProduction = (ctx) => (ctx.workers.length < 5 || (ctx.army.length < 8 && p.purse.gold > 300)) && manageProduction.call(ai, ctx);
    p.until(() => p.over, 1800, () => {
      p.careful(camp);
      const [hall] = p.built('townhall');
      if (hall && p.purse.wood >= 1400 && p.purse.gold < 2000) p.game.issue(YOU, { t: 'trade', id: hall.id, res: 'wood' });
    });
  },

  // Clears the bell first and only then sends for the two heroes.
  o5(p) {
    p.town({ waves: false });
    const beach = { x: 48, y: 43 };
    const bell = p.spot('bell');
    const guards = () => [...p.foes(), ...p.built(null, 4).filter((b) => b.canAttack())].some((e) => near(e, bell, 7));
    p.invade('camp', beach, 24, (party, watch) => {
      const go = () => {
        watch();
        p.attack(alive(party).filter((u) => u.isIdle() && !u.hidden), bell);
      };
      p.until(() => alive(party).length < 4 || (!guards() && alive(party).some((u) => near(u, bell, 5))), 300, go);
      if (guards()) return false;
      const two = p.take(p.mine(isHero));
      p.ferry(two, beach);
      p.until(() => p.over, 200, () => p.walk(two.filter((u) => u.isIdle()), bell));
      return true;
    });
  },

  // Three kegs: the road, the wood, the back wall of the quarry. Then everybody runs.
  l1(p) {
    const men = () => p.mine((u) => u.isMilitary && !u.isBomb && !isHero(u));
    const blast = (x, y) => {
      p.until(() => p.mine('barrow').length > 0, 40);
      const [keg] = p.mine('barrow');
      if (!keg) return;
      p.order([keg], { t: 'blast', x, y });
      p.until(() => keg.dead, 60);
      p.wait(2);
    };
    p.wait(5);
    p.march(men, { x: 21, y: 48 }, 30, 6);
    p.wait(8);
    blast(25, 47);
    p.march(men, { x: 34, y: 47 }, 60);
    blast(29, 40);
    p.march(men, { x: 30, y: 28 }, 60);
    p.wait(3);
    blast(36, 24);
    p.march(men, { x: 41, y: 20 }, 60, 4);
    p.march(men, 'quarry', 90, 7);
    p.until(() => p.heard.includes('l1_5'), 60, () => p.attack(men().filter((u) => u.isIdle()), 'quarry'));
    const run = () => p.walk(p.mine((u) => (u.isWorker || isHero(u)) && u.isIdle() && !near(u, p.spot('cove'), 4)), 'cove');
    p.attack(men(), 'cove');
    p.until(() => p.over, 200, run);
  },

  // Anglers wait between the two towers and go for the barges.
  l2(p) {
    const ai = p.town({ waves: false });
    ai.manageSea = ai.manageArmy = ai.manageConstruction = ai.manageResearch = ai.manageKeep = () => {};
    ai.manageProduction = (ctx) => ctx.workers.length < 13 && p.train('townhall', 'peasant', 13);
    const post = { x: 36, y: 30 };
    p.until(
      () => p.over,
      1200,
      () => {
        p.train('shipyard', 'diver', 12);
        const [rig] = p.built('oilplatform');
        if (rig) p.order(p.mine((u) => u.isTanker && u.isIdle()), { t: 'oil', target: rig.id });
        const barges = p.game.units.filter((u) => !u.dead && u.owner === 4 && u.isTransport && u.tx > 10);
        const steps = (a, b) => Math.abs(a.tx - b.tx) + Math.abs(a.ty - b.ty);
        for (const d of p.mine('diver')) {
          if (d.order?.type === 'attack') continue;
          const [barge] = barges.sort((a, b) => steps(a, d) - steps(b, d));
          if (barge && near(barge, { x: d.tx, y: d.ty }, 22)) p.order([d], { t: 'attack', target: barge.id });
          else if (!barge && d.isIdle() && !near(d, post, 4)) p.walk([d], post);
        }
      },
    );
  },

  // A keg for the old gate and the ridge behind it, then the Works, then the island.
  // After the truce everybody stays at the east road, instead of going home between two attacks.
  o4(p) {
    const ai = p.town();
    const [home, yard] = [p.game.homeTile(YOU), p.spot('yard')];
    p.until(() => p.over, 2400, () => {
      const truce = p.game.triggers.counters.grey > 0;
      if (truce) ai.rally = yard;
      p.careful(truce ? yard : home);
    });
  },

  l3(p) {
    const ai = p.town({ waves: false });
    p.take(p.mine(isHero));
    const home = p.spot('town');
    const watch = () => p.careful(home);
    const foundry = (x, y) => () => p.built('foundry', 4).find((b) => near(b, { x, y }, 4));
    const [ridge, works, forge] = [foundry(13, 20), foundry(50, 13), foundry(82, 49)];
    const smelt = () => {
      const [mason] = p.mine((u) => u.isWorker && !u.hidden);
      if (!mason || p.purse.gold < 700 || p.game.buildings.some((b) => b.owner === YOU && b.type === 'foundry')) return;
      for (let y = 66; y < 90; y++) for (let x = 0; x < 14; x++) if (p.game.canPlace('foundry', YOU, x, y).ok) return p.order([mason], { t: 'build', type: 'foundry', x, y });
    };
    // The town would spend everything on soldiers.
    const saving = () => p.time > 200 && !p.built('foundry').length;
    for (const job of ['manageProduction', 'manageConstruction']) {
      const own = ai[job];
      ai[job] = (ctx) => !saving() && own.call(ai, ctx);
    }
    const attempt = (target, prepare) => {
      while (!p.over && target() && p.time < 2400) {
        const party = prepare();
        if (!p.siege(target, party, 300, watch)) p.walk(party, home);
        for (const u of party) p.taken.delete(u.id);
      }
    };
    attempt(ridge, () => {
      p.until(
        () => p.army().length >= 14 && p.mine('barrow').length > 0,
        900,
        () => {
          watch();
          if (p.time > 200) smelt();
          if (p.army().length >= 12) p.train('barracks', 'barrow', 1);
        },
      );
      const party = p.take(p.army().slice(0, 14));
      const [keg] = p.take(p.mine('barrow'));
      p.note('to the ridge with', party.length, keg ? 'and a keg' : '');
      p.march(() => alive(party), { x: 18, y: 34 }, 90);
      if (keg && p.order([keg], { t: 'blast', x: 18, y: 30 })) p.until(() => keg.dead, 90);
      p.wait(2);
      return party;
    });
    attempt(works, () => {
      p.until(() => p.army().length >= 40, 600, watch);
      p.note('to the Works with', p.army().length);
      return p.take(p.army().slice(0, 40));
    });
    attempt(forge, () => {
      p.until(
        () => p.army().length >= 14 && p.mine('transport').length >= 3,
        300,
        () => {
          watch();
          p.train('shipyard', 'transport', 3);
        },
      );
      p.take(p.mine('transport'));
      const party = p.take(p.army().slice(0, 18));
      p.note('to the forge at sea with', party.length);
      p.attack(p.mine((u) => u.isMilitary && u.moves === 'sea'), { x: 78, y: 60 });
      p.ferry(party, { x: 80, y: 60 }, { each: watch });
      return party;
    });
    p.until(() => p.over, 10);
  },
};

/** Where the enemy is at war with a town, the computer player knows what to do; but not to spare the heroes. */
function war(p) {
  p.town();
  p.until(() => p.over, 2400, () => p.careful(p.game.homeTile(YOU)));
}

const list = (arg, all) => (arg ? arg.split(',') : all);
const [ids, levels, seeds] = [list(process.argv[2], Object.keys(MISSIONS)), list(process.argv[3], ['normal']), list(process.argv[4], ['1'])];
for (const id of ids) {
  for (const level of levels) {
    for (const seed of seeds) {
      const p = new Play(id, level, Number(seed));
      (SCRIPTS[id] || war)(p);
      p.until(() => p.over, 20); // the last words
      console.log(id, level.padEnd(6), `seed ${seed}`, p.result());
    }
  }
}
