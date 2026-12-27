import { test } from 'node:test';
import assert from 'node:assert/strict';

import { clearSave, loadGame, saveGame } from '../js/game/save.js';
import { createState } from '../js/game/state.js';
import { DEV_FOLDER, inDevelopment, storageFor } from '../js/storage.js';

/** One host's storage, as a browser gives it to all of that host's pages. */
function hostStorage() {
  /** @type {Map<string, string>} */
  const kept = new Map();
  return {
    getItem: (/** @type {string} */ key) => kept.get(key) ?? null,
    setItem: (/** @type {string} */ key, /** @type {string} */ value) => { kept.set(key, value); },
    removeItem: (/** @type {string} */ key) => { kept.delete(key); },
  };
}

/** A game with some ducks made, to tell it from another by. @param {number} ducksMade */
const gameWith = ducksMade => ({ ...createState(), ducksMade });

test('only a page in the folder of the version in development is taken for it', () => {
  for (const page of ['', 'index.html']) assert.ok(inDevelopment(`/As-Requested/${DEV_FOLDER}/${page}`));
  for (const path of ['/', '/index.html', '/As-Requested/', '/As-Requested/index.html', `/As-Requested/${DEV_FOLDER}`]) assert.ok(!inDevelopment(path), path);
});

test('the released game and the one in development keep their saves apart, though the host gives them one storage', () => {
  const host = hostStorage();
  // What a player of the released game has from before there was a second one.
  saveGame(gameWith(1), host, Date.now());
  const released = storageFor(host, '/As-Requested/');
  assert.equal(loadGame(released).state?.ducksMade, 1, 'the released game lost its save');

  for (const page of ['', 'index.html']) {
    const dev = storageFor(host, `/As-Requested/${DEV_FOLDER}/${page}`);
    assert.equal(loadGame(dev).state, null, 'the game in development took up the released one');
    saveGame(gameWith(2), dev, Date.now());
    assert.equal(loadGame(dev).state?.ducksMade, 2);
    assert.equal(loadGame(released).state?.ducksMade, 1, 'the game in development wrote over the released one');
    clearSave(dev);
    assert.equal(loadGame(dev).state, null);
    assert.equal(loadGame(released).state?.ducksMade, 1, 'a reset in development reset the released game');
  }
});
