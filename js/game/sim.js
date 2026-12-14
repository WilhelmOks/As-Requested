// Time passing: machines make ducks, buyers buy, the log notices milestones.

import { tuning } from '../data/tuning.js';
import { machines } from '../data/machines.js';
import { messages } from '../data/messages.js';
import { styleKinds } from '../data/styles.js';
import { VINYL } from '../data/supplies.js';
import { buySupply, craftItem, makeMaterial } from './actions.js';
import {
  demand, duckPrice, hasFlag, inStoreroom, isStuck, machineRate, nextMaterial, onHandForDressing, reorders, supplyById,
} from './derived.js';
import { isPlain, plainStyle } from './style.js';
import { dressDuck, produceDuck } from './produce.js';
import { addLog } from './log.js';

/** @typedef {import('./state.js').GameState} GameState */

/**
 * What one step did, for the page to react to.
 * @typedef {object} TickReport
 * @property {number} seconds   how much play it covers
 * @property {number} made      ducks the machines made
 * @property {number} sold      ducks bought
 * @property {number} revenue   money those sales brought in
 * @property {string[]} logged  ids of the lines written to the log
 */

/**
 * Runs any span of time as steps of the normal length, so a long gap — a background tab the
 * browser wakes rarely — plays out exactly as if it had been watched: money earned early in
 * the gap pays for vinyl later in it.
 * @param {GameState} state
 * @param {number} seconds
 * @returns {TickReport}
 */
export function advance(state, seconds) {
  /** @type {TickReport} */
  const total = { seconds, made: 0, sold: 0, revenue: 0, logged: [] };
  let remaining = seconds;
  while (remaining > 0) {
    const step = Math.min(remaining, tuning.tickSeconds);
    const report = tick(state, step);
    total.made += report.made;
    total.sold += report.sold;
    total.revenue += report.revenue;
    total.logged.push(...report.logged);
    remaining -= step;
  }
  return total;
}

/**
 * One step. Callers with a span of unknown length use `advance`.
 * @param {GameState} state
 * @param {number} dt  seconds
 * @returns {TickReport}
 */
export function tick(state, dt) {
  state.time += dt;
  const made = runMachines(state, dt);
  const { sold, revenue } = serveBuyers(state, dt);
  // The team answers what the log has just noticed, so its line comes after.
  const logged = [...checkMessages(state), ...helpWhenStuck(state)];
  return { seconds: dt, made, sold, revenue, logged };
}

/**
 * The evaluation team does not let the test stall: when it is stuck, the team hands over one batch
 * of vinyl. Vinyl rather than money, which could be spent on anything else.
 * @param {GameState} state
 * @returns {string[]} the line it logs, if it helped
 */
function helpWhenStuck(state) {
  if (!isStuck(state)) return [];
  const amount = supplyById(VINYL).batchSize;
  state.supplies[VINYL] += amount;
  addLog(state, 'vinyl-gift', { amount });
  return ['vinyl-gift'];
}

/**
 * What each job does with the runs due, in the order the jobs run each step, so that what one
 * puts in a stock the next can use in the same step. A run with nothing to work on is simply
 * lost. Each returns the ducks it moulded; only moulding makes a new duck.
 * @type {Record<import('../data/machines.js').MachineOutput['job'],
 *   (state: GameState, machine: import('../data/machines.js').Machine, runs: number) => number>}
 */
const jobs = {
  mould(state, machine, runs) {
    if (reorders(state, supplyById(VINYL))) {
      const vinylNeeded = runs * tuning.vinylPerDuck;
      while (state.supplies[VINYL] < vinylNeeded && buySupply(state, VINYL)) { /* reorder until covered or broke */ }
    }
    let made = 0;
    for (; made < runs && state.supplies[VINYL] >= tuning.vinylPerDuck; made++) produceDuck(state, plainStyle());
    return made;
  },
  make(state, machine, runs) {
    for (let i = 0; i < runs; i++) {
      const material = nextMaterial(state, machine);
      if (!material) break;
      reorderFor(state, material);
      if (!makeMaterial(state, material.id)) throw new Error(`Machine "${machine.id}" chose "${material.id}" but could not make it.`);
    }
    return 0;
  },
  dress(state, machine, runs) {
    for (let i = 0; i < runs && state.stockPlain > 0; i++) {
      const style = dressByMachine(state);
      if (isPlain(style)) break;
      dressDuck(state, style);
    }
    return 0;
  },
};

/** @param {GameState} state @param {number} dt @returns {number} ducks moulded */
function runMachines(state, dt) {
  let made = 0;
  for (const [job, work] of Object.entries(jobs)) {
    for (const machine of machines) {
      if (machine.output?.job !== job) continue;
      const runs = runsDue(state, machine, dt);
      if (runs > 0) made += work(state, machine, runs);
    }
  }
  return made;
}

/**
 * Adds a step's worth of a machine's work to its progress and takes out the whole runs it completes.
 * @param {GameState} state @param {import('../data/machines.js').Machine} machine @param {number} dt
 */
function runsDue(state, machine, dt) {
  const progress = (state.progress[machine.id] ?? 0) + machineRate(state, machine) * dt;
  const due = Math.floor(progress);
  state.progress[machine.id] = progress - due;
  return due;
}

/**
 * Buys the batches a run of a material is missing from its supplies; whoever asks has checked the
 * money is there, and nothing is bought when they are all on hand.
 * @param {GameState} state @param {import('../data/materials.js').Material} material
 */
function reorderFor(state, material) {
  for (const [id, amount] of Object.entries(material.made.uses)) {
    while (state.supplies[id] < amount) {
      if (!buySupply(state, id)) throw new Error(`Reordering ${id} for "${material.id}" ran out of money; its caller must check first.`);
    }
  }
}

/**
 * Picks the style a styling machine gives its next duck, and crafts what it picked if the
 * storeroom has none. For each kind it takes something crafted whenever it can: a found option on
 * hand in the storeroom or in the materials to craft it. Among those it picks at random, or once
 * market research has taught it, the one that adds the most; a kind with none of them stays
 * plain. Kind by kind, so that what one kind crafts from is no longer counted for the next.
 * @param {GameState} state
 * @param {() => number} [random]  a number from zero up to but not including one
 * @returns {import('./style.js').DuckStyle}
 */
export function dressByMachine(state, random = Math.random) {
  const best = hasFlag(state, 'bestStyle');
  /** @type {import('./style.js').DuckStyle} */
  const style = plainStyle();
  for (const kind of styleKinds) {
    const choices = kind.options.filter(option => onHandForDressing(state, option));
    if (choices.length === 0) continue;
    const pick = best
      ? choices.reduce((most, choice) => (choice.premium > most.premium ? choice : most))
      : choices[Math.floor(random() * choices.length)];
    if (inStoreroom(state, pick) === 0 && !craftItem(state, kind.id, pick.id)) {
      throw new Error(`A machine picked ${kind.id} "${pick.id}" for its materials, but could not craft it.`);
    }
    style[kind.id] = pick.id;
  }
  return style;
}

/** @param {GameState} state @param {number} dt */
function serveBuyers(state, dt) {
  state.buyerProgress += demand(state) * dt;
  const buyers = Math.floor(state.buyerProgress);
  state.buyerProgress -= buyers;
  if (buyers === 0) return { sold: 0, revenue: 0 };

  // Styled ducks sit at the front of the shelf and go first; buyers who find nothing leave.
  let revenue = 0;
  const styled = state.stockStyled.splice(0, buyers);
  for (const duck of styled) revenue += duckPrice(state, duck.style);
  const plain = Math.min(buyers - styled.length, state.stockPlain);
  state.stockPlain -= plain;
  revenue += plain * duckPrice(state, plainStyle());

  const sold = styled.length + plain;
  state.ducksSold += sold;
  state.funds += revenue;
  state.totalEarned += revenue;
  return { sold, revenue };
}

/** @param {GameState} state */
function checkMessages(state) {
  const logged = [];
  for (const message of messages) {
    if (!message.when || state.firedMessages.includes(message.id) || !message.when(state)) continue;
    state.firedMessages.push(message.id);
    addLog(state, message.id);
    logged.push(message.id);
  }
  return logged;
}
