import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createState } from '../js/game/state.js';
import { advance } from '../js/game/sim.js';
import { shipDuck } from '../js/game/actions.js';
import { loadGame, saveGame, SAVE_KEY, UNREADABLE_KEY } from '../js/game/save.js';
import { hasBegun, shopStock } from '../js/game/derived.js';
import { plainStyle } from '../js/game/style.js';
import { styleKinds } from '../js/data/styles.js';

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

test('a new test has not begun, and once time has run it has, through a save and a reload', () => {
  const storage = memoryStorage();
  const state = createState();
  saveGame(state, storage);
  assert.equal(hasBegun(/** @type {any} */ (loadGame(storage).state)), false);

  advance(state, 0.1);
  saveGame(state, storage);
  assert.equal(hasBegun(/** @type {any} */ (loadGame(storage).state)), true);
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

test('a save from before a supply existed loads with that supply at its starting amount', () => {
  const storage = memoryStorage();
  const old = createState();
  old.supplies = { vinyl: 7 };
  storage.setItem(SAVE_KEY, JSON.stringify({ format: 1, state: old }));
  const loaded = loadGame(storage).state;
  assert.equal(loaded.supplies.vinyl, 7);
  for (const id of Object.keys(createState().supplies).filter(id => id !== 'vinyl')) {
    assert.equal(loaded.supplies[id], createState().supplies[id], id);
  }
});

test('a save naming a pattern or material taken out of the game loads without it, and a duck wearing it goes without', () => {
  const storage = memoryStorage();
  const plain = plainStyle();
  const hat = styleKinds.find(kind => kind.id === 'hat').options[0].id;
  const old = {
    ...createState(),
    patterns: ['retired', hat],
    storeroom: { retired: 3, [hat]: 2 },
    materials: { 'retired-paint': 4 },
    bench: { ...plain, colour: 'retired' },
    stockPlain: 1,
    stockStyled: [{ style: { ...plain, colour: 'retired' } }, { style: { ...plain, colour: 'retired', hat } }],
    log: [{ time: 0, id: 'pattern-found', params: { option: 'retired' } }, { time: 0, id: 'pattern-found', params: { option: hat } }],
  };
  storage.setItem(SAVE_KEY, JSON.stringify({ format: 1, state: old }));
  const loaded = loadGame(storage).state;
  assert.deepEqual(loaded.patterns, [hat]);
  assert.deepEqual(loaded.storeroom, { [hat]: 2 });
  assert.deepEqual(loaded.materials, {});
  assert.deepEqual(loaded.bench, plain);
  assert.equal(loaded.stockPlain, 2, 'the duck that wore only what is gone is not back among the plain ones');
  assert.deepEqual(loaded.stockStyled.map(duck => duck.style), [{ ...plain, hat }]);
  assert.deepEqual(loaded.log.map(entry => entry.params.option), [hat]);
  assert.equal(shopStock(loaded).reduce((sum, look) => sum + look.n, 0), 3, 'the shop lost a duck');
});

test('a field the game no longer has is dropped on load', () => {
  const storage = memoryStorage();
  storage.setItem(SAVE_KEY, JSON.stringify({ format: 1, state: { ...createState(), retired: 3 } }));
  assert.equal(Object.hasOwn(loadGame(storage).state, 'retired'), false);
});

test('a save from before a field existed loads with that field at its default', () => {
  const storage = memoryStorage();
  const old = createState();
  delete old.styledMade;
  storage.setItem(SAVE_KEY, JSON.stringify({ format: 1, state: old }));
  assert.equal(loadGame(storage).state.styledMade, 0);
});
