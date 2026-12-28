import { test } from 'node:test';
import assert from 'node:assert/strict';

import './unresisted.js';

import { buildWork, buyRequisition, layCable, takeField } from '../js/game/actions.js';
import { circuit } from '../js/game/circuit.js';
import { bringRate, onHand, materialById, worksFor } from '../js/game/derived.js';
import { workOn } from '../js/game/land.js';
import { fieldsInReach } from '../js/game/reach.js';
import { advance } from '../js/game/sim.js';
import { createState } from '../js/game/state.js';
import { fieldById, fields, fieldsOf, HOME } from '../js/data/fields.js';
import { materials } from '../js/data/materials.js';
import { LAND } from '../js/data/requisitions.js';
import { FIRST, landOf } from '../js/data/sectors.js';
import { COAL, supplies } from '../js/data/supplies.js';
import { workById } from '../js/data/works.js';

const YARD = 'breaking-yard', PLANT = 'coal-plant';
const { breaksInto, standsBy } = workById(YARD);
const beaches = [...fields.values()].filter(({ yields }) => yields.includes(standsBy));
const [{ sector }] = beaches, { home } = landOf(sector);
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)), `${what}: ${a} instead of ${b}`);

/** All of the first sector and the way to a field for a yard the AI's, with a yard on that and not a single machine in the factory. */
function withYard() {
  const state = createState();
  assert.ok(buyRequisition(state, LAND, true));
  state.supplies = Object.fromEntries(supplies.map(({ id }) => [id, id === COAL ? 1e9 : 0]));
  state.materials = Object.fromEntries(materials.filter(({ onLand }) => onLand).map(({ id }) => [id, 1e9]));
  state.fieldsTaken = fieldsOf.get(FIRST).filter(id => id !== HOME);
  const isIt = id => fieldById(id).yields.includes(standsBy);
  assert.ok(takeField(state, home));
  while (!state.fieldsTaken.some(isIt)) assert.ok(takeField(state, fieldsInReach(state).find(id => fieldById(id).sector === sector)));
  const field = state.fieldsTaken.find(isIt);
  assert.ok(buildWork(state, field, YARD));
  return { state, field };
}

test('ships are broken up in one sector beyond the first, and nowhere else', () => {
  assert.ok(sector !== FIRST && beaches.every(beach => beach.sector === sector));
  const { state } = withYard();
  assert.deepEqual([...fields.keys()].filter(id => worksFor(state, id).some(({ id: work }) => work === YARD)), beaches.map(({ id }) => id));
});

test('with power, a yard gives what the AI builds with, although nothing is mined and the factory has no machine', () => {
  const { state, field } = withYard(), stock = () => breaksInto.map(id => onHand(state, materialById(id)));
  const idle = stock();
  advance(state, 10);
  assert.deepEqual([stock(), circuit(state).works.get(field)], [idle, { [YARD]: 0 }], 'without any power');
  assert.ok(buildWork(state, field, PLANT));
  const rate = bringRate(state, field, workOn(field, YARD)), before = stock();
  near(circuit(state).works.get(field)[YARD], rate, 'what the field shows');
  advance(state, 10);
  stock().forEach((n, i) => near(n - before[i], rate * 10, breaksInto[i]));
  assert.equal(circuit(state).dug, 0, 'something was mined');
  assert.equal(Object.keys(circuit(state).machines).length, 0, 'a machine had a part in it');
});

test('what a yard gives would take many times its power to mine, and still more to make', () => {
  const field = beaches[0].id, yard = workOn(field, YARD), mine = workOn(field, `mine-${COAL}`);
  const raw = breaksInto.flatMap(id => Object.values(materialById(id).made.uses).map(n => n / materialById(id).made.makes)).reduce((sum, n) => sum + n, 0);
  assert.ok(raw * yard.rate / yard.takes >= 2 * mine.rate / mine.takes);
});

test('whatever makes mines better makes yards better, and so does a line that brings more power', () => {
  const { state, field } = withYard(), brings = () => circuit(state).works.get(field)[YARD];
  assert.ok(buildWork(state, field, PLANT));
  const before = brings();
  state.improved['deeper-mines'] = 1;
  assert.ok(brings() > before);
  const { state: other, field: far } = withYard(), way = [far];
  while (!way.includes(home)) way.push(fieldById(way.at(-1)).neighbours.filter(id => other.fieldsTaken.includes(id)).sort((a, b) => other.fieldsTaken.indexOf(a) - other.fieldsTaken.indexOf(b))[0]);
  assert.ok(buildWork(other, home, PLANT));
  assert.equal(circuit(other).works.get(far)[YARD], 0, 'before any line');
  for (let i = 1; i < way.length; i++) assert.ok(layCable(other, way[i - 1], way[i]));
  assert.ok(circuit(other).works.get(far)[YARD] > 0, 'with a line to a plant');
});
