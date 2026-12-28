import { test } from 'node:test';
import assert from 'node:assert/strict';

import { takeField } from '../js/game/actions.js';
import { circuit } from '../js/game/circuit.js';
import { fieldsApart, isWhole } from '../js/game/land.js';
import { gameNearWorld } from '../js/game/near-world.js';
import { fieldsInReach, isInReach } from '../js/game/reach.js';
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

test('the game before the world has one field left to take in the first sector, and with it the way to all the others is open', () => {
  const state = loadedNearWorld(), nexts = sectors.filter(({ id, land }) => land && id !== FIRST);
  assert.deepEqual([isWhole(state, FIRST), nexts.some(({ id }) => isInReach(state, id)), fieldsInReach(state).length], [false, false, 1]);
  assert.ok(takeField(state, fieldsInReach(state)[0]), 'there is not enough for the last field');
  assert.deepEqual([isWhole(state, FIRST), fieldsInReach(state)], [true, nexts.map(({ land }) => land.home)]);
  assert.ok(takeField(state, nexts[0].land.home), 'there is not enough for the first field of the next sector');
});

test('everything is under way in it: no field is cut off, the factory makes what is built with, and could do with more power', () => {
  const state = loadedNearWorld(), now = circuit(state);
  assert.deepEqual([fieldsApart(state), [...now.towns.values()].filter(share => share < 1)], [[], []]);
  for (const made of ['steel', 'concrete', 'wire', 'electronics']) assert.ok(now.materials[made] > 0, made);
  assert.notEqual(now.fields.get(HOME).lack, null);
});

test('nothing is known or in stock in it that only another sector has', () => {
  const state = loadedNearWorld();
  assert.deepEqual([state.improved.fusion, state.improved['finer-circuits'], state.improved['drill-heads'], state.improved.magnets, state.improved['titanium-frames'], state.supplies.lithium, state.supplies.diamonds, state.supplies['rare-earths'], state.supplies.titanium], [undefined, undefined, undefined, undefined, undefined, 0, 0, 0, 0]);
  assert.ok(state.improved.fission > 0 && state.supplies.uranium > 0);
});

test('nothing is told in it of what happened before', () => {
  const state = loadedNearWorld();
  assert.deepEqual(state.log, []);
  assert.deepEqual(advance(state, 1).logged, []);
});
