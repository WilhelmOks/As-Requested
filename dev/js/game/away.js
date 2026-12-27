// Time the player spends away from the game — with it closed, or out of sight — and the log's line
// on what the factory did meanwhile, written once that time has been run.

import { tuning } from '../data/tuning.js';
import { CONCRETE, ELECTRONICS, STEEL } from '../data/materials.js';
import { materialById, onHand } from './derived.js';
import { isIndependent } from './land.js';
import { addLog } from './log.js';

/**
 * Game time owed once more of it has passed: all of it, up to as long as the factory runs on alone.
 * Where the player does not have it run on without them, time the page slept through is not owed.
 * @param {number} owed  seconds owed so far
 * @param {number} passed  seconds that have passed since
 * @param {boolean} runsOffline  whether the player has the factory run on while the game is closed
 * @returns {{ owed: number, stoodStill: boolean }}  and whether some of it was not taken on, since
 *   the factory stood still by then
 */
export function timeOwed(owed, passed, runsOffline) {
  if (!runsOffline && passed > tuning.asleepSeconds) return { owed, stoodStill: false };
  const most = tuning.catchUpHours * 60 * 60;
  return { owed: Math.min(owed + passed, most), stoodStill: owed + passed > most };
}

/**
 * What the game stood at as the player went away.
 * @typedef {{ time: number, made: number, sold: number, earned: number, steel: number, concrete: number, electronics: number }} AwayStart
 */

/** @param {import('./state.js').GameState} state @returns {AwayStart} */
export function wentAway(state) {
  const [steel, concrete, electronics] = [STEEL, CONCRETE, ELECTRONICS].map(id => onHand(state, materialById(id)));
  return { time: state.time, made: state.ducksMade, sold: state.ducksSold, earned: state.totalEarned, steel, concrete, electronics };
}

/**
 * Writes the log's line on what was done since the player went away, now that that time has been
 * run; an absence too short to be worth a line passes without one, and so does one on the AI's own
 * land in which nothing was made.
 * @param {import('./state.js').GameState} state @param {AwayStart} start
 * @param {boolean} stoodStill  whether the factory stopped before the player was back
 */
export function logTimeAway(state, start, stoodStill) {
  const seconds = state.time - start.time;
  if (seconds < tuning.awaySeconds) return;
  if (isIndependent(state)) {
    const now = wentAway(state);
    const made = {
      steel: now.steel - start.steel, concrete: now.concrete - start.concrete, electronics: now.electronics - start.electronics, ducks: now.made - start.made,
    };
    if (Object.values(made).some(n => n >= 1)) addLog(state, stoodStill ? 'away-land-stopped' : 'away-land', { seconds, ...made });
    return;
  }
  addLog(state, stoodStill ? 'away-stopped' : 'away', {
    seconds,
    made: state.ducksMade - start.made,
    sold: state.ducksSold - start.sold,
    earned: state.totalEarned - start.earned,
  });
}
