import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createState } from '../js/game/state.js';
import { advance, dressByMachine, tick } from '../js/game/sim.js';
import { buyMachine, buyRequisition, chooseMachineMode, sellMachine } from '../js/game/actions.js';
import {
  isRunning, level, machineById, machineCost, machineMode, machineRate, needOnHand, openModes, openRequisitions, resaleValue,
  stageAt, stat, wornNeed,
} from '../js/game/derived.js';
import { isItem, plainStyle } from '../js/game/style.js';
import { styleKinds } from '../js/data/styles.js';
import { machines, OFF } from '../js/data/machines.js';
import { requisitions } from '../js/data/requisitions.js';
import { VINYL } from '../js/data/supplies.js';
import { materials } from '../js/data/materials.js';
import { messages } from '../js/data/messages.js';
import { tuning } from '../js/data/tuning.js';

/** Every machine at a job, and the one that dresses ducks. */
const producing = machines.filter(m => m.output);
const styler = machines.find(m => m.output?.job === 'dress');
const crafter = machines.find(m => m.output?.job === 'craft');

/** A state with the workshop set up. Its price keeps buyers away, so every duck stays in stock to be counted. */
function workshop() {
  const state = createState();
  state.price = 1e9;
  state.requisitions.push('workshop');
  return state;
}

/** The options of a kind a duck takes something to wear, catalog order. */
const wornOf = kindId => styleKinds.find(k => k.id === kindId).options.filter(option => wornNeed(option));

/** Puts on hand what wearing an option takes, to dress the given number of ducks. */
function putOnHand(state, option, count) {
  const need = wornNeed(option);
  if ('material' in need) state.materials[need.material.id] = count * need.n;
  else state.storeroom[option.id] = count * need.n;
}

/** How many ducks what is on hand would dress in an option. */
const wearable = (state, option) => needOnHand(state, wornNeed(option)) / wornNeed(option).n;

/** The first option of a kind a duck takes something to wear, found and with enough on hand for the given number of ducks. */
function stock(state, kindId, count) {
  const option = wornOf(kindId)[0];
  state.patterns.push(option.id);
  putOnHand(state, option, count);
  return option;
}

test('a styling machine dresses plain ducks from the shop in the paint and items on hand, and uses them', () => {
  const state = workshop();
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
  assert.equal(wearable(state, hat), 0);
  assert.equal(wearable(state, colour), 0);
  assert.equal(state.styledMade, 0, 'a machine does not style by hand');
});

test('a crafting machine crafts the found items there are fewest of into the storeroom, until the materials run out', () => {
  const state = workshop();
  buyMachine(state, crafter.id, true);
  const [full, empty] = styleKinds.find(k => k.id === 'hat').options.filter(isItem);
  state.patterns.push(full.id, empty.id);
  state.storeroom[full.id] = 10;
  const goes = 2;
  for (const option of [full, empty]) {
    for (const [id, n] of Object.entries(option.recipe.uses)) state.materials[id] = (state.materials[id] ?? 0) + n * goes;
  }
  advance(state, 1.5 / stat(state, crafter.output.stat)); // one run, with room for rounding
  assert.equal(state.storeroom[full.id], 10, 'crafted what the storeroom had more of');
  assert.equal(state.storeroom[empty.id], empty.recipe.makes);

  const { runs } = advance(state, 120);
  for (const id of Object.keys(state.materials)) assert.equal(state.materials[id], 0, `${id} left over`);
  assert.equal(state.storeroom[full.id], 10 + goes * full.recipe.makes);
  assert.equal(state.storeroom[empty.id], goes * empty.recipe.makes);
  assert.equal(runs[crafter.id].short, 'materials');
  assert.equal(state.stockStyled.length, 0, 'a crafting machine dressed a duck');
});

test('set to the most lucrative, a crafting machine crafts of each kind only the best it has materials for, the kinds in turn', () => {
  const state = workshop();
  buyMachine(state, crafter.id, true);
  buyMachine(state, styler.id, true); // market research is offered once there is a styling machine; the shop has no duck for it
  state.funds = 1e6;
  assert.ok(buyRequisition(state, openRequisitions(state).find(r => r.flag === 'bestStyle').id));
  chooseMachineMode(state, crafter.id, 'best');
  const [cheap, dear] = styleKinds.find(k => k.id === 'hat').options.filter(isItem);
  const other = styleKinds.find(k => k.id === 'accessory').options.find(isItem);
  state.patterns.push(cheap.id, dear.id, other.id);
  // Materials for two goes of the dearer hat, and one of each of the others.
  for (const [option, goes] of [[cheap, 1], [dear, 2], [other, 1]]) {
    for (const [id, n] of Object.entries(option.recipe.uses)) state.materials[id] = (state.materials[id] ?? 0) + n * goes;
  }
  const runs = (/** @type {number} */ n) => advance(state, n / stat(state, crafter.output.stat));
  runs(0.5); // half a run ahead, so rounding never decides whether a run is done
  runs(2);
  assert.equal(state.storeroom[dear.id], dear.recipe.makes);
  assert.equal(state.storeroom[other.id], other.recipe.makes, 'the kinds did not take turns');
  runs(1);
  assert.equal(state.storeroom[dear.id], 2 * dear.recipe.makes);
  assert.equal(state.storeroom[cheap.id] ?? 0, 0, 'crafted a hat that adds less while it could craft a better one');
  runs(1);
  assert.equal(state.storeroom[cheap.id], cheap.recipe.makes, 'did not craft the best left once the better was out of materials');
});

test('with nothing to dress them in a styling machine leaves the plain ducks as they are, crafts nothing, and says why', () => {
  const state = workshop();
  buyMachine(state, styler.id, true);
  const hat = styleKinds.find(k => k.id === 'hat').options.find(isItem);
  state.patterns.push(hat.id);
  state.materials = { ...hat.recipe.uses };
  state.stockPlain = 10;
  const report = advance(state, 60);
  assert.equal(state.stockPlain, 10);
  assert.equal(state.stockStyled.length, 0);
  assert.deepEqual(state.materials, hat.recipe.uses, 'a styling machine crafted');
  assert.equal(report.runs[styler.id].done, 0);
  assert.equal(report.runs[styler.id].short, 'items');
});

test('a machine reports the runs it had time for, the runs it did, and what held back the rest', () => {
  const pressing = workshop();
  pressing.owned.press = 1;
  pressing.supplies[VINYL] = 1000;
  const pressed = advance(pressing, 60).runs.press;
  assert.ok(pressed.due > 0);
  assert.equal(pressed.done, pressed.due, 'presses with vinyl to spare missed a run');
  assert.equal(pressed.short, null);

  const dressing = workshop();
  buyMachine(dressing, styler.id, true);
  stock(dressing, 'colour', 1000);
  dressing.stockPlain = 3;
  dressing.price = 1e9; // nothing sells, so the shop keeps its ducks for the styling machine
  const dressed = advance(dressing, 60).runs[styler.id];
  assert.ok(dressed.due > 3, 'the fixture gives the styling machine as many ducks as it has time for');
  assert.equal(dressed.done, 3, 'a styling machine did not dress every duck it had');
  assert.equal(dressed.short, 'ducks');
});

test('with no plain duck in the shop a styling machine waits for the presses, and dresses what they mould', () => {
  const state = workshop();
  buyMachine(state, styler.id, true);
  stock(state, 'colour', 1000);
  state.supplies[VINYL] = 1000;
  const report = advance(state, 60);
  assert.equal(state.stockStyled.length, 0, 'dressed a duck the shop did not have');
  assert.equal(state.ducksMade, 0, 'a styling machine moulded a duck');
  assert.equal(report.runs[styler.id].done, 0);
  assert.equal(report.runs[styler.id].short, 'ducks');

  state.owned.press = 4;
  advance(state, 60);
  assert.ok(state.stockStyled.length > 0, 'nothing the presses moulded was dressed');
  assert.equal(state.stockPlain + state.stockStyled.length, state.ducksMade, 'a duck was lost or made twice');
});

test('a duck dressed in a step is still on the shelf when the step ends, however many buyers come', () => {
  const state = workshop();
  state.ducksMade = tuning.shopOpensAfter;
  state.price = stat(state, 'fairPrice') / 4;
  buyMachine(state, styler.id, true);
  stock(state, 'colour', 1000);
  state.stockPlain = 1000;
  let dressed = 0;
  let sold = 0;
  for (let step = 0; step < 600; step++) {
    const before = state.ducksSold;
    const done = tick(state, tuning.tickSeconds).runs[styler.id]?.done ?? 0;
    sold += state.ducksSold - before;
    dressed += done;
    assert.ok(state.stockStyled.length >= done, `a duck dressed in step ${step + 1} was sold before the shelf could show it`);
  }
  assert.ok(dressed > 0 && sold > dressed, 'the fixture has buyers enough to take every duck as soon as it may');
});

test('a styling machine takes of each kind what there is least of on hand, or set to the most lucrative, what adds most; never plain while there is any', () => {
  for (const kind of styleKinds) {
    const worn = wornOf(kind.id);
    const [cheap, dear] = [worn[0], worn.find(o => o.premium > worn[0].premium)];
    const state = createState();
    for (const option of [cheap, dear]) state.patterns.push(option.id);
    /** Puts on hand enough to dress the given numbers of ducks in the cheaper and the dearer option. */
    const have = (cheapCount, dearCount) => {
      putOnHand(state, cheap, cheapCount);
      putOnHand(state, dear, dearCount);
    };
    const picked = mode => dressByMachine(state, mode)[kind.id];
    have(2, 5);
    assert.equal(picked('scarcest'), cheap.id, kind.id);
    assert.equal(picked('best'), dear.id, kind.id);
    have(5, 2);
    assert.equal(picked('scarcest'), dear.id, kind.id);

    // As many of each: the one made or crafted longest ago goes first.
    have(3, 3);
    const when = (option, time) => {
      if (option.paint) state.madeAt[option.paint] = time;
      else state.craftedAt[option.id] = time;
    };
    when(cheap, 20);
    when(dear, 10);
    assert.equal(picked('scarcest'), dear.id, `${kind.id}: the one stocked last went first`);

    have(3, 0);
    assert.equal(picked('best'), cheap.id, `${kind.id}: not the best of what is left on hand`);
    have(0, 0);
    assert.equal(picked('best'), plainStyle()[kind.id], kind.id);
  }
});

test('market research opens a styling machine\'s most lucrative mode, which then dresses every duck in the best on hand', () => {
  const state = workshop();
  buyMachine(state, styler.id, true);
  const colours = wornOf('colour');
  const [cheap, dear] = [colours[0], colours.find(o => o.premium > colours[0].premium)];
  for (const option of [cheap, dear]) {
    state.patterns.push(option.id);
    putOnHand(state, option, 50);
  }
  const [first] = openModes(state, styler);
  assert.deepEqual(openModes(state, styler).map(mode => mode.id), [first.id], 'more than one mode before research');
  assert.throws(() => chooseMachineMode(state, styler.id, 'best'));

  state.funds = 1e6;
  const research = openRequisitions(state).find(r => r.flag === 'bestStyle');
  assert.ok(research, 'market research is not on offer once a styling machine is owned');
  assert.equal(research.card, 'research');
  assert.ok(buyRequisition(state, research.id));
  assert.equal(machineMode(state, styler), first, 'research changed the mode by itself');
  chooseMachineMode(state, styler.id, 'best');
  state.stockPlain = 20;
  advance(state, 30);
  assert.ok(state.stockStyled.length > 0);
  assert.ok(state.stockStyled.every(duck => duck.style.colour === dear.id), 'a duck got less than the best on hand');
});

test('every mode a machine offers is told apart from Off, and one needing a flag can be had: a requisition sets it', () => {
  for (const machine of producing) {
    const ids = (machine.modes ?? []).map(mode => mode.id);
    assert.equal(new Set([OFF.id, ...ids]).size, ids.length + 1, `${machine.id} has a mode named as another, or as Off`);
    for (const mode of machine.modes ?? []) {
      if (mode.flag) assert.ok(requisitions.some(r => r.flag === mode.flag), `${machine.id}: nothing sets ${mode.flag}`);
    }
  }
});

test('a machine switched off does nothing until it is switched back on', () => {
  for (const machine of producing) {
    const state = createState();
    state.price = 1e9;
    state.owned[machine.id] = 3;
    state.requisitions.push('workshop');
    state.patterns.push(...styleKinds.flatMap(kind => kind.options.map(option => option.id)));
    for (const id of Object.keys(state.supplies)) state.supplies[id] = 1000;
    for (const material of materials) state.materials[material.id] = 1000;
    state.stockPlain = 100;
    stock(state, 'colour', 1000);
    // What the machine's work shows in: ducks moulded, materials made, items crafted, or ducks dressed.
    const total = (/** @type {Record<string, number>} */ amounts) => Object.values(amounts).reduce((sum, n) => sum + n, 0);
    const measure = {
      mould: () => state.ducksMade,
      make: () => total(state.materials),
      craft: () => total(state.storeroom) + state.stockStyled.length,
      dress: () => state.stockStyled.length,
    }[machine.output.job];
    const before = measure();
    const worked = () => measure() - before;
    assert.ok(chooseMachineMode(state, machine.id, OFF.id));
    assert.equal(isRunning(state, machine), false);
    assert.equal(machineRate(state, machine), 0);
    advance(state, 60);
    assert.equal(worked(), 0, `${machine.id} worked while off`);
    chooseMachineMode(state, machine.id, openModes(state, machine)[0].id);
    assert.equal(isRunning(state, machine), true);
    advance(state, 60);
    assert.ok(worked() > 0, `${machine.id} did nothing once back on`);
  }
  const campaign = machines.find(m => !m.output);
  assert.throws(() => chooseMachineMode(createState(), campaign.id, OFF.id));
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

test('a machine that makes nothing cannot be sold', () => {
  const campaign = machines.find(m => !m.output);
  const state = createState();
  state.owned[campaign.id] = 1;
  assert.throws(() => sellMachine(state, campaign.id));
  assert.throws(() => resaleValue(state, campaign));
  assert.equal(machineById(campaign.id), campaign);
});

test('a machine with stages reaches one per level, and past the last reaches the last again, counting', () => {
  const staged = machines.filter(m => m.stages);
  assert.ok(staged.length > 0, 'no machine has stages');
  for (const machine of staged) {
    const { stages } = machine;
    for (const stage of stages) {
      for (const part of ['name', 'log']) assert.ok(stage[part]?.en && stage[part]?.de, `${machine.id} has a stage without a ${part} in both languages`);
    }
    assert.ok(machine.stageAgainLog?.en && machine.stageAgainLog?.de, `${machine.id} has no line for reaching its last stage again`);
    assert.deepEqual(stageAt(machine, 1), { stage: stages[0], times: 1 });
    assert.deepEqual(stageAt(machine, stages.length), { stage: stages.at(-1), times: 1 });
    assert.deepEqual(stageAt(machine, stages.length + 2), { stage: stages.at(-1), times: 3 });
    assert.throws(() => stageAt(machine, 0));
  }
  assert.throws(() => stageAt(machines.find(m => !m.stages), 1));
  for (const machine of machines) {
    assert.ok(!!machine.text !== !!machine.stages, `${machine.id} should say either what it does or what its stages are`);
  }
});

test('each stage a machine reaches is written to the log once, and past the last every level is', () => {
  for (const machine of machines.filter(m => m.stages)) {
    const state = createState();
    const past = 2;
    for (let n = 0; n < machine.stages.length + past; n++) {
      assert.ok(buyMachine(state, machine.id, true));
      advance(state, 0.1);
    }
    const written = id => state.log.filter(entry => entry.id === id).length;
    machine.stages.forEach((stage, i) => assert.equal(written(`${machine.id}-stage-${i + 1}`), 1, `${machine.id} stage ${i + 1}`));
    assert.equal(written('stage-again'), past);
    for (const entry of state.log) {
      const message = messages.find(m => m.id === entry.id);
      for (const language of ['en', 'de']) {
        const line = typeof message.text[language] === 'function' ? message.text[language](entry.params) : message.text[language];
        assert.ok(line.length > 0, `${entry.id} reads as nothing in ${language}`);
      }
    }
  }
});
