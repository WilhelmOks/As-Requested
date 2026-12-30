// What hats and accessories are crafted from (see what each style option `uses`). Each can be bought
// ready-made, a `batchSize` at a time, or once the workshop is set up made from raw supplies (see
// supplies.js) by its own `made` recipe, for less. Each belongs to a `family`, and the machine that
// makes that family (see machines.js) makes it.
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
 * @property {number} makes
 */

/**
 * @typedef {object} Material
 * @property {string} id  key of its amount in the state's `materials`
 * @property {string} family  which material machine makes it
 * @property {import('../lang.js').Localized} name
 * @property {number} price  what one costs bought ready-made
 * @property {number} batchSize  how many one purchase buys
 * @property {Recipe} made   what making it in the workshop takes
 * @property {string} icon   its picture beside its name (see icons.js)
 */

/** @type {Material[]} */
export const materials = [
  { id: 'yarn', family: 'fibre', name: { en: 'Yarn', de: 'Garn' }, price: 1.6, batchSize: 5, made: { uses: { 'raw-wool': 2 }, makes: 1 },
    icon: pictured('yarn') },
  { id: 'fabric', family: 'fibre', name: { en: 'Fabric', de: 'Stoff' }, price: 2, batchSize: 5, made: { uses: { 'raw-wool': 3 }, makes: 1 },
    icon: pictured('fabric') },
  { id: 'felt', family: 'fibre', name: { en: 'Felt', de: 'Filz' }, price: 1.6, batchSize: 5, made: { uses: { 'raw-wool': 2 }, makes: 1 },
    icon: pictured('felt') },
  { id: 'ribbon', family: 'fibre', name: { en: 'Ribbon', de: 'Band' }, price: 1.4, batchSize: 5, made: { uses: { 'raw-wool': 1 }, makes: 2 },
    icon: pictured('ribbon') },
  { id: 'card', family: 'glass-paper', name: { en: 'Card', de: 'Karton' }, price: 1.4, batchSize: 5, made: { uses: { paper: 2 }, makes: 1 },
    icon: pictured('card') },
  { id: 'glass', family: 'glass-paper', name: { en: 'Glass', de: 'Glas' }, price: 1, batchSize: 5, made: { uses: { sand: 2, limestone: 1 }, makes: 1 },
    icon: pictured('glass') },
  { id: 'wire', family: 'metal', name: { en: 'Wire', de: 'Draht' }, price: 1, batchSize: 5, made: { uses: { copper: 1 }, makes: 2 },
    icon: pictured('wire') },
  { id: 'gold-leaf', family: 'metal', name: { en: 'Gold leaf', de: 'Blattgold' }, price: 3, batchSize: 5, made: { uses: { metal: 5 }, makes: 1 },
    icon: pictured('gold-leaf') },
];
