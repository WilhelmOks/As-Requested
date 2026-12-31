import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placeWide, planColumns, roomFor } from '../js/ui/spread.js';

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

test('a wide card lies beside the first column, or over both where there are only two', () => {
  assert.deepEqual(placeWide([400], { columns: 4, gap: 10 }), { places: [{ column: 1, top: 0 }], starts: [0, 410, 410, 0] });
  assert.deepEqual(placeWide([400], { columns: 2, gap: 10 }), { places: [{ column: 0, top: 0 }], starts: [410, 410] });
  assert.deepEqual(placeWide([], { columns: 3, gap: 10 }), { places: [], starts: [0, 0, 0] });
});

test('a second wide card lies beside the first where there is room, and otherwise under it', () => {
  assert.deepEqual(placeWide([400, 300], { columns: 5, gap: 10 }).places, [{ column: 1, top: 0 }, { column: 3, top: 0 }]);
  assert.deepEqual(placeWide([400, 300], { columns: 4, gap: 10 }).places, [{ column: 1, top: 0 }, { column: 1, top: 410 }]);
});

const planUnder = (/** @type {number[][]} */ groups, limit, starts, gap = 0) =>
  planColumns(groups, card => card, { limit, columns: starts.length, gap, starts });

test('cards go on under a wide card, as far as the column has room left', () => {
  assert.deepEqual(planUnder([[300], [50, 50, 50]], 300, [0, 200, 200]), [[300], [50, 50], [50]]);
});

test('a column with too little room left under a wide card stays empty', () => {
  assert.deepEqual(planUnder([[300], [150], [150]], 300, [0, 200, 200, 0]), [[300], [], [], [150, 150]]);
});

test('cards that do not fit under a wide card grow the columns there just as tall as it takes', () => {
  assert.deepEqual(planUnder([[100], [150]], 300, [200, 200]), [[100], [150]]);
  assert.deepEqual(planUnder([[100], [150], [60]], 300, [200, 200], 10), [[100], [150, 60]]);
});

test('a card taller than the screen still finds a place beside a wide one', () => {
  assert.deepEqual(planUnder([[500], [100]], 300, [0, 200, 200]), [[500], [100]]);
});

test('no card is lost or moved out of order, whatever the screen', () => {
  const groups = [[300, 220], [410, 380], [620, 340], [500, 260, 330]];
  for (let columns = 2; columns <= 6; columns++) {
    for (const wide of [[], [430], [430, 430]]) {
      const { starts } = placeWide(wide, { columns, gap: 12 });
      const plan = planColumns(groups, card => card, { limit: 800, columns, gap: 12, starts });
      assert.deepEqual(plan.flat(), groups.flat());
      assert.ok(plan.length <= columns, `${plan.length} columns where ${columns} fit`);
    }
  }
});

test('a card is given all the room that fits, and none where there is none', () => {
  for (const fitting of [0, 1, 7, 99, 100]) assert.equal(roomFor(100.8, more => more <= fitting), fitting);
  assert.equal(roomFor(100.8, () => true), 100);
  assert.equal(roomFor(-20, () => true), 0);
});
