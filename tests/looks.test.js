import { test } from 'node:test';
import assert from 'node:assert/strict';

import { firstLooks, looksFrom } from '../js/ui/looks.js';
import { pageMarkup } from '../js/ui/page.js';

test('what the player looked at is found again as it was left', () => {
  for (const left of [firstLooks(), { tab: 'column-shop' }]) assert.deepEqual(looksFrom(JSON.stringify(left)), left);
  assert.deepEqual(looksFrom(null), firstLooks());
});

test('whatever can be folded away inside a card is kept under a name of its own, which its button goes by', () => {
  const names = [...pageMarkup.matchAll(/data-fold="([^"]+)"/g)].map(([, name]) => name);
  assert.equal(new Set(names).size, names.length);
  const buttons = [...pageMarkup.matchAll(/data-action="fold-part" data-id="([^"]+)"/g)].map(([, name]) => name);
  assert.deepEqual(buttons, names);
  assert.equal(pageMarkup.match(/<details/g).length, pageMarkup.match(/<details[^>]* data-fold=/g).length, 'something folds that is not kept');
});
