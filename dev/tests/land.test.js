import { test } from 'node:test';
import assert from 'node:assert/strict';

import './unresisted.js';

import { buildMachine, buildWork, buyRequisition, layCable, mineByHand, razeWork, takeCable, takeField } from '../js/game/actions.js';
import { logTimeAway, wentAway } from '../js/game/away.js';
import { hasCome } from '../js/game/cards.js';
import { circuit } from '../js/game/circuit.js';
import { leftToBurn, machineById, materialById, onHand, rateOfOne, roomOn, runYield, supplyById, worksFor } from '../js/game/derived.js';
import { fieldCost, fieldsApart, ownFields, richness } from '../js/game/land.js';
import { fieldsInReach } from '../js/game/reach.js';
import { loadGame, saveGame } from '../js/game/save.js';
import { advance } from '../js/game/sim.js';
import { createState } from '../js/game/state.js';
import { fields, HOME, lineEnds, lineId, lineIds } from '../js/data/fields.js';
import { machines } from '../js/data/machines.js';
import { CONCRETE, materials, STEEL } from '../js/data/materials.js';
import { LAND } from '../js/data/requisitions.js';
import { COAL, OIL, VINYL } from '../js/data/supplies.js';
import { messages } from '../js/data/messages.js';
import { tuning } from '../js/data/tuning.js';
import { cable, generator, heat, workById, works } from '../js/data/works.js';
import { mineable, yieldById } from '../js/data/yields.js';

const PLANT = works.find(work => work.gives).id;
const mineOf = raw => works.find(work => work.digs === raw).id;
const beside = fields.get(HOME).neighbours[0];

/** The AI's own land with nothing on it, nothing to burn, and more than enough to build with. */
function landed() {
  const state = createState();
  assert.ok(buyRequisition(state, LAND, true));
  for (const id of Object.keys(state.supplies)) state.supplies[id] = 0;
  state.materials = Object.fromEntries(materials.filter(({ onLand }) => onLand === 'by-hand').map(({ id }) => [id, 1e6]));
  return state;
}
const have = (state, id) => onHand(state, materialById(id));
const stocks = state => structuredClone({ supplies: state.supplies, materials: state.materials });

test('every field yields what is known, touches those that touch it, and can be got to', () => {
  for (const { id, yields, neighbours } of fields.values()) {
    for (const name of yields) yieldById(name);
    assert.ok(neighbours.length > 0 && !neighbours.includes(id), id);
    for (const other of neighbours) assert.ok(fields.get(other).neighbours.includes(id), `${other} does not touch ${id} back`);
    if (id !== HOME) assert.ok(fieldCost(createState(), id)[STEEL] > 0, id);
  }
  for (const line of lineIds) assert.equal(lineId(...lineEnds(line)), line);
  assert.throws(() => lineId(HOME, 'maine'));
});

test('the farther a field, the more it costs, and the more people live there too; nothing changes that', () => {
  const state = landed(), costs = () => [...fields.keys()].filter(id => id !== HOME).map(id => fieldCost(state, id));
  const before = costs();
  const near = fields.get(HOME).neighbours.map(id => fieldCost(state, id)[STEEL]);
  for (const id of fields.get(HOME).neighbours) assert.ok(takeField(state, id));
  const next = fieldsInReach(state).map(id => fieldCost(state, id)[STEEL]);
  assert.ok(Math.min(...next) > Math.min(...near) && Math.max(...next) > Math.max(...near));
  assert.deepEqual(costs(), before);
});

test('a field is taken over only from beside it, for its price, and once', () => {
  const state = landed();
  assert.equal(takeField(state, 'maine'), false);
  const steel = have(state, STEEL);
  assert.ok(takeField(state, beside));
  assert.equal(have(state, STEEL), steel - fieldCost(state, beside)[STEEL]);
  assert.equal(takeField(state, beside), false);
  state.materials = {};
  assert.equal(takeField(state, fieldsInReach(state)[0]), false, 'without the materials');
  assert.deepEqual(ownFields(state), [HOME, beside]);
});

test('works stand only on own fields, with room, and mines only where there is what they dig; torn down, all of it comes back', () => {
  const state = landed();
  const before = stocks(state);
  assert.equal(buildWork(state, beside, PLANT), false, 'on a field that is not its own');
  for (const { id, yields } of fields.values()) {
    const known = mineable.filter(({ digging }) => !digging.research).map(raw => raw.id);
    assert.deepEqual(worksFor(state, id).filter(work => work.digs).map(work => work.digs).sort(), yields.filter(raw => known.includes(raw)).sort());
  }
  assert.equal(buildWork(state, HOME, mineOf('copper')), false, 'a mine for what is not there');
  const room = roomOn(state, HOME);
  assert.ok(room > 1);
  for (let i = 0; i < room; i++) assert.ok(buildWork(state, HOME, mineOf('coal')));
  assert.equal(buildWork(state, HOME, mineOf('coal')), false, 'without room');
  assert.equal(razeWork(state, HOME, mineOf('sand')), false, 'one that is not there');
  for (let i = 0; i < room; i++) assert.ok(razeWork(state, HOME, mineOf('coal')));
  assert.equal(razeWork(state, HOME, mineOf('coal')), false);
  assert.deepEqual(stocks(state), before);
  assert.deepEqual(state.works, {});
});

test('cables lie only between own fields that touch, up to the most a line holds, and come back in full', () => {
  const state = landed();
  const wire = have(state, 'wire');
  assert.equal(layCable(state, HOME, beside), false);
  assert.ok(takeField(state, beside));
  const before = stocks(state);
  for (let i = 0; i < cable.most; i++) assert.ok(layCable(state, beside, HOME));
  assert.equal(layCable(state, HOME, beside), false);
  assert.equal(have(state, 'wire'), wire - cable.most * cable.cost.wire);
  for (let i = 0; i < cable.most; i++) assert.ok(takeCable(state, lineId(HOME, beside)));
  assert.equal(takeCable(state, lineId(HOME, beside)), false);
  assert.deepEqual([stocks(state), state.cables], [before, {}]);
});

test('a mine digs once it has power: from the generator or a plant, where there is something to burn and lines join it to them', () => {
  const state = landed();
  assert.ok(buildWork(state, HOME, mineOf('sand')));
  advance(state, 10);
  assert.equal(state.supplies.sand, 0, 'it dug without power');

  state.materials.felt = 100;
  advance(state, 10);
  const { rate, takes } = workById(mineOf('sand'));
  assert.ok(Math.abs(state.supplies.sand - 10 * rate * (1 + richness(HOME))) < 1e-6);
  assert.ok(Math.abs(100 - state.materials.felt - 10 * takes / heat.leftover) < 1e-6, 'it burns as much as it gives power for');

  // On another field, out of the generator's reach until there is a line.
  const far = 'mojave-desert';
  state.materials.felt = 0;
  state.supplies.coal = 1000;
  assert.ok(razeWork(state, HOME, mineOf('sand')) && takeField(state, far) && buildWork(state, far, mineOf('sand')));
  const digs = () => {
    state.supplies.sand = 0;
    const { coal } = state.supplies;
    advance(state, 10);
    return { sand: Math.round(state.supplies.sand * 1e6) / 1e6, coal: Math.round((coal - state.supplies.coal) * 1e6) / 1e6 };
  };
  const powered = { sand: 10 * rate * (1 + richness(far)), coal: 10 * takes / heat[COAL] };
  assert.deepEqual(digs(), { sand: 0, coal: 0 }, 'power came without a line');
  assert.deepEqual(fieldsApart(state), [far]);
  assert.ok(layCable(state, HOME, far));
  assert.deepEqual(fieldsApart(state), []);
  assert.deepEqual([digs(), circuit(state).fromGenerator, circuit(state).fromPlants], [powered, takes, 0]);

  assert.ok(takeCable(state, lineId(HOME, far)) && buildWork(state, far, PLANT));
  assert.deepEqual([digs(), circuit(state).fromGenerator, circuit(state).fromPlants], [powered, 0, takes]);
});

test('whatever burns takes what is left over first, one kind after another to the last piece, and coal only then', () => {
  const state = landed();
  // More need than the generator can meet, on the fields of the plants as well as at the factory.
  for (const id of [beside, 'mojave-desert']) assert.ok(takeField(state, id) && buildWork(state, id, PLANT) && layCable(state, HOME, id));
  for (const [field, raw] of [[HOME, 'iron-ore'], [HOME, 'iron-ore'], [HOME, 'limestone'], ['mojave-desert', 'sand'], ['mojave-desert', 'sand']]) assert.ok(buildWork(state, field, mineOf(raw)));
  const left = [['supplies', 'raw-wool', 40], ['materials', 'yarn', 300], ['materials', 'card', 200]];
  for (const [stock, id, n] of left) state[stock][id] = n;
  state.supplies.coal = 1000;
  state.materials.glass = 50;
  assert.deepEqual(leftToBurn(state).map(({ thing, have: n }) => [thing.id, n]), left.map(([, id, n]) => [id, n]));
  assert.ok(hasCome(state, 'fuel'));

  const { fromGenerator, fromPlants, burnt } = circuit(state), power = fromGenerator + fromPlants;
  assert.ok(fromGenerator > 0 && fromPlants > 0, 'one of them has nothing to do');
  assert.ok(Math.abs(burnt * heat.leftover - power) < 1e-6);
  const amounts = () => left.map(([stock, id]) => state[stock][id]);
  let before = amounts();
  while (leftToBurn(state).length > 0) {
    assert.equal(state.supplies.coal, 1000, 'coal was burnt while there was something left over');
    advance(state, tuning.tickSeconds);
    const after = amounts();
    after.forEach((n, i) => assert.ok(n === before[i] || after.slice(0, i).every(earlier => earlier === 0), 'a later kind was burnt before its turn'));
    before = after;
    assert.ok(state.time < 3600, 'it never comes to an end');
  }
  const lasted = left.reduce((sum, [, , n]) => sum + n, 0) / burnt;
  assert.ok(Math.abs(state.time - lasted) <= tuning.tickSeconds + 1e-6, `gone after ${state.time} s instead of ${lasted}`);
  assert.deepEqual(amounts(), [0, 0, 0]);
  assert.equal(state.materials.glass, 50, 'glass does not burn');
  assert.equal(hasCome(state, 'fuel'), false);

  advance(state, 16);
  assert.equal(state.log.filter(({ id }) => id === 'leftovers-burnt').length, 1);
  const now = circuit(state);
  assert.ok(Math.abs(now.fromGenerator + now.fromPlants - power) < 1e-6 && now.burnt === 0);
  assert.ok(Math.abs(1000 - state.supplies.coal - 16 * power / heat[COAL]) < power / heat[COAL], `${1000 - state.supplies.coal} coal burnt`);
});

test('who has nothing left over is not told that it is burnt', () => {
  const state = landed();
  state.supplies.coal = 1000;
  assert.ok(buildWork(state, HOME, mineOf('sand')));
  advance(state, 60);
  assert.ok(circuit(state).fromGenerator > 0);
  assert.ok(!state.log.some(({ id }) => id === 'generator' || id === 'leftovers-burnt'));
});

test('steelworks and concrete works make by the recipes what their speed allows, and stand still without power or raw supplies', () => {
  for (const [id, material] of [['steelworks', STEEL], ['concrete-works', CONCRETE]]) {
    const state = landed();
    assert.ok(buildMachine(state, id));
    const { made } = materialById(material);
    const before = have(state, material);
    advance(state, 10);
    assert.equal(have(state, material), before);
    assert.equal(circuit(state).machines[id].short, 'supplies');
    for (const raw of Object.keys(made.uses)) state.supplies[raw] = 100;
    // The coal of the one that takes some would do for its power as well.
    if (!(COAL in made.uses)) {
      advance(state, 10);
      assert.equal(have(state, material), before);
      assert.equal(circuit(state).machines[id].short, 'power');
    }
    state.materials.felt = 1000;
    advance(state, 10);
    const runs = 5;
    assert.ok(Math.abs(have(state, material) - before - runs * made.makes) < 1e-6, `${id} made ${have(state, material) - before}`);
    for (const [raw, n] of Object.entries(made.uses)) assert.ok(Math.abs(state.supplies[raw] - 100 + runs * n) < 1e-6);
    assert.equal(circuit(state).machines[id].short, null);
  }
});

test('presses still mould whole ducks from the vinyl there is, once there is power', () => {
  const state = landed();
  state.owned.press = 4;
  state.supplies[VINYL] = 50;
  const { ducksMade } = state;
  advance(state, 5);
  assert.equal(state.ducksMade, ducksMade);
  state.materials.felt = 1e6;
  advance(state, 600);
  assert.ok(state.ducksMade > ducksMade && Number.isInteger(state.ducksMade));
  assert.ok(state.supplies[VINYL] >= 0 && state.supplies[VINYL] < 2, `${state.supplies[VINYL]} vinyl left`);
});

test('oil becomes vinyl and the vinyl ducks, as many as the yield of the presses makes of it, and none of it gets lost', () => {
  const state = landed();
  state.owned[machines.find(({ effect }) => effect?.stat === 'pressYield').id] = 3;
  state.owned.press = 10;
  assert.ok(buildMachine(state, 'refinery'));
  const oil = 1000, { ducksMade } = state, press = machineById('press'), { made } = supplyById(VINYL);
  state.supplies[OIL] = oil;
  advance(state, 60);
  assert.deepEqual([state.supplies[OIL], state.supplies[VINYL], circuit(state).machines.refinery.short], [oil, 0, 'power']);

  state.materials.felt = 1e6;
  const seconds = 120;
  advance(state, seconds);
  const used = oil - state.supplies[OIL];
  assert.ok(Math.abs(used - seconds * rateOfOne(state, machineById('refinery')) * made.uses[OIL]) < 1e-6, `${used} oil used`);
  const ducks = state.ducksMade - ducksMade, each = tuning.vinylPerDuck / runYield(state, press);
  assert.ok(runYield(state, press) > 1.2, 'the yield is too small to tell');
  assert.ok(Math.abs(used * made.makes - state.supplies[VINYL] - ducks * each) < 1e-6, 'vinyl came from nowhere or got lost');
  assert.ok(state.supplies[VINYL] < 5 && ducks > used * 1.2, `${ducks} ducks of ${used} oil`);
  const { ducks: perSecond } = circuit(state);
  assert.ok(Math.abs(ducks / seconds - perSecond) < perSecond * .05, `${perSecond} said to be made per second`);
});

test('a refinery with neither oil nor presses to work for says what it lacks, and hoards the vinyl', () => {
  const state = landed();
  state.materials.felt = 1e6;
  assert.ok(buildMachine(state, 'refinery'));
  advance(state, 10);
  assert.deepEqual([state.supplies[VINYL], circuit(state).machines.refinery.short], [0, 'supplies']);
  state.supplies[OIL] = 100;
  advance(state, 10);
  assert.ok(state.supplies[VINYL] > 5 && circuit(state).ducks === 0);
});

test('a pump beside a plant brings up oil, and nothing else does but digging by hand where there is some', () => {
  const state = landed();
  const field = [...fields.values()].find(({ yields }) => yields.includes(OIL)).id;
  state.fieldsTaken = [...fields.keys()].filter(id => id !== HOME);
  assert.ok(buildWork(state, field, works.find(work => work.digs === OIL).id) && buildWork(state, field, PLANT));
  state.supplies.coal = 100;
  advance(state, 60);
  assert.ok(state.supplies[OIL] > 50, `${state.supplies[OIL]} oil`);
  const before = state.supplies[OIL];
  assert.ok(mineByHand(state, HOME));
  assert.equal(state.supplies[OIL], before);
  assert.ok(mineByHand(state, field));
  assert.equal(state.supplies[OIL], before + 1);
});

test('plants take coal before the steelworks do, so that a shortage slows down those alone and not all there is', () => {
  const state = landed();
  // Enough coal for the power, but not for the steelworks as well.
  for (const id of [beside, 'mojave-desert', 'arizona']) {
    assert.ok(takeField(state, id) && buildWork(state, id, PLANT));
    while (layCable(state, HOME, id));
  }
  for (const raw of ['coal', 'iron-ore', 'iron-ore']) assert.ok(buildWork(state, HOME, mineOf(raw)));
  while (buildWork(state, 'mojave-desert', mineOf('sand')));
  for (let i = 0; i < 6; i++) assert.ok(buildMachine(state, 'steelworks'));
  state.supplies.coal = 5;
  state.supplies['iron-ore'] = 1e5;
  advance(state, 600);
  const now = circuit(state);
  for (const [id, { gets, needs }] of now.fields) assert.ok(gets >= needs * .99, `${id} gets ${gets} of ${needs}`);
  assert.ok(now.machines.steelworks.runs > 0 && now.machines.steelworks.short === 'supplies');
});

test('a factory without power or coal is started again by hand', () => {
  const state = landed();
  assert.ok(takeField(state, beside) && buildWork(state, beside, PLANT) && layCable(state, HOME, beside));
  assert.ok(buildWork(state, HOME, mineOf('coal')));
  advance(state, 60);
  assert.equal(circuit(state).dug, 0);
  for (let i = 0; i < 5; i++) assert.ok(mineByHand(state, HOME));
  advance(state, 600);
  assert.ok(state.supplies.coal > 100, `${state.supplies.coal} coal`);
});

test('the same time brings the same, in short steps or long ones, and exactly what the rates say', () => {
  const build = () => {
    const state = landed();
    assert.ok(takeField(state, beside) && buildWork(state, beside, PLANT) && layCable(state, HOME, beside) && layCable(state, HOME, beside));
    for (const raw of ['coal', 'iron-ore']) assert.ok(buildWork(state, HOME, mineOf(raw)));
    assert.ok(buildMachine(state, 'steelworks'));
    state.supplies.coal = 100;
    state.supplies['iron-ore'] = 100;
    return state;
  };
  const rates = circuit(build());
  const short = build(), long = build();
  for (let i = 0; i < 1000; i++) advance(short, .02);
  advance(long, 20);
  for (const id of ['coal', 'iron-ore']) {
    assert.ok(Math.abs(short.supplies[id] - long.supplies[id]) < 1e-6, id);
    assert.ok(Math.abs(long.supplies[id] - 100 - 20 * rates.supplies[id]) < 1e-6, id);
  }
  assert.ok(Math.abs(have(short, STEEL) - have(long, STEEL)) < 1e-6);
});

test('land, works and lines come back from a save as they were', () => {
  const state = landed();
  assert.ok(takeField(state, beside) && buildWork(state, beside, PLANT) && layCable(state, HOME, beside));
  let saved = null;
  saveGame(state, { getItem: () => null, setItem: (_, text) => { saved = text; }, removeItem() {} }, 0);
  const { state: loaded } = loadGame({ getItem: () => saved, setItem() {}, removeItem() {} });
  assert.deepEqual([loaded.fieldsTaken, loaded.works, loaded.cables], [state.fieldsTaken, state.works, state.cables]);
  assert.deepEqual(circuit(loaded), circuit(state));
});

test('a player who was away is told what was made, ducks too, and nothing where nothing was', () => {
  const state = landed();
  const idle = wentAway(state);
  advance(state, 3600);
  logTimeAway(state, idle, false);
  assert.ok(!state.log.some(line => line.id.startsWith('away')), 'told of an absence in which nothing was made');
  state.materials.felt = 1e6;
  state.supplies.limestone = state.supplies.sand = 1e6;
  assert.ok(buildMachine(state, 'concrete-works'));
  const start = wentAway(state);
  advance(state, 3600);
  logTimeAway(state, start, false);
  const line = state.log.find(({ id }) => id === 'away-land');
  assert.ok(line.params.concrete > 1000 && line.params.steel === 0 && line.params.ducks === 0, JSON.stringify(line));

  state.owned.press = 4;
  state.supplies[VINYL] = 500;
  const later = wentAway(state);
  advance(state, 3600);
  logTimeAway(state, later, true);
  const { params } = state.log.find(({ id }) => id === 'away-land-stopped');
  assert.ok(params.ducks >= 499, JSON.stringify(params));
  // Only what there was some of is named; a line from before ducks were made there again has none.
  const { text } = messages.find(({ id }) => id === 'away-land-stopped');
  assert.match(text.en(params), /concrete and \S+ ducks made/);
  assert.doesNotMatch(text.en(params), /steel/);
  assert.match(text.en({ seconds: 3600, steel: 5, concrete: 7 }), /: 5 steel and 7 concrete made/);
});

test('what the AI has no use for but to burn is neither built with nor taken by a machine still at work', () => {
  const recipes = materials.filter(({ onLand }) => onLand).map(({ made, madeOnLand }) => madeOnLand ?? made)
    .flatMap(({ uses, parts = {}, instead = {} }) => [...Object.keys(uses), ...Object.keys(parts), ...Object.values(instead)]);
  const fuels = materials.filter(({ fuel }) => fuel);
  assert.ok(fuels.length > 0);
  for (const { id, onLand } of fuels) assert.ok(!onLand && !recipes.includes(id), id);
  for (const machine of machines) if (machine.takes) assert.ok(machine.madeOf, `${machine.id} works on, but could not be built`);
});
