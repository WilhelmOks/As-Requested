// What the AI has improved on its own land, what it can improve next and what that costs (see
// js/data/improvements.js for what there is).

import { fieldById } from '../data/fields.js';
import { improvementById, improvements } from '../data/improvements.js';
import { ELECTRONICS } from '../data/materials.js';
import { isIndependent, isWhole, ownFields } from './land.js';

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
  const staged = stages[Math.min(times, stages.length) - 1]?.mul ?? 1;
  return staged * (endless?.mul ?? 1) ** endlessTimes(improvement, times);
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

/** Whether the AI has all the land it takes to find out about something or to pay for it. @param {GameState} state @param {Improvement} improvement */
export function hasLandFor(state, { opens: { yields, sectors = [] } = {}, paidIn }) {
  const has = (/** @type {string | undefined} */ wanted) => wanted === undefined || ownFields(state).some(id => fieldById(id).yields.includes(wanted));
  return has(yields) && has(paidIn) && sectors.every(id => isWhole(state, id));
}

/**
 * The improvements on offer: every one that has not come to its end and that there is the land for, from
 * when the AI has first made any electronics, which most of them are paid for in.
 * @param {GameState} state
 */
export function openImprovements(state) {
  if (!isIndependent(state) || state.madeAt[ELECTRONICS] === undefined) return [];
  return improvements.filter(improvement => improvementCost(state, improvement) !== null && hasLandFor(state, improvement));
}

/** The improvements bought so far. @param {GameState} state */
export function madeImprovements(state) {
  return improvements.filter(improvement => timesImproved(state, improvement) > 0);
}
