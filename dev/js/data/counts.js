// What the player gathers that unlocks something once there is enough of it. Whatever has to be
// unlocked names one of these and an amount as its `needs`: that decides when it is there, and is
// what the player is told to work towards until then (see js/game/locks.js).

import { isIndependent, ownFields } from '../game/land.js';
import { isInReach } from '../game/reach.js';
import { fieldById, fields } from './fields.js';
import { improvements, rawFor } from './improvements.js';
import { machinesSold } from './machines.js';
import { ELECTRONICS } from './materials.js';
import { packageSets } from './packages.js';
import { requisitions, stagesBought } from './requisitions.js';
import { patterns } from './styles.js';
import { VINYL } from './supplies.js';
import { yieldById } from './yields.js';

/** @typedef {import('../game/state.js').GameState} GameState */

/**
 * What a thing waits for: an amount of one of the counts, or without an amount, all there is of it.
 * @typedef {{ count: string, n?: number }} Needs
 */

/**
 * @typedef {object} Count
 * @property {string} id
 * @property {import('../lang.js').Localized} name  what is counted, in few enough words to stand beside the amount
 * @property {(state: GameState) => number} of  how much of it there is
 * @property {number} [all]  all there is of it, for one that comes to an end
 * @property {string} [resource]  what it is a kind of, for one of several kinds of the same resource;
 *   without one, it is a resource of its own
 * @property {(state: GameState) => boolean} [known]  whether the player has met it, for one they know of
 *   without having any
 * @property {boolean} [isMoney]
 * @property {boolean} [untold]  whether the player is not told that something waits for it, as what it
 *   unlocks is to come unannounced
 */

/** What raises the worth of all styles and of all packages, each on offer only once all of those are found. */
const VALUE_UPGRADES = ['collector-value', 'unboxing'];
/** The machines that make what all else on the AI's own land is built from. */
const BASIC_WORKS = ['steelworks', 'concrete-works'];

/** The id of whether the AI has a field that yields something. @param {string} found  what it yields, by id */
export const fieldWith = found => `field-with-${found}`;

/** What only some fields yield and an improvement cannot do without, by id. */
const soughtAfter = new Set(improvements.flatMap(improvement => [...(improvement.yields ? [improvement.yields] : []), ...rawFor(improvement)]));

/** @type {Count[]} */
export const counts = [
  { id: 'ducks-made', name: { en: 'Ducks made', de: 'Enten hergestellt' }, of: s => s.ducksMade, known: () => true },
  { id: 'ducks-sold', name: { en: 'Ducks sold', de: 'Enten verkauft' }, of: s => s.ducksSold },
  { id: 'funds', name: { en: 'Money', de: 'Geld' }, of: s => s.funds, known: s => s.totalEarned > 0, isMoney: true },
  { id: 'vinyl-batches', name: { en: 'Vinyl orders', de: 'Vinyl-Lieferungen' }, of: s => s.batchesBought[VINYL] ?? 0 },
  { id: 'styled-made', name: { en: 'Styled ducks made', de: 'Gestylte Enten hergestellt' }, of: s => s.styledMade },
  { id: 'patterns', name: { en: 'Patterns found', de: 'Muster gefunden' }, of: s => s.patterns.length, all: patterns.length },
  {
    // The first package of each set comes with the packaging department.
    id: 'packages', name: { en: 'Packages found', de: 'Verpackungen gefunden' }, of: s => s.packagesFound.length,
    all: packageSets.flatMap(({ packages: [, ...found] }) => found).length,
  },
  ...machinesSold.filter(machine => machine.output).map(({ id, name }) => (
    { id, name, of: (/** @type {GameState} */ s) => s.owned[id] ?? 0, resource: 'machines' })),
  {
    // Any of those that take raw supplies: which one comes first is up to the player.
    id: 'workshop-machines', name: { en: 'Workshop machines', de: 'Werkstattmaschinen' }, resource: 'machines',
    of: s => machinesSold.filter(({ output }) => output?.job === 'make' || output?.job === 'dress')
      .reduce((sum, { id }) => sum + (s.owned[id] ?? 0), 0),
  },
  {
    // With both, the player has seen everything ducks can be sold with.
    id: 'value-upgrades', name: { en: 'Value upgrades', de: 'Wertsteigerungen' }, all: VALUE_UPGRADES.length, untold: true,
    of: s => VALUE_UPGRADES.filter(id => s.requisitions.includes(id)).length,
  },
  { id: 'fields-taken', name: { en: 'Fields taken over', de: 'Übernommene Felder' }, of: s => s.fieldsTaken.length, known: isIndependent },
  {
    // Ever built, so that what waits for them stays though they are taken apart.
    id: 'basic-works', name: { en: 'Steelworks and concrete works', de: 'Stahlwerk und Betonwerk' }, all: BASIC_WORKS.length,
    of: s => BASIC_WORKS.filter(id => s.owned[id] !== undefined).length, known: isIndependent,
  },
  {
    // Whether the factory has ever made any, and not how much of it.
    id: 'electronics-made', name: { en: 'Electronics made', de: 'Elektronik hergestellt' }, all: 1,
    of: s => (s.madeAt[ELECTRONICS] === undefined ? 0 : 1), known: isIndependent,
  },
  ...[...soughtAfter].map(found => {
    // Whether there is one, and not how many. The player has met it once the AI could go to a sector that has any.
    const { name } = yieldById(found), sectors = new Set([...fields.values()].filter(({ yields }) => yields.includes(found)).map(({ sector }) => sector));
    return {
      id: fieldWith(found), name: { en: `Own field: ${name.en}`, de: `Eigenes Feld: ${name.de}` }, all: 1,
      of: (/** @type {GameState} */ s) => (ownFields(s).some(id => fieldById(id).yields.includes(found)) ? 1 : 0),
      known: (/** @type {GameState} */ s) => [...sectors].some(sector => isInReach(s, sector)),
    };
  }),
  ...requisitions.map(req => (
    { id: req.id, name: req.name, of: (/** @type {GameState} */ s) => stagesBought(s, req), all: req.stages?.length ?? 1, resource: 'requisitions' })),
];
