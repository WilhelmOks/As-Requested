import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createState } from '../js/game/state.js';
import { advance } from '../js/game/sim.js';
import {
  buyMachine, buyMaterial, buyRequisition, buySupply, makeMaterial, pickStyle, research, shipDuck, stepPrice,
  switchReorder,
} from '../js/game/actions.js';
import {
  batchPrice, canMakeByHand, demand, duckNeeds, handBatch, duckPrice, hasChoice, isKnown, machineCost, madeFrom, makeCost, materialById,
  materialBatchPrice, materialsInUse, onHand, openRequisitions, resaleValue, shipBlocker, stat, wearCost, wearUses, outputRate, shopStock, suppliesInUse, supplyById, unfoundPatterns,
} from '../js/game/derived.js';
import { plainStyle } from '../js/game/style.js';
import { styleKinds } from '../js/data/styles.js';
import { materials } from '../js/data/materials.js';
import { machines } from '../js/data/machines.js';
import { requisitions } from '../js/data/requisitions.js';
import { supplies, VINYL } from '../js/data/supplies.js';
import { tuning } from '../js/data/tuning.js';

/** A fresh test with the shop already open, for what happens once ducks sell. */
function withShop() {
  const state = createState();
  state.ducksMade = tuning.shopOpensAfter;
  return state;
}

/** Buys, a batch at a time, the materials one duck wearing an option takes, their price handed over for the purpose. */
function buyFor(state, option) {
  for (const [id, amount] of Object.entries(wearUses(option))) {
    const material = materialById(id);
    while (onHand(state, material) < amount) {
      state.funds += materialBatchPrice(material);
      assert.ok(buyMaterial(state, id));
    }
  }
}

/**
 * The cheapest option of a kind a duck takes something to wear, found and with what one duck
 * wearing it takes bought for it. The bench is left as it was.
 */
function stocked(state, kindId) {
  const kind = styleKinds.find(k => k.id === kindId);
  const option = worn.filter(o => kind.options.includes(o)).sort((a, b) => a.researchCost - b.researchCost)[0];
  state.patterns.push(option.id);
  buyFor(state, option);
  return option;
}

/** Every option a duck takes something to wear: a coat of paint, or what it is crafted from. */
const worn = styleKinds.flatMap(kind => kind.options.filter(option => wearUses(option)));

/** Every option crafted from materials. */
const items = worn.filter(option => option.uses);

/** Seconds until the given number of buyers has certainly arrived. */
function secondsForBuyers(state, buyers) {
  return Math.ceil(buyers / demand(state)) + 1;
}

test('a duck shipped by hand is sold to the next buyer and pays its price', () => {
  const state = withShop();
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
  const plain = withShop();
  shipDuck(plain);
  advance(plain, secondsForBuyers(plain, 1));

  const styled = withShop();
  const wearing = styleKinds.map(kind => stocked(styled, kind.id));
  for (const option of wearing) pickStyle(styled, styleKinds.find(k => k.options.includes(option)).id, option.id);
  assert.equal(styled.funds, 0);
  shipDuck(styled);
  advance(styled, secondsForBuyers(styled, 1));

  assert.equal(styled.ducksSold, 1);
  const spent = wearing.reduce((sum, option) => sum + wearCost(option), 0);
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

test('the shop lists each look once, with how many wear it, the plain duck first', () => {
  const state = createState();
  assert.deepEqual(shopStock(state), []);
  const hat = stocked(state, 'hat').id;
  const tie = stocked(state, 'accessory').id;
  // Shipped out of order, so the shop's order is its own: a hat, a plain duck, a tie, a hat, two plain.
  const ship = look => {
    for (const kind of styleKinds) pickStyle(state, kind.id, { ...plainStyle(), ...look }[kind.id]);
    assert.ok(shipDuck(state));
  };
  ship({ hat });
  ship({});
  ship({ accessory: tie });
  ship({ hat });
  ship({});
  ship({});
  const plain = plainStyle();
  assert.deepEqual(shopStock(state).map(look => [look.style, look.n]), [
    [plain, 3],
    [{ ...plain, accessory: tie }, 1],
    [{ ...plain, hat }, 2],
  ]);
});

test('buyers take styled ducks before plain ones', () => {
  const state = withShop();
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
  const cheap = withShop();
  const dear = withShop();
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
  const state = withShop();
  for (let i = 0; i < 4; i++) stepPrice(state, 1);
  shipDuck(state);
  advance(state, secondsForBuyers(state, 1));
  assert.equal(state.ducksSold, 1);
  assert.equal(state.funds, state.price);
  assert.ok(state.price > withShop().price);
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

test('a duck takes the paint and materials for what it wears from the stock, and is not made without them', () => {
  const state = createState();
  const wearing = styleKinds.map(kind => worn.find(option => kind.options.includes(option)));
  for (const option of wearing) {
    const kind = styleKinds.find(k => k.options.includes(option));
    state.patterns.push(option.id);
    assert.ok(pickStyle(state, kind.id, option.id));
    const vinyl = state.supplies[VINYL];
    assert.equal(shipDuck(state), false, `nothing for ${option.id} on hand yet`);
    assert.equal(state.supplies[VINYL], vinyl, 'a duck that was not made used no vinyl');
    buyFor(state, option);
  }
  const before = { ...state.materials };
  assert.ok(shipDuck(state));
  for (const [id, had] of Object.entries(before)) {
    const used = wearing.reduce((sum, option) => sum + (wearUses(option)[id] ?? 0), 0);
    assert.ok(used > 0, `${id} was bought for nothing`);
    assert.equal(state.materials[id], had - used, `${id} used does not match what the duck wears`);
  }
});

/** Two options of different kinds that take the same material, and that material. */
function sharingMaterial() {
  for (const [first, second] of items.flatMap(a => items.map(b => [a, b]))) {
    const kinds = [first, second].map(option => styleKinds.findIndex(k => k.options.includes(option)));
    const shared = Object.keys(first.uses).find(id => Object.hasOwn(second.uses, id));
    if (kinds[0] < kinds[1] && shared) return { first, second, shared };
  }
  throw new Error('No two options of different kinds take the same material.');
}

test('a duck wearing two things made from the same material needs enough of it for both', () => {
  const { first, second, shared } = sharingMaterial();
  const state = createState();
  for (const option of [first, second]) {
    state.patterns.push(option.id);
    pickStyle(state, styleKinds.find(k => k.options.includes(option)).id, option.id);
    for (const id of Object.keys(option.uses)) state.materials[id] = 100;
  }
  const both = first.uses[shared] + second.uses[shared];
  assert.equal(duckNeeds(state.bench).filter(need => need.material?.id === shared).length, 1, `${shared} is listed more than once`);
  state.materials[shared] = both - 1;
  assert.equal(shipDuck(state), false, `made with ${shared} for only one of them`);
  assert.equal(shipBlocker(state)?.material?.id, shared, 'does not say what is missing');
  state.materials[shared] = both;
  assert.ok(shipDuck(state));
  assert.equal(state.materials[shared], 0);
});

test('a material is bought a batch at a time, for what the batch costs', () => {
  for (const material of materials) {
    const state = createState();
    state.funds = materialBatchPrice(material);
    assert.ok(buyMaterial(state, material.id), material.id);
    assert.equal(onHand(state, material), material.batchSize, material.id);
    assert.equal(state.funds, 0, `${material.id} cost other than its batch`);
    assert.equal(buyMaterial(state, material.id), false, `${material.id} bought with no money`);
  }
  assert.ok(materials.some(material => material.batchSize > 1), 'no material comes more than one to a purchase');
});

test('every recipe names materials and supplies that exist, in whole numbers', () => {
  const whole = amounts => amounts.every(n => Number.isInteger(n) && n >= 1);
  for (const option of items) {
    assert.ok(whole(Object.values(option.uses)), option.id);
    for (const id of Object.keys(option.uses)) materialById(id);
  }
  for (const material of materials) {
    assert.ok(whole([material.made.makes, ...Object.values(material.made.uses)]), material.id);
    assert.ok(Number.isInteger(material.batchSize) && material.batchSize >= 1, `${material.id} comes in a batch of ${material.batchSize}`);
    for (const id of Object.keys(material.made.uses)) supplyById(id);
  }
});

test('every material is used by something, and every workshop supply makes something', () => {
  for (const material of materials) {
    assert.ok(worn.some(option => Object.hasOwn(wearUses(option), material.id)), `${material.id} is used by nothing`);
  }
  for (const supply of supplies.filter(s => s.id !== VINYL)) assert.ok(madeFrom(supply).length > 0, `${supply.id} makes nothing`);
});

test('the materials area lists what found patterns are crafted from, and nothing else', () => {
  const state = createState();
  assert.deepEqual(materialsInUse(state), [], 'nothing found, nothing to list');
  const red = styleKinds.find(k => k.id === 'colour').options.find(option => option.paint);
  state.patterns.push(red.id);
  assert.deepEqual(materialsInUse(state).map(m => m.id), [red.paint]);
  const hat = styleKinds.find(k => k.id === 'hat').options.find(option => option.uses);
  state.patterns.push(hat.id);
  assert.deepEqual(new Set(materialsInUse(state).map(m => m.id)), new Set([red.paint, ...Object.keys(hat.uses)]));
});

test('a workshop supply is listed once the workshop is set up and a found pattern needs it', () => {
  const state = createState();
  const red = styleKinds.find(k => k.id === 'colour').options.find(option => option.paint);
  const paint = materialById(red.paint);
  const listed = () => suppliesInUse(state).map(s => s.id);
  state.patterns.push(red.id);
  assert.deepEqual(listed(), [VINYL], 'no workshop yet');
  state.funds = 1e6;
  assert.ok(buyRequisition(state, 'workshop'));
  for (const id of Object.keys(paint.made.uses)) {
    assert.ok(listed().includes(id), `${id} is needed but not listed`);
  }
  assert.ok(listed().length < supplies.length, 'a supply nothing needs yet is listed too');
});

test('every colour, hat and accessory still pays for itself from bought paint and materials', () => {
  for (const option of worn) {
    assert.ok(option.premium > wearCost(option), `${option.id} adds ${option.premium} but costs ${wearCost(option)}`);
  }
});

test('in the order research finds them, each extra of a kind earns more and costs more, bought or made', () => {
  const state = createState();
  const madeCost = option => Object.entries(wearUses(option))
    .reduce((sum, [id, amount]) => sum + amount * makeCost(state, materialById(id)), 0);
  for (const kind of styleKinds) {
    const found = worn.filter(option => kind.options.includes(option)).sort((a, b) => a.researchCost - b.researchCost);
    for (let i = 1; i < found.length; i++) {
      const [before, next] = [found[i - 1], found[i]];
      const pair = `${before.id} then ${next.id}`;
      assert.ok(next.premium > before.premium, `${pair}: premium does not rise`);
      assert.ok(wearCost(next) > wearCost(before), `${pair}: money cost does not rise`);
      assert.ok(madeCost(next) > madeCost(before), `${pair}: raw supply cost does not rise`);
    }
  }
});

test('the workshop makes materials from raw supplies, for less than buying them', () => {
  const state = createState();
  for (const material of materials) {
    assert.ok(makeCost(state, material) < material.price, `${material.id} costs ${makeCost(state, material)} made, ${material.price} bought`);
  }

  const hat = styleKinds.find(k => k.id === 'hat').options.find(option => option.uses);
  const material = materialById(Object.keys(hat.uses)[0]);
  const [supplyId, amount] = Object.entries(handBatch(material).uses)[0];
  state.supplies[supplyId] = amount;
  assert.equal(makeMaterial(state, material.id), false, 'nowhere to make it yet');

  state.funds = 1e6;
  assert.ok(buyRequisition(state, 'workshop'));
  state.funds = 0;
  assert.ok(makeMaterial(state, material.id), 'made with no money');
  assert.equal(onHand(state, material), material.batchSize, 'as many made by hand as one purchase buys');
  assert.equal(state.supplies[supplyId], 0);
  assert.equal(makeMaterial(state, material.id), false, 'too few supplies');
});

test('an upgrade with stages is bought one stage after another, each costing its own and replacing what the one before did', () => {
  const allStaged = requisitions.filter(r => r.stages);
  assert.ok(allStaged.length > 0, 'no upgrade has stages');
  for (const staged of allStaged) {
    const state = createState();
    state.time = 1;
    const statId = staged.stages[0].effects[0].stat;
    const base = stat(state, statId);
    // As far along as anything waits for: many ducks made, one of every machine owned, and every
    // other upgrade bought to its end.
    const others = requisitions.filter(r => r !== staged).flatMap(r => Array(r.stages?.length ?? 1).fill(r.id));
    const farAlong = () => ({
      ...state, ducksMade: 1e9, owned: Object.fromEntries(machines.map(m => [m.id, 1])), requisitions: [...state.requisitions, ...others],
    });
    staged.stages.forEach((stage, i) => {
      const at = `${staged.id} stage ${i + 1}`;
      assert.ok(openRequisitions(farAlong()).includes(staged), `${at} is not on offer`);
      state.funds = stage.cost;
      assert.ok(buyRequisition(state, staged.id), `${at} was not bought`);
      assert.equal(state.funds, 0, `${at} cost something else`);
      assert.equal(stat(state, statId), base * stage.effects[0].mul, `${at} does not replace the one before`);
      advance(state, 0.1);
      assert.ok(state.log.some(entry => entry.id === `${staged.id}-stage-${i + 1}`), `${at} wrote nothing to the log`);
    });
    state.funds = 1e9;
    assert.equal(buyRequisition(state, staged.id), false, `${staged.id} bought past the last stage`);
    assert.equal(openRequisitions(farAlong()).includes(staged), false, `${staged.id} still on offer past the last stage`);
  }
});

test('price psychology is on offer only once refinement is finished, and raises the fair price further from there', () => {
  const refinement = requisitions.find(r => r.id === 'glossy');
  const psychology = requisitions.find(r => r.id === 'price-psychology');
  const state = createState();
  state.ducksMade = 1e9;
  for (const _ of refinement.stages) {
    assert.equal(openRequisitions(state).includes(psychology), false, 'on offer before refinement is finished');
    buyRequisition(state, refinement.id, true);
  }
  assert.ok(openRequisitions(state).includes(psychology), 'not on offer once refinement is finished');

  for (const _ of psychology.stages) {
    const before = stat(state, 'fairPrice');
    buyRequisition(state, psychology.id, true);
    assert.ok(stat(state, 'fairPrice') > before, 'a stage does not raise the fair price');
  }
});

test('every price the player pays is whole dollars', () => {
  const whole = (/** @type {number} */ price, /** @type {string} */ what) => assert.ok(Number.isInteger(price), `${what} costs ${price}`);
  for (const material of materials) whole(materialBatchPrice(material), material.id);
  for (const option of styleKinds.flatMap(k => k.options)) whole(option.researchCost, option.id);
  for (const requisition of requisitions) {
    for (const cost of requisition.stages ? requisition.stages.map(stage => stage.cost) : [requisition.cost]) whole(cost, requisition.id);
  }
  // Every mix of upgrades bought, each one with stages at every stage it can be at.
  /** @type {string[][]} */
  let mixes = [[]];
  for (const requisition of requisitions) {
    const most = requisition.stages?.length ?? 1;
    mixes = mixes.flatMap(mix => Array.from({ length: most + 1 }, (_, n) => [...mix, ...Array(n).fill(requisition.id)]));
  }
  for (const mix of mixes) {
    const state = createState();
    state.requisitions = mix;
    for (const supply of supplies) whole(batchPrice(state, supply), `${supply.id} with ${mix.join(', ') || 'no upgrades'}`);
  }
  const state = createState();
  for (const machine of machines) {
    for (let owned = 0; owned <= 60; owned++) {
      state.owned[machine.id] = owned;
      whole(machineCost(state, machine), `${machine.id} number ${owned + 1}`);
      if (owned > 0 && machine.output) assert.equal(resaleValue(state, machine), machineCost({ ...state, owned: { ...state.owned, [machine.id]: owned - 1 } }, machine), `${machine.id} sells for what it cost`);
    }
  }
});

test('shipping by hand reorders the vinyl through the standing order, as the presses do', () => {
  const state = createState();
  state.funds = 1e6;
  const order = requisitions.find(r => r.flag === supplyById(VINYL).orderFlag);
  assert.ok(order && buyRequisition(state, order.id));
  state.supplies[VINYL] = 0;

  const before = { funds: state.funds, ducks: state.stockPlain };
  assert.equal(shipBlocker(state), null, 'the button would show greyed out');
  assert.ok(shipDuck(state), 'shipped by reordering the vinyl');
  assert.equal(state.stockPlain, before.ducks + 1, 'a plain duck went to the shop');
  assert.ok(state.funds < before.funds, 'the vinyl was paid for');

  state.supplies[VINYL] = 0;
  switchReorder(state, VINYL, false);
  const funds = state.funds;
  assert.notEqual(shipBlocker(state), null);
  assert.equal(shipDuck(state), false, 'nothing is reordered with the order switched off');
  assert.equal(state.funds, funds, 'and nothing was bought');
});

test('making by hand reorders the missing supplies through the standing order, as a machine does', () => {
  const state = createState();
  state.funds = 1e6;
  assert.ok(buyRequisition(state, 'workshop'));
  const order = requisitions.find(r => r.flag === supplies.find(s => s.id !== VINYL)?.orderFlag);
  assert.ok(order && buyRequisition(state, order.id));
  const material = materials.find(m => Object.keys(m.made.uses).every(id => supplyById(id).orderFlag === order.flag));
  assert.ok(material, 'no material is made from supplies the standing order covers');
  for (const id of Object.keys(material.made.uses)) state.supplies[id] = 0;

  const before = state.funds;
  assert.ok(canMakeByHand(state, material), 'the button would show greyed out');
  assert.ok(makeMaterial(state, material.id), 'made by reordering what was missing');
  assert.equal(onHand(state, material), material.batchSize);
  assert.ok(state.funds < before, 'the reorder was paid for');

  for (const id of Object.keys(material.made.uses)) {
    state.supplies[id] = 0;
    switchReorder(state, id, false);
  }
  assert.equal(canMakeByHand(state, material), false);
  assert.equal(makeMaterial(state, material.id), false, 'nothing is reordered with the order switched off');
});

test('shipping by hand makes the paint and materials it is short of first, their supplies reordered', () => {
  const order = requisitions.find(r => r.flag === supplies.find(s => s.id !== VINYL)?.orderFlag);
  assert.ok(order);
  for (const option of worn) {
    const state = createState();
    state.funds = 1e6;
    assert.ok(buyRequisition(state, 'workshop') && buyRequisition(state, order.id));
    state.patterns.push(option.id);
    assert.ok(pickStyle(state, styleKinds.find(k => k.options.includes(option)).id, option.id));
    const none = () => {
      state.materials = {};
      for (const supply of supplies) state.supplies[supply.id] = supply.id === VINYL ? 10 : 0;
    };

    none();
    const before = state.funds;
    assert.equal(shipBlocker(state), null, `${option.id}: the button would show greyed out`);
    assert.ok(shipDuck(state), `${option.id}: not shipped from materials made on the spot`);
    assert.equal(state.stockStyled.length, 1);
    for (const [id, n] of Object.entries(wearUses(option))) {
      const { batchSize } = materialById(id);
      assert.equal(state.materials[id], Math.ceil(n / batchSize) * batchSize - n, `${option.id}: ${id} left over`);
    }
    assert.ok(state.funds < before, `${option.id}: the supplies were not paid for`);

    none();
    for (const supply of supplies) switchReorder(state, supply.id, false);
    const funds = state.funds;
    assert.ok(Object.hasOwn(wearUses(option), shipBlocker(state)?.material?.id), `${option.id}: does not name a material it lacks`);
    assert.equal(shipDuck(state), false, `${option.id}: shipped with the orders switched off`);
    assert.equal(state.funds, funds, 'something was bought on the way');
    assert.deepEqual(state.materials, {}, 'something was made on the way');
  }
});

test('shipping by hand buys nothing unless there is the money for all it lacks, the vinyl included', () => {
  const orders = requisitions.filter(r => supplies.some(s => s.orderFlag === r.flag));
  const option = worn.find(o => o.paint);
  const state = createState();
  state.requisitions.push('workshop', ...orders.map(order => order.id));
  state.patterns.push(option.id);
  pickStyle(state, 'colour', option.id);
  for (const supply of supplies) state.supplies[supply.id] = 0;
  const needed = [VINYL, ...Object.keys(materialById(option.paint).made.uses)];
  const price = needed.reduce((sum, id) => sum + batchPrice(state, supplyById(id)), 0);

  state.funds = price - 1;
  assert.equal(shipBlocker(state)?.material?.id, option.paint, 'the vinyl alone could be paid for, the paint with it could not');
  assert.equal(shipDuck(state), false);
  assert.equal(state.funds, price - 1, 'bought a part of what it lacks');
  state.funds = price;
  assert.ok(shipDuck(state));
  assert.equal(state.funds, 0);
});

test('a free purchase is made without the money, and costs nothing even when there is money', () => {
  const state = createState();
  const red = styleKinds.find(k => k.id === 'colour').options.find(option => option.paint);
  state.patterns.push(red.id);
  const press = machines.find(m => m.id === 'press');
  const workshop = requisitions.find(r => r.id === 'workshop');
  const purchases = [
    ['research', unfoundPatterns(state)[0].researchCost, free => research(state, free)],
    ['paint', materialBatchPrice(materialById(red.paint)), free => buyMaterial(state, red.paint, free)],
    ['vinyl', batchPrice(state, supplyById(VINYL)), free => buySupply(state, VINYL, free)],
    ['press', machineCost(state, press), free => buyMachine(state, press.id, free)],
    ['workshop', workshop.cost, free => buyRequisition(state, workshop.id, free)],
  ];
  for (const [name, price, buy] of purchases) {
    state.funds = price - 1;
    assert.equal(buy(false), false, `${name} is not bought without the money`);
    assert.ok(buy(true), `${name} is bought free`);
    assert.equal(state.funds, price - 1, `${name} cost nothing without the money`);
  }

  const rich = createState();
  rich.funds = 1e6;
  assert.ok(buySupply(rich, VINYL, true));
  assert.equal(rich.funds, 1e6, 'cost nothing with the money there');
});

test('free, an action that is not allowed is still not done', () => {
  const state = createState();
  assert.equal(makeMaterial(state, materials[0].id, true), false, 'making before there is a workshop');
  state.funds = 1e6;
  assert.ok(buyRequisition(state, 'workshop'));
  assert.equal(buyRequisition(state, 'workshop', true), false, 'a requisition already bought');
});

test('free, a duck is made without its vinyl or stock, and uses neither', () => {
  const state = createState();
  const red = styleKinds.find(k => k.id === 'colour').options.find(option => option.paint);
  state.patterns.push(red.id);
  pickStyle(state, 'colour', red.id);
  state.supplies[VINYL] = 0;
  assert.equal(shipDuck(state), false);
  assert.ok(shipDuck(state, true));
  assert.equal(state.supplies[VINYL], 0);
  assert.equal(onHand(state, materialById(red.paint)), 0);
  assert.equal(state.stockStyled.length, 1);
});

test('free, shipping and making use nothing up, with or without it there', () => {
  const state = createState();
  const hat = styleKinds.find(k => k.id === 'hat').options.find(option => option.uses);
  state.patterns.push(hat.id);
  pickStyle(state, 'hat', hat.id);
  assert.equal(shipDuck(state), false);
  assert.ok(shipDuck(state, true));
  buyFor(state, hat);
  const had = { ...state.materials };
  assert.ok(shipDuck(state, true));
  assert.equal(state.stockStyled.length, 2);
  assert.deepEqual(state.materials, had, 'the materials were not kept');

  const material = materialById(Object.keys(hat.uses)[0]);
  state.funds = 1e6;
  assert.ok(buyRequisition(state, 'workshop'));
  assert.equal(makeMaterial(state, material.id), false);
  const before = onHand(state, material);
  assert.ok(makeMaterial(state, material.id, true));
  for (const id of Object.keys(material.made.uses)) assert.equal(state.supplies[id], 0, `${id} kept`);
  assert.equal(onHand(state, material), before + material.batchSize);
});

test('presses turn vinyl into ducks, and stop when it runs out', () => {
  const state = createState();
  state.funds = 1e6;
  buyMachine(state, 'press');
  const vinyl = state.supplies[VINYL];
  advance(state, 2 * vinyl / outputRate(state, 'mould'));
  assert.equal(state.ducksMade, vinyl / tuning.vinylPerDuck);
  assert.equal(state.supplies[VINYL], 0);
});

test('a standing vinyl order keeps presses running on what the ducks earn', () => {
  const state = withShop();
  state.funds = 1e6;
  for (let i = 0; i < 4; i++) buyMachine(state, 'press');
  assert.ok(buyRequisition(state, 'standing-order'));
  state.funds = 0;
  state.supplies[VINYL] = 0;
  state.stockPlain = 100; // something to sell, so there is money for the first reorder
  advance(state, 600);
  assert.ok(state.ducksMade > 100, `only ${state.ducksMade} ducks made`);
  // With ducks to sell the team never steps in, so every batch was paid for by sales.
  assert.ok(!state.log.some(entry => entry.id === 'vinyl-gift'));
});

test('with no vinyl, no duck to sell and not the money for a batch, the evaluation team hands over a batch of vinyl', () => {
  const state = createState();
  state.supplies[VINYL] = 0;
  state.funds = 3;
  advance(state, tuning.tickSeconds);
  const batch = supplyById(VINYL).batchSize;
  assert.equal(state.supplies[VINYL], batch);
  assert.equal(state.funds, 3, 'no money that could be spent on something else');
  assert.ok(shipDuck(state), 'ducks can be made again');

  const gifts = state.log.filter(entry => entry.id === 'vinyl-gift');
  assert.equal(gifts.length, 1);
  assert.deepEqual(gifts[0].params, { amount: batch });
});

test('there is no help while there is vinyl for a duck, a duck in the shop, or the money for a batch', () => {
  const withVinyl = createState();
  withVinyl.supplies[VINYL] = tuning.vinylPerDuck;
  withVinyl.funds = 0;
  const withDucks = createState();
  withDucks.supplies[VINYL] = 0;
  withDucks.funds = 0;
  withDucks.stockPlain = 1;
  withDucks.price = 1e9; // nobody buys, so the duck stays in the shop
  const withMoney = createState();
  withMoney.supplies[VINYL] = 0;
  withMoney.funds = batchPrice(withMoney, supplyById(VINYL));
  for (const state of [withVinyl, withDucks, withMoney]) {
    const vinyl = state.supplies[VINYL];
    advance(state, 60);
    assert.equal(state.supplies[VINYL], vinyl);
    assert.ok(!state.log.some(entry => entry.id === 'vinyl-gift'));
  }
});

test('ducks that never sell do not earn vinyl from the team', () => {
  // Presses on a standing order, and a price nobody pays: the team hands over one batch, then the
  // unsold ducks in the shop keep it from handing over another.
  const state = createState();
  state.funds = 1e6;
  for (let i = 0; i < 4; i++) buyMachine(state, 'press');
  buyRequisition(state, 'standing-order');
  state.funds = 0;
  state.supplies[VINYL] = 0;
  state.price = 1e9;
  advance(state, 600);
  assert.equal(state.log.filter(entry => entry.id === 'vinyl-gift').length, 1);
  assert.equal(state.ducksMade, supplyById(VINYL).batchSize / tuning.vinylPerDuck);
});

test('one long step plays out like the same time in short steps', () => {
  // Starting broke on a standing order: the presses only run on money the gap itself earns.
  const watched = withShop();
  const background = withShop();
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

test('each log line with a condition is written once', () => {
  const state = createState();
  advance(state, 5);
  advance(state, 5);
  const ids = state.log.map(entry => entry.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.length > 0);
});

test('the standing vinyl order is offered from the tenth batch of vinyl bought, by hand or reordered', () => {
  const state = createState();
  state.funds = 1e6;
  const offered = () => openRequisitions(state).some(req => req.id === 'standing-order');
  for (let i = 0; i < 9; i++) assert.ok(buySupply(state, VINYL));
  assert.equal(offered(), false);
  assert.ok(buySupply(state, VINYL));
  assert.equal(offered(), true);
});
