import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createState } from '../js/game/state.js';
import { advance, dressByMachine } from '../js/game/sim.js';
import { buyMachine, buyRequisition, sellMachine, switchMachine } from '../js/game/actions.js';
import {
  dressingWaitsFor, isRunning, level, machineById, machineCost, machineRate, materialsInUse, openRequisitions, partById, partOnHand,
  resaleValue, suppliesInUse,
} from '../js/game/derived.js';
import { isItem } from '../js/game/style.js';
import { produceDuck } from '../js/game/produce.js';
import { styleKinds } from '../js/data/styles.js';
import { machines } from '../js/data/machines.js';
import { materials } from '../js/data/materials.js';
import { supplies, VINYL } from '../js/data/supplies.js';

/** Every machine built from parts rather than bought. */
const built = machines.filter(m => 'parts' in m.cost);
/** Every machine that makes ducks, and the one that styles them. */
const producing = machines.filter(m => m.output);
const styler = machines.find(m => m.output?.job === 'dress');

/**
 * A state with the workshop set up and the given machine's parts on hand, exactly. Its price
 * keeps buyers away, so every duck made stays in stock to be counted.
 */
function withParts(machine) {
  const state = createState();
  state.price = 1e9;
  state.funds = 1e6;
  assert.ok(buyRequisition(state, 'workshop'));
  state.funds = 0;
  for (const [id, amount] of Object.entries(machine.cost.parts)) {
    const stock = supplies.some(s => s.id === id) ? state.supplies : state.materials;
    stock[id] = amount;
  }
  return state;
}

/** The first found option of a kind taken from the storeroom, with some of it there. */
function stock(state, kindId, count) {
  const option = styleKinds.find(k => k.id === kindId).options.find(isItem);
  state.patterns.push(option.id);
  state.storeroom[option.id] = count;
  return option;
}

test('supply and material ids never collide, so a part names one thing', () => {
  const ids = [...supplies, ...materials].map(x => x.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const machine of built) for (const id of Object.keys(machine.cost.parts)) partById(id);
});

test('a machine built from parts takes them all, and is not built without them', () => {
  assert.ok(built.length > 0, 'no machine is built from parts');
  for (const machine of built) {
    const state = withParts(machine);
    const [firstId] = Object.keys(machine.cost.parts);
    const stockOf = supplies.some(s => s.id === firstId) ? state.supplies : state.materials;
    stockOf[firstId] -= 1;
    assert.equal(buyMachine(state, machine.id), false, `${machine.id} built one ${firstId} short`);
    stockOf[firstId] += 1;
    assert.ok(buyMachine(state, machine.id));
    assert.equal(level(state, machine.id), 1);
    for (const id of Object.keys(machine.cost.parts)) assert.equal(partOnHand(state, id), 0, `${id} was used`);
    assert.equal(state.funds, 0, 'building costs no money');
    assert.ok(buyMachine(state, machine.id, true), 'free, it is built without parts');
    assert.equal(level(state, machine.id), 2);
  }
});

test('once on offer, every part of a machine can be bought', () => {
  for (const machine of built) {
    const state = withParts(machine);
    assert.ok(machine.reveal(state), `${machine.id} is not on offer once the workshop is set up`);
    const buyable = new Set([...suppliesInUse(state), ...materialsInUse(state)].map(x => x.id));
    for (const id of Object.keys(machine.cost.parts)) assert.ok(buyable.has(id), `${id} for ${machine.id} cannot be bought`);
  }
});

test('a styling machine dresses plain ducks from the shop in what the storeroom holds, and uses it', () => {
  const state = withParts(styler);
  for (let i = 0; i < 4; i++) buyMachine(state, styler.id, true);
  const hat = stock(state, 'hat', 30);
  const colour = stock(state, 'colour', 30);
  state.stockPlain = 100;
  const vinyl = state.supplies[VINYL];
  advance(state, 60);

  const dressed = state.stockStyled.length;
  assert.equal(dressed, 30, 'each duck dressed wears a hat and a coat, and every one was used');
  assert.equal(state.stockPlain, 100 - dressed, 'every duck dressed came from the shop');
  assert.equal(state.ducksMade, 0, 'dressing a duck made a new one');
  assert.equal(state.supplies[VINYL], vinyl, 'dressing used vinyl');
  const wearing = id => state.stockStyled.filter(duck => Object.values(duck.style).includes(id)).length;
  assert.equal(wearing(hat.id), 30, 'every hat went on a duck');
  assert.equal(wearing(colour.id), 30, 'every coat went on a duck');
  assert.equal(state.storeroom[hat.id], 0);
  assert.equal(state.storeroom[colour.id], 0);
  assert.equal(state.styledMade, 0, 'a machine does not style by hand');
});

test('a styling machine crafts from materials what the storeroom has run out of, and uses them all', () => {
  const state = withParts(styler);
  for (let i = 0; i < 4; i++) buyMachine(state, styler.id, true);
  const colour = styleKinds.find(k => k.id === 'colour').options.find(isItem);
  state.patterns.push(colour.id);
  const goes = 3;
  for (const [id, n] of Object.entries(colour.recipe.uses)) state.materials[id] = n * goes;
  state.stockPlain = 100;
  advance(state, 120);

  for (const id of Object.keys(colour.recipe.uses)) assert.equal(state.materials[id], 0, `${id} left over`);
  const wearing = state.stockStyled.filter(duck => duck.style.colour === colour.id).length;
  assert.equal(wearing, goes * colour.recipe.makes - state.storeroom[colour.id], 'every coat crafted went on a duck or is still there');
  assert.ok(wearing > 0);
});

test('what one kind crafts from is gone for the next: a machine never picks the same material twice', () => {
  const crafted = styleKinds.map(kind => kind.options.filter(isItem));
  const covers = (a, b) => Object.entries(b.recipe.uses).every(([id, n]) => (a.recipe.uses[id] ?? 0) >= n);
  const pair = crafted.flatMap((first, k) => crafted.slice(k + 1).flatMap(later =>
    first.flatMap(a => later.filter(b => covers(a, b)).map(b => [a, b]))))[0];
  assert.ok(pair, 'no two kinds craft from the same materials');
  const [a, b] = pair;
  const state = createState();
  state.patterns.push(a.id, b.id);
  state.materials = { ...a.recipe.uses };

  const style = dressByMachine(state);
  const [kindA, kindB] = [a, b].map(o => styleKinds.find(k => k.options.includes(o)).id);
  assert.equal(style[kindA], a.id);
  assert.equal(style[kindB], null, `${b.id} picked with nothing left to craft it from`);
  produceDuck(state, style);
  assert.equal(state.stockStyled.length, 1);
});

test('with nothing to dress them in, a styling machine leaves the plain ducks as they are and says why', () => {
  const state = withParts(styler);
  buyMachine(state, styler.id, true);
  state.stockPlain = 10;
  advance(state, 60);
  assert.equal(state.stockPlain, 10);
  assert.equal(state.stockStyled.length, 0);
  assert.equal(dressingWaitsFor(state), 'extras');
});

test('with no plain duck in the shop a styling machine waits for the presses, and dresses what they mould', () => {
  const state = withParts(styler);
  buyMachine(state, styler.id, true);
  stock(state, 'colour', 1000);
  state.supplies[VINYL] = 1000;
  advance(state, 60);
  assert.equal(state.stockStyled.length, 0, 'dressed a duck the shop did not have');
  assert.equal(state.ducksMade, 0, 'a styling machine moulded a duck');
  assert.equal(dressingWaitsFor(state), 'ducks');

  state.owned.press = 4;
  advance(state, 60);
  assert.ok(state.stockStyled.length > 0, 'nothing the presses moulded was dressed');
  assert.equal(state.stockPlain + state.stockStyled.length, state.ducksMade, 'a duck was lost or made twice');
});

test('at random a machine can pick any crafted option on hand and never plain; taught by market research, the one adding most', () => {
  const state = createState();
  const colours = styleKinds.find(k => k.id === 'colour').options.filter(isItem);
  const [cheap, dear] = [colours[0], colours.find(o => o.premium > colours[0].premium)];
  for (const option of [cheap, dear]) {
    state.patterns.push(option.id);
    state.storeroom[option.id] = 5;
  }
  const picked = new Set();
  for (let r = 0; r < 1; r += 0.05) picked.add(dressByMachine(state, () => r).colour);
  assert.deepEqual([...picked].sort(), [cheap.id, dear.id].sort());

  state.funds = 1e6;
  state.owned[styler.id] = 1;
  const research = openRequisitions(state).find(r => r.flag === 'bestStyle');
  assert.ok(research, 'market research is not on offer once a styling machine is owned');
  assert.equal(research.card, 'research');
  assert.ok(buyRequisition(state, research.id));
  for (let r = 0; r < 1; r += 0.05) assert.equal(dressByMachine(state, () => r).colour, dear.id);

  state.storeroom[dear.id] = 0;
  assert.equal(dressByMachine(state).colour, cheap.id, 'the best of what is left on hand');
});

test('a machine switched off does nothing until it is switched back on', () => {
  for (const machine of producing) {
    const state = createState();
    state.price = 1e9;
    state.owned[machine.id] = 3;
    state.requisitions.push('workshop');
    state.patterns.push(...styleKinds.flatMap(kind => kind.options.map(option => option.id)));
    for (const id of Object.keys(state.supplies)) state.supplies[id] = 1000;
    state.stockPlain = 100;
    stock(state, 'colour', 1000);
    // What the machine's work shows in: ducks dressed, materials made, or ducks moulded.
    const worked = {
      mould: () => state.ducksMade,
      dress: () => state.stockStyled.length,
      make: () => Object.values(state.materials).reduce((sum, n) => sum + n, 0),
    }[machine.output.job];
    assert.ok(switchMachine(state, machine.id, false));
    assert.equal(isRunning(state, machine), false);
    assert.equal(machineRate(state, machine), 0);
    advance(state, 60);
    assert.equal(worked(), 0, `${machine.id} worked while off`);
    switchMachine(state, machine.id, true);
    advance(state, 60);
    assert.ok(worked() > 0, `${machine.id} did nothing once back on`);
  }
  const campaign = machines.find(m => !m.output);
  assert.throws(() => switchMachine(createState(), campaign.id, false));
});

test('buying a machine and selling it again leaves the money and the price as they were', () => {
  const press = machines.find(m => m.output && 'money' in m.cost);
  const state = createState();
  assert.equal(sellMachine(state, press.id), false, 'nothing to sell yet');
  state.funds = 1e6;
  buyMachine(state, press.id);
  const before = { funds: state.funds, price: machineCost(state, press) };
  buyMachine(state, press.id);
  assert.ok(sellMachine(state, press.id));
  assert.deepEqual({ funds: state.funds, price: machineCost(state, press) }, before);
  assert.equal(level(state, press.id), 1);
});

test('building a machine from parts and selling it again gives back every part, and no money', () => {
  const state = withParts(styler);
  const parts = () => Object.keys(styler.cost.parts).map(id => partOnHand(state, id));
  const before = { parts: parts(), funds: state.funds };
  assert.ok(buyMachine(state, styler.id));
  assert.ok(sellMachine(state, styler.id));
  assert.deepEqual({ parts: parts(), funds: state.funds }, before);
  assert.equal(level(state, styler.id), 0);
});

test('a machine that makes nothing cannot be sold', () => {
  const campaign = machines.find(m => !m.output);
  const state = createState();
  state.owned[campaign.id] = 1;
  assert.throws(() => sellMachine(state, campaign.id));
  assert.throws(() => resaleValue(state, campaign));
  assert.throws(() => resaleValue(state, styler), 'one built from parts has no price to sell for');
  assert.equal(machineById(campaign.id), campaign);
});
