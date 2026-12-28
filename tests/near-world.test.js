import { test } from 'node:test';
import assert from 'node:assert/strict';

import { takeField } from '../js/game/actions.js';
import { circuit } from '../js/game/circuit.js';
import { fieldsApart, fieldsInReach, isInReach, isWhole } from '../js/game/land.js';
import { gameNearWorld } from '../js/game/near-world.js';
import { loadGame, SAVE_KEY, saveText } from '../js/game/save.js';
import { advance } from '../js/game/sim.js';
import { HOME } from '../js/data/fields.js';
import { FIRST, sectors } from '../js/data/sectors.js';

/** The game as the page has it once it was put in place of another. */
function loadedNearWorld() {
  const text = saveText(gameNearWorld(), Date.now());
  const { state, problem } = loadGame({ getItem: key => (key === SAVE_KEY ? text : null), setItem() {}, removeItem() {} });
  assert.equal(problem, null);
  return state;
}

test('the game before the world has one field left to take in the first sector, and with it the way to the next is open', () => {
  const state = loadedNearWorld(), next = sectors.find(({ id, land }) => land && id !== FIRST);
  assert.deepEqual([isWhole(state, FIRST), isInReach(state, next.id), fieldsInReach(state).length], [false, false, 1]);
  assert.ok(takeField(state, fieldsInReach(state)[0]), 'there is not enough for the last field');
  assert.deepEqual([isWhole(state, FIRST), fieldsInReach(state)], [true, [next.land.home]]);
  assert.ok(takeField(state, next.land.home), 'there is not enough for the first field of the next sector');
});

test('everything is under way in it: no field is cut off, the factory makes what is built with, and could do with more power', () => {
  const state = loadedNearWorld(), now = circuit(state);
  assert.deepEqual([fieldsApart(state), [...now.towns.values()].filter(share => share < 1)], [[], []]);
  for (const made of ['steel', 'concrete', 'wire', 'electronics']) assert.ok(now.materials[made] > 0, made);
  assert.notEqual(now.fields.get(HOME).lack, null);
});

test('nothing is told in it of what happened before', () => {
  const state = loadedNearWorld();
  assert.deepEqual(state.log, []);
  assert.deepEqual(advance(state, 1).logged, []);
});
