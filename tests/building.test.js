import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildMachine, buildWork, buyRequisition, dismantleMachines, razeWork } from '../js/game/actions.js';
import { machineParts, partsBack, workCost, worksInAll } from '../js/game/building.js';
import { level, machineById, onHand, materialById } from '../js/game/derived.js';
import { sizeOn } from '../js/game/land.js';
import { createState } from '../js/game/state.js';
import { fields, HOME } from '../js/data/fields.js';
import { machines } from '../js/data/machines.js';
import { materials, STEEL } from '../js/data/materials.js';
import { LAND } from '../js/data/requisitions.js';
import { FIRST } from '../js/data/sectors.js';
import { works } from '../js/data/works.js';

const PLANT = 'coal-plant';

/** Every field the AI's with nothing on it, no machines, and more than enough to build with. */
function empty() {
  const state = createState();
  assert.ok(buyRequisition(state, LAND, true));
  for (const id of Object.keys(state.supplies)) state.supplies[id] = 1e9;
  state.materials = Object.fromEntries(materials.map(({ id }) => [id, 1e9]));
  state.fieldsTaken = [...fields.keys()].filter(id => id !== HOME);
  state.improved['titanium-frames'] = 3;
  for (const id of Object.keys(state.owned)) state.owned[id] = 0;
  return state;
}
const stock = state => structuredClone(state.materials);
/** The kinds the AI builds, each as what one of them takes when there are so many. */
const kinds = [
  ...works.map(({ id }) => ({ id, takes: n => workCost(HOME, id, { [id]: n }) })),
  ...machines.filter(({ madeOf }) => madeOf).map(machine => ({ id: machine.id, takes: n => machineParts({ ...empty(), owned: { [machine.id]: n } }, machine) })),
];

test('the more there are of a kind, the more the next takes of everything, but only slowly, and always in whole numbers', () => {
  for (const { id, takes } of kinds) {
    const first = takes(0);
    for (const material of Object.keys(first)) {
      const prices = [...Array(300).keys()].map(n => takes(n)[material]);
      for (const [n, price] of prices.entries()) assert.ok(Number.isInteger(price) && (n === 0 || price >= prices[n - 1]), `${id}, ${n}: ${price} ${material}`);
      assert.deepEqual([prices[9], prices[10] > prices[9], prices[100]], [first[material], true, 2 * first[material]], `${id}: ${material}`);
    }
  }
});

test('one kind makes no other dearer', () => {
  const state = empty(), press = machineById('press'), mill = machineById('steelworks');
  const before = [machineParts(state, mill), workCost(HOME, PLANT, worksInAll(state))];
  state.owned[press.id] = 500;
  state.works[HOME] = { 'mine-coal': 500 };
  assert.deepEqual([machineParts(state, mill), workCost(HOME, PLANT, worksInAll(state))], before);
});

test('works that are larger count for as many as they are times as large, so it comes to nothing to build and tear down, in whatever order', () => {
  const at = sector => [...fields.values()].filter(field => (field.sector === FIRST) === (sector === FIRST)).map(({ id }) => id);
  const [far] = at('abroad'), near = at(FIRST).slice(0, 5), size = sizeOn(far);
  assert.ok(size > 1);
  const state = empty(), before = stock(state);
  // As dear as so many at home, one after the other.
  const larger = workCost(far, PLANT, worksInAll(state));
  assert.deepEqual(larger, workCost(HOME, PLANT, worksInAll(state), size));
  assert.ok(buildWork(state, far, PLANT));
  for (const id of near) for (let i = 0; i < 3; i++) assert.ok(buildWork(state, id, PLANT));
  // The one built while it was cheap goes first, and brings no more in the end than it took.
  assert.ok(razeWork(state, far, PLANT));
  for (const id of near) for (let i = 0; i < 3; i++) assert.ok(razeWork(state, id, PLANT));
  assert.deepEqual([stock(state), state.works], [before, {}]);
});

test('machines give back what they took, one by one or all at once', () => {
  for (const atOnce of [1, 25]) {
    const state = empty(), before = stock(state);
    const steelworks = machineById('steelworks'), left = () => before[STEEL] - onHand(state, materialById(STEEL));
    for (let i = 0; i < 25; i++) assert.ok(buildMachine(state, steelworks.id));
    assert.equal(left(), partsBack(state, steelworks, 25)[STEEL]);
    while (level(state, steelworks.id) > 0) assert.ok(dismantleMachines(state, steelworks.id, atOnce));
    assert.deepEqual(stock(state), before);
  }
});
