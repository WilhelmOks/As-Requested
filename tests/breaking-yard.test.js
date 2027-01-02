import { test } from 'node:test';
import assert from 'node:assert/strict';

import './unresisted.js';

import { buildWork, buyRequisition, takeField } from '../js/game/actions.js';
import { circuit } from '../js/game/circuit.js';
import { bringRate, onHand, materialById, roomOn, worksFor } from '../js/game/derived.js';
import { ownFields } from '../js/game/land.js';
import { fieldsInReach } from '../js/game/reach.js';
import { advance } from '../js/game/sim.js';
import { createState } from '../js/game/state.js';
import { fieldById, fields, fieldsOf, HOME } from '../js/data/fields.js';
import { improvementById, rawFor } from '../js/data/improvements.js';
import { materials } from '../js/data/materials.js';
import { LAND } from '../js/data/requisitions.js';
import { FIRST, landOf, sectors } from '../js/data/sectors.js';
import { COAL, supplies } from '../js/data/supplies.js';
import { workById } from '../js/data/works.js';
import { iconSvg } from '../js/ui/icon.js';
import { byFieldsMarkup } from '../js/ui/map/card.js';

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
  const idle = stock(), { [COAL]: coal } = state.supplies;
  state.supplies[COAL] = 0;
  advance(state, 10);
  assert.deepEqual([stock(), circuit(state).works.get(field)], [idle, { [YARD]: 0 }], 'without any power');
  state.supplies[COAL] = coal;
  while (circuit(state).power.rest < 1) assert.ok(buildWork(state, field, PLANT));
  const rate = bringRate(state, field, workById(YARD)), before = stock();
  near(circuit(state).works.get(field)[YARD], rate, 'what the field shows');
  advance(state, 10);
  stock().forEach((n, i) => near(n - before[i], rate * 10, breaksInto[i]));
  assert.equal(circuit(state).dug, 0, 'something was mined');
  assert.equal(Object.keys(circuit(state).machines).length, 0, 'a machine had a part in it');
});

test('what a yard gives would take many times its power to mine, and still more to make', () => {
  const { state, field } = withYard(), yard = workById(YARD), mine = workById(`mine-${COAL}`);
  const raw = breaksInto.flatMap(id => Object.values(materialById(id).made.uses).map(n => n / materialById(id).made.makes)).reduce((sum, n) => sum + n, 0);
  assert.ok(raw * bringRate(state, field, yard) / yard.takes >= 2 * mine.rate / mine.takes);
});

test('a yard gives as much on every beach, and more in step with the fields the AI has, wherever they lie', () => {
  const { state, field } = withYard(), yard = workById(YARD), had = ownFields(state).length, one = bringRate(state, field, yard);
  for (const { id } of beaches) assert.equal(bringRate(state, id, yard), one, id);
  const others = [...fields.keys()].filter(id => !ownFields(state).includes(id));
  for (const n of [1, 20, others.length]) near(bringRate({ ...state, fieldsTaken: [...state.fieldsTaken, ...others.slice(0, n)] }, field, yard), one * (had + n) / had, `${n} fields more`);
});

test('whatever makes mines better makes yards better, and so does less waste, and a plant anywhere', () => {
  const { state, field } = withYard(), brings = () => circuit(state).works.get(field)[YARD];
  while (circuit(state).power.rest === 1) assert.ok(buildWork(state, field, YARD));
  const alone = brings();
  while (roomOn(state, home) > 0) assert.ok(buildWork(state, home, PLANT));
  const powered = brings();
  assert.ok(powered > alone, `${powered} after ${alone}`);
  state.improved['deeper-mines'] = 1;
  const deeper = brings(), waste = improvementById('less-waste');
  assert.ok(deeper > powered);
  state.improved[waste.id] = 2;
  near(brings(), deeper * waste.endless.mul ** 2, 'with less waste');
});

test('what all fields bring together is told with the sector it comes from, as it is with the world, and with no other', () => {
  const { state } = withYard(), { icon } = workById(YARD), planes = improvementById('cargo-planes');
  const told = (/** @type {string[]} */ found) => byFieldsMarkup(state, circuit(state), found), toldAll = () => byFieldsMarkup(state, circuit(state));
  const inSectors = () => sectors.filter(({ brings = {} }) => told(Object.keys(brings)) !== '').map(({ id }) => id);
  const has = (/** @type {string} */ markup, /** @type {string} */ of) => markup.includes(iconSvg(of));
  assert.deepEqual(inSectors(), [sector]);
  assert.ok(has(toldAll(), icon) && !has(toldAll(), planes.icon));
  for (const id of breaksInto) assert.ok(has(toldAll(), materialById(id).icon), `nothing says how much ${id} that is`);
  state.improved[planes.id] = 1;
  const titanium = sectors.find(({ brings = {} }) => rawFor(planes).some(id => Object.hasOwn(brings, id)));
  assert.deepEqual(new Set(inSectors()), new Set([sector, titanium?.id]));
  assert.ok(has(toldAll(), icon) && has(toldAll(), planes.icon));
  for (const [id, own, other] of [[sector, icon, planes.icon], [titanium?.id, planes.icon, icon]]) {
    const markup = told(Object.keys(sectors.find(one => one.id === id)?.brings ?? {}));
    assert.ok(has(markup, own) && !has(markup, other), id);
  }
});
