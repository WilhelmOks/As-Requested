import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildMachine, buildWork, buyImprovement, buyRequisition, dismantleMachines, joinTown, makeMaterial, mineByHand, takeField } from '../js/game/actions.js';
import { machineParts, partsBack, workCost } from '../js/game/building.js';
import { hasCome, showCards } from '../js/game/cards.js';
import { circuit } from '../js/game/circuit.js';
import { canMakeByHand, cardNow, dismantledAtOnce, hasWork, isMakeable, leftToBurn, level, materialById, materialsListed, onHand, openRequisitions, roomOn, suppliesInUse, supplyById, unsoldDucks, visibleMachines } from '../js/game/derived.js';
import { improvementCost } from '../js/game/improvements.js';
import { fieldCost, ownFields, townsToJoin } from '../js/game/land.js';
import { nextLocks } from '../js/game/locks.js';
import { nextStep } from '../js/game/plan.js';
import { fieldsInReach, isAllTaken } from '../js/game/reach.js';
import { loadGame, saveGame } from '../js/game/save.js';
import { advance } from '../js/game/sim.js';
import { createState } from '../js/game/state.js';
import { counts } from '../js/data/counts.js';
import { fieldById, fields, HOME } from '../js/data/fields.js';
import { improvementById, improvements, rawFor } from '../js/data/improvements.js';
import { machines, machinesSold } from '../js/data/machines.js';
import { CONCRETE, ELECTRONICS, materials, STEEL } from '../js/data/materials.js';
import { messages } from '../js/data/messages.js';
import { LAND, requisitionById } from '../js/data/requisitions.js';
import { FIRST } from '../js/data/sectors.js';
import { COAL, OIL, SCRAP, supplies, VINYL } from '../js/data/supplies.js';
import { machineCardTitles, text } from '../js/data/text.js';
import { tuning } from '../js/data/tuning.js';
import { workById, works } from '../js/data/works.js';

const land = requisitionById(LAND);
const working = machines.filter(machine => machine.output);
const sold = machinesSold.filter(machine => machine.output);

/** Storage as a browser gives it. */
function memoryStorage() {
  const items = new Map();
  return {
    getItem: key => (items.has(key) ? items.get(key) : null),
    setItem: (key, value) => items.set(key, String(value)),
    removeItem: key => items.delete(key),
  };
}

/** A player far along, with a factory, ducks in the shop, and nothing left to raise the worth of a duck. */
function farAlong() {
  const state = createState();
  state.ducksMade = tuning.shopOpensAfter;
  state.patterns = ['crown', 'red'];
  state.requisitions = ['workshop', 'packaging', 'wave-test', 'collector-value', 'unboxing'];
  for (const machine of sold) state.owned[machine.id] = 4;
  for (const supply of supplies) state.supplies[supply.id] = supply.start === undefined ? 0 : 500;
  for (const id of ['iron', 'coal']) state.supplies[id] = 0;
  state.stockPlain = 300;
  advance(state, 1);
  state.funds = land.cost;
  return state;
}

/** The same, once the land is bought. */
function independent() {
  const state = farAlong();
  assert.ok(buyRequisition(state, LAND));
  advance(state, 1);
  return state;
}

const logged = (state, id) => state.log.filter(line => line.id === id).length;

test('the land comes on offer unannounced, with the reason for it, once both value upgrades are bought', () => {
  for (const missing of ['collector-value', 'unboxing']) {
    const state = farAlong();
    state.log = [];
    state.firedMessages = state.firedMessages.filter(id => id !== 'land-offered');
    state.requisitions = state.requisitions.filter(id => id !== missing);
    advance(state, 1);
    assert.ok(!openRequisitions(state).includes(land), `on offer without ${missing}`);
    assert.equal(logged(state, 'land-offered'), 0);
    assert.ok(nextLocks(state).every(lock => !lock.count.untold), 'a lock gives it away');
    state.requisitions.push(missing);
    advance(state, 1);
    assert.ok(openRequisitions(state).includes(land));
    assert.equal(logged(state, 'land-offered'), 1);
  }
  assert.ok(counts.some(count => count.untold), 'nothing is to come unannounced, so no lock could give it away');
});

test('a player who had both upgrades before there was the land is told of it on coming back', () => {
  const storage = memoryStorage();
  const state = farAlong();
  state.firedMessages = state.firedMessages.filter(id => id !== 'land-offered');
  state.log = state.log.filter(line => line.id !== 'land-offered');
  saveGame(state, storage, 0);
  const loaded = loadGame(storage).state;
  advance(loaded, 1);
  assert.equal(logged(loaded, 'land-offered'), 1);
});

test('once the land is bought, nothing is earned or bought any more, and nothing made but from what is left over', () => {
  const state = independent();
  const { ducksSold, totalEarned } = state;
  assert.ok(unsoldDucks(state) > 0, 'there were no ducks left to stay unsold');
  advance(state, 600);
  assert.equal(state.funds, 0);
  assert.deepEqual([state.ducksSold, state.totalEarned], [ducksSold, totalEarned]);
  const waiting = unsoldDucks(state);
  const { ducksMade, supplies: before } = structuredClone(state);
  advance(state, 600);
  assert.equal(state.ducksMade, ducksMade, 'ducks are still made though the vinyl has run out');
  assert.equal(unsoldDucks(state), waiting, 'the ducks left are gone');
  for (const id of Object.keys(before)) assert.ok(state.supplies[id] <= before[id], `there is more ${id}`);
  for (const card of ['bench', 'shop', 'till', 'research', 'requisitions', 'waves']) assert.ok(!hasCome(state, card), `${card} is still there`);
  assert.ok(hasCome(state, 'map') && hasCome(state, 'duckworks') && hasCome(state, 'supplies') && hasCome(state, 'materials'));
  assert.ok(nextLocks(state).every(({ count }) => ['fields-taken', 'basic-works', 'electronics-made'].includes(count.id)), 'something still waits for what there is no more of');
  assert.deepEqual(showCards(state), []);
});

test('all machines are in one card before the cut, and after it in one for each kind, whose title says that they are machines too', () => {
  const before = farAlong(), after = independent();
  Object.assign(after.owned, { steelworks: 1, 'concrete-works': 1 });
  const jobs = (/** @type {typeof before} */ state) => visibleMachines(state).filter(({ output }) => output);
  const cards = (/** @type {typeof before} */ state) => Object.keys(machineCardTitles).filter(card => hasCome(state, card));
  assert.ok(jobs(before).length > 1 && jobs(before).every(machine => cardNow(before, machine) === 'machines'));
  assert.deepEqual(cards(before), ['machines']);
  assert.deepEqual(new Set(jobs(after)), new Set(working), 'not every machine is there to be looked at');
  assert.deepEqual(new Set(jobs(after).map(machine => cardNow(after, machine))), new Set(cards(after)), 'a card with nothing in it, or a machine in none');
  assert.ok(!cards(after).includes('machines') && cards(after).length > 1);
  for (const card of cards(after)) for (const lang of /** @type {const} */ (['en', 'de'])) {
    assert.ok(text[machineCardTitles[card]][lang].startsWith(text.machinesTitle[lang]), `${card} in ${lang}`);
  }
});

test('what the cut brings with it is told one thing after the other, and nothing of robots that are gone by then', () => {
  for (const waits of [true, false]) {
    const state = farAlong(), said = (/** @type {string} */ id) => state.log.find(line => line.id === id)?.time;
    state.materials.felt = 1e6;
    assert.ok(buyRequisition(state, LAND));
    advance(state, 1);
    assert.ok(circuit(state).burnt > 0 && said('ties-cut') !== undefined);
    if (!waits) assert.ok(dismantleMachines(state, 'stylist', state.owned.stylist));
    advance(state, 40);
    assert.deepEqual([said('generator'), said('robots-idle')], [undefined, undefined]);
    assert.ok(buildWork(state, HOME, works.find(({ digs }) => digs === COAL).id, true));
    advance(state, 60);
    // Each comes once there was time to read the one before.
    assert.ok(said('generator') - said('first-mine') > 10);
    assert.equal(said('robots-idle'), undefined, 'it does not wait for what else is told');
    advance(state, 60);
    if (waits) assert.ok(said('robots-idle') - said('generator') > 50);
    else assert.equal(said('robots-idle'), undefined);
  }
});

test('nobody gives vinyl away any more once it has run out', () => {
  const state = independent();
  state.supplies[VINYL] = 0;
  advance(state, 60);
  assert.equal(state.supplies[VINYL], 0);
});

test('the scrap metal there is becomes as much steel', () => {
  const state = farAlong();
  const scrap = state.supplies[SCRAP];
  assert.ok(scrap > 0);
  assert.ok(buyRequisition(state, LAND));
  assert.equal(onHand(state, materialById(STEEL)), scrap);
  assert.equal(state.supplies[SCRAP], 0);
});

test('every machine at a job can be dismantled for what it is made of, but only once there is the land, and only one there is', () => {
  const before = farAlong();
  for (const { id } of sold) assert.equal(dismantleMachines(before, id, 1), false, `${id} before the land is bought`);
  const state = independent();
  for (const { id } of working) state.owned[id] = 4;
  for (const machine of working) {
    const { id, madeOf } = machine, steel = onHand(state, materialById(STEEL));
    const owned = level(state, id), [one, all] = [1, owned].map(n => partsBack(state, machine, n)[STEEL]);
    assert.ok(madeOf[STEEL] > 0, `${id} has no steel in it`);
    assert.ok(one >= madeOf[STEEL] && all >= owned * madeOf[STEEL], `${id} gives less than it is made of`);
    assert.ok(dismantleMachines(state, id, 1));
    assert.equal(onHand(state, materialById(STEEL)), steel + one);
    assert.equal(dismantleMachines(state, id, owned), false, 'more than there are');
    assert.ok(dismantleMachines(state, id, owned - 1));
    assert.equal(onHand(state, materialById(STEEL)), steel + all);
    assert.equal(level(state, id), 0);
  }
  assert.equal(logged(state, 'machine-dismantled'), 1);
});

test('machines without any work left go all at once, and the others one by one', () => {
  const state = independent();
  for (const { id } of working) state.owned[id] = 4;
  const [busy, idle] = [true, false].map(works => working.filter(machine => hasWork(state, machine) === works));
  assert.ok(busy.length > 0 && idle.length > 0, 'one of the two is not there to be tried');
  for (const machine of busy) assert.equal(dismantledAtOnce(state, machine), 1, machine.id);
  for (const machine of idle) assert.equal(dismantledAtOnce(state, machine), 4, machine.id);
  assert.ok(dismantleMachines(state, idle[0].id, dismantledAtOnce(state, idle[0])));
  const { params } = state.log.find(({ id }) => id === 'machine-dismantled');
  const { text } = messages.find(({ id }) => id === 'machine-dismantled');
  assert.match(text.en(params), /^4 machines /);
  assert.match(text.en({}), /^The first machine /);
});

test('what is listed after the cut is what the AI can make by now and what that is made from, and then what is left over', () => {
  const state = independent();
  state.supplies = Object.fromEntries(supplies.map(supply => [supply.id, 0]));
  state.materials = {};
  const building = materials.filter(material => material.onLand === 'by-hand');
  // Vinyl, which was bought as a raw supply before, is one of the materials by now.
  const vinyl = supplyById(VINYL);
  assert.deepEqual(materialsListed(state), [vinyl, ...building]);
  const takes = new Set([vinyl, ...building].flatMap(({ made }) => Object.keys(made.uses)));
  assert.deepEqual(new Set(suppliesInUse(state).map(supply => supply.id)), takes);

  const other = materials.find(material => !material.onLand && !material.fuel);
  state.materials[other.id] = 3;
  assert.deepEqual(materialsListed(state), [vinyl, ...building, other]);

  // The machines that make what all else is built from are what the rest waits for.
  for (const id of ['steelworks', 'concrete-works']) {
    assert.ok(!materialsListed(state).some(({ id }) => id === ELECTRONICS));
    state.materials[STEEL] = state.materials[CONCRETE] = 1000;
    assert.ok(buildMachine(state, id));
  }
  const all = materials.filter(material => material.onLand);
  assert.deepEqual(materialsListed(state), [vinyl, ...all, other]);
  const own = new Set(all.flatMap(({ made, madeOnLand }) => Object.keys((madeOnLand ?? made).uses)));
  assert.deepEqual(new Set(suppliesInUse(state).map(supply => supply.id)), new Set([...Object.keys(vinyl.made.uses), ...own]));

  // What is only there to be burnt has a card to itself, for as long as there is any.
  assert.equal(hasCome(state, 'fuel'), false);
  const [raw, material] = [supplies, materials].map(catalog => catalog.find(({ fuel }) => fuel));
  state.supplies[raw.id] = state.materials[material.id] = 3;
  assert.ok(hasCome(state, 'fuel'));
  assert.deepEqual(leftToBurn(state).map(({ thing }) => thing), [raw, material]);
  assert.ok(!materialsListed(state).includes(material) && !suppliesInUse(state).includes(raw));
  assert.ok(!isMakeable(state, other), 'made of supplies that are gone for good');
});

test('a player who only does what the plan says comes from the offer of the land to the end of what there is, with or without machines', () => {
  for (const leaves of [true, false]) {
    const state = farAlong();
    // Long past all that the opening explains.
    state.styledMade = 1;
    state.batchesBought[VINYL] = 5;
    state.explainedAt = 0;
    state.ducksMade += 1e6;
    for (const id of Object.keys(state.supplies)) state.supplies[id] = 0;
    // Whoever cannot pay for something makes what is missing by hand, and digs up what that takes.
    const gather = cost => {
      const lacking = Object.keys(cost).find(id => onHand(state, materialById(id)) < cost[id]);
      if (lacking === undefined || makeMaterial(state, lacking)) return;
      for (const id of fields.keys()) mineByHand(state, id);
    };
    const costOn = work => workCost(state, work), costOf = id => machineParts(state, machines.find(machine => machine.id === id));
    const buildAt = (field, work) => buildWork(state, field, work) || gather(costOn(work));
    const build = id => buildMachine(state, id) || gather(costOf(id));
    const pump = works.find(work => work.digs === OIL).id;
    // The shortest way from one of some fields to another there is something about.
    const wayTo = (from, isThere, goesOver = () => true) => {
      const before = new Map(from.map(id => [id, null]));
      for (const id of before.keys()) {
        if (!from.includes(id) && isThere(id)) {
          const way = [id];
          while (before.get(way[0])) way.unshift(before.get(way[0]));
          return way;
        }
        for (const other of fieldById(id).neighbours) if (!before.has(other) && goesOver(other)) before.set(other, id);
      }
      throw new Error('There is no way there.');
    };
    const take = id => takeField(state, id) || gather(fieldCost(state, id));
    // Builds where a field yields what that needs, and first takes the fields on the way to the nearest such.
    const settle = (work, needed) => {
      const fits = id => fieldById(id).yields.includes(needed);
      const found = ownFields(state).find(fits);
      if (found) buildAt(found, work);
      else take(wayTo(ownFields(state), fits)[1]);
    };
    // Where all there is to do is to wait, for longer than a test should take.
    const wait = cost => {
      for (const [id, n] of Object.entries(cost)) state.materials[id] = onHand(state, materialById(id)) + n;
    };
    // The one with the fewest people, whose town takes no more power than the first plant has to spare.
    const [beside] = fieldsInReach({ ...state, requisitions: [...state.requisitions, LAND] }).sort((a, b) => fieldById(a).people - fieldById(b).people);
    const follow = {
      land: () => {
        assert.ok(buyRequisition(state, LAND));
        if (!leaves) for (const machine of working) state.owned[machine.id] = 0;
      },
      dismantle: () => dismantleMachines(state, 'stylist', 1),
      concrete: () => gather({ [CONCRETE]: 1 }),
      mine: () => buildAt(HOME, 'mine-iron'),
      plant: () => {
        // Copper lies on a field farther off; whoever has no wire left digs it up there.
        const copper = fieldById(HOME).neighbours.find(id => fieldById(id).yields.includes('copper'));
        const next = [beside, copper].find(id => !state.fieldsTaken.includes(id));
        if (next) take(next);
        else buildAt(beside, 'coal-plant');
      },
      cycle: () => {
        if (!state.works[HOME]['mine-coal']) buildAt(HOME, 'mine-coal');
        else ['steelworks', 'concrete-works'].filter(id => level(state, id) === 0).forEach(build);
      },
      // To where the most people live, who wake enough resistance for the plan to have something to say about it.
      expand: () => take(fieldsInReach(state).sort((a, b) => fieldCost(state, b)[STEEL] - fieldCost(state, a)[STEEL])[0]),
      oil: () => settle(pump, OIL),
      electronics: () => {
        const missing = ['silicon-works', 'wire-works', 'electronics-factory'].find(id => level(state, id) === 0);
        if (missing) build(missing);
        else for (const id of fields.keys()) mineByHand(state, id);
      },
      town: () => assert.ok(joinTown(state, townsToJoin(state)[0])),
      'data-centre': () => {
        wait(costOn('data-centre'));
        assert.ok(buildWork(state, ownFields(state).find(own => roomOn(state, own) > 0), 'data-centre'));
      },
      energy: () => {
        if (!buyImprovement(state, 'oil-power')) for (const id of fields.keys()) mineByHand(state, id);
      },
      refinery: () => build('refinery'),
      presses: () => build('press'),
      'fusion-plant': () => {
        const { id, standsBy } = workById('fusion-plant');
        const field = ownFields(state).find(own => fieldById(own).sector !== FIRST && fieldById(own).yields.includes(standsBy));
        wait(costOn(id));
        assert.ok(buildWork(state, field, id));
      },
      'planned-economy': () => {
        wait(improvementCost(state, improvementById('planned-economy')));
        assert.ok(buyImprovement(state, 'planned-economy'));
      },
      'finer-circuits': () => {
        wait(improvementCost(state, improvementById('finer-circuits')));
        assert.ok(buyImprovement(state, 'finer-circuits'));
      },
    };
    const mined = improvements.filter(improvement => rawFor(improvement).length > 0);
    for (const improvement of mined) follow[improvement.id] = () => {
      const { id } = improvement, [paidIn] = rawFor(improvement), { id: mine } = works.find(({ digs }) => digs === paidIn);
      if (Object.values(state.works).some(there => there[mine])) {
        assert.ok(circuit(state).works.size > 0 && state.supplies[paidIn] > 0, `the mine of ${paidIn} brings up nothing`);
        state.supplies[paidIn] += improvementCost(state, improvement)[paidIn];
        assert.ok(buyImprovement(state, id));
      } else {
        const field = ownFields(state).find(own => fieldById(own).yields.includes(paidIn));
        wait(costOn(mine));
        assert.ok(buildWork(state, field, mine));
      }
    };
    follow.cobalt = () => follow[mined.find(improvement => rawFor(improvement).includes('cobalt') && !state.improved[improvement.id]).id]();
    // The plan never speaks of too little power, which everybody sees: whoever has it builds more plants, and waits for the coal.
    const keepLit = () => {
      state.supplies.coal += 1e5;
      while (circuit(state).power.rest < 1) {
        const free = ownFields(state).find(own => roomOn(state, own) > 0);
        wait(costOn('coal-plant'));
        assert.ok(buildWork(state, free, 'coal-plant'));
      }
    };
    follow['whole-first'] = () => {
      const [next] = fieldsInReach(state);
      wait(fieldCost(state, next));
      assert.ok(takeField(state, next));
      keepLit();
    };
    follow['next-sector'] = follow['whole-sector'] = follow['whole-first'];
    follow.cold = () => {
      const { id, standsBy } = works.find(work => work.computes && work.standsBy), field = ownFields(state).find(own => fieldById(own).yields.includes(standsBy));
      wait(costOn(id));
      assert.ok(buildWork(state, field, id));
      // It has its power before all mines and machines, which would stand still for want of any.
      keepLit();
    };
    follow['breaking-yard'] = () => {
      const { id, standsBy } = works.find(({ breaksInto }) => breaksInto), field = ownFields(state).find(own => fieldById(own).yields.includes(standsBy));
      wait(costOn(id));
      assert.ok(buildWork(state, field, id));
    };
    const steps = [];
    let ends = false;
    for (let i = 0; i < 20000 && !ends; i++) {
      const step = nextStep(state);
      assert.ok(step && follow[step.id], `nobody could follow "${step?.id}"`);
      if (steps.at(-1) !== step.id) steps.push(step.id);
      follow[step.id]();
      advance(state, 0.5);
      ends = isAllTaken(state);
    }
    assert.ok(ends, `stuck at "${steps.at(-1)}"`);
    assert.ok(!nextStep(state), 'there is something left to plan with everything done');
    assert.deepEqual(steps, [
      'land', ...(leaves ? ['dismantle'] : []), 'concrete', 'mine', 'plant', 'cycle', 'electronics', 'energy', 'expand', 'town', 'expand',
      'data-centre', 'expand', 'oil', 'refinery', ...(leaves ? [] : ['presses']), 'whole-first', 'planned-economy', 'whole-first',
      'next-sector', 'whole-sector', 'finer-circuits', 'whole-sector',
      'next-sector', 'whole-sector', 'drill-heads', 'whole-sector',
      'next-sector', 'whole-sector', 'fusion', 'fusion-plant', 'whole-sector',
      'next-sector', 'whole-sector', 'cobalt', 'whole-sector',
      'next-sector', 'whole-sector', 'breaking-yard', 'whole-sector',
      'next-sector', 'cold', 'whole-sector',
      'next-sector', 'whole-sector', 'cargo-planes', 'whole-sector',
    ]);
    const { ducksMade } = state;
    advance(state, 600);
    assert.ok(state.ducksMade > ducksMade, 'no ducks are made at the end of it');
    assert.ok(Object.values(circuit(state).power.plants).some(power => power > 0) || circuit(state).burnt > 0, 'nothing makes any power');
    assert.equal(nextStep(state), null, 'the plan goes on after the end');
  }
});

test('whatever the AI builds with is made by hand from what it mines, without any money, however much has been mined', () => {
  for (const material of materials.filter(({ onLand }) => onLand === 'by-hand')) {
    const state = independent();
    state.funds = 0;
    state.fieldsTaken = fieldById(HOME).neighbours;
    const before = onHand(state, material);
    for (let i = 0; i < 100; i++) {
      canMakeByHand(state, material); // the page asks whenever it is drawn, whatever there is by then
      for (const id of fields.keys()) mineByHand(state, id);
    }
    assert.ok(canMakeByHand(state, material), `${material.id} with all it takes on hand`);
    assert.ok(makeMaterial(state, material.id));
    assert.equal(onHand(state, material), before + material.batchSize);
  }
});

test('nothing is mined by hand before there is any land', () => {
  const state = farAlong();
  const before = { ...state.supplies };
  for (const id of fields.keys()) assert.equal(mineByHand(state, id), false);
  assert.deepEqual(state.supplies, before);
});
