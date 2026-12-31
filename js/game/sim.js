// Time passing: buyers buy, machines make ducks, the log notices milestones.

import { tuning } from '../data/tuning.js';
import { machines } from '../data/machines.js';
import { messages } from '../data/messages.js';
import { styleKinds } from '../data/styles.js';
import { VINYL } from '../data/supplies.js';
import { buySupply, reorderNeeds, runMaterial } from './actions.js';
import {
  demand, duckPrice, isStuck, machineMode, machineRate, needed, nextMaterial, nothingLeftToUnlock, reorders, runYield,
  shopOpen, supplyById, toPackIn, toWear, wearNeeds,
} from './derived.js';
import { showCards } from './cards.js';
import { notePlanExplained } from './plan.js';
import { isPlain, plainStyle } from './style.js';
import { steady, whileTimeRuns } from './steady.js';
import { dressDuck, produceDuck } from './produce.js';
import { takeFromShelf } from './shelf.js';
import { addLog, logOnce } from './log.js';
import { addAmounts } from './throughput.js';
import { book } from './ledger.js';
import { fade, paidOnTop } from './waves/surcharge.js';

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
 * @property {Record<string, number>} [came]  what the runs done came to, by id, where the machine alone does not say: of one
 *   that makes materials, the runs that made each, and of one that dresses ducks, what they took besides the ducks
 */

/**
 * What a machine can run short of: vinyl to mould, raw supplies to make materials from, plain ducks
 * to dress, the raw supplies and materials to dress them in, or anything chosen at the workbench
 * where it goes by that.
 * @typedef {'vinyl' | 'supplies' | 'ducks' | 'materials' | 'choice'} Shortage
 */

/**
 * Runs any span of time as steps of the normal length, so a long gap — a background tab the
 * browser wakes rarely — plays out exactly as if it had been watched: money earned early in
 * the gap pays for vinyl later in it.
 * @param {GameState} state
 * @param {number} seconds
 * @param {() => boolean} [goOn]  asked after every step whether to run another; once it says no, the
 *   rest is left unrun, and the report covers only what was run
 * @returns {TickReport}
 */
export function advance(state, seconds, goOn = () => true) {
  return whileTimeRuns(state, () => runSteps(state, seconds, goOn));
}

/** @param {GameState} state @param {number} seconds @param {() => boolean} goOn @returns {TickReport} */
function runSteps(state, seconds, goOn) {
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
      if (runs.came) addAmounts(sum.came ??= {}, runs.came);
    }
    total.sold += report.sold;
    total.revenue += report.revenue;
    total.logged.push(...report.logged);
    remaining -= step;
    if (!goOn()) break;
  }
  total.seconds = seconds - remaining;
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
  fade(state, dt);
  const runs = runMachines(state, dt);
  // The team answers what the log has just noticed, so its lines come after.
  const logged = [...checkMessages(state), ...helpWhenStuck(state), ...openShop(state), ...reportEnd(state)];
  notePlanExplained(state);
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
 * lost. Each says how many of the runs it did, what it ran short of when it could not do them
 * all, and what they came to where that is not always the same.
 * @type {Record<import('../data/machines.js').MachineOutput['job'],
 *   (state: GameState, machine: import('../data/machines.js').Machine, due: number) => Omit<MachineRuns, 'due'>>}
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
      produceDuck(state, plainStyle(), { vinyl });
    }
    return { done: due, short: null };
  },
  make(state, machine, due) {
    const came = {};
    for (let done = 0; done < due; done++) {
      const material = nextMaterial(state, machine);
      if (!material) return { done, short: 'supplies', came };
      if (!runMaterial(state, machine, material.id)) throw new Error(`Machine "${machine.id}" chose "${material.id}" but could not make it.`);
      addAmounts(came, { [material.id]: 1 });
    }
    return { done: due, short: null, came };
  },
  dress(state, machine, due) {
    const came = {};
    for (let done = 0; done < due; done++) {
      if (state.stockPlain === 0) return { done, short: 'ducks', came };
      const { id: mode } = machineMode(state, machine);
      const { style, packedIn } = dressByMachine(state, mode);
      if (isPlain(style) && !packedIn) {
        return { done, short: mode === 'bench' && isPlain(state.bench) && state.benchPackage === null ? 'choice' : 'materials', came };
      }
      reorderNeeds(state, wearNeeds(style), 'a duck being dressed');
      dressDuck(state, style, packedIn);
      for (const need of wearNeeds(style, packedIn)) addAmounts(came, { [needed(need).id]: need.n });
    }
    return { done: due, short: null, came };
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
 * Picks what a crafting robot makes of its next duck: of each kind in the catalog's order what
 * toWear says, from the materials the kinds before it leave, and plain where it says nothing; and
 * what toPackIn says, from the materials all that leaves.
 * @param {GameState} state
 * @param {string} mode  the id of the machine's mode
 * @returns {{ style: import('./style.js').DuckStyle, packedIn: import('../data/packages.js').Package | null }}
 */
export function dressByMachine(state, mode) {
  /** @type {import('./style.js').DuckStyle} */
  const style = plainStyle();
  const left = { ...state.materials };
  for (const kind of styleKinds) {
    const pick = toWear(state, kind, mode, left);
    if (!pick) continue;
    style[kind.id] = pick.id;
    for (const [id, n] of Object.entries(pick.uses ?? {})) left[id] -= n;
  }
  return { style, packedIn: toPackIn(state, mode, left) };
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

  // Each buyer takes one of the styled ducks, and a plain one only where none of those is left, so
  // that the crafting robots still find some to dress; buyers who find nothing leave.
  let styledRevenue = 0;
  let styled = 0;
  for (; styled < buyers && state.stockStyled.length > 0; styled++) {
    const duck = takeFromShelf(state.stockStyled);
    styledRevenue += duckPrice(state, duck.style, duck.packedIn);
  }
  const plain = Math.min(buyers - styled, state.stockPlain);
  state.stockPlain -= plain;
  const plainRevenue = plain * duckPrice(state, plainStyle());
  if (styled) book(state, 'sale', 'styled', styledRevenue);
  if (plain) book(state, 'sale', 'plain', plainRevenue);

  const onTop = paidOnTop(state, styledRevenue + plainRevenue);
  if (onTop) book(state, 'sale', 'waves', onTop);

  const revenue = styledRevenue + plainRevenue + onTop;
  const sold = styled + plain;
  state.ducksSold += sold;
  state.funds += revenue;
  state.totalEarned += revenue;
  return { sold, revenue };
}

/**
 * The lines that wait for something and were not written yet when the run of time began. One written
 * during the run is still among them, so whoever goes through them checks for that.
 */
const waitingLines = steady(state => messages.flatMap(({ id, when }) => (when && !state.firedMessages.includes(id) ? [{ id, when }] : [])));

/** @param {GameState} state */
function checkMessages(state) {
  const logged = [];
  for (const { id, when } of waitingLines(state)) {
    if (when(state) && logOnce(state, id)) logged.push(id);
  }
  return logged;
}
