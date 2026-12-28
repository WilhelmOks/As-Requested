import { test } from 'node:test';
import assert from 'node:assert/strict';

import './unresisted.js';

import { buildMachine, buildWork, buyRequisition, layCable, razeWork, takeField } from '../js/game/actions.js';
import { circuit } from '../js/game/circuit.js';
import { fieldsApart, workOn } from '../js/game/land.js';
import { createState } from '../js/game/state.js';
import { fieldById, fieldsOf, HOME } from '../js/data/fields.js';
import { improvements } from '../js/data/improvements.js';
import { materials } from '../js/data/materials.js';
import { LAND } from '../js/data/requisitions.js';
import { FIRST, sectors } from '../js/data/sectors.js';
import { COAL, supplies } from '../js/data/supplies.js';
import { tuning } from '../js/data/tuning.js';
import { generator, works } from '../js/data/works.js';

const PLANT = 'coal-plant';
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)), `${what}: ${a} instead of ${b}`);
const abroad = sectors.find(({ id, land }) => land && id !== FIRST);
const gate = abroad.land.home, beside = fieldById(gate).neighbours[0];
const mine = works.find(({ digs }) => digs && fieldById(gate).yields.includes(digs)).id;

/** All of the first sector the AI's and the first field of the next, with nothing on them, more than enough of everything, and every kind of works known. */
function begun() {
  const state = createState();
  assert.ok(buyRequisition(state, LAND, true));
  state.supplies = Object.fromEntries(supplies.map(({ id }) => [id, 1e9]));
  state.materials = Object.fromEntries(materials.filter(({ onLand }) => onLand).map(({ id }) => [id, 1e9]));
  state.improved = Object.fromEntries(improvements.filter(({ opens }) => opens).map(({ id }) => [id, 1]));
  state.fieldsTaken = [...fieldsOf.get(FIRST).filter(id => id !== HOME), gate];
  state.madeAt.electronics = state.time;
  return state;
}
const sentIn = now => now.deliveries.get(abroad.id).sent;

test('what a sector has left over goes from the field it begins with to the factory, and no farther than it is needed', () => {
  const state = begun(), { gives } = workOn(gate, PLANT);
  const short = structuredClone(state);
  while (circuit(short).fields.get(HOME)?.lack !== 'power') assert.ok(buildMachine(short, 'steelworks'));
  const { needs, gets } = circuit(short).fields.get(HOME);
  near(circuit(short).deliveries.get(abroad.id).wanted, needs - gets, 'what the factory would take, before there is any plant');
  assert.equal(circuit(short).fields.has(gate), false, 'a field with nothing on it is short of power');

  assert.ok(buildWork(state, gate, PLANT));
  assert.deepEqual([circuit(state).fromPlants, sentIn(circuit(state))], [0, 0], 'power was made for nobody');
  while ((circuit(state).fields.get(HOME)?.needs ?? 0) <= generator.gives) assert.ok(buildMachine(state, 'steelworks'));
  const now = circuit(state), sent = sentIn(now);
  assert.ok(sent > 0 && sent < gives);
  near(sent + now.fromGenerator, now.fields.get(HOME).needs, 'what the factory needs');
  near(now.fromPlants, sent, 'what the plant makes');
  assert.equal(now.fields.get(HOME).lack, null);
  assert.equal(now.fields.get(HOME).gives, generator.gives, 'it counts as made where the factory stands');

  // From a field beside that, only what the line carries.
  assert.ok(razeWork(state, gate, PLANT) && takeField(state, beside));
  assert.ok(buildWork(state, beside, PLANT) && buildWork(state, beside, PLANT));
  assert.equal(sentIn(circuit(state)), 0, 'it came without a line');
  assert.deepEqual(fieldsApart(state), [beside]);
  assert.ok(layCable(state, gate, beside));
  assert.deepEqual(fieldsApart(state), []);
  while (circuit(state).fields.get(HOME).lack === null) assert.ok(buildMachine(state, 'steelworks'));
  const full = circuit(state), { sent: most, wanted, lack } = full.deliveries.get(abroad.id);
  near(most, tuning.stats.cableCarries.base * abroad.land.size, 'what comes through the line');
  assert.ok(wanted > most && lack === 'line' && full.lines[0].isTight, 'nobody can see why there is no more');
  near(full.fields.get(gate).gets, most, 'what sets out');
});

test('whoever digs in a sector has its power before the factory, and nothing goes there from the factory', () => {
  const state = begun(), { gives } = workOn(gate, PLANT), { takes } = workOn(gate, mine);
  assert.ok(buildWork(state, gate, PLANT));
  while (circuit(state).fields.get(HOME)?.lack !== 'power') assert.ok(buildMachine(state, 'steelworks'));
  near(sentIn(circuit(state)), gives, 'all of it goes to the factory');
  assert.ok(buildWork(state, gate, mine));
  const now = circuit(state);
  assert.equal(now.fields.get(gate).share, 1, 'the mine there went short');
  near(sentIn(now), gives - takes, 'what is left of it');

  assert.ok(razeWork(state, gate, PLANT));
  while (buildWork(state, HOME, PLANT));
  const dark = circuit(state);
  assert.deepEqual([dark.fields.get(gate).gets, dark.fields.get(gate).lack, dark.works.get(gate)], [0, 'apart', { [mine]: 0 }]);
  assert.ok(dark.fields.get(HOME).gets > generator.gives);
});

test('a fuel with more heat goes first, whichever sector its plant is in', () => {
  const state = begun(), water = fieldById(gate).neighbours.find(id => fieldById(id).yields.includes('water'));
  assert.ok(takeField(state, water) && buildWork(state, water, 'nuclear-plant') && layCable(state, water, gate));
  assert.ok(buildWork(state, gate, PLANT) && buildWork(state, HOME, PLANT));
  assert.ok(buildMachine(state, 'steelworks'));
  const now = circuit(state);
  near(sentIn(now), now.fields.get(HOME).needs, 'all of it');
  assert.deepEqual([now.works.get(gate), now.works.get(HOME), now.fromGenerator], [{ [PLANT]: 0 }, { [PLANT]: 0 }, 0], 'coal was burnt');
  near(now.works.get(water)['nuclear-plant'], sentIn(now), 'what the other makes');
});

test('data centres have the power of a sector before the mines there', () => {
  const state = begun(), { gives } = workOn(gate, PLANT);
  assert.ok(buildWork(state, gate, PLANT) && buildWork(state, gate, mine));
  const computes = () => circuit(state).machines['data-centre'];
  do assert.ok(buildMachine(state, 'data-centre')); while (computes().short === null);
  const now = circuit(state);
  near(sentIn(now), gives, 'all of it');
  assert.equal(now.fields.get(gate).share, 0, 'the mine got some of it');
  const without = structuredClone(state);
  delete without.owned['data-centre'];
  near(now.computing - circuit(without).computing, computes().runs, 'what computes is what has power');
});
