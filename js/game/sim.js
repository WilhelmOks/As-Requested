// Time passing: machines make ducks, buyers buy, the log notices milestones.

import { tuning } from '../data/tuning.js';
import { machines } from '../data/machines.js';
import { messages } from '../data/messages.js';
import { styleKinds } from '../data/styles.js';
import { VINYL } from '../data/supplies.js';
import { buySupply, craftItem, makeMaterial } from './actions.js';
import {
  demand, duckPrice, inStoreroom, isStuck, machineMode, machineRate, nextItem, nextMaterial, reorders, supplyById,
} from './derived.js';
import { isPlain, kindOf, plainStyle } from './style.js';
import { dressDuck, produceDuck } from './produce.js';
import { addLog } from './log.js';

/** @typedef {import('./state.js').GameState} GameState */

/**
 * What one step did, for the page to react to.
 * @typedef {object} TickReport
 * @property {number} seconds   how much play it covers
 * @property {Record<string, MachineRuns>} runs  machine id → its runs, for each machine that had any due
 * @property {number} sold      ducks bought
 * @property {number} revenue   money those sales brought in
 * @property {string[]} logged  ids of the lines written to the log
 */

/**
 * How a machine's runs went: how many its machines had time for, how many of those found
 * something to work on, and what the last one that found nothing was missing.
 * @typedef {object} MachineRuns
 * @property {number} due
 * @property {number} done
 * @property {Shortage | null} short  null when every run due was done
 */

/**
 * What a machine can run short of: vinyl to mould, raw supplies to make materials from, materials
 * to craft from, plain ducks or a storeroom with anything in it to dress them.
 * @typedef {'vinyl' | 'supplies' | 'materials' | 'ducks' | 'items'} Shortage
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
  const total = { seconds, runs: /** @type {Record<string, MachineRuns>} */ ({}), sold: 0, revenue: 0, logged: [] };
  let remaining = seconds;
  while (remaining > 0) {
    const step = Math.min(remaining, tuning.tickSeconds);
    const report = tick(state, step);
    for (const [id, runs] of Object.entries(report.runs)) {
      const sum = (total.runs[id] ??= { due: 0, done: 0, short: null });
      sum.due += runs.due;
      sum.done += runs.done;
      if (runs.short) sum.short = runs.short;
    }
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
  const runs = runMachines(state, dt);
  const { sold, revenue } = serveBuyers(state, dt);
  // The team answers what the log has just noticed, so its line comes after.
  const logged = [...checkMessages(state), ...helpWhenStuck(state)];
  return { seconds: dt, runs, sold, revenue, logged };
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
 * lost. Each says how many of the runs it did, and what it ran short of when it could not do them
 * all.
 * @type {Record<import('../data/machines.js').MachineOutput['job'],
 *   (state: GameState, machine: import('../data/machines.js').Machine, due: number) => { done: number, short: Shortage | null }>}
 */
const jobs = {
  mould(state, machine, due) {
    if (reorders(state, supplyById(VINYL))) {
      const vinylNeeded = due * tuning.vinylPerDuck;
      while (state.supplies[VINYL] < vinylNeeded && buySupply(state, VINYL)) { /* reorder until covered or broke */ }
    }
    for (let done = 0; done < due; done++) {
      if (state.supplies[VINYL] < tuning.vinylPerDuck) return { done, short: 'vinyl' };
      produceDuck(state, plainStyle());
    }
    return { done: due, short: null };
  },
  make(state, machine, due) {
    for (let done = 0; done < due; done++) {
      const material = nextMaterial(state, machine);
      if (!material) return { done, short: 'supplies' };
      reorderFor(state, material);
      if (!makeMaterial(state, material.id)) throw new Error(`Machine "${machine.id}" chose "${material.id}" but could not make it.`);
    }
    return { done: due, short: null };
  },
  craft(state, machine, due) {
    for (let done = 0; done < due; done++) {
      const item = nextItem(state);
      if (!item) return { done, short: 'materials' };
      if (!craftItem(state, kindOf(item).id, item.id)) throw new Error(`Machine "${machine.id}" chose "${item.id}" but could not craft it.`);
    }
    return { done: due, short: null };
  },
  dress(state, machine, due) {
    for (let done = 0; done < due; done++) {
      if (state.stockPlain === 0) return { done, short: 'ducks' };
      const style = dressByMachine(state, machineMode(state, machine).id);
      if (isPlain(style)) return { done, short: 'items' };
      dressDuck(state, style);
    }
    return { done: due, short: null };
  },
};

/** @param {GameState} state @param {number} dt @returns {Record<string, MachineRuns>} the runs of each machine that had any due */
function runMachines(state, dt) {
  /** @type {Record<string, MachineRuns>} */
  const runs = {};
  for (const [job, work] of Object.entries(jobs)) {
    for (const machine of machines) {
      if (machine.output?.job !== job) continue;
      const due = runsDue(state, machine, dt);
      if (due > 0) runs[machine.id] = { due, ...work(state, machine, due) };
    }
  }
  return runs;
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
 * Picks the style a styling machine gives its next duck. For each kind it takes something from the
 * storeroom whenever there is any, in its mode `random` any of them, in its mode `best` the one that
 * adds the most; a kind with nothing in the storeroom stays plain.
 * @param {GameState} state
 * @param {string} mode  the id of the machine's mode
 * @param {() => number} [random]  a number from zero up to but not including one
 * @returns {import('./style.js').DuckStyle}
 */
export function dressByMachine(state, mode, random = Math.random) {
  if (mode !== 'random' && mode !== 'best') throw new Error(`A styling machine has no way to dress in mode "${mode}".`);
  const best = mode === 'best';
  /** @type {import('./style.js').DuckStyle} */
  const style = plainStyle();
  for (const kind of styleKinds) {
    const choices = kind.options.filter(option => inStoreroom(state, option) >= 1);
    if (choices.length === 0) continue;
    const pick = best
      ? choices.reduce((most, choice) => (choice.premium > most.premium ? choice : most))
      : choices[Math.floor(random() * choices.length)];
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
