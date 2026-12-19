// Time the player spends away from the game — with it closed, or out of sight — and the log's line
// on what the factory did meanwhile, written once that time has been run.

import { tuning } from '../data/tuning.js';
import { addLog } from './log.js';

/**
 * Game time owed once more of it has passed: all of it, up to as long as the factory runs on alone.
 * @param {number} owed  seconds owed so far
 * @param {number} passed  seconds that have passed since
 * @returns {{ owed: number, stoodStill: boolean }}  and whether some of it was not taken on, since
 *   the factory stood still by then
 */
export function timeOwed(owed, passed) {
  const most = tuning.catchUpHours * 60 * 60;
  return { owed: Math.min(owed + passed, most), stoodStill: owed + passed > most };
}

/**
 * What the game stood at as the player went away.
 * @typedef {{ time: number, made: number, sold: number, earned: number }} AwayStart
 */

/** @param {import('./state.js').GameState} state @returns {AwayStart} */
export function wentAway(state) {
  return { time: state.time, made: state.ducksMade, sold: state.ducksSold, earned: state.totalEarned };
}

/**
 * Writes the log's line on what was done since the player went away, now that that time has been
 * run; an absence too short to be worth a line passes without one.
 * @param {import('./state.js').GameState} state @param {AwayStart} start
 * @param {boolean} stoodStill  whether the factory stopped before the player was back
 */
export function logTimeAway(state, start, stoodStill) {
  const seconds = state.time - start.time;
  if (seconds < tuning.awaySeconds) return;
  addLog(state, stoodStill ? 'away-stopped' : 'away', {
    seconds,
    made: state.ducksMade - start.made,
    sold: state.ducksSold - start.sold,
    earned: state.totalEarned - start.earned,
  });
}
