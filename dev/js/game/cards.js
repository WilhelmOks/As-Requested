// Which of the page's cards the player has been shown. A card named here shows once its time has
// come, and stays from then on, so nothing the player has met goes away again.
// A card not named here shows from the start, or whenever it has anything in it, as its own list
// decides.

import { boughtRequisitions, hasFlag, openRequisitions, shopOpen, unfoundPatterns, visibleMachines } from './derived.js';

/** @typedef {import('./state.js').GameState} GameState */

/**
 * What each card waits for before it first shows, by its name on the page: something the player
 * can do in it, has done, or is to save up for.
 * @type {Record<string, (state: GameState) => boolean>}
 */
const firstShown = {
  shop: shopOpen,
  till: s => s.ducksSold > 0,
  // Before there is the money for any: the bench sends the player here when the vinyl runs out, and
  // what more of it costs is the first thing to save up for.
  supplies: shopOpen,
  research: s => {
    const next = unfoundPatterns(s)[0];
    return (next !== undefined && s.funds >= next.researchCost)
      || s.patterns.length > 0
      || visibleMachines(s).some(machine => machine.card === 'research')
      || openRequisitions(s).concat(boughtRequisitions(s)).some(req => req.card === 'research');
  },
  requisitions: s => visibleMachines(s).some(machine => machine.card === 'requisitions')
    || openRequisitions(s).concat(boughtRequisitions(s)).some(req => req.card === 'requisitions'),
  packaging: s => hasFlag(s, 'packaging'),
};

/**
 * Shows every card whose time has come.
 * @param {GameState} state
 * @returns {string[]} the cards shown just now
 */
export function showCards(state) {
  const now = Object.entries(firstShown)
    .filter(([card, ready]) => !state.cardsShown.includes(card) && ready(state))
    .map(([card]) => card);
  state.cardsShown.push(...now);
  return now;
}

/** The cards that wait for something before they first show. */
export const waitingCards = Object.keys(firstShown);
