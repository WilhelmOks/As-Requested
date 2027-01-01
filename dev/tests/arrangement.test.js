import { test } from 'node:test';
import assert from 'node:assert/strict';

import { arrangementsFrom, columnFor, putIn, stack } from '../js/ui/arrangement.js';

/** @param {string} card @param {number} column @param {number} height @param {number} [span] */
const block = (card, column, height, span = 1) => ({ card, column, span, height });
const tops = (/** @type {ReturnType<typeof stack>} */ blocks) => Object.fromEntries(blocks.map(({ card, top }) => [card, top]));
const names = (/** @type {{ card: string }[]} */ blocks) => blocks.map(({ card }) => card).join('');

test('every card lies as far up as those above it let it, a wide one under both its columns', () => {
  const blocks = [block('a', 0, 100), block('b', 1, 300), block('W', 0, 50, 2), block('c', 0, 10), block('d', 2, 20)];
  assert.deepEqual(tops(stack(blocks, 10)), { a: 0, b: 0, W: 310, c: 370, d: 0 });
});

test('a card out of sight takes no room, nor a gap', () => {
  assert.deepEqual(tops(stack([block('a', 0, 100), block('gone', 0, 0), block('b', 0, 100)], 10)), { a: 0, gone: 110, b: 110 });
});

test('a card is put above those of its own columns that lie lower, and those keep their order', () => {
  const blocks = [block('a', 0, 100), block('b', 0, 100), block('c', 1, 400)];
  const at = (/** @type {number} */ top) => names(putIn(blocks, block('X', 0, 50), top, 10).filter(({ column }) => column === 0));
  assert.deepEqual([at(-20), at(49), at(51), at(159), at(161), at(900)], ['Xab', 'Xab', 'aXb', 'aXb', 'abX', 'abX']);
  const wide = putIn(blocks, block('W', 0, 50, 2), 120, 10);
  assert.deepEqual(tops(stack(wide, 10)), { a: 0, W: 110, b: 170, c: 170 });
});

test('a card goes no farther out than beside the others, nor to where the columns do not fit any more', () => {
  const others = [block('a', 0, 100), block('b', 1, 100), block('gone', 5, 0)];
  const at = (/** @type {number} */ nearest, /** @type {number} */ span, /** @type {number} */ columns) => columnFor(nearest, block('X', 0, 50, span), others, columns);
  assert.deepEqual([at(-3, 1, 4), at(.4, 1, 4), at(.6, 1, 4), at(3, 1, 4)], [-1, 0, 1, 2]);
  assert.deepEqual([at(-3, 1, 2), at(3, 1, 2)], [0, 1]);
  assert.deepEqual([at(-3, 2, 3), at(3, 2, 3)], [-1, 1]);
  assert.equal(columnFor(3, block('X', 1, 50), [block('gone', 0, 0)], 4), 1, 'alone it stays');
});

test('without anything kept nothing is arranged', () => {
  assert.deepEqual([arrangementsFrom(null), arrangementsFrom(undefined), arrangementsFrom('{"3":[{"card":"a","column":1}]}')], [{}, {}, { 3: [{ card: 'a', column: 1 }] }]);
});
