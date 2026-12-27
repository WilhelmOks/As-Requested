// What buyers pay on top of what the shop asks, for the sake of the wave test: landings raise it, and
// by itself it fades. It is a share of the price, so it is worth as much late in the game as early.

import { tuning } from '../../data/tuning.js';

/** @typedef {import('../state.js').GameState} GameState */
/** @typedef {'perfect' | 'clean' | 'rough' | 'flop'} Landing */

const { perfectPays, faultLeaves, mostPrice, halfLife } = tuning.waves;

/** What each landing makes of the bonus of the flight before it. @type {Record<Landing, number>} */
const pays = { perfect: perfectPays, clean: 1, rough: faultLeaves, flop: faultLeaves };

/** The most that buyers pay on top. */
export const mostSurcharge = mostPrice - 1;

/**
 * Takes in a landing. A belly flop costs a part of what buyers already pay on top as well.
 * @param {GameState} state @param {Landing} landing @param {number} bonus  of the flight before it
 * @returns {number} what it raised the price by, as a share of it
 */
export function land(state, landing, bonus) {
  if (landing === 'flop') state.waveSurcharge *= faultLeaves;
  const was = state.waveSurcharge;
  state.waveSurcharge = Math.min(mostSurcharge, was + bonus * pays[landing]);
  return state.waveSurcharge - was;
}

/** @param {GameState} state @param {number} seconds */
export function fade(state, seconds) {
  state.waveSurcharge *= .5 ** (seconds / halfLife);
}

/** What buyers pay on top for ducks the shop asks this much for, to the cent. @param {GameState} state @param {number} asked */
export function paidOnTop(state, asked) {
  return Math.round(asked * state.waveSurcharge * 100) / 100;
}
