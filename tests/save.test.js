import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createState } from '../js/game/state.js';
import { advance } from '../js/game/sim.js';
import { shipDuck } from '../js/game/actions.js';
import { loadGame, saveGame, SAVE_KEY, UNREADABLE_KEY } from '../js/game/save.js';

function memoryStorage() {
  const items = new Map();
  return {
    getItem: key => (items.has(key) ? items.get(key) : null),
    setItem: (key, value) => items.set(key, String(value)),
    removeItem: key => items.delete(key),
  };
}

test('progress survives a save and a reload', () => {
  const storage = memoryStorage();
  const state = createState();
  for (let i = 0; i < 5; i++) shipDuck(state);
  advance(state, 30);
  saveGame(state, storage);

  const { state: loaded, problem } = loadGame(storage);
  assert.equal(problem, null);
  assert.deepEqual(loaded, state);
});

test('no save means a new game without complaint', () => {
  assert.deepEqual(loadGame(memoryStorage()), { state: null, problem: null });
});

test('an unreadable save is reported and kept, not silently replaced', () => {
  const storage = memoryStorage();
  storage.setItem(SAVE_KEY, '{ not json');
  const { state, problem } = loadGame(storage);
  assert.equal(state, null);
  assert.ok(problem, 'the reason should be reported');
  assert.equal(storage.getItem(UNREADABLE_KEY), '{ not json');
});

test('a save from before a field existed loads with that field at its default', () => {
  const storage = memoryStorage();
  const old = createState();
  delete old.styledMade;
  storage.setItem(SAVE_KEY, JSON.stringify({ format: 1, state: old }));
  assert.equal(loadGame(storage).state.styledMade, 0);
});
