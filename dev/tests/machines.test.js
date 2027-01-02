import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createState } from '../js/game/state.js';
import { advance, dressByMachine, tick } from '../js/game/sim.js';
import { circuit } from '../js/game/circuit.js';
import { dressDuck } from '../js/game/produce.js';
import { buyMachine, buyRequisition, chooseMachineMode, sellMachine } from '../js/game/actions.js';
import {
  isRunning, level, machineById, machineCost, machineMode, machineRate, needed, needOnHand, openModes, openRequisitions,
  optionNeeds, resaleValue, stageAt, stat,
} from '../js/game/derived.js';
import { plainStyle } from '../js/game/style.js';
import { styleKinds } from '../js/data/styles.js';
import { machines, OFF } from '../js/data/machines.js';
import { LAND, requisitions } from '../js/data/requisitions.js';
import { VINYL } from '../js/data/supplies.js';
import { materials } from '../js/data/materials.js';
import { messages } from '../js/data/messages.js';
import { tuning } from '../js/data/tuning.js';
import { shelvedDucks } from './shelved.js';

/** Every machine at a job, and the one that dresses ducks. */
const producing = machines.filter(m => m.output);
const styler = machines.find(m => m.output?.job === 'dress');

/** A state with the workshop set up. Its price keeps buyers away, so every duck stays in stock to be counted. */
function workshop() {
  const state = createState();
  state.pricePercent = 1e9;
  state.requisitions.push('workshop');
  return state;
}

/** The options of a kind a duck takes something to wear, catalog order. */
const wornOf = kindId => styleKinds.find(k => k.id === kindId).options.filter(option => optionNeeds(option).length > 0);

/** Puts on hand what the given number of ducks wearing an option take. */
function putOnHand(state, option, count) {
  for (const need of optionNeeds(option)) (need.supply ? state.supplies : state.materials)[needed(need).id] = count * need.n;
}

/** How many ducks what is on hand would dress in an option. */
const wearable = (state, option) => Math.min(...optionNeeds(option).map(need => needOnHand(state, need) / need.n));

/** The first option of a kind a duck takes something to wear, found and with enough on hand for the given number of ducks. */
function stock(state, kindId, count) {
  const option = wornOf(kindId)[0];
  state.patterns.push(option.id);
  putOnHand(state, option, count);
  return option;
}

test('a crafting robot paints plain ducks from the shop and crafts what they wear, and uses the raw supplies and materials', () => {
  const state = workshop();
  for (let i = 0; i < 4; i++) buyMachine(state, styler.id, true);
  const hat = stock(state, 'hat', 30);
  const colour = stock(state, 'colour', 30);
  state.stockPlain = 100;
  const vinyl = state.supplies[VINYL];
  advance(state, 60);

  const dressed = shelvedDucks(state).length;
  assert.equal(dressed, 30, 'each duck dressed wears a hat and a colour, and all there was for them was used');
  assert.equal(state.stockPlain, 100 - dressed, 'every duck dressed came from the shop');
  assert.equal(state.ducksMade, 0, 'dressing a duck made a new one');
  assert.equal(state.supplies[VINYL], vinyl, 'dressing used vinyl');
  const wearing = id => shelvedDucks(state).filter(duck => Object.values(duck.style).includes(id)).length;
  assert.equal(wearing(hat.id), 30, 'every hat went on a duck');
  assert.equal(wearing(colour.id), 30, 'the paint for every duck went on one');
  assert.equal(wearable(state, hat), 0);
  assert.equal(wearable(state, colour), 0);
  assert.equal(state.styledMade, 0, 'a machine does not style by hand');
});

test('with materials for nothing found a crafting robot leaves the plain ducks as they are, uses nothing, and says why', () => {
  const state = workshop();
  buyMachine(state, styler.id, true);
  const hat = wornOf('hat').find(option => Object.values(option.uses).some(n => n > 1));
  assert.ok(hat, 'no hat takes more than one of a material');
  state.patterns.push(hat.id);
  // One short of the hat, and plenty for a pattern nobody has found.
  for (const [id, n] of Object.entries(hat.uses)) state.materials[id] = n - 1;
  const unfound = wornOf('colour')[0];
  putOnHand(state, unfound, 100);
  const had = { ...state.supplies, ...state.materials };
  state.stockPlain = 10;
  const report = advance(state, 60);
  assert.equal(state.stockPlain, 10);
  assert.equal(shelvedDucks(state).length, 0);
  assert.deepEqual({ ...state.supplies, ...state.materials }, had, 'a crafting robot used something up');
  assert.equal(report.runs[styler.id].done, 0);
  assert.equal(report.runs[styler.id].short, 'materials');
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
  dressing.pricePercent = 1e9; // nothing sells, so the shop keeps its ducks for the crafting robot
  const dressed = advance(dressing, 60).runs[styler.id];
  assert.ok(dressed.due > 3, 'the fixture gives the crafting robot as many ducks as it has time for');
  assert.equal(dressed.done, 3, 'a crafting robot did not dress every duck it had');
  assert.equal(dressed.short, 'ducks');
});

test('with no plain duck in the shop a crafting robot waits for the presses, and dresses what they mould', () => {
  const state = workshop();
  buyMachine(state, styler.id, true);
  stock(state, 'colour', 1000);
  state.supplies[VINYL] = 1000;
  const report = advance(state, 60);
  assert.equal(shelvedDucks(state).length, 0, 'dressed a duck the shop did not have');
  assert.equal(state.ducksMade, 0, 'a crafting robot moulded a duck');
  assert.equal(report.runs[styler.id].done, 0);
  assert.equal(report.runs[styler.id].short, 'ducks');

  state.owned.press = 4;
  advance(state, 60);
  assert.ok(shelvedDucks(state).length > 0, 'nothing the presses moulded was dressed');
  assert.equal(state.stockPlain + shelvedDucks(state).length, state.ducksMade, 'a duck was lost or made twice');
});

test('a duck dressed in a step is still on the shelf when the step ends, however many buyers come', () => {
  const state = workshop();
  state.ducksMade = tuning.shopOpensAfter;
  state.pricePercent = 25;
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
    assert.ok(shelvedDucks(state).length >= done, `a duck dressed in step ${step + 1} was sold before the shelf could show it`);
  }
  assert.ok(dressed > 0 && sold > dressed, 'the fixture has buyers enough to take every duck as soon as it may');
});

test('a crafting robot set to take turns gives every choice a like share, however much there is of it, and pairs them every way', () => {
  const state = workshop();
  for (let i = 0; i < 40; i++) buyMachine(state, styler.id, true); // several ducks a step, so turns within one count too
  const found = styleKinds.map(kind => wornOf(kind.id).slice(0, 3));
  found.forEach(options => options.forEach((option, i) => {
    state.patterns.push(option.id);
    putOnHand(state, option, 1000 * (i + 1));
  }));
  state.stockPlain = 900;
  assert.ok(machineRate(state, styler) * tuning.tickSeconds > 1 / 2, 'the fixture dresses too few ducks a step');
  advance(state, 900);
  const worn = shelvedDucks(state).map(duck => duck.style);
  assert.equal(worn.length, 900);
  for (const option of found.flat()) {
    const share = worn.filter(style => Object.values(style).includes(option.id)).length / worn.length;
    assert.ok(share > 0.25 && share < 0.42, `${option.id} was put on ${Math.round(share * 100)} % of the ducks`);
  }
  const looks = new Set(worn.map(style => JSON.stringify(style)));
  assert.equal(looks.size, found.reduce((ways, options) => ways * options.length, 1), 'some choices never met on a duck');
});

test('a pattern out of materials loses its turn, and gets one again once there are some', () => {
  const state = createState();
  const [first, second] = wornOf('colour');
  state.patterns.push(first.id, second.id);
  state.stockPlain = 50;
  const dress = (/** @type {number} */ times) => Array.from({ length: times }, () => {
    const { style, packedIn } = dressByMachine(state, 'turns');
    dressDuck(state, style, packedIn);
    return style.colour;
  });
  putOnHand(state, second, 50);
  assert.deepEqual(new Set(dress(10)), new Set([second.id]), 'waited for a colour there was nothing to mix from');
  putOnHand(state, first, 40);
  assert.deepEqual(new Set(dress(40)), new Set([first.id, second.id]));
});

test('a crafting robot set to the most lucrative puts on of each kind what adds most of what it has materials for; never plain while there is any', () => {
  for (const kind of styleKinds) {
    const worn = wornOf(kind.id);
    const [cheap, dear] = [worn[0], worn.find(o => o.premium > worn[0].premium
      && !optionNeeds(o).some(need => optionNeeds(worn[0]).some(other => needed(other) === needed(need))))];
    const state = createState();
    for (const option of [cheap, dear]) state.patterns.push(option.id);
    const picked = (/** @type {number} */ cheapCount, /** @type {number} */ dearCount, /** @type {string} */ mode) => {
      putOnHand(state, cheap, cheapCount);
      putOnHand(state, dear, dearCount);
      return dressByMachine(state, mode).style[kind.id];
    };
    assert.equal(picked(5, 5, 'best'), dear.id, kind.id);
    assert.equal(picked(5, 0, 'best'), cheap.id, `${kind.id}: not the best of what there are materials for`);
    for (const mode of ['best', 'turns']) assert.equal(picked(0, 0, mode), plainStyle()[kind.id], `${kind.id}, ${mode}`);
  }
  assert.throws(() => dressByMachine(createState(), 'scarcest'), 'a mode no crafting robot has went unnoticed');
});

test('where two things a duck would wear take the same material and there is enough for one, the duck goes without the other', () => {
  const state = createState();
  const pair = wornOf('hat').flatMap(hat => wornOf('accessory').map(accessory => ({
    hat, accessory, shared: Object.keys(hat.uses).find(id => Object.hasOwn(accessory.uses, id)),
  }))).find(({ shared }) => shared);
  assert.ok(pair, 'no hat and accessory take the same material');
  const { hat, accessory, shared } = pair;
  state.patterns.push(hat.id, accessory.id);
  for (const option of [accessory, hat]) putOnHand(state, option, 1);
  state.materials[shared] = hat.uses[shared] + accessory.uses[shared] - 1;
  state.stockPlain = 2;
  const { style, packedIn } = dressByMachine(state, 'best');
  assert.equal(style.hat, hat.id);
  assert.equal(style.accessory, null, `${shared} was promised twice`);
  dressDuck(state, style, packedIn);

  state.materials[shared] = hat.uses[shared] + accessory.uses[shared];
  for (const option of [accessory, hat]) for (const [id, n] of Object.entries(option.uses)) if (id !== shared) state.materials[id] = n;
  const { style: both } = dressByMachine(state, 'best');
  assert.deepEqual([both.hat, both.accessory], [hat.id, accessory.id]);
});

test('a crafting robot set to go by the workbench makes ducks as chosen there, leaves off only what it has nothing for, and waits where nothing is chosen', () => {
  const state = workshop();
  buyMachine(state, styler.id, true);
  chooseMachineMode(state, styler.id, 'bench');
  const [hat, otherHat] = wornOf('hat');
  const [colour, otherColour] = wornOf('colour');
  for (const option of [hat, otherHat, colour, otherColour]) {
    state.patterns.push(option.id);
    putOnHand(state, option, 50);
  }
  state.stockPlain = 100;
  assert.equal(advance(state, 30).runs[styler.id].short, 'choice');
  assert.equal(shelvedDucks(state).length, 0, 'a duck was dressed though nothing was chosen');

  state.bench = { ...plainStyle(), hat: hat.id, colour: colour.id };
  advance(state, 30);
  assert.ok(shelvedDucks(state).length > 0);
  assert.ok(shelvedDucks(state).every(duck => duck.style.hat === hat.id && duck.style.colour === colour.id));

  putOnHand(state, hat, 0);
  state.stockStyled = [];
  advance(state, 30);
  const after = shelvedDucks(state);
  assert.ok(after.length > 0, 'it waited for a hat it could not craft');
  assert.ok(after.every(duck => duck.style.hat === null && duck.style.colour === colour.id));

  state.bench = { ...plainStyle(), hat: hat.id };
  assert.equal(advance(state, 30).runs[styler.id].short, 'materials');
});

test('market research opens a crafting robot\'s most lucrative mode, which then dresses every duck in the best on hand', () => {
  const state = workshop();
  buyMachine(state, styler.id, true);
  const colours = wornOf('colour');
  const [cheap, dear] = [colours[0], colours.find(o => o.premium > colours[0].premium)];
  for (const option of [cheap, dear]) {
    state.patterns.push(option.id);
    putOnHand(state, option, 50);
  }
  assert.ok(openModes(state, styler).every(mode => mode.id !== 'best'), 'the most lucrative is on offer before research');
  assert.throws(() => chooseMachineMode(state, styler.id, 'best'));

  const before = machineMode(state, styler);
  state.funds = 1e6;
  const research = openRequisitions(state).find(r => r.flag === 'bestStyle');
  assert.ok(research, 'market research is not on offer once a crafting robot is owned');
  assert.equal(research.card, 'research');
  assert.ok(buyRequisition(state, research.id));
  assert.equal(machineMode(state, styler), before, 'research changed the mode by itself');
  chooseMachineMode(state, styler.id, 'best');
  state.stockPlain = 20;
  advance(state, 30);
  assert.ok(shelvedDucks(state).length > 0);
  assert.ok(shelvedDucks(state).every(duck => duck.style.colour === dear.id), 'a duck got less than the best on hand');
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
    state.pricePercent = 1e9;
    state.owned[machine.id] = 3;
    state.requisitions.push('workshop');
    if (!machine.cost) {
      // One only the AI builds, on land of its own, and some only once it has had others.
      state.requisitions.push(LAND);
      for (const { id, cost, output } of machines) if (output && !cost) state.owned[id] ??= 0;
    }
    state.patterns.push(...styleKinds.flatMap(kind => kind.options.map(option => option.id)));
    for (const id of Object.keys(state.supplies)) state.supplies[id] = 1000;
    for (const material of materials) state.materials[material.id] = 1000;
    state.stockPlain = 100;
    stock(state, 'colour', 1000);
    // What the machine's work shows in: ducks moulded, materials or vinyl made, or ducks dressed.
    const made = materials.filter(({ family }) => family === machine.output.family);
    const measure = {
      mould: () => state.ducksMade,
      make: () => made.reduce((sum, { id }) => sum + state.materials[id], 0),
      refine: () => state.supplies[VINYL],
      dress: () => shelvedDucks(state).length,
      compute: () => circuit(state).computing,
    }[machine.output.job];
    assert.ok(chooseMachineMode(state, machine.id, OFF.id));
    const before = measure();
    const worked = () => measure() - before;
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
  const press = machines.find(m => m.output && m.cost && 'money' in m.cost);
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
