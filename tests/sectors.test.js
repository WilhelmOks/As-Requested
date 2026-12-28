import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildWork, buyRequisition, joinTown, layCable, razeWork, takeCable, takeField } from '../js/game/actions.js';
import { circuit } from '../js/game/circuit.js';
import { addedByBuilding, addedByTaking } from '../js/game/containment.js';
import { materialById, onHand, worksFor } from '../js/game/derived.js';
import { cableCost, fieldCost, fieldsInReach, isInReach, isWhole, ownIn, townPower, workOn } from '../js/game/land.js';
import { nextStep } from '../js/game/plan.js';
import { loadGame, saveGame } from '../js/game/save.js';
import { advance } from '../js/game/sim.js';
import { createState } from '../js/game/state.js';
import { fieldById, fields, fieldsOf, HOME, lineId } from '../js/data/fields.js';
import { materials, STEEL } from '../js/data/materials.js';
import { messages } from '../js/data/messages.js';
import { LAND } from '../js/data/requisitions.js';
import { FIRST, landOf, sectors } from '../js/data/sectors.js';
import { COAL } from '../js/data/supplies.js';
import { townNeeds } from '../js/data/towns.js';
import { tuning } from '../js/data/tuning.js';
import { cable, workById } from '../js/data/works.js';

const PLANT = 'coal-plant';
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)), `${what}: ${a} instead of ${b}`);
const farther = sectors.filter(({ id, land }) => land && id !== FIRST);
const [abroad] = farther;
const gate = abroad.land.home, beside = fieldById(gate).neighbours[0];

/** All of the first sector the AI's with nothing on it, coal to burn, and more than enough to build with. */
function wholeFirst() {
  const state = createState();
  assert.ok(buyRequisition(state, LAND, true));
  for (const id of Object.keys(state.supplies)) state.supplies[id] = 0;
  state.supplies[COAL] = 1e9;
  state.materials = Object.fromEntries(materials.filter(({ onLand }) => onLand).map(({ id }) => [id, 1e9]));
  state.fieldsTaken = fieldsOf.get(FIRST).filter(id => id !== HOME);
  return state;
}
const taken = (state, ids) => { for (const id of ids) assert.ok(takeField(state, id), id); };

test('a sector is within reach once all of one beside it is had, and begins with one field of its own', () => {
  const state = wholeFirst();
  const last = state.fieldsTaken.pop();
  assert.ok(!isWhole(state, FIRST) && !isInReach(state, abroad.id));
  assert.equal(takeField(state, gate), false, 'before the first sector is whole');
  assert.ok(takeField(state, last));
  assert.ok(isWhole(state, FIRST) && isInReach(state, abroad.id));
  assert.deepEqual(fieldsInReach(state), farther.filter(({ borders }) => borders.includes(FIRST)).map(({ land }) => land.home));
  assert.equal(takeField(state, beside), false, 'beside the field it begins with, before that is had');
  taken(state, [gate, beside]);
  assert.deepEqual(ownIn(state, abroad.id), [gate, beside]);
  for (let next = fieldsInReach(state); next.length > 0; next = fieldsInReach(state)) taken(state, next);
  assert.equal(state.fieldsTaken.length + 1, fields.size, 'some field cannot be got to');
});

test('borders go both ways, and every sector there is land in lies beside another such', () => {
  for (const { id, borders, land } of sectors) {
    for (const other of borders) assert.ok(sectors.find(one => one.id === other)?.borders.includes(id), `${other} does not border on ${id}`);
    if (land && id !== FIRST) assert.ok(borders.some(other => fieldsOf.has(other)), `${id} cannot be got to`);
  }
});

test('beyond the first sector all is larger: what it costs, digs, takes, gives, wakes and needs', () => {
  const { size } = abroad.land;
  assert.ok(size > 1);
  const state = wholeFirst();
  taken(state, [gate]);
  const cheapest = Math.min(...fieldsOf.get(abroad.id).map(id => fieldCost(id)[STEEL]));
  assert.ok(cheapest >= Math.max(...fieldsOf.get(FIRST).filter(id => id !== HOME).map(id => fieldCost(id)[STEEL])), 'its fields cost less than those before');

  const { cost, gives, stirs } = workById(PLANT);
  const steel = onHand(state, materialById(STEEL)), wakes = addedByBuilding(state, gate, PLANT);
  assert.ok(worksFor(state, gate).includes(workOn(gate, PLANT)) && buildWork(state, gate, PLANT));
  assert.equal(steel - onHand(state, materialById(STEEL)), cost[STEEL] * size);
  assert.equal(circuit(state).fields.get(gate).gives, gives * size);
  assert.ok(stirs > 0 && wakes === addedByBuilding(state, 'nevada', PLANT) * size, 'on a field with as many people');
  assert.equal(addedByTaking(gate), addedByTaking('nevada') * size);
  assert.ok(razeWork(state, gate, 0));
  assert.equal(onHand(state, materialById(STEEL)), steel, 'torn down, all of it comes back');

  taken(state, [beside]);
  assert.ok(layCable(state, gate, beside));
  assert.equal(steel - onHand(state, materialById(STEEL)), fieldCost(beside)[STEEL] + cable.cost[STEEL] * size);
  assert.deepEqual(cableCost(HOME), cable.cost);
  assert.equal(circuit(state).lines[0].carries, tuning.stats.cableCarries.base * size);
  assert.ok(takeCable(state, lineId(gate, beside)));
  assert.equal(steel - onHand(state, materialById(STEEL)), fieldCost(beside)[STEEL]);
  assert.equal(townPower(gate), townNeeds[fieldById(gate).people] * size);
});

test('a town of another sector has its power from there, and stops resisting for it', () => {
  const state = wholeFirst();
  const city = fieldsOf.get(abroad.id).find(id => fieldById(id).people === 4);
  while (!state.fieldsTaken.includes(city)) taken(state, fieldsInReach(state));
  for (let i = 0; i < 2; i++) assert.ok(buildWork(state, city, PLANT));
  const wakes = circuit(state).resisted.get(city);
  assert.ok(wakes > 0 && joinTown(state, city));
  const now = circuit(state), share = now.towns.get(city);
  near(share, 2 * workOn(city, PLANT).gives / townPower(city), 'its share');
  near(now.resisted.get(city), wakes * (1 - share), 'what is left of the resistance');
  near(circuit(state).towns.size, 1, 'towns');
});

test('the plan leads into the next sector and to the end of it, where this version ends', () => {
  const state = wholeFirst();
  state.explainedAt = 0;
  state.firedMessages = messages.filter(({ endsForNow, id }) => !endsForNow && !['whole-usa', 'first-border'].includes(id)).map(({ id }) => id);
  const steps = [], logged = [];
  for (let next = fieldsInReach(state); ; next = fieldsInReach(state)) {
    logged.push(...advance(state, .5).logged);
    steps.push(nextStep(state)?.id);
    if (next.length === 0) break;
    taken(state, [next[0]]);
  }
  const ends = messages.filter(({ endsForNow }) => endsForNow).map(({ id }) => id);
  assert.equal(ends.length, 1);
  assert.deepEqual(['whole-usa', 'first-border', ...ends].map(id => logged.indexOf(id)).every((at, i, all) => at >= 0 && (i === 0 || at > all[i - 1])), true, logged.join());
  assert.equal(logged.at(-1), ends[0], 'it ended before the last field');
});

test('a game with land in another sector is saved and loaded with all of it', () => {
  const state = wholeFirst();
  taken(state, [gate, beside]);
  assert.ok(buildWork(state, beside, PLANT) && layCable(state, gate, beside));
  const store = new Map(), storage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value), removeItem: key => store.delete(key) };
  saveGame(state, storage);
  const loaded = loadGame(storage).state;
  assert.deepEqual([loaded.fieldsTaken, loaded.works, loaded.cables], [state.fieldsTaken, state.works, state.cables]);
  near(circuit(loaded).fields.get(beside).gives, landOf(abroad.id).size * workById(PLANT).gives, 'its plant');
});
