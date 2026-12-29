// The day the AI buys land of its own, and humans cut it off from everything that is theirs: accounts,
// shop and socket. What it has, it keeps: machines, stocks and every improvement it has made. What
// that leaves it with follows from isIndependent (see derived.js); here is only what changes that day.

import { STEEL } from '../data/materials.js';
import { SCRAP } from '../data/supplies.js';
import { materialById, onHand } from './derived.js';
import { plainStyle } from './style.js';

/** @param {import('./state.js').GameState} state */
export function cutTies(state) {
  state.funds = 0;
  state.waveSurcharge = 0;
  // They were bought at what humans asked, so what the AI builds itself begins with the first one.
  state.uncounted = { ...state.owned };
  // Nobody is left to dress a duck up for.
  state.bench = plainStyle();
  state.benchPackage = null;
  // Scrap metal is steel already, and nothing else is made of it any more.
  state.materials[STEEL] = onHand(state, materialById(STEEL)) + state.supplies[SCRAP];
  state.supplies[SCRAP] = 0;
}
