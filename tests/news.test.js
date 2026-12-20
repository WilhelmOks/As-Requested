import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { news } from '../js/data/news.js';
import { newsWaits, noteNewsRead } from '../js/news.js';

function memoryStorage() {
  const items = new Map();
  return {
    getItem: key => (items.has(key) ? items.get(key) : null),
    setItem: (key, value) => items.set(key, String(value)),
    removeItem: key => items.delete(key),
  };
}

test('a player who comes back is told what is new until they have read it, and then no more', () => {
  const storage = memoryStorage();
  assert.equal(newsWaits(storage, true), true);
  assert.equal(newsWaits(storage, true), true, 'it was counted as read before it was closed');
  noteNewsRead(storage);
  assert.equal(newsWaits(storage, true), false);
});

test('a player who starts with it is never told, when they come back neither', () => {
  const storage = memoryStorage();
  assert.equal(newsWaits(storage, false), false);
  assert.equal(newsWaits(storage, true), false);
});

test('the notice’s picture is there', () => {
  const file = readFileSync(new URL(`../${news.picture}`, import.meta.url));
  assert.equal(file.toString('latin1', 8, 12), 'WEBP');
});
