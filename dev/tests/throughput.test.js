import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALL_MATERIALS, ALL_SUPPLIES, PLAIN_DUCK, POWER, STYLED_DUCK } from '../js/data/machine-things.js';
import { machines } from '../js/data/machines.js';
import { materials } from '../js/data/materials.js';
import { supplies, VINYL } from '../js/data/supplies.js';
import { tuning } from '../js/data/tuning.js';
import { works } from '../js/data/works.js';
import { circuit } from '../js/game/circuit.js';
import { pressPlain } from '../js/game/produce.js';
import { hasWork, level, machineById } from '../js/game/derived.js';
import { gameNearLand } from '../js/game/near-land.js';
import { gameNearWorld } from '../js/game/near-world.js';
import { advance } from '../js/game/sim.js';
import { mixBefore, throughputInFactory, throughputOnLand } from '../js/game/throughput.js';
import { stretchMeter } from '../js/ui/stretch.js';

/** @typedef {import('../js/game/state.js').GameState} GameState */
/** @typedef {import('../js/game/throughput.js').Flow} Flow */

const SECONDS = 60;
const plenty = (/** @type {Record<string, number>} */ stock) => { for (const id of Object.keys(stock)) stock[id] = 1e7; };
const byId = (/** @type {Flow[]} */ flows) => Object.fromEntries(flows.map(({ id, all }) => [id, all]));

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
    const state = gameNearLand(), machine = alone(state, id);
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
  const state = gameNearLand(), { changed, made, figures: { takes, makes } } = playOn(state, alone(state, 'press'));
  assert.deepEqual([...takes, ...makes].map(({ id }) => id), [VINYL, PLAIN_DUCK]);
  isAbout(-takes[0].all, changed('supplies', VINYL), 'vinyl');
  isAbout(makes[0].all, made, 'ducks');
});

test('pressing millions of ducks in one step holds nothing up, and every one of them is there and has taken its vinyl', () => {
  const state = gameNearWorld(), due = 2e7, vinyl = 1 / 64, { ducksMade, stockPlain } = state;
  state.supplies[VINYL] = due * vinyl + 1;
  const began = performance.now();
  assert.equal(pressPlain(state, due, vinyl), due);
  // One after another they take seconds.
  assert.ok(performance.now() - began < 200, `${performance.now() - began} ms`);
  assert.deepEqual([state.ducksMade - ducksMade, state.stockPlain - stockPlain, state.supplies[VINYL]], [due, due, 1]);
});

test('presses make as many of the ducks due as there is vinyl for, to the last one, and never take more than there is', () => {
  const state = gameNearWorld();
  for (let n = 1; n <= 2000; n++) {
    const vinyl = 1 / (n * 1.1), stock = n % 7 + n / 3;
    state.supplies[VINYL] = stock;
    const made = pressPlain(state, 1e9, vinyl);
    assert.ok(state.supplies[VINYL] >= 0, `${made} ducks of ${vinyl} out of ${stock}`);
    assert.ok(state.supplies[VINYL] < vinyl * (1 + 1e-6), `${state.supplies[VINYL]} left over with ${vinyl} a duck`);
    assert.equal(pressPlain(state, 0, vinyl), 0);
  }
});

test('crafting robots take plain ducks, and of raw supplies and of materials as many as go from the stocks together', () => {
  const state = gameNearLand(), { changed, figures: { takes, makes } } = playOn(state, alone(state, 'stylist'));
  assert.deepEqual([...takes, ...makes].map(({ id }) => id), [PLAIN_DUCK, ALL_SUPPLIES, ALL_MATERIALS, STYLED_DUCK]);
  const all = byId(takes);
  isAbout(-all[ALL_SUPPLIES], supplies.reduce((sum, { id }) => sum + changed('supplies', id), 0), 'raw supplies');
  isAbout(-all[ALL_MATERIALS], materials.reduce((sum, { id }) => sum + changed('materials', id), 0), 'materials');
  assert.equal(makes[0].all, all[PLAIN_DUCK]);
  assert.ok(makes[0].all > 0 && all[ALL_SUPPLIES] > 0 && all[ALL_MATERIALS] > 0);
});

test('a machine that is switched off does nothing, but still says what one would do', () => {
  const state = gameNearLand(), machine = machineById('mill');
  const { takes, makes } = throughputInFactory(state, machine, { share: 0, short: null, mix: mixBefore(state, machine) });
  for (const { id, each, all } of [...takes, ...makes]) {
    assert.ok(each > 0, id);
    assert.equal(all, 0, id);
  }
});

test('in the factory, what machines wait for is marked, and nothing else', () => {
  const state = gameNearLand(), machine = machineById('metalworks'), work = { share: 0, mix: mixBefore(state, machine) };
  plenty(state.supplies);
  state.supplies.copper = 0;
  const lacking = (/** @type {import('../js/game/sim.js').Shortage | null} */ short) => throughputInFactory(state, machine, { ...work, short }).takes.filter(({ lacks }) => lacks).map(({ id }) => id);
  assert.deepEqual(lacking('supplies'), ['copper']);
  assert.deepEqual(lacking(null), []);
});

test('on the land, the figures of all machines are what the land takes and makes', () => {
  const state = gameNearWorld();
  // Without mines, all that comes in or goes is the machines' doing.
  const givesPower = (/** @type {string} */ id) => works.some(work => work.id === id && work.gives);
  for (const [field, there] of Object.entries(state.works)) state.works[field] = Object.fromEntries(Object.entries(there).filter(([id]) => givesPower(id)));
  plenty(state.supplies);
  plenty(state.materials);
  state.materials.glass = 0;
  state.owned.press = 2;
  // Half of the parts there should be of what others take, for its machine to be at both.
  state.materials['gold-leaf'] = -circuit(state).materials['gold-leaf'] * tuning.partsSeconds / 2;
  const now = circuit(state);
  assert.ok(now.ducks > 0);
  /** @type {Record<string, number>} */
  const sums = {};
  for (const machine of machines.filter(m => m.output && hasWork(state, m))) {
    const { takes, makes } = throughputOnLand(state, machine, now);
    for (const { id, all } of takes) sums[id] = (sums[id] ?? 0) - all;
    for (const { id, all } of makes) sums[id] = (sums[id] ?? 0) + all;
  }
  assert.ok(throughputOnLand(state, machineById('metalworks'), now).makes.every(({ all }) => all > 0), 'both things a machine makes are among them');
  for (const { id } of materials) assert.ok(Math.abs((sums[id] ?? 0) - (now.materials[id] ?? 0)) < 1e-6, `${id}: ${sums[id]} against ${now.materials[id]}`);
  // What presses take of the vinyl goes duck by duck, and what burns takes of the fuels as well.
  for (const id of ['sand', 'limestone', 'copper', 'iron']) assert.ok(Math.abs((sums[id] ?? 0) - (now.supplies[id] ?? 0)) < 1e-6, `${id}: ${sums[id]} against ${now.supplies[id]}`);
  assert.ok(Math.abs(sums[PLAIN_DUCK] - now.ducks) < 1e-6);
  assert.ok(Math.abs(sums[POWER] + Object.values(now.power.machines).reduce((sum, n) => sum + n, 0)) < 1e-6);
});

test('on the land, only what a machine is short of is marked, be it something to work on or power', () => {
  const state = gameNearWorld(), lacking = () => throughputOnLand(state, machineById('concrete-works'), circuit(state)).takes.filter(({ lacks }) => lacks).map(({ id }) => id);
  plenty(state.supplies);
  state.materials.glass = 0;
  state.supplies.sand = 1;
  assert.deepEqual(lacking(), ['sand']);
  plenty(state.supplies);
  assert.deepEqual(lacking(), []);
  state.works = {};
  state.supplies.sand = 1e7;
  assert.deepEqual(lacking(), [POWER]);
});

test('what is left over from before stands in the figures while it is taken in place of something else', () => {
  const state = gameNearWorld(), taken = () => throughputOnLand(state, machineById('concrete-works'), circuit(state)).takes.map(({ id }) => id);
  state.materials.glass = 100;
  assert.ok(taken().includes('glass') && !taken().includes('sand'));
  state.materials.glass = 0;
  assert.ok(taken().includes('sand') && !taken().includes('glass'));
});
