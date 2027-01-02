// Which of the page's cards have come to the player. One that waits for something comes once its
// time has come, and stays from then on, so nothing the player has met goes away again; one that
// lists things is there whenever it has any; and the others are there from the start. Only once does
// the player lose any: when the AI becomes independent, the workbench and those that deal in money go,
// and of them only those come back that have something in them to be had without any.
// A card that has not come can still show what is locked in it (see locks.js), but nothing else.

import { patternResearch } from '../data/research.js';
import { boughtRequisitions, cardNow, hasFlag, leftToBurn, materialsListed, openImprovers, openRequisitions, shopNeeds, visibleMachines } from './derived.js';
import { madeImprovements, openImprovements } from './improvements.js';
import { isIndependent } from './land.js';
import { canPlan } from './planning.js';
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

/**
 * What the cards that show whenever they have something in them have there, by their name on the page.
 * @type {Record<string, (state: GameState) => boolean>}
 */
const listing = {
  // All machines are in one card at first, and on the AI's own land in one for each kind.
  machines: s => offersIn(s, 'machines'),
  building: s => offersIn(s, 'building'),
  hightech: s => offersIn(s, 'hightech'),
  duckworks: s => offersIn(s, 'duckworks'),
  materials: s => materialsListed(s).length > 0,
  fuel: s => leftToBurn(s).length > 0,
  waves: s => hasFlag(s, 'waves'),
  // What power is there comes in place of the money.
  power: isIndependent,
  planning: canPlan,
  map: isIndependent,
};

/** The cards that are gone once there is no money any more: those about it, and the workbench, as nobody is left to make a duck for by hand. */
const goneWithMoney = ['bench', 'shop', 'till', 'waves'];

/** The cards that go with it too, but come back with the first that is offered in them without it. */
const comeBack = ['research', 'requisitions'];

/**
 * Whether a card has come, so that it shows what is in it and not only what is still locked there.
 * @param {GameState} state @param {string} card
 */
export function hasCome(state, card) {
  if (isIndependent(state)) {
    if (goneWithMoney.includes(card)) return false;
    if (comeBack.includes(card)) return [...openImprovements(state), ...madeImprovements(state), ...openImprovers(state)].some(offer => offer.card === card);
  }
  if (Object.hasOwn(firstShown, card)) return state.cardsShown.includes(card);
  return listing[card]?.(state) ?? true;
}

/** Whether a card has something to buy in it, or had. @param {GameState} state @param {string} card */
function offersIn(state, card) {
  return [...visibleMachines(state), ...openRequisitions(state), ...boughtRequisitions(state)].some(offer => cardNow(state, offer) === card);
}

/** The cards that have not come yet, with what they wait for, where that is an amount of something. @param {GameState} state */
export function cardsToCome(state) {
  if (isIndependent(state)) return [];
  return Object.entries(firstShown).flatMap(([card, { needs }]) => (needs && !hasCome(state, card) ? [{ card, needs }] : []));
}

/**
 * Shows every card whose time has come.
 * @param {GameState} state
 * @returns {string[]} the cards shown just now
 */
export function showCards(state) {
  if (isIndependent(state)) return [];
  const now = Object.entries(firstShown)
    .filter(([card, { needs, or }]) => !hasCome(state, card) && ((needs && reached(state, needs)) || or?.(state)))
    .map(([card]) => card);
  state.cardsShown.push(...now);
  return now;
}

/** The cards that wait for something before they first show. */
export const waitingCards = Object.keys(firstShown);
