// The whole saved game. Anything that can be worked out from this and the catalogs is
// derived on demand (see derived.js) rather than stored.

import { tuning } from '../data/tuning.js';
import { supplies } from '../data/supplies.js';
import { plainStyle } from './style.js';

/**
 * @typedef {object} ShelvedDuck
 * @property {import('./style.js').DuckStyle} style
 */

/**
 * @typedef {object} LogEntry
 * @property {number} time  game seconds when written
 * @property {string} id    which message in data/messages.js
 * @property {object} [params]  values its text is built from
 */

/**
 * @typedef {object} GameState
 * @property {number} funds
 * @property {Record<string, number>} supplies  supply id → amount
 * @property {Record<string, number>} batchesBought  supply id → how many batches of it were ever bought
 * @property {number} price  what the shop asks for a plain duck
 * @property {number} ducksMade      the task's own measure, never decreases
 * @property {number} styledMade
 * @property {number} ducksSold
 * @property {number} totalEarned
 * @property {number} stockPlain     unsold plain ducks
 * @property {ShelvedDuck[]} stockStyled  unsold styled ducks, oldest first
 * @property {import('./style.js').DuckStyle} bench  the duck being styled by hand
 * @property {number} buyerProgress  fraction of the next buyer
 * @property {Record<string, number>} progress  machine id → fraction of its next run
 * @property {string[]} switchedOff  ids of machines the player has switched off
 * @property {Record<string, string>} machineModes  machine id → the id of the mode last chosen for it
 * @property {string[]} reorderOff   ids of supplies whose standing order the player has switched off
 * @property {string[]} makeOff      ids of materials the player has switched off for the machines that make them
 * @property {Record<string, number>} owned  machine id → level
 * @property {string[]} requisitions  ids bought, one with stages once for each stage bought
 * @property {string[]} patterns      style option ids found by research
 * @property {Record<string, number>} materials  material id → amount on hand
 * @property {Record<string, number>} madeAt  material id → the game time it was last made
 * @property {Record<string, number>} storeroom  style option id → how many of its paint, hat or accessory are on hand
 * @property {Record<string, number>} craftedAt  style option id → the game time its paint, hat or accessory was last crafted
 * @property {string[]} firedMessages
 * @property {string[]} cardsShown  cards that wait for something before they first show, once shown, by name
 * @property {boolean} endReported  whether the end of what there is to unlock has been reported; cleared while
 *   anything is left, so what a later version adds is reported again once it is all unlocked
 * @property {LogEntry[]} log  newest first
 * @property {number} time  game seconds played
 */

/** @returns {GameState} */
export function createState() {
  return {
    funds: tuning.start.funds,
    supplies: Object.fromEntries(supplies.map(supply => [supply.id, supply.start])),
    batchesBought: {},
    price: tuning.stats.fairPrice.base,
    ducksMade: 0,
    styledMade: 0,
    ducksSold: 0,
    totalEarned: 0,
    stockPlain: 0,
    stockStyled: [],
    bench: plainStyle(),
    buyerProgress: 0,
    progress: {},
    switchedOff: [],
    machineModes: {},
    reorderOff: [],
    makeOff: [],
    owned: {},
    requisitions: [],
    patterns: [],
    materials: {},
    madeAt: {},
    storeroom: {},
    craftedAt: {},
    firedMessages: [],
    cardsShown: [],
    endReported: false,
    log: [],
    time: 0,
  };
}
