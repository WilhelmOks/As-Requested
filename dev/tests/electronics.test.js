import { test } from 'node:test';
import assert from 'node:assert/strict';

import './unresisted.js';

import { buildMachine, buildWork, buyImprovement, buyMachine, buyRequisition, carryOut, dismantleMachines, makeMaterial, takeField } from '../js/game/actions.js';
import { hasCome } from '../js/game/cards.js';
import { circuit } from '../js/game/circuit.js';
import { canMakeByHand, handBatch, hasInstead, improverCost, improversOnLand, level, machineById, materialById, materialsListed, onHand, openImprovers, openRequisitions, packageCost, patternCost, recipeOf, roomOn, stat, stillImproves, thingById, visibleMachines, worksFor } from '../js/game/derived.js';
import { improvementCost, nextNeeds, openImprovements } from '../js/game/improvements.js';
import { ownIn } from '../js/game/land.js';
import { nextLocks } from '../js/game/locks.js';
import { mostTime } from '../js/game/planning.js';
import { loadGame, saveGame } from '../js/game/save.js';
import { advance } from '../js/game/sim.js';
import { createState } from '../js/game/state.js';
import { fields, HOME } from '../js/data/fields.js';
import { improvementById, improvements } from '../js/data/improvements.js';
import { machines } from '../js/data/machines.js';
import { CONCRETE, ELECTRONICS, materials, STEEL } from '../js/data/materials.js';
import { messages } from '../js/data/messages.js';
import { LAND } from '../js/data/requisitions.js';
import { contest } from '../js/data/resistance.js';
import { tuning } from '../js/data/tuning.js';
import { plantLivingOn, sitesFor, works } from '../js/data/works.js';
import { sectors } from '../js/data/sectors.js';
import { yieldById } from '../js/data/yields.js';
import { drawWorks } from '../js/ui/map/built.js';
import { drawSigns } from '../js/ui/map/signs.js';

const GOLD = 'gold-leaf';
const beside = fields.get(HOME).neighbours[0];
const mineOf = raw => works.find(work => work.digs === raw).id;
const plant = works.find(work => work.gives).id;
const have = (state, id) => onHand(state, materialById(id));
const near = (a, b, within = 1e-6) => Math.abs(a - b) <= within * Math.max(1, Math.abs(b));

/** The AI's own land with more than enough to build with and to burn, plenty of power, and both of the first works built once. */
function landed() {
  const state = createState();
  assert.ok(buyRequisition(state, LAND, true));
  for (const id of Object.keys(state.supplies)) state.supplies[id] = 0;
  state.materials = Object.fromEntries(materials.filter(({ onLand }) => onLand === 'by-hand').map(({ id }) => [id, 1e6]));
  state.materials.felt = 1e9;
  state.owned = { steelworks: 0, 'concrete-works': 0 };
  for (const id of [...fields.get(HOME).neighbours]) {
    assert.ok(takeField(state, id));
    while (buildWork(state, id, plant));
  }
  return state;
}

/** The same with the machines electronics takes, and all they take in store. */
function makingElectronics() {
  const state = landed();
  for (const id of ['silicon-works', 'wire-works', 'wire-works', 'electronics-factory']) assert.ok(buildMachine(state, id));
  for (const raw of ['sand', 'coal', 'copper']) state.supplies[raw] = 1e5;
  return state;
}

test('silicon works and electronics factory are on offer once both of the first works have been built, and stay when those are taken apart', () => {
  const state = landed();
  state.owned = {};
  const offered = id => visibleMachines(state).some(machine => machine.id === id);
  const waiting = ['silicon-works', 'electronics-factory'];
  assert.ok(buildMachine(state, 'steelworks'));
  for (const id of waiting) assert.ok(!offered(id) && !buildMachine(state, id), `${id} with only one of them`);
  assert.ok(buildMachine(state, 'concrete-works'));
  for (const id of waiting) assert.ok(offered(id), id);
  for (const id of ['steelworks', 'concrete-works']) assert.ok(dismantleMachines(state, id, 1));
  for (const id of waiting) assert.ok(offered(id) && buildMachine(state, id), `${id} once they are gone`);
});

test('electronics is made of silicon and wire by the recipes, and none of it appears or gets lost', () => {
  const state = makingElectronics(), wire = have(state, 'wire');
  advance(state, 1200);
  const made = have(state, ELECTRONICS);
  // At full speed but for the start, before there is any silicon.
  const perSecond = tuning.stats.electronicsRate.base;
  assert.ok(made > 1100 * perSecond && made <= 1200 * perSecond, `${made} made`);
  assert.equal(circuit(state).machines['electronics-factory'].short, null);

  const silicon = made + have(state, 'silicon'), drawn = have(state, 'wire') - wire + materialById(ELECTRONICS).made.parts.wire * made;
  assert.ok(near(1e5 - state.supplies.sand, 2 * silicon, 1e-6), 'sand');
  assert.ok(near(1e5 - state.supplies.coal, silicon, 1e-6), 'coal');
  assert.ok(near(1e5 - state.supplies.copper, drawn / recipeOf(state, materialById('wire')).makes, 1e-6), 'copper');
  assert.ok(drawn > 0);
  assert.equal(have(state, GOLD), 0, 'there is new gold leaf');
});

test('electronics takes what is left of the gold leaf in place of wire, to the last piece, and is told of once', () => {
  const state = makingElectronics(), { parts, instead } = materialById(ELECTRONICS).made, runs = 20;
  state.owned['wire-works'] = 0;
  state.materials.silicon = 1e5;
  state.materials[GOLD] = runs * parts.wire * instead.wire.n;
  const wire = have(state, 'wire'), perSecond = tuning.stats.electronicsRate.base;
  advance(state, (runs - 1) / perSecond);
  assert.ok(have(state, GOLD) > 0 && near(have(state, ELECTRONICS), runs - 1), `${have(state, ELECTRONICS)} made`);
  assert.equal(have(state, 'wire'), wire, 'wire was taken while there was gold leaf');
  assert.ok(materialsListed(state).some(({ id }) => id === GOLD));
  advance(state, 10 / perSecond);
  assert.equal(have(state, GOLD), 0);
  assert.ok(have(state, 'wire') < wire, 'it does not go on with wire');
  assert.ok(!materialsListed(state).some(({ id }) => id === GOLD), 'still listed');
  assert.equal(state.log.filter(({ id }) => id === 'first-gold').length, 1);
});

test('the metal workshop has no work on the land any more, and what improved it does nothing for the wire works', () => {
  const workshop = machineById('metalworks'), improvers = machines.filter(({ effect }) => effect && [workshop.output.stat, workshop.output.yieldStat].includes(effect.stat));
  assert.ok(improvers.length > 0);
  const state = landed();
  state.owned.metalworks = 12;
  state.supplies.copper = 1000;
  advance(state, 10);
  assert.equal(state.supplies.copper, 1000);
  assert.ok(!buildMachine(state, 'metalworks'));
  assert.ok(buildMachine(state, 'wire-works'));
  const made = () => circuit(state).made.wire, before = made();
  for (const { id } of improvers) state.owned[id] = 9;
  assert.ok(before > 0 && made() === before);
});

test('what improves the steelworks improves the wire works just as much, so that neither ever outgrows the other', () => {
  const state = landed();
  for (const id of ['wire-works', 'steelworks']) assert.ok(buildMachine(state, id));
  for (const raw of ['copper', 'iron', 'coal']) state.supplies[raw] = 1e9;
  const ratio = () => circuit(state).made.wire / circuit(state).made[STEEL], before = ratio();
  for (const { id } of improvements) state.improved[id] = 3;
  assert.ok(near(ratio(), before), `${before} wire for each steel, and then ${ratio()}`);
});

test('an upgrade is never paid in electronics, which are for research', () => {
  for (const { id, card, opens, stages = [], endless } of improvements) {
    if (card !== 'requisitions') continue;
    for (const step of [opens, ...stages, endless]) assert.ok(!step || !Object.hasOwn(step.cost, ELECTRONICS), id);
  }
});

test('without wire or without silicon the factory waits for materials, and tells for which', () => {
  for (const lacks of ['wire', 'silicon']) {
    const state = landed();
    assert.ok(buildMachine(state, 'electronics-factory'));
    Object.assign(state.materials, { wire: 100, silicon: 100, [GOLD]: 0, [lacks]: 0 });
    advance(state, 10);
    const { short, lacks: what } = circuit(state).machines['electronics-factory'];
    assert.deepEqual([short, what, have(state, ELECTRONICS)], ['materials', lacks, 0]);
  }
});

test('the concrete works grinds glass in place of sand, so much for each and to the last piece, and then goes on with sand', () => {
  const state = landed(), { uses, instead, makes } = materialById(CONCRETE).made, runs = 15;
  assert.ok(buildMachine(state, 'concrete-works'));
  state.materials.glass = runs * uses.sand * instead.sand.n;
  state.supplies.limestone = 1000;
  const saysSo = () => machines.filter(machine => hasInstead(state, machine)).map(({ id }) => id);
  assert.deepEqual(saysSo(), ['concrete-works']);
  state.materials[GOLD] = 1;
  assert.deepEqual(saysSo(), machines.filter(({ textInstead }) => textInstead).map(({ id }) => id));
  state.materials[GOLD] = 0;
  const before = have(state, CONCRETE);
  advance(state, 200);
  // Without any sand at all it gets as far as the glass does.
  assert.equal(have(state, 'glass'), 0);
  assert.ok(near(have(state, CONCRETE) - before, runs * makes, 0.05), `${have(state, CONCRETE) - before} concrete of it`);
  assert.equal(circuit(state).machines['concrete-works'].short, 'supplies');
  assert.ok(!materialsListed(state).some(({ id }) => id === 'glass'), 'still listed');
  assert.deepEqual(saysSo(), [], 'it still says that it grinds glass');

  state.supplies.sand = 100;
  state.materials.glass = 10 * instead.sand.n;
  advance(state, 5);
  assert.equal(state.supplies.sand, 100, 'sand was taken while there was glass');
  advance(state, 60);
  assert.ok(state.supplies.sand < 100 && state.supplies.sand >= 0);
  // Nobody grinds it by hand.
  state.supplies.sand = 0;
  state.materials.glass = 10;
  assert.equal(canMakeByHand(state, materialById(CONCRETE)), false);
});

test('what only machines make is made by no hand, and what the AI makes otherwise on its land says so', () => {
  const state = makingElectronics();
  state.materials.silicon = state.materials[GOLD] = 100;
  for (const id of ['silicon', ELECTRONICS, GOLD]) {
    assert.equal(canMakeByHand(state, materialById(id)), false, id);
    assert.equal(makeMaterial(state, id, true), false, `${id} for nothing`);
  }
  assert.throws(() => handBatch(landed(), materialById(ELECTRONICS)));
  // By hand it takes no more of anything than a machine does for as many.
  const wire = materialById('wire'), { uses, makes } = recipeOf(state, wire), { copper } = state.supplies, before = have(state, 'wire');
  assert.ok(makes > recipeOf(createState(), wire).makes);
  assert.ok(makeMaterial(state, 'wire'));
  assert.deepEqual([copper - state.supplies.copper, have(state, 'wire') - before], [Math.ceil(uses.copper * wire.batchSize / makes), wire.batchSize]);
});

test('research and the upgrades go with the money, and nothing that is paid for in electronics comes back before there has been any', () => {
  const state = makingElectronics();
  state.funds = 1e12;
  state.patterns = ['crown'];
  state.cardsShown = ['research', 'requisitions'];
  const both = ['research', 'requisitions'];
  const paidInIt = improvements.filter(improvement => Object.hasOwn(improvementCost(state, improvement), ELECTRONICS));
  assert.equal(hasCome(state, 'research'), false, 'there is research right after the cut');
  assert.deepEqual([openRequisitions(state), openImprovements(state).filter(improvement => paidInIt.includes(improvement))], [[], []]);
  assert.ok(paidInIt.length > 0);
  for (const { id } of paidInIt) assert.equal(buyImprovement(state, id, true), false, id);

  let written = [];
  while (!written.includes('first-electronics')) {
    assert.ok(state.time < 600, 'no electronics is made');
    written = advance(state, 1).logged;
  }
  assert.ok(!messages.find(({ id }) => id === 'first-electronics').answersPlayer, 'the player is not told');
  for (const card of both) assert.ok(hasCome(state, card), card);
  assert.deepEqual([patternCost(state), packageCost(state), openRequisitions(state)], [null, null, []]);
  // Spending the last of it changes nothing about that.
  state.materials[ELECTRONICS] = 0;
  for (const card of both) assert.ok(hasCome(state, card), card);
});

/** On how many fields any of the works that name an improvement can be built. */
const opened = id => state => {
  state.fieldsTaken = [...fields.keys()].filter(field => field !== HOME);
  state.works = {};
  return [...fields.keys()].filter(field => works.some(work => work.research === id && buildWork(state, field, work.id, true))).length;
};

/** What each improvement is there for, as what a game gets out of it. */
const gains = {
  ...Object.fromEntries(improvements.filter(({ opens }) => opens).map(({ id }) => [id, opened(id)])),
  'denser-building': state => {
    let built = 0;
    while (buildWork(state, HOME, mineOf('coal'))) built += 1;
    return built;
  },
  'planned-economy': state => {
    state.computingTime = mostTime;
    return Number(carryOut(state, 'build', HOME, mineOf('coal')));
  },
  'battery-storage': state => {
    const field = [...fields.values()].find(({ yields }) => yields.includes('sun')).id;
    if (field !== HOME && !state.fieldsTaken.includes(field)) state.fieldsTaken.push(field);
    const { id, research } = works.find(({ gives, standsBy }) => gives && standsBy === 'sun');
    state.improved[research] = 1;
    state.works[field] = {};
    const without = circuit(state).power.most;
    assert.ok(buildWork(state, field, id, true));
    return circuit(state).power.most - without;
  },
  'cargo-planes': state => gains['faster-motors'](state),
  'stronger-cables': state => {
    // More need than all the plants can meet.
    state.owned['silicon-works'] = 200;
    state.supplies.sand = state.supplies.coal = 1e6;
    advance(state, 1);
    return circuit(state).machines['silicon-works'].runs;
  },
  'deeper-mines': state => {
    assert.ok(buildWork(state, HOME, mineOf('coal')));
    advance(state, 10);
    return state.supplies.coal;
  },
  'drill-heads': state => gains['deeper-mines'](state),
  'faster-motors': state => {
    assert.ok(buildMachine(state, 'silicon-works'));
    state.supplies.sand = state.supplies.coal = 1000;
    advance(state, 10);
    return 1000 - state.supplies.coal;
  },
  'noise-protection': state => {
    // Nobody resists in these tests, but here they have to.
    const nobody = { ...contest.byPeople };
    for (const people of Object.keys(contest.byPeople)) contest.byPeople[people] = 1;
    const { resistance } = circuit(state);
    Object.assign(contest.byPeople, nobody);
    return 1 / resistance;
  },
  'foreign-computers': state => circuit(state).computing,
  'finer-circuits': state => {
    assert.ok(buildWork(state, HOME, 'coal-plant', true) && buildMachine(state, 'electronics-factory'));
    Object.assign(state.materials, { silicon: 1e6, 'gold-leaf': 1e6, [ELECTRONICS]: 0 });
    state.supplies.coal = 1e6;
    advance(state, 60);
    return have(state, ELECTRONICS) / (1e6 - have(state, 'silicon'));
  },
  'less-waste': state => {
    assert.ok(buildMachine(state, 'silicon-works'));
    state.supplies.sand = state.supplies.coal = 1000;
    advance(state, 10);
    return have(state, 'silicon') / (1000 - state.supplies.coal);
  },
};

/** Has just so much of each in stock, by id. */
const store = (state, amounts) => { for (const [id, n] of Object.entries(amounts)) state[thingById(id).stock][id] = n; };
/** How much there is of each of them. */
const stored = (state, amounts) => Object.fromEntries(Object.keys(amounts).map(id => [id, state[thingById(id).stock][id]]));

test('every improvement takes all it is paid for in or none of it, gets more out of the land each time, and says so in the log', () => {
  assert.deepEqual(Object.keys(gains).sort(), improvements.map(({ id }) => id).sort());
  for (const improvement of improvements) {
    const { id, opens, stages, endless } = improvement;
    const improved = times => {
      const state = landed();
      state.madeAt[ELECTRONICS] = 0;
      if (nextNeeds(state, improvement)) state.fieldsTaken = [...fields.keys()].filter(field => field !== HOME);
      // Put back once it is paid for, as what it is for has to be built from the same.
      const stocks = structuredClone({ materials: state.materials, supplies: state.supplies });
      for (let i = 0; i < times; i++) {
        const cost = improvementCost(state, improvement);
        for (const lacking of Object.keys(cost)) {
          const had = { ...cost, [lacking]: cost[lacking] - 1 };
          store(state, had);
          assert.equal(buyImprovement(state, id), false, `${id} for too little ${lacking}`);
          assert.deepEqual(stored(state, cost), had, `${id} was paid for in part`);
        }
        store(state, cost);
        assert.ok(buyImprovement(state, id), `${id} number ${i + 1}`);
        assert.ok(Object.values(stored(state, cost)).every(left => left === 0), id);
        const { id: line, params } = state.log[0];
        assert.equal(messages.find(message => message.id === line).text.en(params), (stages?.[i] ?? opens ?? endless).log.en);
      }
      return Object.assign(state, stocks);
    };
    const times = opens ? 1 : (stages?.length ?? 0) + (endless ? 3 : 0);
    let [before, cost] = [gains[id](improved(0)), {}];
    for (let n = 1; n <= times; n++) {
      const state = improved(n), gain = gains[id](state);
      assert.ok(gain > before * 1.05, `${id}: ${gain} after ${before} with number ${n}`);
      before = gain;
    }
    for (let n = 0; n < times; n++) {
      const next = improvementCost(improved(n), improvement);
      const dearer = Object.entries(next).filter(([thing]) => cost[thing] !== undefined);
      assert.ok(Object.values(next).every(amount => Number.isInteger(amount) && amount > 0), id);
      assert.ok(n === 0 || dearer.length > 0 && dearer.every(([thing, amount]) => amount > cost[thing]), `${id} number ${n + 1} costs ${JSON.stringify(next)}`);
      cost = next;
    }
    if (!endless) {
      const state = improved(times);
      assert.equal(improvementCost(state, improvement), null);
      store(state, Object.fromEntries(Object.keys(cost).map(thing => [thing, 1e9])));
      assert.equal(buyImprovement(state, id), false, `${id} past its last stage`);
      assert.ok(!openImprovements(state).includes(improvement));
      assert.ok(hasCome(state, improvement.card), `${improvement.card} goes with the last of it`);
    }
  }
});

test('denser building leaves the works that stand and gives each field a place more with every stage', () => {
  const state = landed();
  state.madeAt[ELECTRONICS] = 0;
  const rooms = [roomOn(state, HOME)];
  for (const _ of improvementById('denser-building').stages) {
    assert.ok(buyImprovement(state, 'denser-building', true));
    rooms.push(roomOn(state, HOME));
  }
  rooms.forEach((room, i) => assert.equal(room, rooms[0] + i));
  // One plant that takes the most room fits without it, and two with it.
  const largest = Math.max(...works.map(sitesFor));
  assert.deepEqual([rooms[0], rooms.at(-1)].map(room => Math.floor(room / largest)), [1, 2]);
  assert.equal(roomOn(state, beside), rooms.at(-1) - rooms[0], 'a field that was full');
});

test('the map has a place for every kind of works there can be on a field', () => {
  const state = landed();
  state.fieldsTaken = [...fields.keys()].filter(id => id !== HOME);
  for (const { id, opens, yields } of improvements) if (opens || yields) state.improved[id] = 1;
  state.works = Object.fromEntries([...fields.keys()].map(id => [id, Object.fromEntries(worksFor(state, id).map(work => [work.id, 1000]))]));
  for (const { id: sector } of sectors) {
    const kinds = ownIn(state, sector).flatMap(id => Object.keys(state.works[id]));
    const places = [...drawWorks(state, circuit(state), sector).matchAll(/translate\(([^)]+)\)[^#]*#model-site/g)].map(([, place]) => place);
    assert.equal(places.length, kinds.length, sector);
    assert.ok(places.every(place => /^-?[\d.]+ -?[\d.]+$/.test(place)), places.join());
    assert.equal(new Set(places).size, places.length, 'two stand in the same place');
  }
});

test('the look at the resources shows all that every field yields but what plants live on, and by each how many works use it', () => {
  const state = landed();
  for (const { id, opens } of improvements) if (opens) state.improved[id] = 1;
  const resources = (/** @type {{ yields: string[] }} */ { yields }) => yields.filter(found => !plantLivingOn.has(found));
  const { id, sector, yields } = [...fields.values()].find(field => field.id !== HOME && resources(field).length === 2 && field.yields.includes('water')), dug = resources({ yields });
  state.fieldsTaken = [id];
  const rich = [...fields.values()].filter(field => field.sector === sector && resources(field).length > 0);
  /** What is shown on the field, or on all others: the icon of each and the number by it, if there is one. */
  const shown = (/** @type {boolean} */ isThere) => drawSigns(state, circuit(state), sector, ['yields']).split('class="field-signs"').slice(1)
    .filter((_, i) => (rich[i].id === id) === isThere)
    .flatMap(drawn => [...drawn.matchAll(/class="field-sign"[^]*?scale\([^)]*\)">([^]*?)<\/g>(?:<text[^>]*>([^<]*)<\/text>)?<\/g>/g)].map(([, icon, n]) => [icon, n]));
  const icon = (/** @type {string} */ found) => yieldById(found).icon;
  assert.deepEqual(shown(true), dug.map(found => [icon(found), undefined]));
  assert.deepEqual(shown(false), rich.filter(field => field.id !== id).flatMap(field => resources(field).map(found => [icon(found), undefined])));

  const kinds = worksFor(state, id), needs = (/** @type {typeof kinds[number]} */ { digs, standsBy }) => digs ?? standsBy;
  state.works[id] = { [kinds.find(work => !needs(work)).id]: 2 };
  assert.deepEqual(shown(true), dug.map(found => [icon(found), undefined]), 'what lives on nothing there used something');
  yields.forEach((found, i) => { state.works[id][kinds.find(work => needs(work) === found).id] = i + 1; });
  assert.deepEqual(shown(true), dug.map(found => [icon(found), String(yields.indexOf(found) + 1)]));
});

test('what no works can use, the AI can improve something with', () => {
  const isUsable = (/** @type {string} */ found) => works.some(({ digs, standsBy }) => [digs, standsBy].includes(found));
  const idle = new Set([...fields.values()].flatMap(({ yields }) => yields).filter(found => !isUsable(found)));
  assert.ok(idle.size > 0);
  for (const found of idle) assert.ok(improvements.some(improvement => improvement.yields === found), `nothing ever uses ${found}`);
});

test('in each card, what comes to an end stands above what never does', () => {
  for (const card of ['research', 'requisitions']) {
    const endless = improvements.filter(improvement => improvement.card === card).map(improvement => Boolean(improvement.endless));
    assert.ok(endless.length > 0, `${card} offers nothing`);
    assert.deepEqual(endless, [...endless].sort(), card);
  }
});

test('what never ends is worded so that how often it was reached can be put behind it', () => {
  for (const { id, endless } of improvements) for (const said of Object.values(endless?.text ?? {})) assert.doesNotMatch(said, /[.:!?]$/, id);
});

test('of what was improved before the land was bought, only what machines at work there have goes on doing anything', () => {
  const state = landed();
  const acting = machines.filter(machine => machine.effect && stillImproves(state, machine)).map(({ effect }) => effect.stat);
  assert.ok(acting.length > 0);
  const own = ['press'].flatMap(id => [machineById(id).output.stat, machineById(id).output.yieldStat]);
  assert.deepEqual(new Set(acting), new Set(own));
  assert.deepEqual(machines.filter(machine => machine.costOnLand), improversOnLand(state), 'what is to be had there is not what does anything there');
});

test('what improved machines before is to be had on the land too, for materials, and dearer with each there is', () => {
  const offered = improversOnLand(landed());
  assert.ok(offered.length > 0);
  for (const { id, effect, card } of offered) {
    const state = landed(), machine = machineById(id);
    state.owned = {};
    assert.ok(!openImprovers(state).includes(machine) && !buyMachine(state, id, true), `${id} before it could be paid for`);
    assert.ok(nextLocks(state).some(lock => lock.card === card), `nothing tells what ${id} waits for`);
    Object.assign(state.owned, { steelworks: 1, 'concrete-works': 1 });
    state.madeAt[ELECTRONICS] = 0;
    assert.ok(openImprovers(state).includes(machine) && hasCome(state, card), id);

    let [before, cost] = [stat(state, effect.stat), {}];
    for (let n = 1; n <= machine.stages.length + 2; n++) {
      const next = improverCost(state, machine);
      assert.ok(Object.values(next).every(amount => Number.isInteger(amount) && amount > 0), id);
      assert.ok(Object.entries(next).every(([thing, amount]) => amount > (cost[thing] ?? 0)), `${id} number ${n} is no dearer`);
      for (const lacking of Object.keys(next)) {
        const had = { ...next, [lacking]: next[lacking] - 1 };
        store(state, had);
        assert.equal(buyMachine(state, id), false, `${id} for too little ${lacking}`);
        assert.deepEqual(stored(state, next), had, `${id} was paid for in part`);
      }
      store(state, next);
      assert.ok(buyMachine(state, id), `${id} number ${n}`);
      assert.ok(Object.values(stored(state, next)).every(left => left === 0), id);
      assert.ok(stat(state, effect.stat) > before, `${id} number ${n} did nothing`);
      [before, cost] = [stat(state, effect.stat), next];
    }
    // One bought for money counts just the same.
    const other = landed();
    other.owned[id] = level(state, id) - 1;
    assert.deepEqual(improverCost(other, machine), cost);
  }
  assert.equal(buyMachine(landed(), 'press', true), false, 'there is somebody to buy a press from');
  assert.equal(buyMachine(landed(), 'faster-spinning', true), false, 'there is more to be had for a mill without work');
});

test('a stage reached on the land is told of by a line that holds there, and never again by it if it was reached before', () => {
  const lines = state => state.log.map(({ id }) => id), twoLines = machines.filter(({ costOnLand }) => costOnLand).flatMap(({ id, stages }) => (
    stages.flatMap(({ logOnLand }, i) => (logOnLand ? [{ machine: id, n: i + 1, before: `${id}-stage-${i + 1}` }] : []))));
  assert.ok(twoLines.length > 0);
  for (const { machine, n, before } of twoLines) {
    const there = `${before}-on-land`;
    const state = landed();
    state.owned[machine] = n;
    advance(state, 0.1);
    assert.ok(lines(state).includes(there) && !lines(state).includes(before), before);

    const earlier = createState();
    earlier.owned[machine] = n;
    advance(earlier, 0.1);
    assert.ok(lines(earlier).includes(before) && !lines(earlier).includes(there), before);
    assert.ok(buyRequisition(earlier, LAND, true));
    advance(earlier, 0.1);
    assert.ok(!lines(earlier).includes(there), `${before} is told of twice`);
  }

  const again = messages.find(({ id }) => id === 'stage-again').text.en, moulding = machineById('moulding-methods');
  assert.notEqual(again({ machine: moulding.id, onLand: true }), again({ machine: moulding.id, onLand: false }));
  assert.equal(again({ machine: moulding.id }), again({ machine: moulding.id, onLand: false }));
});

test('improvements come back from a save as they were, and a game saved before there were any has none', () => {
  const state = makingElectronics();
  advance(state, 60);
  assert.ok(buyImprovement(state, 'deeper-mines', true) && buyImprovement(state, 'deeper-mines', true));
  const reload = change => {
    let saved = null;
    saveGame(state, { getItem: () => null, setItem: (_, text) => { saved = text; }, removeItem() {} }, 0);
    const kept = JSON.parse(saved);
    change(kept.state ?? kept);
    const { state: loaded, problem } = loadGame({ getItem: () => JSON.stringify(kept), setItem() {}, removeItem() {} });
    assert.equal(problem, null);
    return loaded;
  };
  assert.deepEqual(reload(() => {}).improved, { 'deeper-mines': 2 });
  const older = reload(kept => { delete kept.improved; });
  assert.deepEqual(older.improved, {});
  advance(older, 10);
  assert.equal(level(older, 'electronics-factory'), 1);
});
