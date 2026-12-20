import { test } from 'node:test';
import assert from 'node:assert/strict';

import { mostAhead, researchCosts } from '../js/data/research.js';
import { patterns, patternsOf, styleKinds } from '../js/data/styles.js';
import { research } from '../js/game/actions.js';
import { researchCost, unfoundPatterns } from '../js/game/derived.js';
import { createState } from '../js/game/state.js';
import { withSameLuck } from './luck.js';

/** Which kind each find of a game is of, by its place in the catalog. @param {string[]} found */
const kindsOf = found => found.map(id => styleKinds.findIndex(kind => kind.options.some(option => option.id === id)));

/** Finds every pattern in a number of games, one after another. @returns {string[][]} what each found, in order */
function games(count) {
  return withSameLuck(() => Array.from({ length: count }, () => {
    const state = createState();
    while (research(state, true)) { /* until nothing is left */ }
    return state.patterns;
  }));
}

/** How far the kind with the most finds is ahead of the one with the fewest, after each find. @param {string[]} found */
function leads(found) {
  const counts = styleKinds.map(() => 0);
  return kindsOf(found).map(kind => {
    counts[kind]++;
    return Math.max(...counts) - Math.min(...counts);
  });
}

test('there is a price for every find and none to spare', () => {
  assert.equal(researchCosts.length, patterns.length);
});

test('whatever the draw, every pattern is found, each kind in its order and none too far ahead of another', () => {
  for (const found of games(300)) {
    assert.equal(new Set(found).size, patterns.length);
    for (const kind of styleKinds) {
      const own = patternsOf(kind).map(option => option.id);
      assert.deepEqual(found.filter(id => own.includes(id)), own);
    }
    assert.ok(Math.max(...leads(found)) <= mostAhead, found.join(' '));
  }
});

test('the draw leaves something to chance: any kind can come first, and one can get as far ahead as it may', () => {
  const played = games(300);
  assert.equal(new Set(played.map(found => kindsOf(found)[0])).size, styleKinds.length);
  assert.ok(new Set(played.map(found => found.join())).size > 100, 'the games hardly differ');
  for (const [index, kind] of styleKinds.entries()) {
    assert.ok(played.some(found => kindsOf(found).slice(0, mostAhead).every(k => k === index)), `${kind.id} never gets ahead at the start`);
  }
});

test('a game that found its patterns in another order goes on from there, at the price of the next find, to the last', () => {
  for (const ahead of styleKinds) {
    const state = createState();
    state.patterns = patternsOf(ahead).map(option => option.id);
    assert.equal(researchCost(state), researchCosts[state.patterns.length]);
    while (research(state, true)) { /* until nothing is left */ }
    assert.equal(unfoundPatterns(state).length, 0, `stuck with ${state.patterns.join(' ')}`);
  }
});
