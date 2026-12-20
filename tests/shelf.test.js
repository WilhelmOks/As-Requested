// Which ducks the shop's shelf shows when there are more kinds than it has room for.

import test from 'node:test';
import assert from 'node:assert/strict';

import { kindsOnShow } from '../js/game/shelf.js';

/** Kinds waiting in the shop's order, one for each number, with that many ducks of it. @param {number[]} numbers */
const waiting = numbers => numbers.map((n, place) => ({ place, n, style: {} }));
/** @param {{ place: number }[]} kinds */
const places = kinds => kinds.map(kind => kind.place);

test('a shelf with room for every kind shows them all', () => {
  assert.deepEqual(places(kindsOnShow(waiting([1, 5, 2]), 3, new Set(), null)), [0, 1, 2]);
});

test('a shelf without room for every kind shows those there are most of, in the shop’s order', () => {
  assert.deepEqual(places(kindsOnShow(waiting([4, 1, 9, 2, 7]), 3, new Set(), null)), [0, 2, 4]);
});

test('a kind on show gives way only to one there are more of', () => {
  assert.deepEqual(places(kindsOnShow(waiting([3, 3, 3, 3]), 2, new Set([1, 3]), null)), [1, 3], 'as many of another took its place');
  assert.deepEqual(places(kindsOnShow(waiting([4, 3, 3, 5]), 2, new Set([1, 3]), null)), [0, 3], 'more of another did not');
});

test('the kind the player picked stays on show however few there are of it', () => {
  assert.deepEqual(places(kindsOnShow(waiting([8, 9, 1, 7]), 2, new Set([1, 2]), 2)), [1, 2]);
});
