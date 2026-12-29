// The whole saved game. Anything that can be worked out from this and the catalogs is
// derived on demand (see derived.js) rather than stored.

import { tuning } from '../data/tuning.js';
import { supplies } from '../data/supplies.js';
import { plainStyle } from './style.js';

/**
 * @typedef {object} ShelvedDuck
 * @property {import('./style.js').DuckStyle} style
 * @property {string} [packedIn]  the id of its package; an unpacked one has none
 */

/**
 * A kind of duck on the shelf, and how many wait of it.
 * @typedef {ShelvedDuck & { n: number }} ShelvedKind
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
 * @property {number} pricePercent  what the shop asks for any duck, in whole percent of its fair price
 * @property {number} ducksMade      the task's own measure, never decreases
 * @property {number} styledMade
 * @property {number} ducksSold
 * @property {number} totalEarned
 * @property {number} stockPlain     unsold plain ducks, unpacked
 * @property {ShelvedKind[]} stockStyled  unsold ducks styled or packed, one entry for each kind (see shelf.js)
 * @property {import('./style.js').DuckStyle} bench  how the duck made at the workbench is styled
 * @property {string | null} benchPackage  the id of the package chosen for it there; null for none
 * @property {number} buyerProgress  fraction of the next buyer
 * @property {number} waveSurcharge  what buyers pay on top for the sake of the wave test, as a share of what the shop asks
 * @property {Record<string, number>} progress  machine id → fraction of its next run
 * @property {string[]} switchedOff  ids of machines the player has switched off
 * @property {Record<string, string>} machineModes  machine id → the id of the mode last chosen for it
 * @property {string[]} reorderOff   ids of supplies whose standing order the player has switched off
 * @property {Record<string, number>} owned  machine id → level
 * @property {Record<string, number>} atFirstPrice  id of a machine or works → up to how many of it each takes only what the first one does, and gives back as much: as many as there were before the AI built any itself
 * @property {string[]} requisitions  ids bought, one with stages once for each stage bought
 * @property {string[]} patterns      style option ids found by research
 * @property {string[]} packagesFound  ids of the packages found by research; the first of each set needs no finding
 * @property {Record<string, number>} materials  material id → amount on hand
 * @property {Record<string, number>} madeAt  material id → the game time it was last made
 * @property {string[]} lastWorn  ids of the style options and packages the crafting robots have given a duck, the one longest ago first
 * @property {string[]} fieldsTaken  ids of the fields the AI has taken over, besides the land it bought
 * @property {string[]} townsOnNet  ids of the fields among those whose town is on the AI's net
 * @property {string[]} townsRelying  ids of the fields whose town has had its power from the AI, and with it has no
 *   plants of its own any more, whether it is still on the net or not
 * @property {Record<string, Record<string, number>>} works  field id → works id → how many of those stand there, the kinds in the order the first of each was built
 * @property {Record<string, number>} improved  improvement id → how often the AI has bought it on its own land
 * @property {string[]} firedMessages
 * @property {string[]} cardsShown  cards that wait for something before they first show, once shown, by name
 * @property {number | null} explainedAt  how many ducks were made when the AI's plan had nothing left to explain; null before
 * @property {LogEntry[]} log  newest first
 * @property {number} time  game seconds played
 */

/** @returns {GameState} */
export function createState() {
  return {
    funds: tuning.start.funds,
    supplies: Object.fromEntries(supplies.map(supply => [supply.id, supply.start])),
    batchesBought: {},
    pricePercent: 100,
    ducksMade: 0,
    styledMade: 0,
    ducksSold: 0,
    totalEarned: 0,
    stockPlain: 0,
    stockStyled: [],
    bench: plainStyle(),
    benchPackage: null,
    buyerProgress: 0,
    waveSurcharge: 0,
    progress: {},
    switchedOff: [],
    machineModes: {},
    reorderOff: [],
    owned: {},
    atFirstPrice: {},
    requisitions: [],
    patterns: [],
    packagesFound: [],
    materials: {},
    madeAt: {},
    lastWorn: [],
    fieldsTaken: [],
    townsOnNet: [],
    townsRelying: [],
    works: {},
    improved: {},
    firedMessages: [],
    cardsShown: [],
    explainedAt: null,
    log: [],
    time: 0,
  };
}
