// What the AI's land wakes in the people there, and how much of the AI that holds up (the numbers are in
// js/data/containment.js). It rests only on what stands there now: nothing that was once is held against
// it. How much of it the towns on the AI's net take back is worked out with their power, in circuit.js.

import { containment } from '../data/containment.js';
import { fieldById, HOME } from '../data/fields.js';
import { sizeOn, workOn, worksOn } from './land.js';
import { steady } from './steady.js';

/** @typedef {import('./state.js').GameState} GameState */

/**
 * The resistance a field of the AI's wakes with certain works on it. The first wakes none: it was sold.
 * @param {string} id @param {import('./land.js').Standing[]} there
 */
function stirred(id, there) {
  if (id === HOME) return 0;
  const counts = there.reduce((sum, { work, n }) => sum + work.stirs * n, containment.field * sizeOn(id));
  return Math.max(0, counts) * containment.byPeople[fieldById(id).people];
}

/** The resistance a field of the AI's own wakes as long as its town gets no power from the AI. @param {GameState} state @param {string} id */
export const fullResistance = (state, id) => stirred(id, worksOn(state, id));

/** The most resistance all the land taken over could wake: what it does with no town on the AI's net. */
export const mostResistance = steady((/** @type {GameState} */ state) => state.fieldsTaken.reduce((sum, id) => sum + fullResistance(state, id), 0));

/** What taking over a field adds to the resistance. @param {string} id */
export const addedByTaking = id => stirred(id, []);

/** What more works on a field add to that, below none where they take some away. @param {GameState} state @param {string} id @param {Record<string, number>} works  how many of each kind, by id */
export function addedByBuilding(state, id, works) {
  const there = worksOn(state, id), more = Object.entries(works).map(([work, n]) => ({ work: workOn(id, work), n }));
  return stirred(id, [...there, ...more]) - stirred(id, there);
}

/** The share of its computing power that resistance ties up: never all of it. @param {number} against  the resistance @param {number} computing */
export const tiedUp = (against, computing) => against / (against + computing);
