// Materials bought in batches. A new test starts with `start` of each; one press of its buy
// button adds `batchSize` for the price its `priceStat` holds.

/**
 * @typedef {object} Supply
 * @property {string} id         key of its amount in the state's `supplies`
 * @property {import('../lang.js').Localized} name
 * @property {import('../lang.js').Localized} text   what it is for
 * @property {import('../lang.js').Localized} empty  the ship button's label when a duck needs more than there is
 * @property {number} start
 * @property {number} batchSize
 * @property {string} priceStat  the stat holding the price of one batch
 * @property {string} [flag]     the requisition flag that brings it into use; without one it is in use from the start
 */

/** What every duck is moulded from. */
export const VINYL = 'vinyl';
/** What hats and accessories are made from in-house. */
export const CRAFT = 'craft';

/** @type {Supply[]} */
export const supplies = [
  {
    id: VINYL,
    name: { en: 'Vinyl', de: 'Vinyl' },
    text: { en: 'Raw material for every duck.', de: 'Rohstoff für jede Ente.' },
    empty: { en: 'Out of vinyl', de: 'Kein Vinyl mehr' },
    start: 30,
    batchSize: 50,
    priceStat: 'vinylBatchPrice',
  },
  {
    id: CRAFT,
    name: { en: 'Craft supplies', de: 'Bastelmaterial' },
    text: {
      en: 'Felt, ribbon, wire, pigment and gold leaf, to craft paint, hats and accessories from.',
      de: 'Filz, Band, Draht, Pigment und Blattgold, um daraus Farbe, Hüte und Accessoires zu basteln.',
    },
    empty: { en: 'Out of craft supplies', de: 'Kein Bastelmaterial mehr' },
    start: 0,
    batchSize: 50,
    priceStat: 'craftBatchPrice',
    flag: 'crafting',
  },
];
