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
      assert.deepEqual([prices[100], prices[200]], [2 * first[material], 3 * first[material]], `${id}: ${material}`);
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

test('works make the next dearer by as much wherever they stand, and building one and tearing it down comes to nothing', () => {
  const far = [...fields.values()].find(({ sector }) => sector !== FIRST).id, near = [...fields.values()].find(({ id, sector }) => sector === FIRST && id !== HOME).id;
  const size = sizeOn(far);
  assert.ok(size > 1);
  const next = [HOME, near, far].map(id => {
    const state = empty(), before = stock(state);
    assert.ok(buildWork(state, id, PLANT));
    const costs = [near, far].map(at => workCost(at, PLANT, worksInAll(state)));
    assert.ok(razeWork(state, id, PLANT));
    assert.deepEqual([stock(state), state.works], [before, {}]);
    return costs;
  });
  assert.deepEqual([next[1], next[2]], [next[0], next[0]]);
  // It is the same share more of what is as many times as large.
  const [at, there] = [0, 100].map(n => [near, far].map(id => workCost(id, PLANT, { [PLANT]: n })[STEEL]));
  assert.deepEqual([at[1] / at[0], there[1] / there[0]], [size, size]);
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
