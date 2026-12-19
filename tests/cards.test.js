import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createState } from '../js/game/state.js';
import { advance } from '../js/game/sim.js';
import { buySupply, shipDuck, stepPrice } from '../js/game/actions.js';
import { demand, openRequisitions, shipBlocker, stat, visibleMachines } from '../js/game/derived.js';
import { VINYL } from '../js/data/supplies.js';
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
  assert.ok(state.cardsShown.includes('research'));
  state.funds = 0;
  advance(state, 1);
  assert.ok(state.cardsShown.includes('research'));
});

test('the bench never sends the player for vinyl to a card that is not there yet', () => {
  const state = createState();
  while (shipDuck(state)) advance(state, tuning.tickSeconds);
  assert.ok(shipBlocker(state), 'the vinyl never ran out');
  assert.ok(state.funds < stat(state, 'vinylBatchPrice'), 'there was money for more already');
  assert.ok(state.cardsShown.includes('supplies'));
});

test('the log says what to do about ducks nobody buys, long before a player who only makes more would give up', () => {
  const state = createState();
  const told = () => state.log.some(line => line.id === 'unsold-pile');
  while (!told() && state.time < 120) {
    if (!shipDuck(state)) buySupply(state, VINYL);
    advance(state, 0.3);
  }
  assert.ok(told(), `not said within ${state.time} seconds`);
  const before = demand(state);
  stepPrice(state, -1);
  assert.ok(demand(state) > before, 'what it says to do brings no more buyers');
});
