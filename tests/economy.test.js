import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createState } from '../js/game/state.js';
import { advance } from '../js/game/sim.js';
import {
  buyItem, buyMachine, buyRequisition, buySupply, craftItem, pickStyle, research, shipDuck, stepPrice,
} from '../js/game/actions.js';
import {
  batchPrice, demand, duckPrice, hasChoice, inStoreroom, isKnown, itemBatchPrice, itemBatchUnits, itemPrice, machineCost,
  productionRate,
  supplyById, unfoundPatterns,
} from '../js/game/derived.js';
import { isItem, plainStyle } from '../js/game/style.js';
import { styleKinds } from '../js/data/styles.js';
import { machines } from '../js/data/machines.js';
import { requisitions } from '../js/data/requisitions.js';
import { CRAFT, VINYL } from '../js/data/supplies.js';
import { tuning } from '../js/data/tuning.js';

/**
 * The cheapest option of a kind that is taken from the storeroom, found and with one batch of
 * it bought, its price handed over for the purpose; the bench is left as it was.
 */
function stocked(state, kindId) {
  const kind = styleKinds.find(k => k.id === kindId);
  const option = kind.options.filter(isItem).sort((a, b) => a.researchCost - b.researchCost)[0];
  state.patterns.push(option.id);
  state.funds += itemBatchPrice(option);
  assert.ok(buyItem(state, kind.id, option.id));
  return option;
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

test('at the start only plain ducks can be made', () => {
  const state = createState();
  for (const kind of styleKinds) {
    for (const option of kind.options) {
      if (isKnown(state, option)) assert.equal(option.id, plainStyle()[kind.id], `${option.id} is known from the start`);
    }
  }
});

test('a kind offers a choice once research has found something for it', () => {
  const state = createState();
  for (const kind of styleKinds) assert.equal(hasChoice(state, kind), false, `${kind.id} offers a choice at the start`);
  state.funds = unfoundPatterns(state)[0].researchCost;
  const found = unfoundPatterns(state)[0];
  assert.ok(research(state));
  for (const kind of styleKinds) assert.equal(hasChoice(state, kind), kind.options.includes(found), kind.id);
});

test('a styled duck earns more than a plain one, by more than what it wears cost', () => {
  const plain = createState();
  shipDuck(plain);
  advance(plain, secondsForBuyers(plain, 1));

  const styled = createState();
  const worn = styleKinds.map(kind => stocked(styled, kind.id));
  for (const option of worn) pickStyle(styled, styleKinds.find(k => k.options.includes(option)).id, option.id);
  assert.equal(styled.funds, 0);
  shipDuck(styled);
  advance(styled, secondsForBuyers(styled, 1));

  assert.equal(styled.ducksSold, 1);
  const spent = worn.reduce((sum, option) => sum + itemPrice(option), 0);
  assert.ok(styled.funds - spent > plain.funds, `styled earned ${styled.funds} on ${spent} worn, plain ${plain.funds}`);
});

test('the next duck on the bench keeps the style of the one just made', () => {
  const state = createState();
  const hat = stocked(state, 'hat').id;
  pickStyle(state, 'hat', hat);
  assert.ok(shipDuck(state));
  assert.equal(state.bench.hat, hat);
  // Restyling the bench leaves the duck already made as it was.
  pickStyle(state, 'hat', null);
  assert.equal(state.stockStyled[0].style.hat, hat);
});

test('buyers take styled ducks before plain ones', () => {
  const state = createState();
  shipDuck(state);
  shipDuck(state);
  pickStyle(state, 'hat', stocked(state, 'hat').id);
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

test('a duck takes what it wears from the storeroom, and is not made without it', () => {
  const state = createState();
  for (const kind of styleKinds) {
    const option = kind.options.filter(isItem)[0];
    state.patterns.push(option.id);
    assert.ok(pickStyle(state, kind.id, option.id));
    const vinyl = state.supplies[VINYL];
    assert.equal(shipDuck(state), false, `no ${option.id} in the storeroom yet`);
    assert.equal(state.supplies[VINYL], vinyl, 'a duck that was not made used no vinyl');

    assert.equal(buyItem(state, kind.id, option.id), false, 'no money for it yet');
    state.funds = itemBatchPrice(option);
    assert.ok(buyItem(state, kind.id, option.id));
    assert.equal(state.funds, 0);
    assert.equal(inStoreroom(state, option), tuning.itemBatch);
  }
  assert.ok(shipDuck(state));
  for (const option of styleKinds.map(kind => kind.options.filter(isItem)[0])) {
    assert.equal(inStoreroom(state, option), tuning.itemBatch - 1, `one ${option.id} was used`);
  }
});

test('a pattern must be found before it can be bought', () => {
  const state = createState();
  const option = unfoundPatterns(state)[0];
  const kind = styleKinds.find(k => k.options.includes(option));
  state.funds = 1e6;
  assert.equal(buyItem(state, kind.id, option.id), false);
  assert.equal(inStoreroom(state, option), 0);
});

test('every paint, hat and accessory still pays for itself bought ready-made', () => {
  for (const kind of styleKinds) {
    for (const option of kind.options.filter(isItem)) {
      assert.ok(option.premium > itemPrice(option), `${option.id} adds ${option.premium} but costs ${itemPrice(option)}`);
    }
  }
});

test('the workshop crafts from craft supplies, for less than buying ready-made', () => {
  const state = createState();
  const hat = stocked(state, 'hat');
  const craft = supplyById(CRAFT);
  state.supplies[CRAFT] = craft.batchSize;
  assert.equal(craftItem(state, 'hat', hat.id), false, 'nowhere to craft yet');

  state.funds = 1e6;
  assert.ok(buyRequisition(state, 'workshop'));
  state.funds = 0;
  const before = inStoreroom(state, hat);
  assert.ok(craftItem(state, 'hat', hat.id), 'crafted with no money');
  assert.equal(inStoreroom(state, hat), before + tuning.itemBatch);
  assert.equal(state.supplies[CRAFT], craft.batchSize - itemBatchUnits(hat));
  assert.ok(itemBatchUnits(hat) * batchPrice(state, craft) / craft.batchSize < itemBatchPrice(hat),
    'crafting should cost less than buying');

  state.supplies[CRAFT] = itemBatchUnits(hat) - 1;
  assert.equal(craftItem(state, 'hat', hat.id), false, 'too few craft supplies');
});

test('on credit every purchase is made without the money, and the funds run below zero', () => {
  const state = createState();
  const red = styleKinds.find(k => k.id === 'colour').options.find(isItem);
  state.patterns.push(red.id);
  const press = machines.find(m => m.id === 'press');
  const workshop = requisitions.find(r => r.id === 'workshop');
  const purchases = [
    ['research', unfoundPatterns(state)[0].researchCost, credit => research(state, credit)],
    ['paint', itemBatchPrice(red), credit => buyItem(state, 'colour', red.id, credit)],
    ['vinyl', batchPrice(state, supplyById(VINYL)), credit => buySupply(state, VINYL, credit)],
    ['press', machineCost(state, press), credit => buyMachine(state, press.id, credit)],
    ['workshop', workshop.cost, credit => buyRequisition(state, workshop.id, credit)],
  ];
  for (const [name, price, buy] of purchases) {
    const funds = state.funds;
    assert.equal(buy(false), false, `${name} is not bought without the money`);
    assert.ok(buy(true), `${name} is bought on credit`);
    assert.equal(state.funds, funds - price, `${name} was paid for`);
  }
  assert.ok(state.funds < 0);
});

test('credit pays for a purchase but does not allow one that is not', () => {
  const state = createState();
  const unfound = unfoundPatterns(state)[0];
  const kind = styleKinds.find(k => k.options.includes(unfound));
  assert.equal(buyItem(state, kind.id, unfound.id, true), false, 'a pattern not yet found');
  const red = styleKinds.find(k => k.id === 'colour').options.find(isItem);
  state.patterns.push(red.id);
  assert.equal(craftItem(state, 'colour', red.id, true), false, 'crafting before there is a workshop');
  state.funds = 1e6;
  assert.ok(buyRequisition(state, 'workshop'));
  assert.equal(buyRequisition(state, 'workshop', true), false, 'a requisition already bought');
});

test('on credit a duck is made without its vinyl or stock, and both run below zero', () => {
  const state = createState();
  const red = styleKinds.find(k => k.id === 'colour').options.find(isItem);
  state.patterns.push(red.id);
  pickStyle(state, 'colour', red.id);
  state.supplies[VINYL] = 0;
  assert.equal(shipDuck(state), false);
  assert.ok(shipDuck(state, true));
  assert.equal(state.supplies[VINYL], -tuning.vinylPerDuck);
  assert.equal(inStoreroom(state, red), -1);
  assert.equal(state.stockStyled.length, 1);

  state.supplies[VINYL] = tuning.vinylPerDuck;
  assert.equal(shipDuck(state), false, 'paint owed is not paint on hand');
});

test('on credit crafting uses craft supplies there are not', () => {
  const state = createState();
  const hat = stocked(state, 'hat');
  state.funds = 1e6;
  assert.ok(buyRequisition(state, 'workshop'));
  state.supplies[CRAFT] = 0;
  assert.equal(craftItem(state, 'hat', hat.id), false);
  const before = inStoreroom(state, hat);
  assert.ok(craftItem(state, 'hat', hat.id, true));
  assert.equal(state.supplies[CRAFT], -itemBatchUnits(hat));
  assert.equal(inStoreroom(state, hat), before + tuning.itemBatch);
});

test('presses make nothing while vinyl is owed', () => {
  const state = createState();
  state.funds = 1e6;
  buyMachine(state, 'press');
  state.funds = 0;
  state.supplies[VINYL] = -5;
  advance(state, 60);
  assert.equal(state.ducksMade, 0);
  assert.equal(state.supplies[VINYL], -5);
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
