import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildMachine, buildWork, buyRequisition, dismantleMachines, razeWork } from '../js/game/actions.js';
import { machineParts, partsBack, workCost } from '../js/game/building.js';
import { level, machineById, onHand, materialById } from '../js/game/derived.js';
import { createState } from '../js/game/state.js';
import { fields, HOME } from '../js/data/fields.js';
import { machines } from '../js/data/machines.js';
import { materials, STEEL } from '../js/data/materials.js';
import { LAND } from '../js/data/requisitions.js';
import { FIRST } from '../js/data/sectors.js';
import { tuning } from '../js/data/tuning.js';
import { works } from '../js/data/works.js';

const PLANT = 'coal-plant';

/** Every field the AI's with nothing on it, no machines, and more than enough to build with. */
function empty() {
  const state = createState();
  assert.ok(buyRequisition(state, LAND, true));
  for (const id of Object.keys(state.supplies)) state.supplies[id] = 1e9;
  state.materials = Object.fromEntries(materials.map(({ id }) => [id, 1e9]));
  state.fieldsTaken = [...fields.keys()].filter(id => id !== HOME);
  for (const id of Object.keys(state.owned)) state.owned[id] = 0;
  return state;
}
const stock = state => structuredClone(state.materials);
/** The kinds the AI builds, each as what one of them takes when there are so many. */
const kinds = [
  ...works.map(({ id, dearer }) => ({ id, dearer, takes: n => workCost(empty(), id, 1, { [id]: n }) })),
  ...machines.filter(({ madeOf }) => madeOf).map(machine => ({ id: machine.id, dearer: undefined, takes: n => machineParts({ ...empty(), owned: { [machine.id]: n } }, machine) })),
];

test('the more there are of a kind, the more the next takes of everything, by the same factor each time and by a smaller one once there are many, and always in whole numbers', () => {
  const many = tuning.dearer.until;
  for (const { id, dearer, takes } of kinds) {
    const first = takes(0);
    for (const material of Object.keys(first)) {
      const prices = [...Array(61).keys()].map(n => takes(n)[material]);
      for (const [n, price] of prices.entries()) assert.ok(Number.isInteger(price) && (n === 0 || price > prices[n - 1]), `${id}, ${n}: ${price} ${material}`);
      const overTen = from => prices[from + 10] / prices[from], alike = (a, b) => assert.ok(Math.abs(a / b - 1) < 0.02, `${id}, ${material}: ${a} and ${b}`);
      alike(overTen(0), overTen(many - 10));
      alike(overTen(many), overTen(many + 20));
      if (dearer) alike(overTen(many), dearer.growth ** 10);
      else assert.ok(overTen(many) < overTen(0), `${id}: ${material} goes on as steeply`);
    }
  }
});

test('one kind makes no other dearer', () => {
  const state = empty(), press = machineById('press'), mill = machineById('steelworks');
  const before = [machineParts(state, mill), workCost(state, PLANT)];
  state.owned[press.id] = 500;
  state.works[HOME] = { 'mine-coal': 500 };
  assert.deepEqual([machineParts(state, mill), workCost(state, PLANT)], before);
});

test('works make the next dearer by as much wherever they stand, and building one and tearing it down comes to nothing', () => {
  const far = [...fields.values()].find(({ sector }) => sector !== FIRST).id, near = [...fields.values()].find(({ id, sector }) => sector === FIRST && id !== HOME).id;
  const next = [HOME, near, far].map(id => {
    const state = empty(), before = stock(state);
    assert.ok(buildWork(state, id, PLANT));
    const cost = workCost(state, PLANT);
    assert.ok(razeWork(state, id, PLANT));
    assert.deepEqual([stock(state), state.works], [before, {}]);
    return cost;
  });
  assert.ok(next[0][STEEL] > workCost(empty(), PLANT)[STEEL]);
  assert.deepEqual([next[1], next[2]], [next[0], next[0]]);
});

test('it makes no difference how the AI came by a machine: one brought along gives back what building it again takes', () => {
  const state = createState(), press = machineById('press'), brought = 12;
  state.owned = { [press.id]: brought };
  assert.ok(buyRequisition(state, LAND, true));
  const built = empty();
  for (let i = 0; i < brought; i++) assert.ok(buildMachine(built, press.id));
  assert.deepEqual([machineParts(state, press), partsBack(state, press, brought)], [machineParts(built, press), partsBack(built, press, brought)]);
  const next = machineParts(state, press);
  state.materials[STEEL] = 0;
  while (level(state, press.id) > 0) assert.ok(dismantleMachines(state, press.id, 1));
  for (let i = 0; i < brought; i++) assert.ok(buildMachine(state, press.id), `number ${i + 1} again`);
  assert.deepEqual([state.materials[STEEL], machineParts(state, press)], [0, next]);
});

test('machines there is no work for any more give only what each is made of, however many there are', () => {
  const state = createState(), robot = machineById('stylist');
  state.owned = { [robot.id]: 57 };
  assert.ok(buyRequisition(state, LAND, true));
  assert.equal(buildMachine(state, robot.id, true), false, 'they could be built again');
  assert.deepEqual(partsBack(state, robot, 57), { [STEEL]: 57 * robot.madeOf[STEEL] });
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
