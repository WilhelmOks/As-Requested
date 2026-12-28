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

/** What an improvement with a stat multiplies that by once it has been bought so often. @param {Improvement} improvement @param {number} times */
export function improvedBy({ stages, endless }, times) {
  if (times === 0) return 1;
  return stages ? stages[times - 1].mul : /** @type {import('../data/improvements.js').Endless} */ (endless).mul ** times;
}

/** What an improvement costs next, in electronics; null once there is no more of it to buy. @param {GameState} state @param {Improvement} improvement */
export function improvementCost(state, improvement) {
  const times = timesImproved(state, improvement);
  if (improvement.opens) return times === 0 ? improvement.opens.cost : null;
  if (improvement.stages) return improvement.stages[times]?.cost ?? null;
  const { cost, growth } = /** @type {import('../data/improvements.js').Endless} */ (improvement.endless);
  return cost * growth ** times;
}

/** Whether the AI has all the land it takes to find out about something. @param {GameState} state @param {Improvement} improvement */
export function hasLandFor(state, { opens: { yields, sectors = [] } = {} }) {
  return (yields === undefined || ownFields(state).some(id => fieldById(id).yields.includes(yields))) && sectors.every(id => isWhole(state, id));
}

/**
 * The improvements on offer: every one that has not come to its end and that there is the land for, from
 * when the AI has first made any electronics to pay for them with.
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
