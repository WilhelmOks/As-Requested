import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createState } from '../js/game/state.js';
import { advance } from '../js/game/sim.js';
import {
  buyMachine, buyMaterial, buyRequisition, buySupply, makeMaterial, pickStyle, researchPattern, setPrice, shipDuck, stepPrice,
  switchReorder,
} from '../js/game/actions.js';
import {
  batchPrice, batchesShort, benchLacks, canMakeByHand, dearestDuck, demand, duckNeeds, duckWorth, handBatch, duckPrice, hasChoice, isKnown, machineCost, makeCost, materialById,
  materialBatchPrice, materialsInUse, needed, needOnHand, onHand, openRequisitions, optionNeeds, resaleValue, shipBlocker, stat, wearCost, outputRate, shopStock, suppliesInUse, supplyById, unfoundPatterns, nextPatterns, patternCost,
} from '../js/game/derived.js';
import { countOnShelf, putOnShelf } from '../js/game/shelf.js';
import { plainStyle } from '../js/game/style.js';
import { patterns, styleKinds } from '../js/data/styles.js';
import { packageResearch, patternResearch } from '../js/data/research.js';
import { materials } from '../js/data/materials.js';
import { improvements, rawFor } from '../js/data/improvements.js';
import { packageSets } from '../js/data/packages.js';
import { machines, machinesSold } from '../js/data/machines.js';
import { LAND, requisitions } from '../js/data/requisitions.js';
import { supplies, VINYL } from '../js/data/supplies.js';
import { tuning } from '../js/data/tuning.js';
import { works } from '../js/data/works.js';
import { pageMarkup } from '../js/ui/page.js';
import { shelvedDucks } from './shelved.js';

/** What can be bought: some raw supplies are only ever mined, and some materials only ever made by the AI for itself. */
const suppliesSold = supplies.filter(supply => supply.priceStat !== undefined);
const materialsSold = materials.filter(material => material.price !== undefined);

/** A fresh test with the shop already open, for what happens once ducks sell. */
function withShop() {
  const state = createState();
  state.ducksMade = tuning.shopOpensAfter;
  return state;
}

/** Buys, a batch at a time, what one duck wearing an option takes, its price handed over for the purpose. */
function buyFor(state, option) {
  for (const need of optionNeeds(option)) {
    while (needOnHand(state, need) < need.n) {
      state.funds += need.supply ? batchPrice(state, need.supply) : materialBatchPrice(need.material);
      assert.ok(need.supply ? buySupply(state, need.supply.id) : buyMaterial(state, need.material.id));
    }
  }
}

/**
 * The first option of a kind a duck takes something to wear, found and with what one duck
 * wearing it takes bought for it. The bench is left as it was.
 */
function stocked(state, kindId) {
  const kind = styleKinds.find(k => k.id === kindId);
  const option = worn.find(o => kind.options.includes(o));
  state.patterns.push(option.id);
  buyFor(state, option);
  return option;
}

/** Every option a duck takes something to wear: what its paint is mixed from, or what it is crafted from. */
const worn = styleKinds.flatMap(kind => kind.options.filter(option => optionNeeds(option).length > 0));

/** The patterns research has found, in the order it did. */
const foundIn = state => state.patterns.map(id => patterns.find(option => option.id === id));

/** The first colour that is painted on. */
const painted = worn.find(option => option.paint);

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
  state.funds = patternCost(state);
  assert.ok(researchPattern(state));
  const found = foundIn(state)[0];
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
  const spent = wearing.reduce((sum, option) => sum + wearCost(styled, option), 0);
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
  assert.equal(shelvedDucks(state)[0].style.hat, hat);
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
  assert.equal(shelvedDucks(state).length, 0, 'the styled duck should be gone first');
});

test('a buyer takes any kind of styled duck alike, however many there are of it, so the few left of one are soon gone', () => {
  const state = withShop();
  const colours = styleKinds.find(kind => kind.id === 'colour').options.filter(option => option.premium).map(option => option.id);
  const [scarce, plenty, packed] = colours.map(colour => ({ ...plainStyle(), colour }));
  const each = 300;
  putOnShelf(state.stockStyled, { style: scarce }, each);
  putOnShelf(state.stockStyled, { style: plenty }, each * 100);
  putOnShelf(state.stockStyled, { style: packed, packedIn: packageSets[0].packages[0].id }, each * 100);
  const left = () => Object.fromEntries(shopStock(state).map(kind => [kind.style.colour, kind.n]));
  const before = left();
  while (state.ducksSold < each) advance(state, 1);
  const after = left();
  assert.equal(countOnShelf(state.stockStyled), each * 201 - state.ducksSold);
  for (const { colour } of [scarce, plenty, packed]) {
    const share = (before[colour] - after[colour]) / state.ducksSold;
    assert.ok(share > 0.2 && share < 0.47, `${colour}: ${Math.round(share * 100)} % of the ducks sold`);
  }
  while (state.ducksSold < each * 5) advance(state, 1);
  assert.ok(!Object.hasOwn(left(), scarce.colour), 'the few there were are still there');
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
  setPrice(cheap, 60);
  setPrice(dear, 140);
  for (const state of [cheap, dear]) {
    state.stockPlain = 10_000;
    advance(state, 120);
  }
  assert.ok(cheap.ducksSold > dear.ducksSold * 2, `cheap sold ${cheap.ducksSold}, dear ${dear.ducksSold}`);
});

test('a duck sells for the price the shop asks, and what it wears is sold by that price as well', () => {
  const dear = worn.reduce((a, b) => (b.premium > a.premium ? b : a));
  const kind = styleKinds.find(k => k.options.includes(dear));
  const takings = percent => [plainStyle(), { ...plainStyle(), [kind.id]: dear.id }].map(style => {
    const state = withShop();
    setPrice(state, percent);
    if (style[kind.id] === dear.id) putOnShelf(state.stockStyled, { style });
    else state.stockPlain = 1;
    advance(state, secondsForBuyers(state, 1));
    assert.equal(state.ducksSold, 1);
    return state.funds;
  });
  const [plain, styled] = takings(100);
  assert.equal(styled, plain + dear.premium);
  assert.deepEqual(takings(50), [plain / 2, styled / 2]);
});

test('the dearest duck is the one that sells for the most of all there is a pattern and a package for', () => {
  const state = withShop();
  assert.deepEqual(dearestDuck(state), { style: plainStyle(), packedIn: null });

  // Of each kind one that is dear and one that is less so, found in that order; nothing to make them from.
  for (const kind of styleKinds) state.patterns.push(...kind.options.filter(option => patterns.includes(option)).slice(1, 3).reverse().map(option => option.id));
  assert.ok(buyRequisition(state, 'packaging', true));
  const styles = styleKinds.reduce((looks, kind) => looks.flatMap(look =>
    [look, ...kind.options.filter(option => isKnown(state, option)).map(option => ({ ...look, [kind.id]: option.id }))]), [plainStyle()]);
  const prices = styles.flatMap(style => [null, ...packageSets.map(set => set.packages[0].id)].map(packedIn => duckPrice(state, style, packedIn)));
  const { style, packedIn } = dearestDuck(state);
  assert.equal(duckPrice(state, style, packedIn), Math.max(...prices));
  assert.ok(duckPrice(state, style, packedIn) > duckPrice(state, style));
  assert.equal(duckPrice(state, style, packedIn), Math.round(duckWorth(state, style, packedIn) * 100) / 100, 'the fair price is not what a duck is worth');
});

test('a duck worth more sells for more at the price already set, to no fewer buyers', () => {
  const state = withShop();
  setPrice(state, 80);
  const before = { price: duckPrice(state, plainStyle()), buyers: demand(state) };
  assert.ok(buyRequisition(state, 'glossy', true));
  assert.ok(duckPrice(state, plainStyle()) > before.price);
  assert.equal(demand(state), before.buyers);
});

test('the price goes up and down only so far, a step at a time or at once', () => {
  for (const [direction, beyond] of [[-1, 0], [1, 1e9]]) {
    const state = createState();
    let steps = 0;
    while (stepPrice(state, direction)) steps += 1;
    assert.ok(steps > 0);
    const furthest = state.pricePercent;
    assert.ok(demand(state) > 0 && Number.isFinite(demand(state)));
    assert.throws(() => setPrice(state, beyond));
    assert.equal(state.pricePercent, furthest);
  }
});

test('a pattern cannot be worn until research finds it, and research costs money', () => {
  const state = createState();
  const kindOf = option => styleKinds.find(k => k.options.includes(option)).id;
  for (const option of nextPatterns(state)) assert.equal(pickStyle(state, kindOf(option), option.id), false);
  assert.equal(researchPattern(state), false, 'no money yet');

  state.funds = patternCost(state);
  assert.ok(researchPattern(state));
  assert.equal(state.funds, 0);
  const [found] = foundIn(state);
  assert.ok(pickStyle(state, kindOf(found), found.id));
});

test('research finds every pattern once, and each find costs more than the last', () => {
  const state = createState();
  state.funds = Infinity;
  const costs = [];
  while (unfoundPatterns(state).length) {
    const before = unfoundPatterns(state).length;
    costs.push(patternCost(state));
    assert.ok(researchPattern(state));
    assert.equal(unfoundPatterns(state).length, before - 1);
  }
  for (let i = 1; i < costs.length; i++) assert.ok(costs[i] > costs[i - 1], `research cost ${costs[i]} after ${costs[i - 1]}`);
  assert.equal(patternCost(state), null);
  assert.equal(researchPattern(state), false, 'nothing left to find');
  for (const kind of styleKinds) for (const option of kind.options) assert.ok(pickStyle(state, kind.id, option.id));
});

test('a duck takes the raw supplies and materials for what it wears from the stock, and is not made without them', () => {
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
  const before = { ...state.supplies, ...state.materials };
  assert.ok(shipDuck(state));
  const after = { ...state.supplies, ...state.materials };
  const takes = wearing.flatMap(optionNeeds);
  for (const [id, had] of Object.entries(before)) {
    const used = takes.reduce((sum, need) => sum + (needed(need).id === id ? need.n : 0), id === VINYL ? tuning.vinylPerDuck : 0);
    assert.ok(used > 0 || had === 0, `${id} was bought for nothing`);
    assert.equal(after[id], had - used, `${id} used does not match what the duck wears`);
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

test('the bench duck lacks everything it cannot have, and nothing that the standing orders bring', () => {
  const state = createState();
  const hat = items.find(option => styleKinds.find(k => k.id === 'hat').options.includes(option));
  for (const option of [painted, hat]) {
    state.patterns.push(option.id);
    pickStyle(state, styleKinds.find(k => k.options.includes(option)).id, option.id);
  }
  const things = option => optionNeeds(option).map(needed);
  assert.deepEqual(benchLacks(state), new Set([...things(painted), ...things(hat)]), 'with nothing but vinyl on hand');
  buyFor(state, painted);
  assert.deepEqual(benchLacks(state), new Set(things(hat)), 'with the paint on hand');
  buyFor(state, hat);
  assert.deepEqual(benchLacks(state), new Set());

  state.materials = {};
  for (const supply of supplies) state.supplies[supply.id] = 0;
  state.funds = 1e6;
  state.requisitions.push('workshop', ...requisitions.filter(r => suppliesSold.some(s => s.orderFlag === r.flag)).map(r => r.id));
  assert.deepEqual(benchLacks(state), new Set(), 'with the standing orders to bring it all');
});

test('a material there is enough of for one thing the bench duck wears, but not for both, is lacking', () => {
  const { first, second, shared } = sharingMaterial();
  const state = createState();
  for (const option of [first, second]) {
    state.patterns.push(option.id);
    pickStyle(state, styleKinds.find(k => k.options.includes(option)).id, option.id);
    for (const id of Object.keys(option.uses)) state.materials[id] = 100;
  }
  state.materials[shared] = Math.max(first.uses[shared], second.uses[shared]);
  assert.deepEqual(benchLacks(state), new Set([materialById(shared)]));
});

test('a material is bought a batch at a time, for what the batch costs', () => {
  for (const material of materialsSold) {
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
  for (const option of worn.filter(o => o.paint)) {
    assert.ok(whole(Object.values(option.paint)), option.id);
    for (const id of Object.keys(option.paint)) supplyById(id);
  }
  for (const material of materials) {
    for (const { makes, uses, parts = {}, instead = {} } of [material.made, material.madeOnLand ?? material.made]) {
      assert.ok(whole([makes, ...Object.values(uses), ...Object.values(parts), ...Object.values(instead).map(({ n }) => n)]), material.id);
      for (const id of Object.keys(uses)) supplyById(id);
      for (const id of [...Object.keys(parts), ...Object.values(instead).map(({ id }) => id)]) materialById(id);
      for (const id of Object.keys(instead)) assert.ok(Object.hasOwn({ ...uses, ...parts }, id), `${material.id} takes something in place of ${id}, which it does not take`);
    }
    // One that is neither sold nor made by hand comes in no batches.
    if (material.price === undefined && material.onLand === 'by-machine') continue;
    assert.ok(Number.isInteger(material.batchSize) && material.batchSize >= 1, `${material.id} comes in a batch of ${material.batchSize}`);
  }
});

test('every material is used by something, and every raw supply goes into a duck, a paint or a material, is burnt for power, or pays for an improvement', () => {
  // Ducks and their packages, whatever the AI builds, what is made of other materials, and improvements.
  const taken = [
    ...items.map(option => option.uses), ...machines.map(machine => machine.madeOf ?? {}), ...works.map(work => work.cost),
    ...materials.map(material => material.made.parts ?? {}), ...improvements.flatMap(({ opens, stages = [], endless }) => [opens, ...stages, endless].flatMap(step => step?.cost ?? [])),
  ];
  for (const material of materials) assert.ok(taken.some(uses => Object.hasOwn(uses, material.id)), `${material.id} is used by nothing`);
  const recipes = [
    ...[...materials, ...supplies].map(thing => thing.made?.uses ?? {}), ...worn.map(option => option.paint ?? {}), ...works.map(({ burns }) => (burns ? { [burns]: 1 } : {})),
    ...improvements.map(improvement => Object.fromEntries(rawFor(improvement).map(id => [id, 1]))),
  ];
  for (const supply of supplies.filter(s => s.id !== VINYL)) {
    assert.ok(recipes.some(uses => Object.hasOwn(uses, supply.id)), `${supply.id} goes into nothing`);
  }
});

test('whatever belongs to a family of materials is listed in the order of the machines that make them', () => {
  const makers = machines.filter(machine => machine.output?.job === 'make');
  const places = {
    materials: materialsSold.map(material => makers.findIndex(maker => maker.output.family === material.family)),
    'sets of packages': packageSets.map(set => makers.findIndex(maker => (
      set.packages.every(pack => Object.keys(pack.uses).every(id => materialById(id).family === maker.output.family))))),
    ...Object.fromEntries(['research', 'requisitions'].map(card => [`improvements under ${card}`, machines.filter(machine => machine.card === card)
      .map(machine => makers.findIndex(({ output }) => [output.stat, output.yieldStat].includes(machine.effect?.stat))).filter(place => place >= 0)])),
  };
  for (const [what, order] of Object.entries(places)) {
    assert.ok(order.length > 1 && !order.includes(-1), `${what}: ${order}`);
    assert.deepEqual(order, [...order].sort((a, b) => a - b), what);
  }
  assert.deepEqual(materials.slice(0, materialsSold.length), materialsSold, 'what no machine makes stands among what one does');
  const taken = [...[supplyById(VINYL), ...materials].flatMap(({ made }) => Object.keys(made.uses)), ...works.flatMap(({ burns }) => burns ?? []), ...improvements.flatMap(rawFor)];
  assert.deepEqual(supplies.map(supply => supply.id), [VINYL, ...new Set(taken)], 'the raw supplies do not follow the materials they go into, the plants that burn them, and the improvements they pay for');
});

test('in research and among the upgrades, what never ends stands below all that does', () => {
  for (const [card, ending, endless] of [
    ['research', ['research-box', 'package-research-box', 'research-reqs'], 'research-machines'],
    ['requisitions', ['requisitions'], 'requisition-machines'],
  ]) {
    assert.ok(machines.some(machine => machine.card === card) && requisitions.some(req => req.card === card), `${card} offers only one sort`);
    const place = id => {
      const at = pageMarkup.indexOf(`id="${id}"`);
      assert.ok(at >= 0, `the page has no #${id}`);
      return at;
    };
    for (const id of ending) assert.ok(place(id) < place(endless), `#${id} stands below what never ends`);
  }
});

test('every recipe names what it takes in the order the raw supplies and the materials are listed in', () => {
  const recipes = [
    ...packageSets.flatMap(set => set.packages).map(pack => ({ id: pack.id, takes: pack.uses, listed: materials })),
    ...worn.map(option => ({ id: option.id, takes: option.paint, listed: supplies })),
    ...worn.map(option => ({ id: option.id, takes: option.uses, listed: materials })),
    ...materials.map(material => ({ id: material.id, takes: material.made.uses, listed: supplies })),
  ].filter(recipe => recipe.takes);
  assert.ok(recipes.some(recipe => Object.keys(recipe.takes).length > 1), 'no recipe takes more than one thing');
  for (const { id, takes, listed } of recipes) {
    assert.deepEqual(Object.keys(takes), listed.map(thing => thing.id).filter(thing => Object.hasOwn(takes, thing)), id);
  }
});

test('the materials area lists what found patterns are crafted from, and nothing else', () => {
  const state = createState();
  state.patterns.push(painted.id);
  assert.deepEqual(materialsInUse(state), [], 'nothing crafted found, nothing to list');
  const hat = styleKinds.find(k => k.id === 'hat').options.find(option => option.uses);
  state.patterns.push(hat.id);
  assert.deepEqual(new Set(materialsInUse(state).map(m => m.id)), new Set(Object.keys(hat.uses)));
});

test('what a paint is mixed from is listed as soon as its colour is found, what a material is made from once there is a workshop', () => {
  const state = createState();
  const listed = () => new Set(suppliesInUse(state).map(s => s.id));
  assert.deepEqual(listed(), new Set([VINYL]));
  state.patterns.push(painted.id);
  const paint = [VINYL, ...Object.keys(painted.paint)];
  assert.deepEqual(listed(), new Set(paint), 'before there is a workshop');

  const hat = items.find(option => Object.keys(option.uses)
    .some(id => Object.keys(materialById(id).made.uses).some(supply => !paint.includes(supply))));
  state.patterns.push(hat.id);
  assert.deepEqual(listed(), new Set(paint), 'a material is made from it, and there is no workshop to make it in');
  state.funds = 1e6;
  assert.ok(buyRequisition(state, 'workshop'));
  const crafted = Object.keys(hat.uses).flatMap(id => Object.keys(materialById(id).made.uses));
  assert.deepEqual(listed(), new Set([...paint, ...crafted]));
});

test('a colour found before there is a workshop can be painted on from raw supplies bought for it', () => {
  const state = createState();
  state.patterns.push(painted.id);
  pickStyle(state, 'colour', painted.id);
  assert.equal(shipDuck(state), false);
  buyFor(state, painted);
  assert.ok(shipDuck(state));
  assert.equal(shelvedDucks(state)[0].style.colour, painted.id);
});

test('every colour, hat and accessory still pays for itself, its materials bought ready-made', () => {
  const state = createState();
  for (const option of worn) {
    assert.ok(option.premium > wearCost(state, option), `${option.id} adds ${option.premium} but costs ${wearCost(state, option)}`);
  }
});

test('what a colour, a hat or an accessory adds to the price is whole dollars', () => {
  for (const option of worn) assert.ok(Number.isInteger(option.premium), `${option.id} adds ${option.premium}`);
});

test('in the order research finds them, each extra of a kind earns more and costs more, bought or made', () => {
  const state = createState();
  const madeCost = option => optionNeeds(option).reduce((sum, need) => (
    sum + need.n * (need.supply ? batchPrice(state, need.supply) / need.supply.batchSize : makeCost(state, need.material))), 0);
  for (const kind of styleKinds) {
    const found = worn.filter(option => kind.options.includes(option));
    for (let i = 1; i < found.length; i++) {
      const [before, next] = [found[i - 1], found[i]];
      const pair = `${before.id} then ${next.id}`;
      assert.ok(next.premium > before.premium, `${pair}: premium does not rise`);
      assert.ok(wearCost(state, next) > wearCost(state, before), `${pair}: money cost does not rise`);
      assert.ok(madeCost(next) > madeCost(before), `${pair}: raw supply cost does not rise`);
    }
  }
});

test('a hat or an accessory that earns more than another of either kind never costs less than it', () => {
  const state = createState();
  const byPremium = [...items].sort((a, b) => a.premium - b.premium);
  for (let i = 1; i < byPremium.length; i++) {
    const [before, next] = [byPremium[i - 1], byPremium[i]];
    assert.ok(wearCost(state, next) >= wearCost(state, before),
      `${next.id} adds ${next.premium} and costs ${wearCost(state, next)}, ${before.id} adds ${before.premium} and costs ${wearCost(state, before)}`);
  }
});

test('no hat or accessory takes more than three different materials', () => {
  for (const option of items) assert.ok(Object.keys(option.uses).length <= 3, option.id);
});

test('the workshop makes materials from raw supplies, for less than buying them', () => {
  const state = createState();
  for (const material of materialsSold) {
    assert.ok(makeCost(state, material) < material.price, `${material.id} costs ${makeCost(state, material)} made, ${material.price} bought`);
  }

  const hat = styleKinds.find(k => k.id === 'hat').options.find(option => option.uses);
  const material = materialById(Object.keys(hat.uses)[0]);
  const [supplyId, amount] = Object.entries(handBatch(state, material).uses)[0];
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
    const others = requisitions.filter(r => r !== staged && r.id !== LAND).flatMap(r => Array(r.stages?.length ?? 1).fill(r.id));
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

test('price psychology is on offer only once refinement is finished, and makes a dressed and packed duck cost as much more as it says', () => {
  const refinement = requisitions.find(r => r.id === 'glossy');
  const psychology = requisitions.find(r => r.id === 'price-psychology');
  const state = createState();
  state.ducksMade = 1e9;
  for (const _ of refinement.stages) {
    assert.equal(openRequisitions(state).includes(psychology), false, 'on offer before refinement is finished');
    buyRequisition(state, refinement.id, true);
  }
  assert.ok(openRequisitions(state).includes(psychology), 'not on offer once refinement is finished');

  // Going by the plain part of a duck alone it would hardly be noticed on one like this.
  const style = Object.fromEntries(styleKinds.map(kind => [kind.id, kind.options.at(-1).id]));
  const costs = () => duckPrice(state, style, packageSets[0].packages.at(-1).id);
  const before = costs();
  for (const { effects: [{ mul }] } of psychology.stages) {
    buyRequisition(state, psychology.id, true);
    assert.ok(Math.abs(costs() - before * mul) < 0.01, `costs ${costs()}, not ${mul} times ${before}`);
  }
});

test('every price the player pays is whole dollars', () => {
  const whole = (/** @type {number} */ price, /** @type {string} */ what) => assert.ok(Number.isInteger(price), `${what} costs ${price}`);
  for (const material of materialsSold) whole(materialBatchPrice(material), material.id);
  for (const { costs } of [patternResearch, packageResearch]) for (const cost of costs) whole(cost, 'a find');
  for (const requisition of requisitions) {
    for (const cost of requisition.stages ? requisition.stages.map(stage => stage.cost) : [requisition.cost]) whole(cost, requisition.id);
  }
  // Every mix of the upgrades that change a number, each one with stages at every stage it can be at.
  const changing = requisitions.filter(r => (r.stages ?? [r]).some(stage => stage.effects?.length));
  /** @type {string[][]} */
  let mixes = [[]];
  for (const requisition of changing) {
    const most = requisition.stages?.length ?? 1;
    mixes = mixes.flatMap(mix => Array.from({ length: most + 1 }, (_, n) => [...mix, ...Array(n).fill(requisition.id)]));
  }
  for (const mix of mixes) {
    const state = createState();
    state.requisitions = mix;
    for (const supply of suppliesSold) whole(batchPrice(state, supply), `${supply.id} with ${mix.join(', ') || 'no upgrades'}`);
  }
  const state = createState();
  for (const machine of machinesSold) {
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
  const order = requisitions.find(r => r.flag === supplies.find(s => s.id !== VINYL && s.orderFlag)?.orderFlag);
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

test('shipping by hand reorders what its paint is mixed from, and makes the materials it is short of first', () => {
  const order = requisitions.find(r => r.flag === supplies.find(s => s.id !== VINYL && s.orderFlag)?.orderFlag);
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
    assert.equal(shelvedDucks(state).length, 1);
    for (const need of optionNeeds(option)) {
      const { id, batchSize } = needed(need);
      assert.equal(needOnHand(state, need), Math.ceil(need.n / batchSize) * batchSize - need.n, `${option.id}: ${id} left over`);
    }
    assert.ok(state.funds < before, `${option.id}: the supplies were not paid for`);

    none();
    for (const supply of supplies) switchReorder(state, supply.id, false);
    const funds = state.funds;
    const lacking = needed(shipBlocker(state) ?? assert.fail(`${option.id}: nothing stops it`));
    assert.ok(optionNeeds(option).some(need => needed(need) === lacking), `${option.id}: names ${lacking.id}, which it does not take`);
    assert.equal(shipDuck(state), false, `${option.id}: shipped with the orders switched off`);
    assert.equal(state.funds, funds, 'something was bought on the way');
    assert.deepEqual(state.materials, {}, 'something was made on the way');
  }
});

test('shipping by hand buys nothing unless there is the money for all it lacks, the vinyl included', () => {
  const orders = requisitions.filter(r => suppliesSold.some(s => s.orderFlag === r.flag));
  const state = createState();
  state.requisitions.push(...orders.map(order => order.id));
  state.patterns.push(painted.id);
  pickStyle(state, 'colour', painted.id);
  for (const supply of supplies) state.supplies[supply.id] = 0;
  const price = [VINYL, ...Object.keys(painted.paint)].reduce((sum, id) => sum + batchPrice(state, supplyById(id)), 0);

  state.funds = price - 1;
  assert.ok(Object.hasOwn(painted.paint, shipBlocker(state)?.supply?.id), 'the vinyl alone could be paid for, the paint with it could not');
  assert.equal(shipDuck(state), false);
  assert.equal(state.funds, price - 1, 'bought a part of what it lacks');
  state.funds = price;
  assert.ok(shipDuck(state));
  assert.equal(state.funds, 0);
});

test('a raw supply that goes into both the paint of a duck and a material made for it is there for both, or the duck is not made', () => {
  const pairs = worn.filter(o => o.paint).flatMap(colour => items.map(item => ({ colour, item })))
    .filter(({ colour, item }) => Object.keys(item.uses).some(id => Object.keys(materialById(id).made.uses).some(supply => Object.hasOwn(colour.paint, supply))));
  assert.ok(pairs.length > 0, 'no paint shares a raw supply with a material');
  for (const { colour, item } of pairs) {
    const pair = `${colour.id} and ${item.id}`;
    const state = createState();
    state.requisitions.push('workshop');
    for (const option of [colour, item]) {
      state.patterns.push(option.id);
      pickStyle(state, styleKinds.find(k => k.options.includes(option)).id, option.id);
    }
    // Just enough of each supply for the batches the materials are made in and the paint, and not a cent.
    state.funds = 0;
    const takes = { [VINYL]: tuning.vinylPerDuck, ...colour.paint };
    for (const [id, n] of Object.entries(item.uses)) {
      const material = materialById(id);
      for (const [supply, amount] of Object.entries(handBatch(state, material).uses)) takes[supply] = (takes[supply] ?? 0) + amount * batchesShort(state, material, n);
    }
    for (const supply of supplies) state.supplies[supply.id] = takes[supply.id] ?? 0;
    const enough = { ...state.supplies };

    const shared = Object.keys(colour.paint).find(id => takes[id] > colour.paint[id]);
    state.supplies[shared] -= 1;
    const short = { ...state.supplies };
    assert.equal(shipDuck(state), false, `${pair}: made with too little ${shared}`);
    assert.deepEqual(benchLacks(state), new Set([needed(shipBlocker(state))]), `${pair}: the workbench does not say what is short, though each is there alone`);
    assert.deepEqual([state.supplies, state.materials], [short, {}], `${pair}: something was used up on the way`);

    Object.assign(state.supplies, enough);
    assert.ok(shipDuck(state), `${pair}: not made from just enough`);
    for (const id of Object.keys(colour.paint)) assert.equal(state.supplies[id], 0, `${pair}: ${id} left over`);

    // Enough for the materials alone, so that making them leaves the paint to be bought for.
    state.requisitions.push(requisitions.find(r => r.flag === supplyById(shared).orderFlag).id);
    state.funds = 1e6;
    state.materials = {};
    Object.assign(state.supplies, enough);
    state.supplies[shared] -= colour.paint[shared];
    assert.ok(shipDuck(state), `${pair}: not made with the standing order to buy ${shared}`);
    assert.equal(state.batchesBought[shared], 1, `${pair}: batches of ${shared} bought`);
  }
});

test('a free purchase is made without the money, and costs nothing even when there is money', () => {
  const state = createState();
  const press = machines.find(m => m.id === 'press');
  const workshop = requisitions.find(r => r.id === 'workshop');
  const purchases = [
    ['research', patternCost(state), free => researchPattern(state, free)],
    ['material', materialBatchPrice(materials[0]), free => buyMaterial(state, materials[0].id, free)],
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
  state.patterns.push(painted.id);
  pickStyle(state, 'colour', painted.id);
  state.supplies[VINYL] = 0;
  assert.equal(shipDuck(state), false);
  assert.ok(shipDuck(state, true));
  assert.equal(state.supplies[VINYL], 0);
  for (const id of Object.keys(painted.paint)) assert.equal(state.supplies[id], 0, id);
  assert.equal(shelvedDucks(state).length, 1);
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
  assert.equal(shelvedDucks(state).length, 2);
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
  withDucks.pricePercent = 1e9; // nobody buys, so the duck stays in the shop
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
  state.pricePercent = 1e9;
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
