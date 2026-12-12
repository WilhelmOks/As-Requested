import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createState } from '../js/game/state.js';
import { advance } from '../js/game/sim.js';
import { buyMachine, buyRequisition, pickStyle, shipDuck, stepPrice, unlockPattern } from '../js/game/actions.js';
import { demand, duckPrice, productionRate } from '../js/game/derived.js';
import { plainStyle } from '../js/game/style.js';
import { styleKinds } from '../js/data/styles.js';
import { tuning } from '../js/data/tuning.js';

/** The first option of a kind that is free from the start, other than the plain default. */
function freeOption(kindId) {
  const kind = styleKinds.find(k => k.id === kindId);
  const plainId = plainStyle()[kindId];
  return kind.options.find(o => o.unlockCost === 0 && o.id !== plainId);
}

/** Seconds until the given number of buyers has certainly arrived. */
function secondsForBuyers(state, buyers) {
  return Math.ceil(buyers / demand(state)) + 1;
}

test('a duck shipped by hand is sold to the next buyer and pays its price', () => {
  const state = createState();
  shipDuck(state);
  advance(state, secondsForBuyers(state, 1));
  assert.equal(state.ducksSold, 1);
  assert.equal(state.funds, tuning.start.funds + duckPrice(state, plainStyle()));
});

test('styling a duck makes it earn more than a plain one', () => {
  const plain = createState();
  shipDuck(plain);
  advance(plain, secondsForBuyers(plain, 1));

  const styled = createState();
  for (const kind of styleKinds) {
    const option = freeOption(kind.id);
    if (option) assert.ok(pickStyle(styled, kind.id, option.id));
  }
  shipDuck(styled);
  advance(styled, secondsForBuyers(styled, 1));

  assert.equal(styled.ducksSold, 1);
  assert.ok(styled.funds > plain.funds, `styled earned ${styled.funds}, plain ${plain.funds}`);
});

test('buyers take styled ducks before plain ones', () => {
  const state = createState();
  shipDuck(state);
  shipDuck(state);
  pickStyle(state, 'hat', freeOption('hat').id);
  shipDuck(state);
  advance(state, secondsForBuyers(state, 1) - 1); // at least one buyer, and not three
  assert.ok(state.ducksSold >= 1 && state.ducksSold < 3);
  assert.equal(state.stockStyled.length, 0, 'the styled duck should be gone first');
});

test('buyers who find nothing leave: a long empty spell does not bank a rush', () => {
  const state = createState();
  advance(state, 600);
  for (let i = 0; i < 10; i++) shipDuck(state);
  advance(state, 1);
  assert.ok(state.ducksSold <= Math.ceil(demand(state)), `sold ${state.ducksSold} in one second`);
});

test('a cheaper duck finds more buyers', () => {
  const cheap = createState();
  const dear = createState();
  for (let i = 0; i < 6; i++) {
    assert.ok(stepPrice(cheap, -1));
    assert.ok(stepPrice(dear, 1));
  }
  for (const state of [cheap, dear]) {
    state.stockPlain = 10_000;
    advance(state, 120);
  }
  assert.ok(cheap.ducksSold > dear.ducksSold * 2, `cheap sold ${cheap.ducksSold}, dear ${dear.ducksSold}`);
});

test('a duck sells for the price the shop asks', () => {
  const state = createState();
  for (let i = 0; i < 4; i++) stepPrice(state, 1);
  shipDuck(state);
  advance(state, secondsForBuyers(state, 1));
  assert.equal(state.ducksSold, 1);
  assert.equal(state.funds, state.price);
  assert.ok(state.price > createState().price);
});

test('the price can be lowered only so far, and never to nothing', () => {
  const state = createState();
  let steps = 0;
  while (stepPrice(state, -1)) steps += 1;
  assert.ok(steps > 0);
  assert.ok(state.price > 0);
  assert.ok(Number.isFinite(demand(state)));
});

test('a locked pattern cannot be worn until bought, and buying it costs its price', () => {
  const hats = styleKinds.find(k => k.id === 'hat');
  const locked = hats.options.find(o => o.unlockCost > 0);
  const state = createState();
  assert.equal(pickStyle(state, 'hat', locked.id), false);
  assert.equal(unlockPattern(state, 'hat', locked.id), false, 'no money yet');

  state.funds = locked.unlockCost;
  assert.ok(unlockPattern(state, 'hat', locked.id));
  assert.equal(state.funds, 0);
  assert.equal(state.bench.hat, locked.id);
});

test('presses turn vinyl into ducks, and stop when it runs out', () => {
  const state = createState();
  state.funds = 1e6;
  buyMachine(state, 'press');
  const vinyl = state.vinyl;
  advance(state, 2 * vinyl / productionRate(state));
  assert.equal(state.ducksMade, vinyl / tuning.vinylPerDuck);
  assert.equal(state.vinyl, 0);
});

test('a standing vinyl order keeps presses running on what the ducks earn', () => {
  const state = createState();
  state.funds = 1e6;
  for (let i = 0; i < 4; i++) buyMachine(state, 'press');
  assert.ok(buyRequisition(state, 'standing-order'));
  state.funds = 0;
  state.vinyl = 0;
  state.stockPlain = 100; // something to sell, so there is money for the first reorder
  advance(state, 600);
  assert.ok(state.ducksMade > 100, `only ${state.ducksMade} ducks made`);
});

test('one long step plays out like the same time in short steps', () => {
  // Starting broke on a standing order: the presses only run on money the gap itself earns.
  const watched = createState();
  const background = createState();
  for (const state of [watched, background]) {
    state.funds = 1e6;
    for (let i = 0; i < 4; i++) buyMachine(state, 'press');
    buyRequisition(state, 'standing-order');
    state.funds = 0;
    state.vinyl = 0;
    state.stockPlain = 20;
  }
  for (let i = 0; i < 300; i++) advance(watched, 1);
  advance(background, 300);
  assert.ok(watched.ducksMade > 0);
  assert.equal(background.ducksMade, watched.ducksMade);
  assert.equal(background.ducksSold, watched.ducksSold);
});

test('each log line is written once', () => {
  const state = createState();
  advance(state, 5);
  advance(state, 5);
  const texts = state.log.map(entry => entry.text);
  assert.equal(new Set(texts).size, texts.length);
  assert.ok(texts.length > 0);
});
