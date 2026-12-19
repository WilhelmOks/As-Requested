import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createState } from '../js/game/state.js';
import { advance } from '../js/game/sim.js';
import { shipDuck } from '../js/game/actions.js';
import { openRequisitions, visibleMachines } from '../js/game/derived.js';
import { tuning } from '../js/data/tuning.js';

test('nobody buys before the shop opens after the first ducks, and buyers come once it has', () => {
  const state = createState();
  for (let i = 1; i < tuning.shopOpensAfter; i++) assert.ok(shipDuck(state), `no duck could be made after ${i - 1}`);
  advance(state, 600);
  assert.equal(state.ducksSold, 0);
  assert.equal(state.cardsShown.includes('shop'), false);
  const offered = [...visibleMachines(state), ...openRequisitions(state)].map(offer => offer.id);
  assert.deepEqual(offered, [], 'something costs money before there is any to be had');

  assert.ok(shipDuck(state));
  advance(state, 600);
  assert.ok(state.ducksSold > 0);
  assert.ok(state.cardsShown.includes('shop'));
  assert.ok(state.log.some(line => line.id === 'shop-opens'));
});

test('a fresh test shows none of the cards that wait for something', () => {
  const state = createState();
  advance(state, 1);
  assert.deepEqual(state.cardsShown, []);
});

test('a card once shown stays, though what showed it is gone again', () => {
  const state = createState();
  state.funds = 1e6;
  advance(state, 1);
  assert.ok(state.cardsShown.includes('supplies'));
  state.funds = 0;
  advance(state, 1);
  assert.ok(state.cardsShown.includes('supplies'));
});
