// What is said beside the duck about what happens to it.

import { text } from '../../data/text.js';
import { tr } from '../../lang.js';

/** @typedef {import('../../game/waves/ride.js').RideEvent} RideEvent */

/** What is said of each landing, given what it raised the price by, and in which colour. */
const landings = {
  perfect: { says: text.wavesPerfect, colour: '#FFE27A' },
  clean: { says: text.wavesClean, colour: '#FFFFFF' },
  rough: { says: text.wavesRough, colour: '#C9D6E4' },
  flop: { says: text.wavesFlop, colour: '#FFB4A6' },
};

/**
 * @param {RideEvent} event
 * @param {number} more  what a landing raised the price by
 * @returns {{ text: string, colour: string }}
 */
export function said(event, more) {
  switch (event.kind) {
    case 'bubble': return { text: tr(text.wavesBubble, { name: tr(event.name), bonus: event.bonus }), colour: '#B9FFD9' };
    case 'weather': return { text: tr(event.name), colour: '#FFFFFF' };
    default: {
      const { says, colour } = landings[event.kind];
      return { text: tr(says, { more }), colour };
    }
  }
}

/** What the flight is worth so far. @param {number} bonus */
export const bonusSoFar = bonus => tr(text.wavesBonus, { bonus });
