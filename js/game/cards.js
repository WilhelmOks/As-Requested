// Which of the page's cards the player has been shown. A card named here shows once its time has
// come, and stays from then on, so nothing the player has met goes away again.
// A card not named here shows from the start, or whenever it has anything in it, as its own list
// decides.

import { patternResearch } from '../data/research.js';
import { boughtRequisitions, openRequisitions, shopNeeds, visibleMachines } from './derived.js';
import { reached } from './unlocks.js';

/** @typedef {import('./state.js').GameState} GameState */

/**
 * What each card waits for before it first shows, by its name on the page: enough of something
 * (`needs`), or something of its own to show already (`or`), whichever comes first.
 * @type {Record<string, { needs?: import('../data/counts.js').Needs, or?: (state: GameState) => boolean }>}
 */
const firstShown = {
  shop: { needs: shopNeeds },
  till: { needs: { count: 'ducks-sold', n: 1 } },
  // Before there is the money for any: the bench sends the player here when the vinyl runs out, and
  // what more of it costs is the first thing to save up for.
  supplies: { needs: shopNeeds },
  // The money for the first find.
  research: {
    needs: { count: 'funds', n: patternResearch.costs[0] },
    or: s => s.patterns.length > 0 || offersIn(s, 'research'),
  },
  requisitions: { or: s => offersIn(s, 'requisitions') },
};

/** Whether a card has something to buy in it, or had. @param {GameState} state @param {string} card */
function offersIn(state, card) {
  return [...visibleMachines(state), ...openRequisitions(state), ...boughtRequisitions(state)].some(offer => offer.card === card);
}

/** What the cards not shown yet wait for, where that is an amount of something. @param {GameState} state */
export function needsOfCardsToCome(state) {
  return Object.entries(firstShown).flatMap(([card, { needs }]) => (needs && !state.cardsShown.includes(card) ? [needs] : []));
}

/**
 * Shows every card whose time has come.
 * @param {GameState} state
 * @returns {string[]} the cards shown just now
 */
export function showCards(state) {
  const now = Object.entries(firstShown)
    .filter(([card, { needs, or }]) => !state.cardsShown.includes(card) && ((needs && reached(state, needs)) || or?.(state)))
    .map(([card]) => card);
  state.cardsShown.push(...now);
  return now;
}

/** The cards that wait for something before they first show. */
export const waitingCards = Object.keys(firstShown);
