import { test } from 'node:test';
import assert from 'node:assert/strict';

import { packageSets } from '../js/data/packages.js';
import { packageResearch, patternResearch } from '../js/data/research.js';
import { patternsOf, styleKinds } from '../js/data/styles.js';
import { researchPackage, researchPattern } from '../js/game/actions.js';
import { packageCost, patternCost, unfoundPackages, unfoundPatterns } from '../js/game/derived.js';
import { createState } from '../js/game/state.js';
import { withSameLuck } from './luck.js';

/** What research finds, and the orders it comes in. */
const searches = [
  {
    name: 'patterns', research: patternResearch,
    orders: styleKinds.map(kind => patternsOf(kind).map(option => option.id)),
    begin: () => createState(), find: state => researchPattern(state, true), found: state => state.patterns,
    left: unfoundPatterns, cost: patternCost,
  },
  {
    name: 'packages', research: packageResearch,
    orders: packageSets.map(set => set.packages.slice(1).map(pack => pack.id)),
    begin: () => ({ ...createState(), requisitions: ['packaging'] }), find: state => researchPackage(state, true), found: state => state.packagesFound,
    left: unfoundPackages, cost: packageCost,
  },
];

/** Finds everything in a number of games, one after another. @returns {string[][]} what each found, in order */
function games({ begin, find, found }, count) {
  return withSameLuck(() => Array.from({ length: count }, () => {
    const state = begin();
    while (find(state)) { /* until nothing is left */ }
    return found(state);
  }));
}

/** Which order each find of a game is of. */
const ordersOf = (orders, found) => found.map(id => orders.findIndex(order => order.includes(id)));

/** How far the order with the most finds is ahead of the one with the fewest, after each find. */
function leads(orders, found) {
  const counts = orders.map(() => 0);
  return ordersOf(orders, found).map(order => {
    counts[order]++;
    return Math.max(...counts) - Math.min(...counts);
  });
}

for (const search of searches) {
  const { name, orders, research } = search;

  test(`${name}: there is a price for every find and none to spare, each more than the last`, () => {
    const { costs } = research;
    assert.equal(costs.length, orders.flat().length);
    assert.ok(costs.every((cost, i) => cost > (costs[i - 1] ?? 0)), `${costs}`);
  });

  test(`${name}: whatever the draw, every one is found, each order in its own and none too far ahead of another`, () => {
    for (const found of games(search, 300)) {
      assert.equal(new Set(found).size, orders.flat().length);
      for (const order of orders) assert.deepEqual(found.filter(id => order.includes(id)), order);
      assert.ok(Math.max(...leads(orders, found)) <= research.mostAhead, found.join(' '));
    }
  });

  test(`${name}: the draw leaves something to chance, and any of them can get as far ahead as it may`, () => {
    const played = games(search, 300);
    orders.forEach((order, i) => {
      assert.ok(played.some(found => ordersOf(orders, found).slice(0, research.mostAhead).every(o => o === i)), `${order[0]} never comes early`);
    });
    const sequences = new Set(played.map(found => found.join()));
    assert.ok(sequences.size > 10, `only ${sequences.size} different games`);
  });

  test(`${name}: a game that found them in another order goes on from there, at the price of the next find, to the last`, () => {
    for (const order of orders) {
      const state = search.begin();
      search.found(state).push(...order);
      assert.equal(search.cost(state), research.costs[order.length]);
      while (search.find(state)) { /* until nothing is left */ }
      assert.equal(search.left(state).length, 0, `stuck with ${search.found(state).join(' ')}`);
    }
  });
}
