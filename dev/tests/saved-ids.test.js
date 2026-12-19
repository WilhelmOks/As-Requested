import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createState } from '../js/game/state.js';
import { fields, readRecord, savedIds } from '../tools/saved-ids.mjs';

test('every field of the state says which names it holds', () => {
  assert.deepEqual(
    Object.keys(fields).sort(),
    Object.keys(createState()).sort(),
    'a field of the state is missing from `fields` in tools/saved-ids.mjs, or one listed there is gone',
  );
});

test('every name a save made so far can hold is still in the game', () => {
  const now = savedIds();
  const gone = Object.entries(readRecord()).flatMap(([kind, ids]) => ids.filter(id => !now[kind]?.includes(id)).map(id => `${kind}: ${id}`));
  assert.deepEqual(gone, [], [
    'Saves can hold these names, which the game no longer has; a save holding one loads without',
    'complaint and quietly loses what it held under it.',
    'Renamed: add an upgrade step in js/game/save.js that moves what saves hold to the new name.',
    'Removed on purpose: the save forgetting it may be fine, or may need a step too.',
    'Then run `node tools/saved-ids.mjs --forget`.',
  ].join('\n'));
});
