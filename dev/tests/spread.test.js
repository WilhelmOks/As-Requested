import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planColumns } from '../js/ui/spread.js';

// Cards are their own heights here, so a plan reads as the heights it stacks.
const plan = (/** @type {number[]} */ cards, limit, columns, gap = 0) =>
  planColumns([cards], card => card, { limit, columns, gap });
const planGroups = (/** @type {number[][]} */ groups, limit, columns) =>
  planColumns(groups, card => card, { limit, columns, gap: 0 });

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

test('a group starts a column of its own where that needs no further column', () => {
  assert.deepEqual(planGroups([[200], [200], [100, 100]], 300, 3), [[200], [200], [100, 100]]);
});

test('a group starts a column of its own wherever the screen has room for one, though fewer would do', () => {
  assert.deepEqual(planGroups([[300], [100, 100], [100]], 300, 3), [[300], [100, 100], [100]]);
});

test('a group carries on under the one before where the screen has no room for another column', () => {
  assert.deepEqual(planGroups([[300], [100, 100], [100]], 300, 2), [[300], [100, 100, 100]]);
});

test('a group carries on under the one before where that saves the page from growing taller', () => {
  assert.deepEqual(planGroups([[200], [100], [300]], 300, 2), [[200, 100], [300]]);
});

test('a group may carry on under the last column of a group that runs over into a second one', () => {
  assert.deepEqual(planGroups([[200, 200], [100], [300]], 300, 3), [[200], [200, 100], [300]]);
});

test('with room for one column, every card is in it', () => {
  assert.deepEqual(plan([100, 200, 300], 150, 1), [[100, 200, 300]]);
});
