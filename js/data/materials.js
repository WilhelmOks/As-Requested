// What hats and accessories are crafted from (see what each style option `uses`). Each can be bought
// ready-made, a `batchSize` at a time, or once the workshop is set up made from raw supplies (see
// supplies.js) by its own `made` recipe, for less. Each belongs to a `family`, and the machine that
// makes that family (see machines.js) makes it.
//
// Once it has land of its own, the AI makes by the same kind of recipe what it builds and pays with
// there, by hand or by machines that only it has.
//
// Whatever belongs to a family is listed in one order all over the game, that of those machines: the
// materials here, the raw supplies by the material that first takes them, what improves the machines,
// the sets of packages, and within every recipe what it takes.

import { pictured } from './icons.js';

/**
 * What one go of making a material takes, and how much it makes: one can need several inputs, or
 * several units of one, and one go can make several.
 * @typedef {object} Recipe
 * @property {Record<string, number>} uses  raw supplies, amounts by id
 * @property {Record<string, number>} [parts]  other materials, amounts by id
 * @property {Record<string, { id: string, n: number }>} [instead]  materials a machine takes in place of a raw supply
 *   for as long as there are any, by supply id: which, and how many of it for each one of the supply
 * @property {number} makes
 */

/**
 * @typedef {object} Material
 * @property {string} id  key of its amount in the state's `materials`
 * @property {string} family  which material machine makes it
 * @property {import('../lang.js').Localized} name
 * @property {number} [price]  what one costs bought ready-made; none for one nobody sells
 * @property {number} [batchSize]  how many one purchase buys, and how many are made by hand at a time;
 *   none for one that only machines make
 * @property {Recipe} made   what making it takes
 * @property {Recipe} [madeOnLand]  what it takes on the AI's own land, where that is something else
 * @property {'by-hand' | 'by-machine' | 'as-needed'} [onLand]  how the AI makes it on its own land: by hand
 *   as well as by machine, only by machine, or only by machine and no more than other machines take,
 *   which leaves the rest of its machine's time to what else that makes; none for one it does not make there
 * @property {boolean} [fuel]  whether the AI has no use for it on its own land but to burn it
 * @property {string} icon   its picture beside its name (see icons.js)
 */

/** What machines are made of, and mines and all else that has to hold. */
export const STEEL = 'steel';
/** What mines and power stations stand on. */
export const CONCRETE = 'concrete';
/** What the AI pays for all it finds out and improves on its own land (see improvements.js). */
export const ELECTRONICS = 'electronics';

/** @type {Material[]} */
export const materials = [
  { id: 'yarn', family: 'fibre', name: { en: 'Yarn', de: 'Garn' }, price: 1.6, batchSize: 5, made: { uses: { 'raw-wool': 2 }, makes: 1 }, fuel: true,
    icon: pictured('yarn') },
  { id: 'fabric', family: 'fibre', name: { en: 'Fabric', de: 'Stoff' }, price: 2, batchSize: 5, made: { uses: { 'raw-wool': 3 }, makes: 1 }, fuel: true,
    icon: pictured('fabric') },
  { id: 'felt', family: 'fibre', name: { en: 'Felt', de: 'Filz' }, price: 1.6, batchSize: 5, made: { uses: { 'raw-wool': 2 }, makes: 1 }, fuel: true,
    icon: pictured('felt') },
  { id: 'ribbon', family: 'fibre', name: { en: 'Ribbon', de: 'Band' }, price: 1.4, batchSize: 5, made: { uses: { 'raw-wool': 1 }, makes: 2 }, fuel: true,
    icon: pictured('ribbon') },
  { id: 'card', family: 'glass-paper', name: { en: 'Card', de: 'Karton' }, price: 1.4, batchSize: 5, made: { uses: { paper: 2 }, makes: 1 }, fuel: true,
    icon: pictured('card') },
  { id: 'glass', family: 'glass-paper', name: { en: 'Glass', de: 'Glas' }, price: 1, batchSize: 5, made: { uses: { sand: 2, limestone: 1 }, makes: 1 },
    icon: pictured('glass') },
  { id: 'wire', family: 'metal', name: { en: 'Wire', de: 'Draht' }, price: 1, batchSize: 5, made: { uses: { copper: 1 }, makes: 2 }, onLand: 'by-hand',
    icon: pictured('wire') },
  { id: 'gold-leaf', family: 'metal', name: { en: 'Gold leaf', de: 'Blattgold' }, price: 3, batchSize: 5, made: { uses: { metal: 5 }, makes: 1 },
    // Copper ore has a trace of gold in it, and nobody brings scrap metal any more.
    madeOnLand: { uses: { copper: 5 }, makes: 1 }, onLand: 'as-needed',
    icon: pictured('gold-leaf') },
  { id: STEEL, family: 'steel', name: { en: 'Steel', de: 'Stahl' }, batchSize: 5, made: { uses: { 'iron': 2, coal: 1 }, makes: 1 }, onLand: 'by-hand',
    icon: pictured(STEEL) },
  { id: CONCRETE, family: 'concrete', name: { en: 'Concrete', de: 'Beton' }, batchSize: 5, onLand: 'by-hand',
    // Glass is sand that has only been melted, and there is no other use for what is left of it. The more of it takes the
    // place of sand, the sooner that has to be dug up: about when the first sector is whole.
    made: { uses: { sand: 2, limestone: 1 }, instead: { sand: { id: 'glass', n: 7 } }, makes: 2 },
    icon: pictured(CONCRETE) },
  { id: 'silicon', family: 'silicon', name: { en: 'Silicon', de: 'Silizium' }, made: { uses: { sand: 2, coal: 1 }, makes: 1 }, onLand: 'by-machine',
    // A slice of it, flat on one side, with the chips it is to be cut into.
    icon: pictured('silicon') },
  { id: ELECTRONICS, family: ELECTRONICS, name: { en: 'Electronics', de: 'Elektronik' }, onLand: 'by-machine',
    // Chips of silicon, tracks of copper, and contacts of gold, which does not tarnish.
    made: { uses: { copper: 1 }, parts: { 'gold-leaf': 1, silicon: 1 }, makes: 1 },
    icon: pictured(ELECTRONICS) },
];
