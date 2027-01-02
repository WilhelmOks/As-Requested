import { test } from 'node:test';
import assert from 'node:assert/strict';

import { fieldsOf } from '../js/data/fields.js';
import { FIRST, sectors } from '../js/data/sectors.js';
import { firstLooks, looksAtNext, looksFrom } from '../js/ui/looks.js';
import { WORLD } from '../js/ui/map/measure.js';
import { pageMarkup } from '../js/ui/page.js';

const other = sectors.find(({ id }) => id !== FIRST).id;
const pickIn = sector => fieldsOf.get(sector).at(-1);

test('what the player looked at is found again as it was left, on the map of a sector and on that of the world', () => {
  for (const shown of [other, WORLD]) {
    /** @type {import('../js/ui/looks.js').Looks} */
    const left = {
      tab: 'column-map',
      map: { shown, visited: FIRST, picks: { [FIRST]: pickIn(FIRST), [other]: pickIn(other) }, lenses: ['yields', 'power'], kept: 'whole' },
    };
    assert.deepEqual(looksFrom(JSON.stringify(left)), left);
  }
  assert.deepEqual(looksFrom(null), firstLooks());
  assert.deepEqual(looksFrom(JSON.stringify(firstLooks())), firstLooks());
  assert.deepEqual(looksFrom('{"tab":"column-shop"}'), { ...firstLooks(), tab: 'column-shop' }, 'from the game before there were maps');
});

test('sectors and fields there are no more are not looked at, and the rest stays as it was', () => {
  const left = firstLooks();
  left.map = { ...left.map, shown: 'atlantis', visited: 'atlantis', picks: { atlantis: pickIn(FIRST), [FIRST]: 'gone', [other]: pickIn(other) }, lenses: ['power'] };
  assert.deepEqual(looksFrom(JSON.stringify(left)).map, { ...firstLooks().map, picks: { [other]: pickIn(other) }, lenses: ['power'] });
});

test('a game put in place of another is looked at afresh, but with the same shown on the fields', () => {
  const left = looksFrom(null);
  left.tab = 'column-map';
  left.map = { ...left.map, shown: other, visited: other, picks: { [other]: pickIn(other) }, lenses: ['yields', 'power'], kept: null };
  assert.deepEqual(looksAtNext(left), { ...firstLooks(), map: { ...firstLooks().map, lenses: ['yields', 'power'] } });
});

test('whatever can be folded away inside a card is kept under a name of its own, which its button goes by', () => {
  const names = [...pageMarkup.matchAll(/data-fold="([^"]+)"/g)].map(([, name]) => name);
  assert.equal(new Set(names).size, names.length);
  const buttons = [...pageMarkup.matchAll(/data-action="fold-part" data-id="([^"]+)"/g)].map(([, name]) => name);
  assert.deepEqual(buttons, names);
  assert.equal(pageMarkup.match(/<details/g).length, pageMarkup.match(/<details[^>]* data-fold=/g).length, 'something folds that is not kept');
});
