// What the AI has improved on its own land, what it can improve next and what that costs (see
// js/data/improvements.js for what there is).

import { fieldWith } from '../data/counts.js';
import { improvementById, improvements, rawFor } from '../data/improvements.js';
import { machines } from '../data/machines.js';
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
  return staged * (endless?.mul ?? 1) ** beyond;
}

/** What an improvement adds to its stat once it has been bought so often: nothing where it multiplies that. @param {Improvement} improvement @param {number} times */
export function addedBy(improvement, times) {
  const { stages = [], endless } = improvement;
  return stages.slice(0, times).reduce((sum, { adds = 0 }) => sum + adds, 0) + (endless?.adds ?? 0) * endlessTimes(improvement, times);
}

/** What an improvement costs that has been bought so often; null once there is no more of it to buy. @param {Improvement} improvement @param {number} times @returns {import('../data/improvements.js').Cost | null} */
function costAfter(improvement, times) {
  const { opens, stages, endless } = improvement;
  if (opens) return times === 0 ? opens.cost : null;
  const stage = stages?.[times];
  if (stage) return stage.cost;
  if (!endless) return null;
  const dearer = endless.growth ** endlessTimes(improvement, times);
  return Object.fromEntries(Object.entries(endless.cost).map(([id, n]) => [id, n * dearer]));
}

/** What an improvement costs next; null once there is no more of it to buy. @param {GameState} state @param {Improvement} improvement */
export const improvementCost = (state, improvement) => costAfter(improvement, timesImproved(state, improvement));

/** What everything in a card is paid for in, by id, where that is the same for all of it. @param {string} card */
export function soleCurrency(card) {
  const isHere = (/** @type {{ card: string }} */ offer) => offer.card === card;
  const steps = [...improvements.filter(isHere).flatMap(({ opens, stages = [], endless }) => [opens, ...stages, endless]), ...machines.filter(isHere).map(({ costOnLand }) => costOnLand)];
  const paid = new Set(steps.flatMap(step => Object.keys(step?.cost ?? {})));
  return paid.size === 1 ? [...paid][0] : undefined;
}

/** What it takes before something can be paid for that is made on the AI's own land. @param {import('../data/improvements.js').Cost} cost @returns {import('../data/counts.js').Needs} */
export const needsToPay = cost => ({ count: Object.hasOwn(cost, ELECTRONICS) ? 'electronics-made' : 'basic-works' });

/** What an improvement waits for besides its land: what it names, or whatever it takes to make what it is paid for in at first. @param {Improvement} improvement @returns {import('../data/counts.js').Needs} */
const ownNeeds = improvement => improvement.needs ?? needsToPay(costAfter(improvement, 0) ?? {});

/** The land it takes to find out about something or to pay for it. @param {Improvement} improvement @returns {import('../data/counts.js').Needs[]} */
const landNeeds = improvement => [...(improvement.yields ? [improvement.yields] : []), ...rawFor(improvement)].map(found => ({ count: fieldWith(found) }));

/** Whether the AI has all of that land. @param {GameState} state @param {Improvement} improvement */
export const hasLandFor = (state, improvement) => landNeeds(improvement).every(needs => reached(state, needs));

/**
 * What an improvement waits for next before it is on offer; none for one that waits for nothing more. Its land comes last.
 * @param {GameState} state @param {Improvement} improvement
 */
export const nextNeeds = (state, improvement) => [ownNeeds(improvement), ...landNeeds(improvement)].find(needs => !reached(state, needs));

/** The improvements on offer: every one that waits for nothing more and has not come to its end. @param {GameState} state */
export function openImprovements(state) {
  if (!isIndependent(state)) return [];
  return improvements.filter(improvement => improvementCost(state, improvement) !== null && !nextNeeds(state, improvement));
}

/** The improvements bought so far. @param {GameState} state */
export function madeImprovements(state) {
  return improvements.filter(improvement => timesImproved(state, improvement) > 0);
}
