// What the AI has improved on its own land, what it can improve next and what that costs (see
// js/data/improvements.js for what there is).

import { fieldWith } from '../data/counts.js';
import { improvementById, improvements } from '../data/improvements.js';
import { ELECTRONICS } from '../data/materials.js';
import { isIndependent } from './land.js';
import { reached } from './unlocks.js';

/** @typedef {import('./state.js').GameState} GameState */
/** @typedef {import('../data/improvements.js').Improvement} Improvement */

/** How often an improvement has been bought. @param {GameState} state @param {Improvement} improvement */
export function timesImproved(state, { id }) {
  return state.improved[id] ?? 0;
}

/** Whether something the AI may have to find out about is known to it. @param {GameState} state @param {string} [research]  the improvement it takes, by id; none for what it has always known */
export function isFoundOut(state, research) {
  return research === undefined || timesImproved(state, improvementById(research)) > 0;
}

/** How many of the times an improvement has been bought come after its last stage, where it has no end. @param {Improvement} improvement @param {number} times */
export const endlessTimes = ({ stages = [], endless }, times) => (endless ? Math.max(0, times - stages.length) : 0);

/** What an improvement with a stat multiplies that by once it has been bought so often. @param {Improvement} improvement @param {number} times */
export function improvedBy(improvement, times) {
  const { stages = [], endless } = improvement;
  const staged = stages[Math.min(times, stages.length) - 1]?.mul ?? 1, beyond = endlessTimes(improvement, times);
  return staged * (endless?.mul ?? 1) ** beyond + (endless?.adds ?? 0) * beyond;
}

/** What an improvement costs next; null once there is no more of it to buy. @param {GameState} state @param {Improvement} improvement */
export function improvementCost(state, improvement) {
  const times = timesImproved(state, improvement), { opens, stages, endless } = improvement;
  if (opens) return times === 0 ? opens.cost : null;
  const stage = stages?.[times];
  if (stage) return stage.cost;
  return endless ? endless.cost * endless.growth ** endlessTimes(improvement, times) : null;
}

/** What an improvement is paid for in: which stock that is taken from, and its id there. @param {Improvement} improvement @returns {{ stock: 'supplies' | 'materials', id: string }} */
export const paymentFor = ({ paidIn }) => (paidIn ? { stock: 'supplies', id: paidIn } : { stock: 'materials', id: ELECTRONICS });

/** The land it takes to find out about something or to pay for it. @param {Improvement} improvement @returns {import('../data/counts.js').Needs[]} */
const landNeeds = ({ yields, paidIn }) => [yields, paidIn].flatMap(found => (found === undefined ? [] : [{ count: fieldWith(found) }]));

/** Whether the AI has all of that land. @param {GameState} state @param {Improvement} improvement */
export const hasLandFor = (state, improvement) => landNeeds(improvement).every(needs => reached(state, needs));

/**
 * What an improvement waits for next before it is on offer; none for one that waits for nothing more. All of them
 * wait for the first electronics, which most of them are paid for in, and then for their land.
 * @param {GameState} state @param {Improvement} improvement
 */
export const nextNeeds = (state, improvement) => [{ count: 'electronics-made' }, ...landNeeds(improvement)].find(needs => !reached(state, needs));

/** The improvements on offer: every one that waits for nothing more and has not come to its end. @param {GameState} state */
export function openImprovements(state) {
  if (!isIndependent(state)) return [];
  return improvements.filter(improvement => improvementCost(state, improvement) !== null && !nextNeeds(state, improvement));
}

/** The improvements bought so far. @param {GameState} state */
export function madeImprovements(state) {
  return improvements.filter(improvement => timesImproved(state, improvement) > 0);
}
