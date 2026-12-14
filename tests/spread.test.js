import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planColumns } from '../js/ui/spread.js';

// Cards are their own heights here, so a plan reads as the heights it stacks.
const plan = (/** @type {number[]} */ cards, limit, columns, gap = 0) =>
  planColumns(cards, card => card, { limit, columns, gap });

test('cards pour down one column after another, a column taking cards while they fit', () => {
  assert.deepEqual(plan([100, 100, 150, 50, 50, 50], 300, 6), [[100, 100], [150, 50, 50, 50]]);
});

test('the gap between cards counts towards a column\'s height', () => {
  assert.deepEqual(plan([100, 100], 205, 2, 10), [[100], [100]]);
  assert.deepEqual(plan([100, 100], 210, 2, 10), [[100, 100]]);
});

test('cards that do not fit the columns there are grow every column just as tall as it takes', () => {
  assert.deepEqual(plan([100, 100, 100, 100, 100], 150, 2), [[100, 100, 100], [100, 100]]);
  assert.deepEqual(plan([100, 100, 100, 100], 150, 2, 10), [[100, 100], [100, 100]]);
});

test('a single card taller than the limit takes a column of its own', () => {
  assert.deepEqual(plan([400, 100], 300, 5), [[400], [100]]);
});

test('with room for one column, every card is in it', () => {
  assert.deepEqual(plan([100, 200, 300], 150, 1), [[100, 200, 300]]);
});
