// Raw supplies bought in batches: vinyl for the ducks themselves, and what paint is mixed from (see
// styles.js) and the workshop makes materials from (see materials.js). Each is offered once
// something takes it (see suppliesInUse). A new test starts with `start` of each; one press of its
// buy button adds `batchSize` for the price its `priceStat` holds.

import { pictured } from './icons.js';

/**
 * @typedef {object} Supply
 * @property {string} id         key of its amount in the state's `supplies`
 * @property {import('../lang.js').Localized} name
 * @property {import('../lang.js').Localized} [empty]  the ship button's label when a duck needs more than there is, for one that has its own
 * @property {number} start
 * @property {number} batchSize
 * @property {string} priceStat  the stat holding the price of one batch
 * @property {string} orderFlag  the requisition flag of the standing order that reorders it
 * @property {string} icon       its picture beside its name (see icons.js)
 */

/** What every duck is moulded from. */
export const VINYL = 'vinyl';

/** @type {Supply[]} */
export const supplies = [
  {
    id: VINYL,
    name: { en: 'Vinyl', de: 'Vinyl' },
    empty: { en: 'Out of vinyl', de: 'Kein Vinyl mehr' },
    start: 30,
    batchSize: 50,
    priceStat: 'vinylBatchPrice',
    orderFlag: 'autoVinyl',
    icon: pictured(VINYL),
  },
  {
    id: 'raw-wool', name: { en: 'Raw wool', de: 'Rohwolle' }, start: 0, batchSize: 50, priceStat: 'rawWoolBatchPrice', orderFlag: 'autoSupplies',
    icon: pictured('raw-wool'),
  },
  {
    id: 'paper', name: { en: 'Waste paper', de: 'Altpapier' }, start: 0, batchSize: 50, priceStat: 'paperBatchPrice', orderFlag: 'autoSupplies',
    icon: pictured('paper'),
  },
  {
    id: 'sand', name: { en: 'Sand', de: 'Sand' }, start: 0, batchSize: 50, priceStat: 'sandBatchPrice', orderFlag: 'autoSupplies',
    icon: pictured('sand'),
  },
  {
    id: 'limestone', name: { en: 'Limestone', de: 'Kalk' }, start: 0, batchSize: 50, priceStat: 'limestoneBatchPrice', orderFlag: 'autoSupplies',
    icon: pictured('limestone'),
  },
  {
    id: 'copper', name: { en: 'Copper', de: 'Kupfer' }, start: 0, batchSize: 50, priceStat: 'copperBatchPrice', orderFlag: 'autoSupplies',
    icon: pictured('copper'),
  },
  {
    id: 'metal', name: { en: 'Scrap metal', de: 'Altmetall' }, start: 0, batchSize: 50, priceStat: 'metalBatchPrice', orderFlag: 'autoSupplies',
    icon: pictured('metal'),
  },
];
