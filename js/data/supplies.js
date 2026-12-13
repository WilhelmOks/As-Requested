// Raw supplies bought in batches: vinyl for the ducks themselves, and what the workshop makes
// materials from (see materials.js). A new test starts with `start` of each; one press of its
// buy button adds `batchSize` for the price its `priceStat` holds.

/**
 * @typedef {object} Supply
 * @property {string} id         key of its amount in the state's `supplies`
 * @property {import('../lang.js').Localized} name
 * @property {import('../lang.js').Localized} [text]   what it is for; without one, its row names the materials made from it
 * @property {import('../lang.js').Localized} [empty]  the ship button's label when a duck needs more than there is, for a supply a duck is made of
 * @property {number} start
 * @property {number} batchSize
 * @property {string} priceStat  the stat holding the price of one batch
 * @property {string} [flag]     the requisition flag that brings it into use; without one it is in use from the start
 */

/** What every duck is moulded from. */
export const VINYL = 'vinyl';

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
  { id: 'raw-wool', name: { en: 'Raw wool', de: 'Rohwolle' }, start: 0, batchSize: 50, priceStat: 'rawWoolBatchPrice', flag: 'crafting' },
  { id: 'metal', name: { en: 'Scrap metal', de: 'Altmetall' }, start: 0, batchSize: 50, priceStat: 'metalBatchPrice', flag: 'crafting' },
  { id: 'copper', name: { en: 'Copper', de: 'Kupfer' }, start: 0, batchSize: 50, priceStat: 'copperBatchPrice', flag: 'crafting' },
  { id: 'paper', name: { en: 'Waste paper', de: 'Altpapier' }, start: 0, batchSize: 50, priceStat: 'paperBatchPrice', flag: 'crafting' },
  { id: 'sand', name: { en: 'Sand', de: 'Sand' }, start: 0, batchSize: 50, priceStat: 'sandBatchPrice', flag: 'crafting' },
  { id: 'limestone', name: { en: 'Limestone', de: 'Kalk' }, start: 0, batchSize: 50, priceStat: 'limestoneBatchPrice', flag: 'crafting' },
];
