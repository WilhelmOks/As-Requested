import { test } from 'node:test';
import assert from 'node:assert/strict';

import { takeField } from '../js/game/actions.js';
import { circuit } from '../js/game/circuit.js';
import { isWhole } from '../js/game/land.js';
import { gameNearWorld } from '../js/game/near-world.js';
import { fieldsInReach, isInReach } from '../js/game/reach.js';
import { loadGame, SAVE_KEY, saveText } from '../js/game/save.js';
import { advance } from '../js/game/sim.js';
import { messages } from '../js/data/messages.js';
import { nearWorld } from '../js/data/near-world.js';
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

test('the game played for it is still what is loaded: nothing it has is unknown by now', () => {
  const loaded = /** @type {Record<string, any>} */ (gameNearWorld());
  for (const [key, saved] of Object.entries(nearWorld.state)) {
    // What has come to the game since may stand beside it.
    if (Array.isArray(saved)) assert.deepEqual(loaded[key].slice(0, saved.length), saved, key);
    else assert.deepEqual(loaded[key], typeof saved === 'object' ? { ...loaded[key], ...saved } : saved, key);
  }
  assert.deepEqual(nearWorld.state.firedMessages.filter(id => !messages.some(message => message.id === id)), []);
});

test('everything is under way in it: the factory makes what is built with, and nothing in it lacks power', () => {
  const state = loadedNearWorld(), now = circuit(state);
  for (const made of ['steel', 'concrete', 'wire', 'electronics']) assert.ok(now.materials[made] > 0, made);
  assert.deepEqual([now.power.first, now.power.rest], [1, 1]);
});

test('nothing is known or in stock in it that only another sector has', () => {
  const state = loadedNearWorld();
  for (const id of ['fusion', 'finer-circuits', 'drill-heads', 'magnets', 'titanium-frames', 'battery-storage']) assert.equal(state.improved[id], undefined, id);
  for (const id of ['lithium', 'diamonds', 'rare-earths', 'titanium', 'cobalt']) assert.equal(state.supplies[id], 0, id);
  assert.ok(state.improved.fission > 0 && state.supplies.uranium > 0);
});

test('nothing is told in it of what happened before', () => {
  const state = loadedNearWorld();
  assert.deepEqual(state.log, []);
  assert.deepEqual(advance(state, 1).logged, []);
});
