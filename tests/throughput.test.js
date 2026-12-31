import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALL_MATERIALS, ALL_SUPPLIES, PLAIN_DUCK, STYLED_DUCK } from '../js/data/machine-things.js';
import { machines } from '../js/data/machines.js';
import { materials } from '../js/data/materials.js';
import { supplies, VINYL } from '../js/data/supplies.js';
import { packageSets } from '../js/data/packages.js';
import { styleKinds } from '../js/data/styles.js';
import { level, machineById } from '../js/game/derived.js';
import { advance } from '../js/game/sim.js';
import { createState } from '../js/game/state.js';
import { mixBefore, throughputInFactory } from '../js/game/throughput.js';
import { brief } from '../js/format.js';
import { stretchMeter } from '../js/ui/stretch.js';

/** @typedef {import('../js/game/state.js').GameState} GameState */
/** @typedef {import('../js/game/throughput.js').Flow} Flow */

const SECONDS = 60;
const plenty = (/** @type {Record<string, number>} */ stock) => { for (const id of Object.keys(stock)) stock[id] = 1e7; };
const byId = (/** @type {Flow[]} */ flows) => Object.fromEntries(flows.map(({ id, all }) => [id, all]));

/** A game with everything found and a good many machines. */
const wholeFactory = () => Object.assign(createState(), {
  time: 4000, ducksMade: 9000, requisitions: ['workshop'], owned: { press: 18, stylist: 57, mill: 20, glassworks: 36, metalworks: 12 },
  materials: Object.fromEntries(materials.map(({ id }) => [id, 0])),
  patterns: styleKinds.flatMap(({ options }) => options.map(({ id }) => id)), packagesFound: packageSets.flatMap(({ packages }) => packages.map(({ id }) => id)),
});

/** A game in which nothing works but one kind of machine, on more than enough of everything. @param {GameState} state @param {string} id */
function alone(state, id) {
  state.switchedOff = machines.filter(m => m.output && m.id !== id).map(m => m.id);
  plenty(state.supplies);
  plenty(state.materials);
  state.stockPlain = 1e6;
  return machineById(id);
}

/** Plays on, and says how the stocks changed per second and what the machine's figures are after that. @param {GameState} state @param {import('../js/data/machines.js').Machine} machine */
function playOn(state, machine) {
  const meter = stretchMeter(SECONDS), before = structuredClone(state);
  let short = null;
  for (let i = 0; i < SECONDS * 10; i++) {
    const runs = advance(state, .1).runs[machine.id];
    meter.record(.1, runs?.done ?? 0, runs?.due ?? 0, runs?.came);
    short = runs?.short ?? short;
  }
  const changed = (/** @type {'supplies' | 'materials'} */ stock, /** @type {string} */ id) => ((state[stock][id] ?? 0) - (before[stock][id] ?? 0)) / SECONDS;
  const work = { share: meter.ratio() ?? 0, short, mix: meter.mix() ?? {} };
  return { changed, made: (state.ducksMade - before.ducksMade) / SECONDS, figures: throughputInFactory(state, machine, work) };
}

/** Figures round how its time is shared to the hundredth, and a stretch cuts through a run. @param {number} found @param {number} real @param {string} what */
const isAbout = (found, real, what) => assert.ok(Math.abs(found - real) <= Math.abs(real) * .05 + .3, `${what}: ${found} against ${real}`);

test('in the factory, the figures of a machine that makes materials are what its stocks lose and gain', () => {
  for (const id of ['mill', 'glassworks', 'metalworks']) {
    const state = wholeFactory(), machine = alone(state, id);
    // Not all alike, or the scarcest would be the same one all the time.
    for (const [i, material] of materials.filter(({ family }) => machine.output && 'family' in machine.output && family === machine.output.family).entries()) state.materials[material.id] = i;
    const { changed, figures: { takes, makes } } = playOn(state, machine);
    assert.ok(makes.filter(({ all }) => all > 0).length > 1, `${id} makes more than one thing`);
    for (const flow of takes) isAbout(-flow.all, changed('supplies', flow.id), `${id} takes ${flow.id}`);
    for (const flow of makes) isAbout(flow.all, changed('materials', flow.id), `${id} makes ${flow.id}`);
    for (const flow of [...takes, ...makes]) isAbout(flow.each * level(state, id), flow.all, `all of ${id} at full speed, ${flow.id}`);
  }
});

test('in the factory, presses take vinyl for the ducks they make', () => {
  const state = wholeFactory(), { changed, made, figures: { takes, makes } } = playOn(state, alone(state, 'press'));
  assert.deepEqual([...takes, ...makes].map(({ id }) => id), [VINYL, PLAIN_DUCK]);
  isAbout(-takes[0].all, changed('supplies', VINYL), 'vinyl');
  isAbout(makes[0].all, made, 'ducks');
});

test('crafting robots take plain ducks, and of raw supplies and of materials as many as go from the stocks together', () => {
  const state = wholeFactory(), { changed, figures: { takes, makes } } = playOn(state, alone(state, 'stylist'));
  assert.deepEqual([...takes, ...makes].map(({ id }) => id), [PLAIN_DUCK, ALL_SUPPLIES, ALL_MATERIALS, STYLED_DUCK]);
  const all = byId(takes);
  isAbout(-all[ALL_SUPPLIES], supplies.reduce((sum, { id }) => sum + changed('supplies', id), 0), 'raw supplies');
  isAbout(-all[ALL_MATERIALS], materials.reduce((sum, { id }) => sum + changed('materials', id), 0), 'materials');
  assert.equal(makes[0].all, all[PLAIN_DUCK]);
  assert.ok(makes[0].all > 0 && all[ALL_SUPPLIES] > 0 && all[ALL_MATERIALS] > 0);
});

test('a machine that is switched off does nothing, but still says what one would do', () => {
  const state = wholeFactory(), machine = machineById('mill');
  const { takes, makes } = throughputInFactory(state, machine, { share: 0, short: null, mix: mixBefore(state, machine) });
  for (const { id, each, all } of [...takes, ...makes]) {
    assert.ok(each > 0, id);
    assert.equal(all, 0, id);
  }
});

test('in the factory, what machines wait for is marked, and nothing else', () => {
  const state = wholeFactory(), machine = machineById('metalworks'), work = { share: 0, mix: mixBefore(state, machine) };
  plenty(state.supplies);
  state.supplies.copper = 0;
  const lacking = (/** @type {import('../js/game/sim.js').Shortage | null} */ short) => throughputInFactory(state, machine, { ...work, short }).takes.filter(({ lacks }) => lacks).map(({ id }) => id);
  assert.deepEqual(lacking('supplies'), ['copper']);
  assert.deepEqual(lacking(null), []);
});

test('a figure has fewer places the larger it is', () => {
  assert.deepEqual([0, .234, 9.876, 13.24, 99.96, 615.4].map(brief), ['0', '0.23', '9.88', '13.2', '100', '615']);
});
