import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createState } from '../js/game/state.js';
import { advance } from '../js/game/sim.js';
import {
  buyMachine, buyRequisition, buySupply, pickStyle, research, shipDuck, stepPrice,
} from '../js/game/actions.js';
import { batchPrice, demand, duckCost, duckPrice, productionRate, supplyById, unfoundPatterns } from '../js/game/derived.js';
import { plainStyle } from '../js/game/style.js';
import { styleKinds } from '../js/data/styles.js';
import { CRAFT, VINYL } from '../js/data/supplies.js';
import { tuning } from '../js/data/tuning.js';

/** The first option of a kind that is free from the start, other than the plain default. */
function freeOption(kindId) {
  const kind = styleKinds.find(k => k.id === kindId);
  const plainId = plainStyle()[kindId];
  return kind.options.find(o => o.researchCost === 0 && o.id !== plainId);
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

test('styling a duck makes it earn more than a plain one, after paying for its extras', () => {
  const plain = createState();
  plain.funds = 10;
  shipDuck(plain);
  advance(plain, secondsForBuyers(plain, 1));

  const styled = createState();
  styled.funds = 10;
  for (const kind of styleKinds) {
    const option = freeOption(kind.id);
    if (option) assert.ok(pickStyle(styled, kind.id, option.id));
  }
  shipDuck(styled);
  advance(styled, secondsForBuyers(styled, 1));

  assert.equal(styled.ducksSold, 1);
  assert.ok(styled.funds > plain.funds, `styled earned ${styled.funds}, plain ${plain.funds}`);
});

test('the next duck on the bench keeps the style of the one just made', () => {
  const state = createState();
  state.funds = 10;
  const hat = freeOption('hat').id;
  pickStyle(state, 'hat', hat);
  assert.ok(shipDuck(state));
  assert.equal(state.bench.hat, hat);
  // Restyling the bench leaves the duck already made as it was.
  pickStyle(state, 'hat', null);
  assert.equal(state.stockStyled[0].style.hat, hat);
});

test('buyers take styled ducks before plain ones', () => {
  const state = createState();
  state.funds = 10;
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

test('a pattern cannot be worn until research finds it, and research costs money', () => {
  const state = createState();
  const next = unfoundPatterns(state)[0];
  const kind = styleKinds.find(k => k.options.includes(next));
  assert.equal(pickStyle(state, kind.id, next.id), false);
  assert.equal(research(state), false, 'no money yet');

  state.funds = next.researchCost;
  assert.ok(research(state));
  assert.equal(state.funds, 0);
  assert.ok(pickStyle(state, kind.id, next.id));
});

test('research finds every pattern once, cheapest first, and each costs more than the last', () => {
  const state = createState();
  state.funds = Infinity;
  const costs = [];
  while (unfoundPatterns(state).length) {
    const before = unfoundPatterns(state).length;
    const next = unfoundPatterns(state)[0];
    assert.ok(research(state));
    assert.equal(unfoundPatterns(state).length, before - 1);
    costs.push(next.researchCost);
  }
  for (let i = 1; i < costs.length; i++) assert.ok(costs[i] >= costs[i - 1], `research cost ${costs[i]} after ${costs[i - 1]}`);
  assert.equal(research(state), false, 'nothing left to find');
  for (const kind of styleKinds) for (const option of kind.options) assert.ok(pickStyle(state, kind.id, option.id));
});

test('a hat or accessory is paid for when its duck ships; a colour costs nothing extra', () => {
  const state = createState();
  assert.ok(pickStyle(state, 'colour', freeOption('colour').id));
  assert.ok(shipDuck(state), 'a coloured duck ships on no money');
  assert.equal(state.funds, 0);

  const vinyl = state.supplies[VINYL];
  pickStyle(state, 'hat', freeOption('hat').id);
  assert.equal(shipDuck(state), false, 'the hat cannot be paid for');
  assert.equal(state.supplies[VINYL], vinyl, 'a duck that did not ship used no vinyl');

  state.funds = 10;
  assert.ok(shipDuck(state));
  assert.ok(state.funds < 10, 'the hat was paid for');
});

test('every extra still pays for itself bought ready-made', () => {
  const state = createState();
  for (const kind of styleKinds.filter(k => k.optional)) {
    for (const option of kind.options) {
      const look = { ...plainStyle(), [kind.id]: option.id };
      const cost = duckCost(state, look).money;
      assert.ok(cost > 0, `${option.id} should cost something`);
      assert.ok(option.premium > cost, `${option.id} adds ${option.premium} but costs ${cost}`);
    }
  }
});

test('the workshop makes extras from craft supplies, for less than ready-made', () => {
  const state = createState();
  const hat = freeOption('hat');
  const look = { ...plainStyle(), hat: hat.id };
  const readyMade = duckCost(state, look).money;

  state.funds = 1e6;
  assert.ok(buyRequisition(state, 'workshop'));
  state.funds = 0;
  pickStyle(state, 'hat', hat.id);
  assert.equal(shipDuck(state), false, 'no craft supplies yet');

  const craft = supplyById(CRAFT);
  state.funds = batchPrice(state, craft);
  assert.ok(buySupply(state, CRAFT));
  assert.equal(state.funds, 0);
  assert.ok(shipDuck(state), 'made from craft supplies, with no money left');
  const used = craft.batchSize - state.supplies[CRAFT];
  assert.ok(used > 0);
  assert.ok(used * batchPrice(state, craft) / craft.batchSize < readyMade,
    'making it should cost less than buying it');
});

test('presses turn vinyl into ducks, and stop when it runs out', () => {
  const state = createState();
  state.funds = 1e6;
  buyMachine(state, 'press');
  const vinyl = state.supplies[VINYL];
  advance(state, 2 * vinyl / productionRate(state));
  assert.equal(state.ducksMade, vinyl / tuning.vinylPerDuck);
  assert.equal(state.supplies[VINYL], 0);
});

test('a standing vinyl order keeps presses running on what the ducks earn', () => {
  const state = createState();
  state.funds = 1e6;
  for (let i = 0; i < 4; i++) buyMachine(state, 'press');
  assert.ok(buyRequisition(state, 'standing-order'));
  state.funds = 0;
  state.supplies[VINYL] = 0;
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
    state.supplies[VINYL] = 0;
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
  const ids = state.log.map(entry => entry.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.length > 0);
});
