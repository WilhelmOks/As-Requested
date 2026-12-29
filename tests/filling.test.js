import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildWork, buyRequisition, fillField, fillFields } from '../js/game/actions.js';
import { fullResistance } from '../js/game/resistance.js';
import { roomOn } from '../js/game/derived.js';
import { canBegin, fillingOf, fillingsOf } from '../js/game/filling.js';
import { ownFields } from '../js/game/land.js';
import { createState } from '../js/game/state.js';
import { fields, fieldsOf, HOME } from '../js/data/fields.js';
import { materials } from '../js/data/materials.js';
import { LAND } from '../js/data/requisitions.js';
import { landOf } from '../js/data/sectors.js';
import { storeyFrame } from '../js/data/works.js';

const MINE = 'mine-coal', PLANT = 'coal-plant';
const abroad = landOf('africa').home;
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)), `${what}: ${a} instead of ${b}`);

/** Every field the AI's with nothing on it, frames for more storeys, machines to build with, and more than enough of everything. @param {number} [frames] */
function allTaken(frames = 3) {
  const state = createState();
  assert.ok(buyRequisition(state, LAND, true));
  for (const id of Object.keys(state.supplies)) state.supplies[id] = 1e9;
  state.materials = Object.fromEntries(materials.filter(({ onLand }) => onLand).map(({ id }) => [id, 1e9]));
  state.fieldsTaken = [...fields.keys()].filter(id => id !== HOME);
  Object.assign(state.improved, { 'construction-machines': 1, ...(frames > 0 && { 'titanium-frames': frames }) });
  return state;
}
/** What there is to pay with, in one list. */
const purse = ({ materials: made, supplies }) => ({ ...made, ...supplies });
const spent = (before, after) => Object.fromEntries(Object.keys(before).map(id => [id, before[id] - after[id]]).filter(([, n]) => n > 0));

test('construction machines fill every free place of a field, in the shares of what stands there, for as much as it costs by hand', () => {
  for (const id of [HOME, abroad]) for (const [mines, plants] of [[1, 0], [2, 1], [1, 2]]) {
    const pair = [allTaken(), allTaken()], [filled, byHand] = pair;
    const there = id === HOME ? MINE : 'mine-limestone';
    for (const state of pair) {
      for (let i = 0; i < mines; i++) assert.ok(buildWork(state, id, there));
      for (let i = 0; i < plants; i++) assert.ok(buildWork(state, id, PLANT));
    }
    const before = purse(filled), told = fillingOf(filled, id), resisted = fullResistance(filled, id), room = roomOn(filled, id);
    assert.ok(room > 0 && fillField(filled, id));
    assert.equal(roomOn(filled, id), 0);
    const { [there]: dug, [PLANT]: fired = 0 } = filled.works[id];
    assert.equal(dug * plants, fired * mines, `${dug} and ${fired} of ${mines} and ${plants}`);
    while (byHand.works[id][there] < dug) assert.ok(buildWork(byHand, id, there));
    while ((byHand.works[id][PLANT] ?? 0) < fired) assert.ok(buildWork(byHand, id, PLANT));
    assert.deepEqual(purse(filled), purse(byHand), 'paid otherwise than by hand');
    // And it is told beforehand.
    assert.deepEqual(told.cost, spent(before, purse(filled)));
    assert.ok(told.cost.titanium > 0, 'nothing for the frames');
    assert.equal(Object.values(told.works).reduce((sum, n) => sum + n, 0), room);
    near(told.adds, fullResistance(filled, id) - resisted, 'resistance');
  }
});

test('nothing is filled without the machines, on an empty field, or on a full one', () => {
  const state = allTaken();
  assert.equal(fillFields(state), false, 'with nothing built anywhere');
  assert.deepEqual([fillingsOf(state, ownFields(state)), canBegin(state, ownFields(state)), state.works], [null, false, {}]);
  assert.ok(buildWork(state, HOME, MINE));
  delete state.improved['construction-machines'];
  assert.deepEqual([fillField(state, HOME), fillField(state, HOME, true), fillingOf(state, HOME)], [false, false, null]);
  state.improved['construction-machines'] = 1;
  assert.ok(fillField(state, HOME));
  assert.deepEqual([fillField(state, HOME), fillField(state, HOME, true), fillingOf(state, HOME)], [false, false, null]);
});

test('with too little for all of it they build whole storeys as long as there is enough for one, and keep the shares', () => {
  const state = allTaken();
  assert.ok(buildWork(state, HOME, MINE) && buildWork(state, HOME, PLANT) && buildWork(state, HOME, PLANT));
  const { cost } = fillingOf(state, HOME), storey = storeyFrame.cost.titanium * 3;
  state.supplies.titanium = storey * 2 + 1;
  assert.ok(cost.titanium > state.supplies.titanium && canBegin(state, [HOME]));
  assert.ok(fillField(state, HOME));
  assert.deepEqual([state.works[HOME], state.supplies.titanium], [{ [MINE]: 3, [PLANT]: 6 }, 1]);
  const before = purse(state);
  assert.deepEqual([canBegin(state, [HOME]), fillField(state, HOME), purse(state)], [false, false, before]);
  assert.ok(fillField(state, HOME, true), 'not for free either');
  assert.deepEqual([roomOn(state, HOME), purse(state)], [0, before]);
});

test('all fields at once are filled from the one had longest on, those with nothing on them are left out, for as much as is told', () => {
  const state = allTaken(0), [first, second, empty] = fieldsOf.get('africa').filter(id => fields.get(id).yields.includes('limestone'));
  state.fieldsTaken = [second, empty, first];
  for (const id of [first, second]) assert.ok(buildWork(state, id, 'mine-limestone'));
  const each = [second, first].map(id => fillingOf(state, id)), all = fillingsOf(state, ownFields(state));
  assert.deepEqual(all.adds, each.map(({ field, adds }) => ({ field, adds })));
  assert.equal(all.places, [first, second].reduce((sum, id) => sum + roomOn(state, id), 0));
  // What is built on the first makes the same dearer on the second.
  for (const id of materials.map(({ id }) => id).filter(id => all.cost[id])) assert.ok(all.cost[id] > each[0].cost[id] + each[1].cost[id], id);
  const whole = structuredClone(state), before = purse(whole);
  assert.ok(fillFields(whole));
  assert.deepEqual(all.cost, spent(before, purse(whole)));
  // Enough for one of them only.
  for (const [id, n] of Object.entries(each[0].cost)) state.materials[id] = n;
  assert.ok(fillFields(state));
  assert.deepEqual([roomOn(state, second), roomOn(state, first) > 0, state.works[empty]], [0, true, undefined]);
  assert.ok(fillFields(state, true));
  assert.deepEqual([roomOn(state, first), state.works[empty]], [0, undefined]);
});
