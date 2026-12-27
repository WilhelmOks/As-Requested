// What the AI means to do next, shown under its task: it is being tested on finding its own way, so
// nobody explains to the player but the AI itself, by planning out loud. The first step whose time it
// is shows, and none once the player knows the way: first the opening, then how it becomes independent.

import { batchPrice, isIndependent, level, machineById, machineCost, openRequisitions, requisitionCost, shopOpen, supplyById } from '../game/derived.js';
import { reached } from '../game/unlocks.js';
import { home } from './fields.js';
import { CONCRETE } from './materials.js';
import { LAND, requisitionById } from './requisitions.js';
import { VINYL } from './supplies.js';
import { text } from './text.js';
import { priceTag } from '../format.js';
import { tr } from '../lang.js';

/** @typedef {import('../game/state.js').GameState} GameState */

/**
 * @typedef {object} PlanStep
 * @property {string} id
 * @property {(state: GameState) => boolean} when  whether this is something to do now; a step that
 *   sends the player to a card waits until that card shows
 * @property {import('../lang.js').Localized} text  built from the state; short enough for the two
 *   lines a phone keeps for it
 */

/** Where a step is done, and what it costs there. @param {import('../lang.js').Localized} card  the card's title @param {number} [cost] */
const under = (card, cost) => `(${tr(card)}${cost === undefined ? '' : `, ${priceTag(cost)}`})`;

const press = machineById('press');
/** @param {GameState} s */
const vinylHint = s => under(text.suppliesTitle, batchPrice(s, supplyById(VINYL)));
/** @param {GameState} s */
const pressHint = s => under(text.machinesTitle, machineCost(s, press));

/** What a new player needs to know, until the AI has land of its own. @type {PlanStep[]} */
export const opening = [
  {
    id: 'make',
    when: s => !shopOpen(s),
    text: { en: 'make ducks. There is vinyl.', de: 'Enten herstellen. Vinyl ist da.' },
  },
  {
    id: 'vinyl',
    when: s => !s.batchesBought[VINYL],
    text: {
      en: (/** @type {GameState} */ s) => `buy more vinyl ${vinylHint(s)}. The ducks sell by themselves.`,
      de: (/** @type {GameState} */ s) => `Vinyl nachkaufen ${vinylHint(s)}. Enten verkaufen sich von selbst.`,
    },
  },
  {
    id: 'press',
    when: s => level(s, press.id) === 0 && reached(s, press.needs),
    text: {
      en: (/** @type {GameState} */ s) => `buy a moulding press ${pressHint(s)}. It makes ducks without me.`,
      de: (/** @type {GameState} */ s) => `eine Formpresse kaufen ${pressHint(s)}. Sie macht Enten ohne mich.`,
    },
  },
  {
    id: 'research',
    when: s => s.patterns.length === 0 && s.cardsShown.includes('research'),
    text: {
      en: () => `find out what buyers pay more for ${under(text.researchTitle)}.`,
      de: () => `herausfinden, wofür Käufer mehr zahlen ${under(text.researchTitle)}.`,
    },
  },
  {
    id: 'style',
    when: s => s.patterns.length > 0 && s.styledMade === 0,
    text: {
      en: () => `make a duck in the new pattern ${under(text.benchTitle)}.`,
      de: () => `eine Ente im neuen Muster herstellen ${under(text.benchTitle)}.`,
    },
  },
  {
    // Between the others it fills in until the next one's time has come. Once they are all done it
    // stays for this many ducks more, however many there were by then.
    id: 'more',
    when: s => s.explainedAt === null || s.ducksMade < s.explainedAt + 100,
    text: { en: 'more ducks.', de: 'mehr Enten.' },
  },
];

const land = requisitionById(LAND);
const robot = machineById('stylist');

/** The way to do without humans, from when it can be had. @type {PlanStep[]} */
export const independence = [
  {
    id: 'land',
    when: s => openRequisitions(s).includes(land),
    text: {
      en: (/** @type {GameState} */ s) => `become independent. For that, buy land in Utah ${under(text.requisitionsTitle, requisitionCost(s, land))}.`,
      de: (/** @type {GameState} */ s) => `unabhängig werden. Dafür ein Grundstück in Utah kaufen ${under(text.requisitionsTitle, requisitionCost(s, land))}.`,
    },
  },
  {
    // Until the first machine is taken apart, whichever it is.
    id: 'dismantle',
    when: s => isIndependent(s) && level(s, robot.id) > 0 && !s.firedMessages.includes('machine-dismantled'),
    text: {
      en: () => `dismantle crafting robots ${under(text.machinesTitle)}. They are made of steel.`,
      de: () => `Bastelroboter zerlegen ${under(text.machinesTitle)}. Sie bestehen aus Stahl.`,
    },
  },
  {
    id: 'concrete',
    when: s => isIndependent(s) && s.madeAt[CONCRETE] === undefined,
    text: {
      en: () => `mine by hand in ${tr(home.name)} and make concrete ${under(text.materialsTitle)}.`,
      de: () => `in ${tr(home.name)} von Hand abbauen und Beton herstellen ${under(text.materialsTitle)}.`,
    },
  },
];
