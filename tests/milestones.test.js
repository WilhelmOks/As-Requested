import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createState } from '../js/game/state.js';
import { advance } from '../js/game/sim.js';
import { stepPrice } from '../js/game/actions.js';
import { duckPrice } from '../js/game/derived.js';
import { plainStyle } from '../js/game/style.js';
import { messages } from '../js/data/messages.js';
import { languages } from '../js/data/languages.js';

const logged = (state, id) => state.log.some(line => line.id === id);

test('a fresh test writes none of the lines that wait for a price', () => {
  const state = createState();
  advance(state, 1);
  assert.equal(logged(state, 'price-floor'), false);
  assert.equal(logged(state, 'price-tripled'), false);
});

test('seven sevens are remarked on with every one of them written out', () => {
  const state = createState();
  state.ducksMade = 7777776;
  advance(state, 1);
  assert.equal(logged(state, 'ducks-7777777'), false);
  state.ducksMade += 1;
  advance(state, 1);
  assert.ok(logged(state, 'ducks-7777777'));
  const line = messages.find(message => message.id === 'ducks-7777777');
  for (const { id } of languages) assert.match(line.text[id](), /^7[.,]777[.,]777 /, id);
});

test('the price taken as low as it goes is remarked on', () => {
  const state = createState();
  while (stepPrice(state, -1));
  advance(state, 1);
  assert.ok(logged(state, 'price-floor'));
});

test('the price taken to three times the fair price is remarked on, and not before', () => {
  const state = createState();
  const tripled = 3 * duckPrice(state, plainStyle());
  while (stepPrice(state, 1) && duckPrice(state, plainStyle()) < tripled) advance(state, 1);
  assert.equal(logged(state, 'price-tripled'), false);
  advance(state, 1);
  assert.ok(logged(state, 'price-tripled'));
});
