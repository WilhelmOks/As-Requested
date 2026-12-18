// Time passing: buyers buy, machines make ducks, the log notices milestones.

import { tuning } from '../data/tuning.js';
import { machines } from '../data/machines.js';
import { messages } from '../data/messages.js';
import { styleKinds } from '../data/styles.js';
import { VINYL } from '../data/supplies.js';
import { buySupply, craftItem, runMaterial } from './actions.js';
import {
  demand, duckPrice, isStuck, machineMode, machineRate, mayMake, nextItem, nextMaterial, nothingLeftToUnlock, reorders, runYield,
  shopOpen, supplyById, toWear,
} from './derived.js';
import { showCards } from './cards.js';
import { isPlain, kindOf, plainStyle } from './style.js';
import { dressDuck, produceDuck } from './produce.js';
import { addLog } from './log.js';
import { book } from './ledger.js';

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
 * What a machine can run short of: vinyl to mould, raw supplies to make materials from or anything
 * switched on to make, materials to craft from, plain ducks or a storeroom with anything in it to
 * dress them.
 * @typedef {'vinyl' | 'supplies' | 'chosen' | 'materials' | 'ducks' | 'items'} Shortage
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
  // Buyers take what stood on the shelf as the step began, so a duck the machines put there
  // stays at least until the shelf has been shown with it.
  const { sold, revenue } = serveBuyers(state, dt);
  const runs = runMachines(state, dt);
  // The team answers what the log has just noticed, so its lines come after.
  const logged = [...checkMessages(state), ...helpWhenStuck(state), ...openShop(state), ...reportEnd(state)];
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
    const vinyl = tuning.vinylPerDuck / runYield(state, machine);
    if (reorders(state, supplyById(VINYL))) {
      const vinylNeeded = due * vinyl;
      while (state.supplies[VINYL] < vinylNeeded && buySupply(state, VINYL)) { /* reorder until covered or broke */ }
    }
    for (let done = 0; done < due; done++) {
      if (state.supplies[VINYL] < vinyl) return { done, short: 'vinyl' };
      produceDuck(state, plainStyle(), false, vinyl);
    }
    return { done: due, short: null };
  },
  make(state, machine, due) {
    for (let done = 0; done < due; done++) {
      const material = nextMaterial(state, machine);
      if (!material) return { done, short: mayMake(state, machine).length > 0 ? 'supplies' : 'chosen' };
      if (!runMaterial(state, machine, material.id)) throw new Error(`Machine "${machine.id}" chose "${material.id}" but could not make it.`);
    }
    return { done: due, short: null };
  },
  craft(state, machine, due) {
    for (let done = 0; done < due; done++) {
      const item = nextItem(state, machineMode(state, machine).id);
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
 * Picks the style a styling machine gives its next duck: of each kind what toWear says, and plain
 * where it says nothing.
 * @param {GameState} state
 * @param {string} mode  the id of the machine's mode
 * @returns {import('./style.js').DuckStyle}
 */
export function dressByMachine(state, mode) {
  /** @type {import('./style.js').DuckStyle} */
  const style = plainStyle();
  for (const kind of styleKinds) {
    const pick = toWear(state, kind, mode);
    if (pick) style[kind.id] = pick.id;
  }
  return style;
}

/**
 * Shows the cards whose time has come; the shop's opening is the team's doing, so the log says so.
 * @param {GameState} state
 * @returns {string[]} the line it logs, if the shop opened
 */
function openShop(state) {
  if (!showCards(state).includes('shop')) return [];
  addLog(state, 'shop-opens');
  return ['shop-opens'];
}

/**
 * The team closes the test phase once nothing is left to unlock, and again at the end of whatever
 * a later version adds.
 * @param {GameState} state
 * @returns {string[]} the line it logs, if it closed the phase just now
 */
function reportEnd(state) {
  if (!nothingLeftToUnlock(state)) {
    state.endReported = false;
    return [];
  }
  if (state.endReported) return [];
  state.endReported = true;
  addLog(state, 'phase-complete');
  return ['phase-complete'];
}

/** @param {GameState} state @param {number} dt */
function serveBuyers(state, dt) {
  if (!shopOpen(state)) return { sold: 0, revenue: 0 };
  state.buyerProgress += demand(state) * dt;
  const buyers = Math.floor(state.buyerProgress);
  state.buyerProgress -= buyers;
  if (buyers === 0) return { sold: 0, revenue: 0 };

  // Styled ducks sit at the front of the shelf and go first; buyers who find nothing leave.
  let styledRevenue = 0;
  const styled = state.stockStyled.splice(0, buyers);
  for (const duck of styled) styledRevenue += duckPrice(state, duck.style);
  const plain = Math.min(buyers - styled.length, state.stockPlain);
  state.stockPlain -= plain;
  const plainRevenue = plain * duckPrice(state, plainStyle());
  if (styled.length) book(state, 'sale', 'styled', styledRevenue);
  if (plain) book(state, 'sale', 'plain', plainRevenue);

  const revenue = styledRevenue + plainRevenue;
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
