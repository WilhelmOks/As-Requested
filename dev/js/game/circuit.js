// The cycle on the AI's own land: mines dig, plants and the generator make power, the factory turns what
// is mined into what is built with, and all of it goes only as fast as the power gets there and what it
// takes is there. Everything flows evenly rather than in whole pieces, so that what is short somewhere
// slows down what hangs on it instead of switching it on and off.

import { HOME, lineEnds } from '../data/fields.js';
import { machines } from '../data/machines.js';
import { materials } from '../data/materials.js';
import { COAL, VINYL } from '../data/supplies.js';
import { tuning } from '../data/tuning.js';
import { cable, generator, heat, workById } from '../data/works.js';
import { isRunning, leftToBurn, level, materialById, onHand, rateOfOne, runYield, supplyById } from './derived.js';
import { balance } from './grid.js';
import { isIndependent } from './land.js';
import { produceDuck } from './produce.js';
import { steady } from './steady.js';
import { plainStyle } from './style.js';

/** @typedef {import('./state.js').GameState} GameState */
/** @typedef {Record<string, number>} Amounts  by the id of a supply or material */

/**
 * The machines of one kind at work in the factory.
 * @typedef {object} Shift
 * @property {import('../data/machines.js').Machine} machine
 * @property {number} takes  the power they need at full speed
 * @property {number} runs  how many they do per second at full speed
 * @property {Amounts} uses  raw supplies per run
 * @property {{ stock: 'supplies' | 'materials', id: string } | null} fills  what they make; null for ducks
 * @property {number} makes  how much of it per run
 */

/**
 * What stands on the land, which only the player changes.
 * @typedef {object} Layout
 * @property {{ field: string, place: number, raw: string, rate: number, takes: number }[]} mines  `place` is which of the works on its field it is
 * @property {{ field: string, place: number, gives: number }[]} plants
 * @property {Shift[]} shifts
 * @property {{ id: string, a: string, b: string, cables: number, carries: number }[]} lines
 * @property {string} key  the same for two that are alike
 */

/**
 * How a field stands with power: how much it needs right now, how much of that it gets, why not more,
 * and how much is made there of the most there could be.
 * @typedef {{ needs: number, gets: number, lack: import('./grid.js').Lack | null, made: number, gives: number }} FieldPower
 */

/**
 * What a kind of machine does at the moment: the runs it does per second, those it could, and what holds it back.
 * @typedef {{ runs: number, most: number, short: import('./sim.js').Shortage | null }} Doing
 */

/**
 * What happens on the land at the moment.
 * @typedef {object} Circuit
 * @property {Map<string, FieldPower>} fields  every field that needs or makes any power, by its id
 * @property {Map<string, number[]>} works  what each of the works on a field brings, by the field's id: what a
 *   mine digs up per second, or the power a plant makes
 * @property {{ id: string, a: string, b: string, cables: number, load: number, isTight: boolean }[]} lines
 *   `load` is the power in it, below zero where it runs from b to a; a tight one is full and holds somebody up
 * @property {Amounts} supplies  how much of each there is more of every second, or less
 * @property {Amounts} materials  likewise
 * @property {Record<string, Doing>} machines  by id, those switched on
 * @property {number} burnt  how many pieces of what is left over are burnt per second
 * @property {number} dug  how many pieces all mines together bring up per second
 * @property {number} refined  how much vinyl is made per second
 * @property {number} ducks  how many ducks are pressed per second
 * @property {number} fromPlants  the power all plants together make
 * @property {number} fromGenerator  the power the generator makes
 * @property {boolean} lacksFuel  whether less power can be made than otherwise for want of anything to burn
 */

/** What the AI makes its vinyl from. */
function vinylRecipe() {
  const { made } = supplyById(VINYL);
  if (!made) throw new Error('Nothing says what vinyl is made from.');
  return made;
}

/** The one material of a family the AI builds with. @param {string} family */
function builtIn(family) {
  const [material, ...others] = materials.filter(m => m.builds && m.family === family);
  if (!material || others.length) throw new Error(`Machines at work on the AI's land make one material each, but there are ${material ? 1 + others.length : 0} of "${family}".`);
  return material;
}

const layoutOf = steady((/** @type {GameState} */ state) => {
  /** @type {Layout} */
  const layout = { mines: [], plants: [], shifts: [], lines: [], key: '' };
  for (const [field, ids] of Object.entries(state.works)) {
    ids.map(workById).forEach(({ digs, rate = 0, takes = 0, gives }, place) => {
      if (digs) layout.mines.push({ field, place, raw: digs, rate, takes });
      if (gives) layout.plants.push({ field, place, gives });
    });
  }
  for (const machine of machines) {
    const n = level(state, machine.id);
    if (!machine.takes || n === 0 || !isRunning(state, machine)) continue;
    const at = { machine, takes: n * machine.takes, runs: n * rateOfOne(state, machine) };
    if (machine.output?.job === 'make') {
      const { id, made: { uses, makes } } = builtIn(machine.output.family);
      layout.shifts.push({ ...at, uses, fills: { stock: 'materials', id }, makes: makes * runYield(state, machine) });
    } else if (machine.output?.job === 'refine') {
      const { uses, makes } = vinylRecipe();
      layout.shifts.push({ ...at, uses, fills: { stock: 'supplies', id: VINYL }, makes: makes * runYield(state, machine) });
    } else {
      layout.shifts.push({ ...at, uses: { [VINYL]: tuning.vinylPerDuck / runYield(state, machine) }, fills: null, makes: 1 });
    }
  }
  for (const [id, cables] of Object.entries(state.cables)) {
    if (cables === 0) continue;
    const [a, b] = lineEnds(id);
    layout.lines.push({ id, a, b, cables, carries: cables * cable.carries });
  }
  layout.key = JSON.stringify(layout, (name, value) => (name === 'machine' ? value.id : value));
  return layout;
});

/**
 * How fast something can go on what there is: at full speed with enough for a while of it, and slower as
 * far as that is short. In steps, so that the same comes up again and again and need not be worked out anew.
 * @param {number} have @param {number} perSecond  what it takes at full speed
 */
const pace = (have, perSecond) => Math.round(Math.min(1, Math.max(0, have / (perSecond * tuning.steadySeconds))) * 100) / 100;

/**
 * How fast whatever burns and each kind of machine could go on what there is, power aside. What burns
 * goes on at full speed to the last of what is left over, so that none of that lies about for good.
 * On coal it comes first: machines leave it what it needs.
 * @param {GameState} state @param {Layout} layout
 */
function pacesOf(state, layout) {
  const onLeftovers = leftToBurn(state).length > 0;
  const coal = layout.plants.reduce((sum, { gives }) => sum + gives, generator.gives) / heat[COAL];
  const left = (/** @type {string} */ id) => state.supplies[id] - (id === COAL && !onLeftovers ? coal * tuning.steadySeconds : 0);
  // What has gone into the ducks begun is taken from the stock only with whole ducks, and would have
  // their presses speed up and slow down with every one.
  const begun = (/** @type {Shift} */ { machine, fills }) => (fills ? 0 : state.progress[machine.id] ?? 0);
  return {
    onLeftovers,
    fires: onLeftovers ? 1 : pace(state.supplies[COAL], coal),
    shifts: layout.shifts.map(shift => Math.min(...Object.entries(shift.uses).map(([id, n]) => pace(left(id) - begun(shift) * n, shift.runs * n)))),
  };
}

/** What was worked out lately for the same layout, by the paces it was for. @type {Map<string, Circuit>} */
const known = new Map();
let knownFor = '';
/** How many of those are kept. The paces swing between a few steps each, and rarely come to more. */
const MOST_KNOWN = 500;

/** What happens on the land at the moment, which its asker must leave as it is. @param {GameState} state */
export function circuit(state) {
  const layout = layoutOf(state);
  const paces = pacesOf(state, layout);
  if (knownFor !== layout.key || known.size > MOST_KNOWN) known.clear();
  knownFor = layout.key;
  const key = JSON.stringify(paces);
  let found = known.get(key);
  if (!found) {
    found = workOut(layout, paces);
    known.set(key, found);
  }
  return found;
}

/** @param {Layout} layout @param {ReturnType<typeof pacesOf>} paces @returns {Circuit} */
function workOut({ mines, plants, shifts, lines }, paces) {
  /** @type {Map<string, number>} */
  const needs = new Map();
  const need = (/** @type {string} */ field, /** @type {number} */ power) => needs.set(field, (needs.get(field) ?? 0) + power);
  for (const { field, takes } of mines) need(field, takes);
  shifts.forEach(({ takes }, i) => need(HOME, takes * paces.shifts[i]));

  const users = [...needs].filter(([, power]) => power > 0).map(([field, power]) => ({ field, needs: power }));
  const sources = [{ field: HOME, gives: generator.gives }, ...plants].map(({ field, gives }) => ({ field, gives: gives * paces.fires, most: gives }));
  const { served, made, loads, tight, short } = balance({ lines, sources, users });
  const [fromGenerator, ...fromPlants] = made;
  const power = made.reduce((sum, one) => sum + one, 0);

  /** @type {Circuit} */
  const now = {
    fields: new Map(), works: new Map(), lines: [], supplies: {}, materials: {}, machines: {},
    burnt: paces.onLeftovers ? power / heat.leftover : 0, dug: 0, refined: 0, ducks: 0,
    fromPlants: power - fromGenerator, fromGenerator, lacksFuel: paces.fires < 1,
  };
  const at = (/** @type {string} */ field) => {
    const known = now.fields.get(field) ?? { needs: 0, gets: 0, lack: null, made: 0, gives: 0 };
    now.fields.set(field, known);
    return known;
  };
  users.forEach((user, i) => Object.assign(at(user.field), { needs: user.needs, gets: user.needs * served[i], lack: short[i] }));
  sources.forEach(({ field, most }, i) => {
    at(field).made += made[i];
    at(field).gives += most;
  });
  now.lines = lines.map(({ id, a, b, cables }, i) => ({ id, a, b, cables, load: loads[i], isTight: tight.has(i) }));

  const share = new Map(users.map((user, i) => [user.field, served[i]]));
  /** @param {Amounts} stock @param {string} id @param {number} n */
  const add = (stock, id, n) => { stock[id] = (stock[id] ?? 0) + n; };
  const brings = (/** @type {string} */ field, /** @type {number} */ place, /** @type {number} */ amount) => {
    const there = now.works.get(field) ?? [];
    there[place] = amount;
    now.works.set(field, there);
  };
  for (const { field, place, raw, rate } of mines) {
    const dug = rate * (share.get(field) ?? 0);
    brings(field, place, dug);
    add(now.supplies, raw, dug);
    now.dug += dug;
  }
  plants.forEach(({ field, place }, i) => brings(field, place, fromPlants[i]));
  if (!paces.onLeftovers) add(now.supplies, COAL, -power / heat[COAL]);
  shifts.forEach(({ machine, runs: most, uses, fills, makes }, i) => {
    const supplied = paces.shifts[i], powered = supplied > 0 ? share.get(HOME) ?? 0 : 1;
    const isFull = supplied * powered > 1 - 1e-6;
    const runs = isFull ? most : most * supplied * powered;
    for (const [id, n] of Object.entries(uses)) add(now.supplies, id, -n * runs);
    if (fills) add(now[fills.stock], fills.id, makes * runs);
    else now.ducks += makes * runs;
    if (fills?.id === VINYL) now.refined += makes * runs;
    const lacks = fills ? 'supplies' : 'vinyl';
    now.machines[machine.id] = { runs, most, short: isFull ? null : supplied < powered ? lacks : 'power' };
  });
  return now;
}

/**
 * Lets time pass on the land.
 * @param {GameState} state @param {number} dt  seconds
 * @returns {Record<string, import('./sim.js').MachineRuns>}  the runs of each machine that is switched on
 */
export function runLand(state, dt) {
  if (!isIndependent(state)) throw new Error('There is no land of its own yet for time to pass on.');
  const now = circuit(state);
  burn(state, now.burnt * dt);
  // What the presses take of the vinyl goes duck by duck, below.
  for (const [id, rate] of Object.entries({ ...now.supplies, [VINYL]: now.refined })) state.supplies[id] = Math.max(0, state.supplies[id] + rate * dt);
  for (const [id, rate] of Object.entries(now.materials)) {
    if (rate === 0) continue;
    state.materials[id] = onHand(state, materialById(id)) + rate * dt;
    state.madeAt[id] = state.time;
  }
  if (now.ducks > 0) pressDucks(state, now, dt);
  return Object.fromEntries(Object.entries(now.machines).map(([id, { runs, most, short }]) => [id, { due: most * dt, done: runs * dt, short }]));
}

/** Presses what the runs since the last duck come to: ducks are whole. @param {GameState} state @param {Circuit} now @param {number} dt */
function pressDucks(state, now, dt) {
  for (const { machine, uses, fills } of layoutOf(state).shifts) {
    if (fills) continue;
    const progress = (state.progress[machine.id] ?? 0) + now.machines[machine.id].runs * dt;
    const ducks = Math.floor(progress);
    state.progress[machine.id] = progress - ducks;
    for (let i = 0; i < ducks && state.supplies[VINYL] >= uses[VINYL]; i++) produceDuck(state, plainStyle(), { vinyl: uses[VINYL] });
  }
}

/** Burns so many pieces of what is left over, one kind after another. @param {GameState} state @param {number} pieces */
function burn(state, pieces) {
  let left = pieces;
  for (const { stock, thing, have } of leftToBurn(state)) {
    const taken = Math.min(left, have);
    state[stock][thing.id] = have - taken;
    left -= taken;
  }
}
