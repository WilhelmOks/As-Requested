import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planColumns } from '../js/ui/spread.js';

// Cards are their own heights here, so a plan reads as the heights it stacks.
const plan = (/** @type {number[][]} */ groups, limit, columns, gap = 0) =>
  planColumns(groups, card => card, { limit, columns, gap });

test('groups that fit keep a column each, however many columns there is room for', () => {
  assert.deepEqual(plan([[100, 100], [150], [50, 50, 50]], 300, 6), [[100, 100], [150], [50, 50, 50]]);
});

test('a column running past the limit hands the cards that do not fit to a new column right after it', () => {
  assert.deepEqual(plan([[100], [100, 100, 100, 100], [100]], 250, 4), [[100], [100, 100], [100, 100], [100]]);
});

test('the gap between cards counts towards a column\'s height', () => {
  assert.deepEqual(plan([[100, 100]], 205, 2, 10), [[100], [100]]);
  assert.deepEqual(plan([[100, 100]], 210, 2, 10), [[100, 100]]);
});

test('with one column to spare, the tallest column that runs over gets it', () => {
  assert.deepEqual(plan([[100, 100, 100], [100, 100, 100, 100, 100]], 250, 3),
    [[100, 100, 100], [100, 100], [100, 100, 100]]);
});

test('a long group goes on into further columns while there are columns to spare, and no further', () => {
  assert.deepEqual(plan([[100, 100, 100, 100, 100]], 150, 3), [[100], [100], [100, 100, 100]]);
});

test('a single card taller than the limit keeps its column, and the rest still move on', () => {
  assert.deepEqual(plan([[400], [500, 100]], 300, 5), [[400], [500], [100]]);
});

test('a group with no cards shown takes no column', () => {
  assert.deepEqual(plan([[100], [], [100]], 300, 4), [[100], [100]]);
});
