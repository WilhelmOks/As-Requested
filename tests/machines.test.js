import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createState } from '../js/game/state.js';
import { advance, machineStyle } from '../js/game/sim.js';
import { buyMachine, buyRequisition, sellMachine, switchMachine } from '../js/game/actions.js';
import {
  isRunning, level, machineById, machineCost, materialsInUse, openRequisitions, outputRate, partById, partOnHand,
  resaleValue, suppliesInUse,
} from '../js/game/derived.js';
import { isItem, plainStyle } from '../js/game/style.js';
import { styleKinds } from '../js/data/styles.js';
import { machines } from '../js/data/machines.js';
import { materials } from '../js/data/materials.js';
import { supplies, VINYL } from '../js/data/supplies.js';

/** Every machine built from parts rather than bought. */
const built = machines.filter(m => 'parts' in m.cost);
/** Every machine that makes ducks, and the one that styles them. */
const producing = machines.filter(m => m.output);
const styler = machines.find(m => m.output?.styled);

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

test('a styling machine dresses ducks only in what the storeroom holds, and uses it', () => {
  const state = withParts(styler);
  for (let i = 0; i < 4; i++) buyMachine(state, styler.id, true);
  const hat = stock(state, 'hat', 30);
  const colour = stock(state, 'colour', 30);
  state.supplies[VINYL] = 1000;
  advance(state, 60);

  const made = state.ducksMade;
  assert.ok(made > 0, 'no ducks made');
  const wearing = id => state.stockStyled.filter(duck => Object.values(duck.style).includes(id)).length;
  assert.equal(wearing(hat.id), 30 - state.storeroom[hat.id], 'every hat used went on a duck');
  assert.equal(wearing(colour.id), 30 - state.storeroom[colour.id], 'every coat used went on a duck');
  assert.ok(state.storeroom[hat.id] >= 0 && state.storeroom[colour.id] >= 0);
  assert.equal(state.styledMade, 0, 'a machine does not style by hand');
});

test('with an empty storeroom a styling machine still makes plain ducks', () => {
  const state = withParts(styler);
  buyMachine(state, styler.id, true);
  state.supplies[VINYL] = 1000;
  advance(state, 60);
  assert.ok(state.stockPlain > 0);
  assert.equal(state.stockStyled.length, 0);
});

test('at random a machine can pick any option on hand; taught by market research, the one adding most', () => {
  const state = createState();
  const colours = styleKinds.find(k => k.id === 'colour').options.filter(isItem);
  const [cheap, dear] = [colours[0], colours.find(o => o.premium > colours[0].premium)];
  for (const option of [cheap, dear]) {
    state.patterns.push(option.id);
    state.storeroom[option.id] = 5;
  }
  const picked = new Set();
  for (let r = 0; r < 1; r += 0.05) picked.add(machineStyle(state, () => r).colour);
  assert.ok(picked.has(plainStyle().colour) && picked.has(cheap.id) && picked.has(dear.id), [...picked].join());

  state.funds = 1e6;
  state.owned[styler.id] = 1;
  const research = openRequisitions(state).find(r => r.flag === 'bestStyle');
  assert.ok(research, 'market research is not on offer once a styling machine is owned');
  assert.equal(research.card, 'research');
  assert.ok(buyRequisition(state, research.id));
  for (let r = 0; r < 1; r += 0.05) assert.equal(machineStyle(state, () => r).colour, dear.id);

  state.storeroom[dear.id] = 0;
  assert.equal(machineStyle(state).colour, cheap.id, 'the best of what is left on hand');
});

test('a machine switched off makes nothing until it is switched back on', () => {
  for (const machine of producing) {
    const state = createState();
    state.owned[machine.id] = 3;
    state.supplies[VINYL] = 1000;
    assert.ok(switchMachine(state, machine.id, false));
    assert.equal(isRunning(state, machine), false);
    assert.equal(outputRate(state, machine.output.styled), 0);
    advance(state, 60);
    assert.equal(state.ducksMade, 0, `${machine.id} made ducks while off`);
    switchMachine(state, machine.id, true);
    advance(state, 60);
    assert.ok(state.ducksMade > 0, `${machine.id} made nothing once back on`);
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
