import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createState } from '../js/game/state.js';
import { advance } from '../js/game/sim.js';
import { chooseMachineMode, pickStyle, stepPrice } from '../js/game/actions.js';
import { duckPrice } from '../js/game/derived.js';
import { noticeHour } from '../js/game/log.js';
import { plainStyle } from '../js/game/style.js';
import { messages } from '../js/data/messages.js';
import { languages } from '../js/data/languages.js';
import { OFF } from '../js/data/machines.js';
import { patterns } from '../js/data/styles.js';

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

test('switching off every machine is remarked on, and not while one still runs', () => {
  const state = createState();
  state.owned = { press: 2, marketing: 1 };
  chooseMachineMode(state, 'press', OFF.id);
  advance(state, 1);
  assert.equal(logged(state, 'machines-silent'), false, 'one kind of machine was called all of them');
  state.owned.mill = 1;
  advance(state, 1);
  assert.equal(logged(state, 'machines-silent'), false, 'a machine was still running');
  chooseMachineMode(state, 'mill', OFF.id);
  advance(state, 1);
  assert.ok(logged(state, 'machines-silent'));
});

test('gold from head to foot is remarked on once all of it is chosen, and all patterns once the last is found', () => {
  const state = createState();
  state.patterns = patterns.slice(1).map(pattern => pattern.id);
  advance(state, 1);
  assert.equal(logged(state, 'all-patterns'), false);
  state.patterns = patterns.map(pattern => pattern.id);
  pickStyle(state, 'colour', 'gold');
  pickStyle(state, 'hat', 'crown');
  advance(state, 1);
  assert.ok(logged(state, 'all-patterns'));
  assert.equal(logged(state, 'all-gold'), false);
  pickStyle(state, 'accessory', 'goldchain');
  advance(state, 1);
  assert.ok(logged(state, 'all-gold'));
});

test('the player who watches at three at night is remarked on then, and only the first night', () => {
  const state = createState();
  const lines = () => state.log.filter(line => line.id === 'three-at-night').length;
  for (const hour of [2, 4, 15]) noticeHour(state, new Date(2026, 0, 1, hour, 30));
  assert.equal(lines(), 0);
  for (const day of [1, 2]) noticeHour(state, new Date(2026, 0, day, 3, 0));
  assert.equal(lines(), 1);
});
