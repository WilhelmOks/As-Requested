import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createState } from '../js/game/state.js';
import { advance } from '../js/game/sim.js';
import { stepPrice } from '../js/game/actions.js';
import { stat } from '../js/game/derived.js';

const logged = (state, id) => state.log.some(line => line.id === id);

test('a fresh test writes none of the lines that wait for a price', () => {
  const state = createState();
  advance(state, 1);
  assert.equal(logged(state, 'price-floor'), false);
  assert.equal(logged(state, 'price-tripled'), false);
});

test('the price taken as low as it goes is remarked on', () => {
  const state = createState();
  while (stepPrice(state, -1));
  advance(state, 1);
  assert.ok(logged(state, 'price-floor'));
});

test('the price taken to three times the fair price is remarked on, and not before', () => {
  const state = createState();
  const tripled = 3 * stat(state, 'fairPrice');
  while (stepPrice(state, 1) && state.price < tripled) advance(state, 1);
  assert.equal(logged(state, 'price-tripled'), false);
  advance(state, 1);
  assert.ok(logged(state, 'price-tripled'));
});
